import express from "express";
import { createServer } from "node:http";
import { randomUUID, createHmac } from "node:crypto";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { getPageMetadata, isPageRoute } from "../src/pageMetadata.js";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { pool, migrate, transaction } from "./db.js";
import {
  cookieName,
  issueSession,
  newGuest,
  passwordHash,
  passwordMatches,
  publicIdentity,
  readSession,
} from "./auth.js";
import { attachBattles } from "./realtime.js";

const app = express();
const origin = new URL(process.env.APP_ORIGIN || "http://localhost:5173")
  .origin;
if (process.env.NODE_ENV === "production" && !process.env.APP_ORIGIN)
  throw new Error("APP_ORIGIN obligatorio en producción");
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: "same-origin" },
  }),
);
app.use(express.json({ limit: "16kb" }), cookieParser());
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (
    !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
    req.get("origin") &&
    req.get("origin") !== origin
  )
    return res.status(403).json({ error: "Origen no permitido" });
  if (
    req.get("sec-fetch-site") === "cross-site" &&
    !["GET", "HEAD"].includes(req.method)
  )
    return res.status(403).json({ error: "Origen no permitido" });
  next();
});
app.get("/api/health", async (req, res) => {
  await pool.query("SELECT 1");
  res.json({ ok: true, database: "postgresql" });
});
app.use(
  "/api",
  rateLimit({
    windowMs: 60000,
    limit: 180,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
);
const authLimit = rateLimit({
  windowMs: 15 * 60000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Demasiados intentos. Espera unos minutos." },
});
app.use("/api", async (req, res, next) => {
  req.identity = await readSession(req.cookies[cookieName]);
  next();
});
const requireIdentity = (req, res, next) =>
  req.identity
    ? next()
    : res.status(401).json({ error: "Sesión expirada. Recarga la página." });
app.post("/api/session", async (req, res) => {
  if (!req.identity) {
    const token = await transaction(async (client) =>
      issueSession(client, await newGuest(client, req.body?.nickname), res),
    );
    req.identity = await readSession(token);
  }
  res.json({ usuario: publicIdentity(req.identity) });
});
app.patch("/api/profile", requireIdentity, async (req, res) => {
  const nickname = req.body?.nickname;
  if (
    typeof nickname !== "string" ||
    nickname.trim().length < 1 ||
    nickname.trim().length > 40
  )
    return res
      .status(400)
      .json({ error: "El apodo debe tener entre 1 y 40 caracteres." });
  await pool.query(
    "UPDATE profiles SET nickname=$1,updated_at=now() WHERE id=$2",
    [nickname.trim(), req.identity.profile_id],
  );
  res.json({
    usuario: publicIdentity({ ...req.identity, nickname: nickname.trim() }),
  });
});
async function switchAccount(req, res, client, accountId) {
  // An authenticated profile is never merged into another account.
  const target = (
    await client.query(
      "SELECT id FROM profiles WHERE account_id=$1 ORDER BY created_at LIMIT 1",
      [accountId],
    )
  ).rows[0];
  let profileId = req.identity.profile_id;
  if (target) {
    profileId = target.id;
    if (!req.identity.account_id && profileId !== req.identity.profile_id) {
      await client.query(
        "UPDATE analysis_history SET profile_id=$1 WHERE profile_id=$2",
        [profileId, req.identity.profile_id],
      );
      await client.query("DELETE FROM sessions WHERE profile_id=$1", [
        req.identity.profile_id,
      ]);
      await client.query("DELETE FROM profiles WHERE id=$1", [
        req.identity.profile_id,
      ]);
    }
  } else {
    if (req.identity.account_id) profileId = await newGuest(client);
    await client.query("UPDATE profiles SET account_id=$1 WHERE id=$2", [
      accountId,
      profileId,
    ]);
  }
  await client.query("DELETE FROM sessions WHERE token_hash=$1", [
    req.identity.token_hash,
  ]);
  return issueSession(client, profileId, res);
}
app.post("/api/auth/register", authLimit, requireIdentity, async (req, res) => {
  const { username, password } = req.body || {};
  if (
    typeof username !== "string" ||
    !/^[a-zA-Z0-9_]{3,30}$/.test(username) ||
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 128
  )
    return res
      .status(400)
      .json({
        error:
          "Usa un usuario de 3–30 letras, números o guiones bajos y una contraseña de 12–128 caracteres.",
      });
  if (req.identity.account_id)
    return res.status(409).json({ error: "Ya tienes una cuenta abierta." });
  const encoded = await passwordHash(password);
  try {
    const token = await transaction(async (client) => {
      const id = randomUUID();
      await client.query(
        "INSERT INTO accounts(id,username,password_hash,display_name) VALUES($1,$2,$3,$4)",
        [id, username.toLowerCase(), encoded, username],
      );
      return switchAccount(req, res, client, id);
    });
    res.json({ usuario: publicIdentity(await readSession(token)) });
  } catch (error) {
    if (error.code === "23505")
      return res
        .status(409)
        .json({ error: "Ese nombre de usuario ya está registrado." });
    throw error;
  }
});
app.post("/api/auth/login", authLimit, requireIdentity, async (req, res) => {
  const { username, password } = req.body || {};
  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    password.length > 128 ||
    username.length > 30
  )
    return res.status(400).json({ error: "Credenciales no válidas." });
  const account = (
    await pool.query(
      "SELECT id,password_hash FROM accounts WHERE username=$1",
      [username.toLowerCase()],
    )
  ).rows[0];
  if (!(await passwordMatches(password, account?.password_hash)) || !account)
    return res.status(401).json({ error: "Usuario o contraseña incorrectos." });
  const token = await transaction((client) =>
    switchAccount(req, res, client, account.id),
  );
  res.json({ usuario: publicIdentity(await readSession(token)) });
});
app.post("/api/auth/logout", requireIdentity, async (req, res) => {
  const token = await transaction(async (client) => {
    await client.query("DELETE FROM sessions WHERE token_hash=$1", [
      req.identity.token_hash,
    ]);
    return issueSession(client, await newGuest(client), res);
  });
  res.json({ usuario: publicIdentity(await readSession(token)) });
});
app.get("/api/history", requireIdentity, async (req, res) => {
  const { rows } = await pool.query(
    "SELECT * FROM analysis_history WHERE profile_id=$1 ORDER BY created_at DESC LIMIT 50",
    [req.identity.profile_id],
  );
  res.json(rows);
});
app.post("/api/history", requireIdentity, async (req, res) => {
  const d = req.body || {};
  if (
    ![d.femPercentage, d.mascPercentage].every(
      (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100,
    )
  )
    return res.status(400).json({ error: "Porcentajes no válidos." });
  for (const key of ["description", "errorMessage", "resultImage"])
    if (d[key] != null && (typeof d[key] !== "string" || d[key].length > 2000))
      return res.status(400).json({ error: "Resultado no válido." });
  const { rows } = await pool.query(
    `INSERT INTO analysis_history(id,profile_id,feminine_percentage,masculine_percentage,success,error_message,description,result_image,user_agent)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [
      randomUUID(),
      req.identity.profile_id,
      d.femPercentage,
      d.mascPercentage,
      d.success !== false,
      d.errorMessage || null,
      d.description || null,
      d.resultImage || null,
      (req.get("user-agent") || "").slice(0, 1000),
    ],
  );
  res.status(201).json(rows[0]);
});
app.delete("/api/history", requireIdentity, async (req, res) => {
  await pool.query("DELETE FROM analysis_history WHERE profile_id=$1", [
    req.identity.profile_id,
  ]);
  res.json({ ok: true });
});
app.get("/api/stats", requireIdentity, async (req, res) =>
  res.json(
    (
      await pool.query("SELECT * FROM user_stats WHERE profile_id=$1", [
        req.identity.profile_id,
      ])
    ).rows[0] || { total_analisis: 0 },
  ),
);
app.get("/api/ice", requireIdentity, (req, res) => {
  if (!process.env.TURN_HOST || !process.env.TURN_SECRET) return res.json([]);
  const host = process.env.TURN_HOST;
  const username = `${Math.floor(Date.now() / 1000) + 3600}:${req.identity.profile_id}`;
  const credential = createHmac("sha1", process.env.TURN_SECRET)
    .update(username)
    .digest("base64");
  res.json([
    { urls: `stun:${host}:3478` },
    {
      urls: [
        `turn:${host}:3478?transport=udp`,
        `turn:${host}:3478?transport=tcp`,
      ],
      username,
      credential,
    },
  ]);
});
app.use("/api", (req, res) =>
  res.status(404).json({ error: "Ruta no encontrada." }),
);
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
app.use(express.static(dist, { index: false }));
// Only trusted, shared copy is inserted; request paths are never interpolated.
app.get("/{*path}", async (req, res) => {
  if (!isPageRoute(req.path)) {
    res.set("X-Robots-Tag", "noindex");
    if (/\.[^/]+$/.test(req.path) || /^\/(assets|models)(\/|$)/i.test(req.path)) {
      return res.status(404).type("text").send("Recurso no encontrado.");
    }
    const { title, description } = getPageMetadata(req.path);
    return res.status(404).type("html").send(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><meta name="description" content="${description}"><meta name="robots" content="noindex"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fff2fa;color:#4a2541;font-family:system-ui}main{max-width:36rem;padding:2rem;text-align:center}a{display:inline-block;padding:1rem 1.5rem;background:#76355e;color:white;border-radius:1rem}a:focus-visible{outline:3px solid #185e8c;outline-offset:4px}</style></head><body><main><p>404</p><h1>Página no encontrada</h1><p>${description}</p><a href="/">Volver al inicio</a></main></body></html>`);
  }
  const { title, description } = getPageMetadata(req.path);
  const template = await readFile(`${dist}/index.html`, "utf8");
  const html = template
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/>/,
      `<meta name="description" content="${description}" />`)
    .replace("</head>", `  <meta property="og:title" content="${title}" />\n    <meta property="og:description" content="${description}" />\n  </head>`);
  res.type("html").send(html);
});
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === "entity.too.large")
    return res.status(413).json({ error: "Petición demasiado grande." });
  if (error instanceof SyntaxError && "body" in error)
    return res.status(400).json({ error: "JSON no válido." });
  console.error("Error de API:", error.code || error.name);
  res.status(500).json({ error: "No se pudo completar la operación." });
});
await migrate();
const server = createServer(app);
const io = attachBattles(server, origin);
const purge = setInterval(
  () =>
    pool.query("DELETE FROM sessions WHERE expires_at<now()").catch(() => {}),
  3600000,
);
purge.unref();
server.listen(Number(process.env.PORT || 3000), "0.0.0.0", () =>
  console.log("Femboy Test listo"),
);
async function shutdown() {
  clearInterval(purge);
  io.close();
  server.close();
  await pool.end();
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

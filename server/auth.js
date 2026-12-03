import {
  randomBytes,
  randomUUID,
  createHash,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { pool } from "./db.js";
const scrypt = promisify(scryptCallback);
export const hash = (value) => createHash("sha256").update(value).digest("hex");
export const cookieName = "femboy_session";
export const cookieOptions = {
  httpOnly: true,
  secure: process.env.COOKIE_SECURE !== "false",
  sameSite: "lax",
  path: "/",
  maxAge: 30 * 86400000,
};
export const randomToken = () => randomBytes(32).toString("base64url");
export async function passwordHash(password) {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64);
  return `${salt}:${key.toString("hex")}`;
}
export async function passwordMatches(password, encoded) {
  const [salt, key] = (encoded || `${"0".repeat(32)}:${"0".repeat(128)}`).split(
    ":",
  );
  const derived = await scrypt(password, salt, 64);
  return timingSafeEqual(derived, Buffer.from(key, "hex"));
}
export async function readSession(token) {
  if (!token || token.length > 200) return null;
  return (
    (
      await pool.query(
        `SELECT s.token_hash,
    p.id AS profile_id, p.local_id, p.nickname, p.account_id, a.username, a.display_name, a.email, a.avatar_url
    FROM sessions s JOIN profiles p ON p.id=s.profile_id LEFT JOIN accounts a ON a.id=p.account_id
    WHERE s.token_hash=$1 AND s.expires_at>now()`,
        [hash(token)],
      )
    ).rows[0] || null
  );
}
export async function newGuest(client, nickname) {
  const id = randomUUID();
  const nick =
    typeof nickname === "string" && nickname.trim()
      ? nickname.trim().slice(0, 40)
      : `Soft_${randomBytes(3).toString("hex")}`;
  await client.query(
    "INSERT INTO profiles(id,local_id,nickname) VALUES($1::uuid,$1::text,$2)",
    [id, nick],
  );
  return id;
}
export async function issueSession(client, profileId, res) {
  const token = randomToken();
  await client.query(
    `INSERT INTO sessions(token_hash,profile_id,expires_at) VALUES($1,$2,now()+interval '30 days')`,
    [hash(token), profileId],
  );
  res.cookie(cookieName, token, cookieOptions);
  return token;
}
export function publicIdentity(s) {
  return {
    id: s.local_id,
    nickname: s.nickname,
    autenticado: !!s.account_id,
    nombre: s.display_name || s.username || "",
    correo: s.email || "",
    foto: s.avatar_url,
    proveedor: s.account_id ? "local" : null,
  };
}

import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import pg from "pg";
import { io } from "socket.io-client";

// Requires a running disposable/local deployment; cleans up only its own records.
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3013";
const origin = process.env.APP_ORIGIN || "https://femboy.purprum.com";
const db = process.env.TEST_DB_HOST
  ? new pg.Pool({
      host: process.env.TEST_DB_HOST,
      user: "femboy",
      database: "femboy",
      password: process.env.POSTGRES_PASSWORD,
    })
  : null;
const profiles = new Set(),
  accounts = new Set(),
  sockets = [];
function browser() {
  return {
    cookie: "",
    async request(path, method = "GET", body, extra = {}) {
      const response = await fetch(`${base}/api${path}`, {
        method,
        headers: {
          "content-type": "application/json",
          origin,
          cookie: this.cookie,
          ...extra,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const cookie = response.headers.get("set-cookie");
      if (cookie) this.cookie = cookie.split(";")[0];
      const data = await response.json();
      if (data.usuario?.id) profiles.add(data.usuario.id);
      return { status: response.status, data, headers: response.headers };
    },
  };
}
function realtime(client, options = {}) {
  const socket = io(base, {
    autoConnect: false,
    reconnection: false,
    transports: ["websocket"],
    extraHeaders: { Origin: origin, Cookie: client.cookie },
    ...options,
  });
  sockets.push(socket);
  return socket;
}
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function event(socket, name, timeout = 10000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Timeout: ${name}`)),
      timeout,
    );
    socket.once(name, (...args) => {
      clearTimeout(timer);
      resolve(args);
    });
  });
}

test(
  "Migración local: sesiones, autorización, persistencia y batallas",
  { timeout: 80000 },
  async (t) => {
    const a = browser(),
      b = browser(),
      c = browser();
    const name = `test_${randomBytes(6).toString("hex")}`,
      password = randomBytes(20).toString("base64url");
    accounts.add(name);
    try {
      await t.test("sesiones privadas y acceso protegido", async () => {
        assert.equal((await a.request("/history")).status, 401);
        const created = await a.request("/session", "POST", {
          nickname: "Prueba A",
        });
        assert.equal(created.status, 200);
        assert.equal(created.data.usuario.autenticado, false);
        const cookie = created.headers.get("set-cookie");
        assert.match(cookie, /HttpOnly/);
        assert.match(cookie, /Secure/);
        assert.match(cookie, /SameSite=Lax/);
        assert.equal((await b.request("/session", "POST")).status, 200);
        assert.equal((await c.request("/session", "POST")).status, 200);
        assert.notEqual(a.cookie, b.cookie);
        assert.equal(
          (
            await a.request(
              "/profile",
              "PATCH",
              { nickname: "Intruso" },
              { origin: "https://otro.example" },
            )
          ).status,
          403,
        );
      });
      await t.test("historial aislado, validación y estadísticas", async () => {
        assert.equal(
          (
            await a.request("/history", "POST", {
              femPercentage: 101,
              mascPercentage: 0,
            })
          ).status,
          400,
        );
        assert.equal(
          (
            await a.request("/history", "POST", {
              femPercentage: 60,
              mascPercentage: 40,
              description: "Verificación",
            })
          ).status,
          201,
        );
        assert.equal((await a.request("/history")).data.length, 1);
        assert.equal((await b.request("/history")).data.length, 0);
        assert.equal((await a.request("/stats")).data.total_analisis, "1");
        assert.equal(
          (
            await b.request("/history", "DELETE", {
              user_local_id: (await a.request("/session", "POST")).data.usuario
                .id,
            })
          ).status,
          200,
        );
        assert.equal((await a.request("/history")).data.length, 1);
      });
      await t.test(
        "registro local, rotación de sesión, logout y login",
        async () => {
          const previous = a.cookie;
          const registered = await a.request("/auth/register", "POST", {
            username: name,
            password,
          });
          assert.equal(registered.status, 200);
          assert.equal(registered.data.usuario.autenticado, true);
          assert.notEqual(a.cookie, previous);
          assert.equal((await a.request("/history")).data.length, 1);
          const stale = browser();
          stale.cookie = previous;
          assert.equal((await stale.request("/history")).status, 401);
          await a.request("/auth/logout", "POST");
          assert.equal((await a.request("/history")).data.length, 0);
          assert.equal(
            (
              await a.request("/auth/login", "POST", {
                username: name,
                password: "incorrecta",
              })
            ).status,
            401,
          );
          assert.equal(
            (
              await a.request("/auth/login", "POST", {
                username: name,
                password,
              })
            ).status,
            200,
          );
          assert.equal((await a.request("/history")).data.length, 1);
          assert.equal(
            (
              await a.request("/profile", "PATCH", {
                nickname: "Apodo persistente",
              })
            ).status,
            200,
          );
          await a.request("/auth/logout", "POST");
          await a.request("/auth/login", "POST", { username: name, password });
          assert.equal(
            (await a.request("/session", "POST")).data.usuario.nickname,
            "Apodo persistente",
          );
        },
      );
      await t.test("rechaza WebSocket sin sesión", async () => {
        const socket = realtime(browser()),
          rejected = event(socket, "connect_error");
        socket.connect();
        assert.match((await rejected)[0].message, /Sesión/);
        socket.disconnect();
      });
      await t.test(
        "acepta polling del mismo origen sin cabecera Origin",
        async () => {
          const socket = realtime(c, {
            transports: ["polling"],
            upgrade: false,
            extraHeaders: { Cookie: c.cookie, "Sec-Fetch-Site": "same-origin" },
          });
          const connected = event(socket, "connect");
          socket.connect();
          await connected;
          socket.disconnect();
        },
      );
      await t.test(
        "empareja dos usuarios y protege la sala de un tercero",
        async () => {
          const sa = realtime(a),
            sb = realtime(b),
            sc = realtime(c);
          await Promise.all(
            [sa, sb, sc].map(async (socket) => {
              const connected = event(socket, "connect");
              socket.connect();
              await connected;
            }),
          );
          const ma = event(sa, "matched"),
            mb = event(sb, "matched");
          sa.emit("find_match");
          await delay(100);
          const duplicate = realtime(a);
          const duplicateConnected = event(duplicate, "connect");
          duplicate.connect();
          await duplicateConnected;
          const duplicateRejected = event(duplicate, "battle_error");
          duplicate.emit("find_match");
          assert.match((await duplicateRejected)[0], /otra pestaña/);
          duplicate.disconnect();
          sb.emit("find_match");
          const [m1, m2] = await Promise.all([ma, mb]);
          assert.equal(m1[0].battleId, m2[0].battleId);
          assert.notEqual(m1[0].host, m2[0].host);
          let leaked = false;
          sa.on("signal", () => {
            leaked = true;
          });
          sc.emit("signal", { type: "offer", sdp: "intruso" });
          await delay(150);
          assert.equal(leaked, false);
          const ready = event(sa, "peers_ready");
          sa.emit("ready");
          sb.emit("ready");
          await ready;
          const signal = event(sb, "signal");
          sa.emit("signal", { type: "offer", sdp: "oferta-de-prueba" });
          assert.equal((await signal)[0].sdp, "oferta-de-prueba");
          const start = event(sa, "battle_start");
          sa.emit("connected");
          sb.emit("connected");
          await start;
          const endA = event(sa, "battle_end", 50000),
            endB = event(sb, "battle_end", 50000);
          sa.emit("score", { fem: 70 });
          sb.emit("score", { fem: 30 });
          const results = await Promise.all([endA, endB]);
          assert.deepEqual(results[0][0], { myAvg: 70, oppAvg: 30 });
          assert.deepEqual(results[1][0], { myAvg: 30, oppAvg: 70 });
          // A completed match must free both users for another match.
          const againA = event(sa, "matched"),
            againB = event(sb, "matched");
          sa.emit("find_match");
          await delay(100);
          sb.emit("find_match");
          await Promise.all([againA, againB]);
          const left = event(sb, "opponent_left");
          sa.disconnect();
          await left;
          const replacement = realtime(b);
          const replacementConnected = event(replacement, "connect");
          replacement.connect();
          await replacementConnected;
          const replacementMatch = event(replacement, "matched"),
            thirdMatch = event(sc, "matched");
          sc.emit("find_match");
          await delay(100);
          replacement.emit("find_match");
          await Promise.all([replacementMatch, thirdMatch]);
          replacement.emit("cancel");
        },
      );
      await t.test("borrado del historial propio", async () => {
        assert.equal((await a.request("/history", "DELETE")).status, 200);
        assert.equal((await a.request("/history")).data.length, 0);
      });
    } finally {
      for (const socket of sockets) socket.disconnect();
      if (db) {
        await db.query("DELETE FROM profiles WHERE local_id=ANY($1::text[])", [
          [...profiles],
        ]);
        await db.query("DELETE FROM accounts WHERE username=ANY($1::text[])", [
          [...accounts],
        ]);
        await db.end();
      }
    }
  },
);

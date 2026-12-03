import { Server } from "socket.io";
import { randomUUID } from "node:crypto";
import { readSession, cookieName } from "./auth.js";

export function recordScore(match, playerId, fem, now = Date.now()) {
  if (
    !match?.timer ||
    match.finished ||
    now >= match.endsAt ||
    typeof fem !== "number" ||
    !Number.isFinite(fem) ||
    fem < 0 ||
    fem > 100
  )
    return false;
  match.lastScore ||= new Map();
  if (now - (match.lastScore.get(playerId) || 0) < 200) return false;
  match.lastScore.set(playerId, now);
  match.scores.get(playerId).push(fem);
  return true;
}

export function attachBattles(server, origin) {
  const io = new Server(server, {
    maxHttpBufferSize: 65536,
    allowRequest: (req, done) => {
      // Same-origin polling GETs may omit Origin; WebSocket handshakes include it.
      const allowed = req.headers.origin
        ? req.headers.origin === origin
        : req.headers["sec-fetch-site"] === "same-origin";
      done(null, allowed);
    },
  });
  const waiting = new Map(),
    participants = new Map(),
    matches = new Map();
  io.use(async (socket, next) => {
    try {
      const cookie = (socket.request.headers.cookie || "")
        .split(";")
        .map((s) => s.trim())
        .find((s) => s.startsWith(`${cookieName}=`))
        ?.slice(cookieName.length + 1);
      const identity = await readSession(cookie);
      if (!identity) return next(new Error("Sesión expirada"));
      socket.data.identity = identity;
      next();
    } catch {
      next(new Error("Sesión no disponible"));
    }
  });
  function leave(socket) {
    waiting.delete(socket.id);
    const id = socket.data.matchId,
      match = matches.get(id);
    if (match) {
      clearInterval(match.timer);
      clearTimeout(match.timeout);
      for (const player of match.players) {
        if (participants.get(player.data.identity.profile_id) === player.id)
          participants.delete(player.data.identity.profile_id);
        player.data.matchId = null;
        if (player.id !== socket.id) player.emit("opponent_left");
      }
      matches.delete(id);
    }
    if (participants.get(socket.data.identity.profile_id) === socket.id)
      participants.delete(socket.data.identity.profile_id);
    socket.data.matchId = null;
  }
  io.on("connection", (socket) => {
    let windowStart = Date.now(),
      count = 0;
    socket.use((packet, next) => {
      if (Date.now() - windowStart > 1000) {
        windowStart = Date.now();
        count = 0;
      }
      if (++count > 40) return next(new Error("Demasiados mensajes"));
      next();
    });
    socket.on("find_match", () => {
      if (socket.data.matchId || waiting.has(socket.id)) return;
      const profileId = socket.data.identity.profile_id;
      const previous = participants.get(profileId);
      if (previous && previous !== socket.id) {
        socket.emit(
          "battle_error",
          "Ya estás buscando una batalla en otra pestaña.",
        );
        return;
      }
      participants.set(profileId, socket.id);
      const other = [...waiting.values()].find(
        (s) => s.connected && s.data.identity.profile_id !== profileId,
      );
      if (!other) {
        waiting.set(socket.id, socket);
        return;
      }
      waiting.delete(other.id);
      const id = randomUUID();
      const match = {
        id,
        players: [other, socket],
        ready: new Set(),
        scores: new Map([
          [other.id, []],
          [socket.id, []],
        ]),
        timer: null,
      };
      matches.set(id, match);
      match.timeout = setTimeout(() => {
        other.emit(
          "battle_error",
          "La conexión con la cámara tardó demasiado.",
        );
        socket.emit(
          "battle_error",
          "La conexión con la cámara tardó demasiado.",
        );
        leave(other);
      }, 60000);
      for (const [index, player] of match.players.entries()) {
        player.data.matchId = id;
        const opponent = match.players[1 - index].data.identity;
        player.emit("matched", {
          battleId: id,
          host: index === 0,
          opponent: { localId: opponent.local_id, nickname: opponent.nickname },
        });
      }
    });
    socket.on("cancel", () => leave(socket));
    socket.on("ready", () => {
      const match = matches.get(socket.data.matchId);
      if (!match || match.ready.has(socket.id)) return;
      match.ready.add(socket.id);
      if (match.ready.size === 2)
        for (const player of match.players) player.emit("peers_ready");
    });
    socket.on("signal", (payload) => {
      const match = matches.get(socket.data.matchId);
      if (
        !match ||
        !payload ||
        !["offer", "answer", "ice"].includes(payload.type)
      )
        return;
      const target = match.players.find((p) => p.id !== socket.id);
      target?.emit("signal", payload);
    });
    socket.on("connected", () => {
      const match = matches.get(socket.data.matchId);
      if (!match || match.timer) return;
      match.connected ||= new Set();
      match.connected.add(socket.id);
      if (match.connected.size !== 2) return;
      clearTimeout(match.timeout);
      match.endsAt = Date.now() + 45000;
      for (const player of match.players)
        player.emit("battle_start", { duration: 45 });
      match.timer = setInterval(() => {
        const remaining = Math.max(
          0,
          Math.ceil((match.endsAt - Date.now()) / 1000),
        );
        for (const player of match.players) player.emit("timer", { remaining });
        if (remaining > 0) return;
        clearInterval(match.timer);
        match.finished = true;
        const averages = match.players.map((p) => {
          const scores = match.scores.get(p.id);
          return Math.round(
            scores.reduce((a, b) => a + b, 0) / Math.max(scores.length, 1),
          );
        });
        match.players.forEach((p, index) =>
          p.emit("battle_end", {
            myAvg: averages[index],
            oppAvg: averages[1 - index],
          }),
        );
        // Scores have been delivered; free all matchmaking state without a leave event.
        for (const player of match.players) {
          player.data.matchId = null;
          participants.delete(player.data.identity.profile_id);
        }
        matches.delete(match.id);
      }, 1000);
    });
    socket.on("score", (payload) => {
      const match = matches.get(socket.data.matchId);
      const fem = payload?.fem;
      if (!recordScore(match, socket.id, fem)) return;
      match.players.find((p) => p.id !== socket.id)?.emit("score", { fem });
    });
    socket.on("disconnect", () => leave(socket));
  });
  return io;
}

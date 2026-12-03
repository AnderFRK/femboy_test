import { useState, useRef, useCallback, useEffect } from "react";
import { io } from "socket.io-client";
import { api, ensureSession } from "../api";
const BATTLE_DURATION = 45;
const initial = {
  phase: "idle",
  opponent: null,
  timer: BATTLE_DURATION,
  myFem: 0,
  oppFem: 0,
  myAvgFem: 0,
  oppAvgFem: 0,
  remoteStream: null,
  winner: null,
  isHost: false,
  connectionError: null,
};
export default function useBattle({ videoRef, startContinuousAnalysis }) {
  const [state, setState] = useState(initial);
  const r = useRef({ generation: 0 });
  const patch = useCallback(
    (value) => setState((prev) => ({ ...prev, ...value })),
    [],
  );
  const stop = useCallback(() => {
    const s = r.current;
    s.generation++;
    s.cleanupAnalysis?.();
    s.stream?.getTracks().forEach((t) => t.stop());
    s.pc?.close();
    s.socket?.disconnect();
    r.current = { generation: s.generation };
  }, []);
  const cleanup = useCallback(() => {
    stop();
    setState(initial);
  }, [stop]);
  useEffect(() => () => stop(), [stop]);
  const findMatch = useCallback(async () => {
    stop();
    patch({ ...initial, phase: "searching" });
    const s = r.current;
    const fail = (message) => {
      if (r.current !== s) return;
      stop();
      patch({ phase: "idle", connectionError: message });
    };
    try {
      await ensureSession();
      const iceServers = await api("/ice");
      if (r.current !== s) return;
      const socket = io({ autoConnect: false, reconnection: false });
      s.socket = socket;
      socket.on("connect", () => socket.emit("find_match"));
      socket.on("connect_error", () =>
        fail("No se pudo conectar al servidor de batallas."),
      );
      socket.on("disconnect", () => {
        if (r.current === s && !s.completed)
          fail("Se perdió la conexión con el servidor.");
      });
      socket.on("battle_error", fail);
      socket.on("opponent_left", () => {
        if (!s.completed) fail("El rival salió de la batalla.");
      });
      socket.on("matched", async ({ opponent, host }) => {
        patch({ phase: "connecting", opponent, isHost: host });
        s.host = host;
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
          if (r.current !== s) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          s.stream = stream;
          if (videoRef.current) videoRef.current.srcObject = stream;
          const pc = new RTCPeerConnection({ iceServers });
          s.pc = pc;
          s.ice = [];
          stream.getTracks().forEach((track) => pc.addTrack(track, stream));
          pc.ontrack = (event) => {
            if (event.streams[0]) patch({ remoteStream: event.streams[0] });
          };
          pc.onicecandidate = (event) => {
            if (event.candidate)
              socket.emit("signal", {
                type: "ice",
                candidate: event.candidate.toJSON(),
              });
          };
          pc.onconnectionstatechange = () => {
            if (pc.connectionState === "connected") socket.emit("connected");
            if (pc.connectionState === "failed")
              fail("No se pudo establecer el vídeo con el rival.");
          };
          socket.emit("ready");
        } catch {
          fail("No se pudo abrir la cámara. Revisa sus permisos.");
        }
      });
      socket.on("peers_ready", async () => {
        if (!s.host || !s.pc) return;
        try {
          await s.pc.setLocalDescription(await s.pc.createOffer());
          socket.emit("signal", {
            type: "offer",
            sdp: s.pc.localDescription.sdp,
          });
        } catch {
          fail("No se pudo iniciar el vídeo.");
        }
      });
      socket.on("signal", async (payload) => {
        const pc = s.pc;
        if (!pc) return;
        try {
          if (payload.type === "ice") {
            if (pc.remoteDescription)
              await pc.addIceCandidate(payload.candidate);
            else s.ice.push(payload.candidate);
          } else {
            await pc.setRemoteDescription({
              type: payload.type,
              sdp: payload.sdp,
            });
            for (const candidate of s.ice) await pc.addIceCandidate(candidate);
            s.ice = [];
            if (payload.type === "offer") {
              await pc.setLocalDescription(await pc.createAnswer());
              socket.emit("signal", {
                type: "answer",
                sdp: pc.localDescription.sdp,
              });
            }
          }
        } catch {
          fail("Se interrumpió la conexión de vídeo.");
        }
      });
      socket.on("battle_start", ({ duration }) => {
        if (r.current !== s) return;
        patch({ phase: "inProgress", timer: duration });
        s.cleanupAnalysis = startContinuousAnalysis((result) => {
          if (result.success && !s.completed) {
            patch({ myFem: result.fem });
            socket.emit("score", { fem: result.fem });
          }
        }, 500);
      });
      socket.on("score", ({ fem }) => patch({ oppFem: fem }));
      socket.on("timer", ({ remaining }) => patch({ timer: remaining }));
      socket.on("battle_end", ({ myAvg, oppAvg }) => {
        s.completed = true;
        s.cleanupAnalysis?.();
        s.stream?.getTracks().forEach((t) => t.stop());
        s.pc?.close();
        patch({
          phase: "completed",
          timer: 0,
          myAvgFem: myAvg,
          oppAvgFem: oppAvg,
          winner: myAvg > oppAvg ? "me" : myAvg < oppAvg ? "opponent" : "tie",
        });
      });
      socket.connect();
    } catch (error) {
      fail(error.message);
    }
  }, [stop, patch, videoRef, startContinuousAnalysis]);
  return {
    ...state,
    findMatch,
    cancelMatchmaking: cleanup,
    cleanup,
    BATTLE_DURATION,
  };
}

import { useState, useEffect, useCallback } from "react";
import { api, ensureSession, resetSession } from "../api";
const eventName = "femboy-identity";
function publish(data) {
  resetSession(data);
  localStorage.setItem("femboy_user_identity", JSON.stringify(data.usuario));
  window.dispatchEvent(new CustomEvent(eventName, { detail: data }));
  return data;
}
export default function useUserIdentity() {
  const [state, setState] = useState({
    usuario: { id: null, nickname: "Visitante", autenticado: false },
    listo: false,
    error: null,
  });
  useEffect(() => {
    let active = true;
    const update = (data) => {
      if (active) setState({ ...data, listo: true, error: null });
    };
    const listener = (event) => update(event.detail);
    window.addEventListener(eventName, listener);
    ensureSession()
      .then(update)
      .catch((error) => {
        if (active) setState((s) => ({ ...s, error: error.message }));
      });
    return () => {
      active = false;
      window.removeEventListener(eventName, listener);
    };
  }, []);
  const authenticate = useCallback(async (mode, credentials) => {
    await ensureSession();
    const data = await api(`/auth/${mode}`, {
      method: "POST",
      body: JSON.stringify(credentials),
    });
    publish(data);
  }, []);
  const cerrarSesion = useCallback(async () => {
    await ensureSession();
    publish(await api("/auth/logout", { method: "POST" }));
  }, []);
  const actualizarNickname = useCallback(async (nickname) => {
    await ensureSession();
    publish(
      await api("/profile", {
        method: "PATCH",
        body: JSON.stringify({ nickname }),
      }),
    );
  }, []);
  return {
    ...state,
    esAnonimo: !state.usuario.autenticado,
    authenticate,
    cerrarSesion,
    actualizarNickname,
  };
}

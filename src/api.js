let pendingSession;
export async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.error || "No se pudo completar la operación.");
  return data;
}
export function ensureSession() {
  if (!pendingSession) {
    let nickname;
    try {
      nickname = JSON.parse(
        localStorage.getItem("femboy_user_identity"),
      )?.nickname;
    } catch {
      /* No hay identidad anterior. */
    }
    pendingSession = api("/session", {
      method: "POST",
      body: JSON.stringify({ nickname }),
    }).catch((error) => {
      pendingSession = null;
      throw error;
    });
  }
  return pendingSession;
}
export function resetSession(data) {
  pendingSession = Promise.resolve(data);
}

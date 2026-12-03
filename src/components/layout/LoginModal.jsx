import { useState } from "react";
export default function LoginModal({ abierto, onCerrar, onAuthenticate }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!abierto) return null;
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onAuthenticate(mode, { username, password });
      setPassword("");
      onCerrar();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/30 backdrop-blur-sm"
      onClick={onCerrar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-title"
        className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6 w-full max-w-sm mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="login-title" className="text-lg font-bold mb-4">
          {mode === "login" ? "Iniciar sesión" : "Crear cuenta"}
        </h2>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <label className="text-sm font-semibold">
            Usuario
            <input
              required
              pattern="[a-zA-Z0-9_]{3,30}"
              minLength={3}
              maxLength={30}
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="block border rounded-lg p-2 w-full"
            />
          </label>
          <label className="text-sm font-semibold">
            Contraseña
            <input
              required
              type="password"
              minLength={mode === "register" ? 12 : 1}
              maxLength={128}
              autoComplete={
                mode === "register" ? "new-password" : "current-password"
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="block border rounded-lg p-2 w-full"
            />
          </label>
          {mode === "register" && (
            <p className="text-sm text-slate-500">
              Usa al menos 12 caracteres. Guarda tu contraseña para volver a
              entrar.
            </p>
          )}
          <button
            disabled={busy}
            className="rounded-xl bg-pink-500 text-white p-3 font-bold disabled:opacity-50"
          >
            {busy
              ? "Conectando…"
              : mode === "login"
                ? "Entrar"
                : "Crear cuenta"}
          </button>
        </form>
        <button
          onClick={() => {
            setMode(mode === "login" ? "register" : "login");
            setError("");
          }}
          className="mt-3 text-sm text-pink-600"
        >
          {mode === "login" ? "Crear una cuenta" : "Ya tengo una cuenta"}
        </button>
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {error}
          </p>
        )}
        <button
          onClick={onCerrar}
          className="mt-4 w-full text-sm text-slate-500"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

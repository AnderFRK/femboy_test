import { useState } from "react";
import {
  X,
  Edit2,
  Check,
  LogOut,
  Fingerprint,
  User,
  ShieldAlert,
  ShieldCheck,
  Settings,
} from "lucide-react";

export default function SettingsModal({
  abierto,
  onCerrar,
  usuario,
  esAnonimo,
  onCerrarSesion,
  onActualizarNickname,
  onAbrirLogin,
}) {
  const [editandoNick, setEditandoNick] = useState(false);
  const [nickInput, setNickInput] = useState(usuario.nickname);

  const [actionError, setActionError] = useState("");

  if (!abierto) return null;

  async function guardarNick() {
    setActionError("");
    try {
      if (nickInput.trim()) await onActualizarNickname(nickInput.trim());
      setEditandoNick(false);
    } catch (error) {
      setActionError(error.message);
    }
  }
  async function salir() {
    setActionError("");
    try {
      await onCerrarSesion();
    } catch (error) {
      setActionError(error.message);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onCerrar}
    >
      {/* MODAL CONTENEDOR con animacion de rebote suave */}
      <div
        className="bg-white rounded-3xl shadow-2xl border-2 border-[#f7c9f2]/50 p-6 sm:p-8 w-full max-w-sm mx-4 animate-in zoom-in-95 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-pink-500" />
            <h2 className="text-xl font-black text-slate-800 tracking-tight">
              Configuración
            </h2>
          </div>
          <button
            onClick={onCerrar}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-pink-500 transition-all"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* SECCIÓN DE CUENTA */}
        <section className="mb-6">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 pl-1">
            Detalles de Cuenta
          </h3>

          <div className="rounded-2xl bg-slate-50 border-2 border-slate-100 p-4 space-y-4 shadow-inner">
            {esAnonimo ? (
              <>
                {/* ESTADO ANÓNIMO */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-500">
                    <ShieldAlert className="h-4 w-4" />
                    <span className="text-sm font-medium">Estado</span>
                  </div>
                  <span className="text-xs font-bold text-amber-600 bg-amber-100 border border-amber-200 px-2.5 py-1 rounded-full shadow-sm">
                    Anónimo
                  </span>
                </div>

                {/* EDITAR NICKNAME */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-500">
                    <User className="h-4 w-4" />
                    <span className="text-sm font-medium">Apodo</span>
                  </div>

                  {editandoNick ? (
                    <div className="flex gap-1 animate-in slide-in-from-right-2">
                      <input
                        type="text"
                        value={nickInput}
                        maxLength={40}
                        onChange={(e) => setNickInput(e.target.value)}
                        className="w-28 rounded-lg border-2 border-pink-200 bg-white px-2 py-1 text-sm outline-none focus:border-pink-500 transition-colors shadow-sm"
                        autoFocus
                        onKeyDown={(e) => e.key === "Enter" && guardarNick()}
                      />
                      <button
                        onClick={guardarNick}
                        className="flex items-center justify-center rounded-lg bg-pink-500 p-1 text-white hover:bg-pink-600 shadow-sm transition-colors"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setNickInput(usuario.nickname);
                        setEditandoNick(true);
                      }}
                      className="group flex items-center gap-1.5 text-sm font-bold text-slate-700 hover:text-pink-500 transition-colors"
                    >
                      {usuario.nickname}
                      <Edit2 className="h-3 w-3 text-slate-400 group-hover:text-pink-500 transition-colors" />
                    </button>
                  )}
                </div>

                {/* BOTÓN INICIAR SESIÓN */}
                <button
                  onClick={() => {
                    onCerrar();
                    onAbrirLogin();
                  }}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:border-[#c2dafd] hover:bg-[#c2dafd]/10 hover:text-blue-600 transition-all shadow-sm group"
                >
                  Iniciar sesión / crear cuenta
                </button>
              </>
            ) : (
              <>
                {/* ESTADO AUTENTICADO */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-500">
                    <ShieldCheck className="h-4 w-4 text-green-500" />
                    <span className="text-sm font-medium">Estado</span>
                  </div>
                  <span className="text-xs font-bold text-green-700 bg-green-100 border border-green-200 px-2.5 py-1 rounded-full shadow-sm">
                    Autenticado
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-500">
                    <User className="h-4 w-4" />
                    <span className="text-sm font-medium">Nombre</span>
                  </div>
                  <span className="text-sm font-bold text-slate-700">
                    {usuario.nombre}
                  </span>
                </div>

                {/* BOTÓN CERRAR SESIÓN */}
                <button
                  onClick={salir}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-red-100 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-500 hover:bg-red-500 hover:text-white transition-colors shadow-sm"
                >
                  <LogOut className="h-4 w-4" />
                  Cerrar sesión
                </button>
              </>
            )}
          </div>
        </section>

        {actionError && (
          <p role="alert" className="mb-4 text-sm text-red-600">
            {actionError}
          </p>
        )}
        {/* SECCIÓN DEVICE ID */}
        <section>
          <div className="flex items-center gap-2 mb-2 pl-1">
            <Fingerprint className="h-4 w-4 text-slate-400" />
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              ID de dispositivo
            </h3>
          </div>

          <div className="rounded-xl bg-slate-100 border border-slate-200 p-3 relative group">
            <p className="text-xs font-mono text-slate-600 break-all select-all text-center">
              {usuario.id}
            </p>
          </div>
          <p className="text-[10px] text-slate-400 mt-2 text-center px-2">
            Este identificador es anónimo y se usa para guardar tu historial en
            el servidor.
          </p>
        </section>
      </div>
    </div>
  );
}

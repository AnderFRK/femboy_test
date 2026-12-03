export default function UserBanner({ esAnonimo, onAbrirLogin }) {
  if (!esAnonimo) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-xs">
      <div className="rounded-2xl border border-[#f7c9f2]/40 bg-white/80 backdrop-blur-lg p-4 shadow-lg">
        <p className="text-sm text-slate-700 leading-relaxed">
          ¿Quieres guardar tu historial de rasgos y estadísticas?
          <br />
          <span className="font-medium">Crea una cuenta o inicia sesión</span>
        </p>
        <button
          onClick={onAbrirLogin}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-white border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 hover:shadow-md transition-all active:scale-[0.97]"
        >
          Iniciar sesión
        </button>
      </div>
    </div>
  );
}

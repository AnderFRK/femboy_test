export default function UserBanner({ esAnonimo, onAbrirLogin }) {
  if (!esAnonimo) return null;

  return (
    <aside className="account-invitation" aria-label="Tu cuenta">
      <div>
        <p className="font-bold">¿Quieres guardar tu historial de rasgos y estadísticas?</p>
        <p className="mt-1 text-sm">Crea una cuenta o inicia sesión. También puedes seguir como invitado.</p>
      </div>
      <button onClick={onAbrirLogin} className="action-secondary">Iniciar sesión</button>
    </aside>
  );
}

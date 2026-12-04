import { Camera, ShieldCheck, Sparkles, Swords } from "lucide-react";

export default function WelcomeScreen({ onStart, onBattle }) {
  return (
    <section className="surface-card welcome-card" aria-labelledby="welcome-title">
      <div className="eyebrow"><Sparkles className="h-4 w-4" aria-hidden="true" /> IA local · Solo por diversión</div>
      <img src="/astolfo.png" alt="Astolfo, la mascota de Femboy Test" className="welcome-avatar" />
      <h1 id="welcome-title" className="welcome-title">Femboy<span className="brand-accent">Test</span></h1>
      <p className="welcome-intro">Un poco de IA.<br />Un rato de diversión.</p>
      <p className="welcome-description">Explora las proporciones de tu rostro con un test facial que se procesa en tu dispositivo. O reta a alguien en una batalla 1vs1.</p>
      <div className="welcome-actions">
        <button onClick={onStart} className="action-primary"><Camera className="h-5 w-5" aria-hidden="true" /> Empezar test</button>
        {onBattle && <button onClick={onBattle} className="action-secondary"><Swords className="h-5 w-5" aria-hidden="true" /> Batalla 1vs1</button>}
      </div>
      <div className="privacy-note">
        <ShieldCheck className="h-6 w-6 shrink-0" aria-hidden="true" />
        <p><strong>Tu foto se queda contigo.</strong> El test se analiza localmente, sin subir fotos. En las batallas sí compartes tu cámara con el otro participante.</p>
      </div>
      <p className="welcome-disclaimer">Un juego, no una etiqueta: el resultado no define tu género, tu identidad ni tu belleza.</p>
    </section>
  );
}

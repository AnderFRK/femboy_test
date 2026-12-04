import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="site-footer">
      <p>Hecho para experimentar y compartir con la comunidad.</p>
      <nav aria-label="Pie de página">
        <Link to="/acerca">Acerca del proyecto</Link>
        <Link to="/donar">Apoyar el proyecto</Link>
      </nav>
    </footer>
  );
}

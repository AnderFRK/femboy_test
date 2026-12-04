import { useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Settings, Menu, X, Home, Info, Heart, Swords } from "lucide-react";

const links = [
  { to: "/", label: "Inicio", icon: Home },
  { to: "/acerca", label: "Acerca de", icon: Info },
  { to: "/batalla", label: "Batalla", icon: Swords },
  { to: "/donar", label: "Donar", icon: Heart },
];

export default function Navbar({ onAbrirSettings }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuButton = useRef(null);
  const handleCloseMenu = () => setIsMenuOpen(false);

  function renderLinks() {
    return links.map(({ to, label, icon: Icon }) => (
      <NavLink key={to} to={to} end={to === "/"} onClick={handleCloseMenu}
        className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />{label}
      </NavLink>
    ));
  }

  return (
    <header className="site-header" onKeyDown={(event) => {
      if (event.key === "Escape" && isMenuOpen) {
        handleCloseMenu();
        menuButton.current?.focus();
      }
    }}>
      <div className="header-inner">
        <Link to="/" className="brand" onClick={handleCloseMenu} aria-label="Femboy Test, inicio">
          <img src="/astolfo.png" alt="" className="h-10 w-10 object-contain drop-shadow-sm" />
          <span>Femboy<span className="brand-accent">Test</span></span>
        </Link>
        <div className="header-controls">
          <nav className="desktop-nav" aria-label="Principal">{renderLinks()}</nav>
          <button onClick={onAbrirSettings} className="icon-button" aria-label="Configuración" title="Configuración">
            <Settings className="h-5 w-5" aria-hidden="true" />
          </button>
          <button ref={menuButton} onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="icon-button menu-toggle" aria-label={isMenuOpen ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={isMenuOpen} aria-controls="menu-movil">
            {isMenuOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
          </button>
        </div>
      </div>
      {isMenuOpen && <nav id="menu-movil" className="mobile-nav" aria-label="Móvil">{renderLinks()}</nav>}
    </header>
  );
}

import { useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Navbar from "./components/layout/Navbar";
import PageMetadata from "./components/layout/PageMetadata";
import SakuraRain from "./components/layout/SakuraRain";
import UserBanner from "./components/layout/UserBanner";
import Footer from "./components/layout/Footer";
import LoginModal from "./components/layout/LoginModal";
import SettingsModal from "./components/layout/SettingsModal";
import TestView from "./pages/TestView";
import About from "./pages/About";
import Battle from "./pages/Battle";
import Donate from "./pages/Donate";
import useUserIdentity from "./hooks/useUserIdentity";

export default function App() {
  const {
    usuario,
    esAnonimo,
    cerrarSesion,
    actualizarNickname,
    authenticate,
    error,
  } = useUserIdentity();

  const [loginAbierto, setLoginAbierto] = useState(false);
  const [settingsAbierto, setSettingsAbierto] = useState(false);

  return (
    <BrowserRouter>
      <PageMetadata />
      <div className="app-shell">
        <a className="skip-link" href="#contenido">Saltar al contenido</a>
        <div className="app-backdrop" aria-hidden="true"></div>
        <div className="relative z-10 flex flex-col min-h-screen">
          {error && (
            <p
              role="alert"
              className="fixed top-0 inset-x-0 z-[200] bg-red-50 text-red-700 p-3 text-center"
            >
              {error}
            </p>
          )}
          <Navbar onAbrirSettings={() => setSettingsAbierto(true)} />
          <main id="contenido" tabIndex={-1} className="page-main">
            <div className="sakura-column" aria-hidden="true">
              <SakuraRain id="tsparticles-left" />
            </div>
            <div className="content-column">
              <Routes>
                <Route path="/" element={<TestView />} />
                <Route path="/acerca" element={<About />} />
                <Route path="/batalla" element={<div className="battle-page"><Battle /></div>} />
                <Route path="/donar" element={<Donate />} />
                <Route path="*" element={<section className="p-8 text-center"><p>404</p><h1 className="text-3xl font-bold">Página no encontrada</h1><p className="my-6">Esta página no existe. Puedes continuar desde el inicio.</p><a className="inline-block rounded-xl bg-purple-700 px-6 py-3 text-white focus-visible:outline focus-visible:outline-2" href="/">Volver al inicio</a></section>} />
              </Routes>
            </div>
            <div className="sakura-column" aria-hidden="true">
              <SakuraRain id="tsparticles-right" />
            </div>
          </main>
          <UserBanner
            esAnonimo={esAnonimo}
            onAbrirLogin={() => setLoginAbierto(true)}
          />
          <Footer />
          <LoginModal
            abierto={loginAbierto}
            onCerrar={() => setLoginAbierto(false)}
            onAuthenticate={authenticate}
          />
          <SettingsModal
            abierto={settingsAbierto}
            onCerrar={() => setSettingsAbierto(false)}
            usuario={usuario}
            esAnonimo={esAnonimo}
            onCerrarSesion={cerrarSesion}
            onActualizarNickname={actualizarNickname}
            onAbrirLogin={() => setLoginAbierto(true)}
          />
        </div>
      </div>
    </BrowserRouter>
  );
}

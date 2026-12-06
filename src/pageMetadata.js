// Shared by the HTML server and client navigation. No environment-specific URLs.
const pages = {
  "/": {
    title: "Femboy Test | Test facial con IA local",
    description: "Prueba el test facial de Femboy Test: análisis con IA en tu dispositivo, sin subir fotos. Una experiencia para divertirte, no una evaluación de tu identidad.",
  },
  "/acerca": {
    title: "Acerca del proyecto | Femboy Test",
    description: "Conoce al pequeño equipo detrás de Femboy Test, un proyecto creado para experimentar con IA local y compartir un rato con la comunidad.",
  },
  "/batalla": {
    title: "Batalla 1vs1 en vivo | Femboy Test",
    description: "Descubre las batallas 1vs1 de Femboy Test: comparte tu cámara con otro participante y juega durante 45 segundos con análisis facial en tiempo real.",
  },
  "/donar": {
    title: "Apoya el proyecto | Femboy Test",
    description: "Femboy Test es gratuito. Si disfrutas la experiencia, descubre cómo apoyar voluntariamente al proyecto con una donación a través de PayPal.",
  },
};

export const notFoundMetadata = {
  title: "Página no encontrada | Femboy Test",
  description: "Esta página no existe. Vuelve al inicio de Femboy Test para continuar.",
};

export function isPageRoute(pathname) {
  return Object.hasOwn(pages, pathname.toLowerCase().replace(/\/+$/, "") || "/");
}

export function getPageMetadata(pathname) {
  return pages[pathname.toLowerCase().replace(/\/+$/, "") || "/"] || notFoundMetadata;
}

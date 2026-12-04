import { test } from "node:test";
import assert from "node:assert/strict";

// HTTP acceptance checks: opt in only against an isolated deployment.
const base = process.env.TEST_METADATA_URL;
const pages = [
  ["/", "Femboy Test | Test facial con IA local", "Prueba el test facial de Femboy Test: análisis con IA en tu dispositivo, sin subir fotos. Una experiencia para divertirte, no una evaluación de tu identidad."],
  ["/acerca", "Acerca del proyecto | Femboy Test", "Conoce al pequeño equipo detrás de Femboy Test, un proyecto creado para experimentar con IA local y compartir un rato con la comunidad."],
  ["/batalla", "Batalla 1vs1 en vivo | Femboy Test", "Descubre las batallas 1vs1 de Femboy Test: comparte tu cámara con otro participante y juega durante 45 segundos con análisis facial en tiempo real."],
  ["/donar", "Apoya el proyecto | Femboy Test", "Femboy Test es gratuito. Si disfrutas la experiencia, descubre cómo apoyar voluntariamente al proyecto con una donación a través de PayPal."],
];

for (const [path, title, description] of pages) {
  test(`HTML servido incluye metadatos propios: ${path}`, { skip: !base }, async () => {
    const response = await fetch(new URL(path, base));
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /text\/html/);
    const html = await response.text();
    assert.ok(html.includes(`<title>${title}</title>`), `Título esperado: ${title}`);
    assert.ok(html.includes(`<meta name="description" content="${description}"`));
    assert.ok(html.includes(`<meta property="og:title" content="${title}"`));
    assert.ok(html.includes(`<meta property="og:description" content="${description}"`));
    assert.equal((html.match(/<title>/g) || []).length, 1);
    assert.equal((html.match(/name="description"/g) || []).length, 1);
    assert.doesNotMatch(html, /rel="canonical"|property="og:url"/);
    assert.match(html, /<script[^>]+src="\/assets\//);
  });
}

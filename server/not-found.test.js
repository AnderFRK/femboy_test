import { test } from "node:test";
import assert from "node:assert/strict";

const base = process.env.TEST_METADATA_URL;
for (const path of ["/no-existe", "/acerca/otra", "/%3Cscript%3E?foo=bar"]) {
  test(`ruta desconocida devuelve documento 404 útil y no indexable: ${path}`, { skip: !base }, async () => {
    for (const method of ["GET", "HEAD"]) {
      const response = await fetch(new URL(path, base), { method });
      assert.equal(response.status, 404);
      assert.match(response.headers.get("content-type"), /text\/html/);
      assert.equal(response.headers.get("x-robots-tag"), "noindex");
      if (method === "HEAD") { assert.equal(await response.text(), ""); continue; }
      const html = await response.text();
      assert.match(html, /<title>Página no encontrada \| Femboy Test<\/title>/);
      assert.match(html, /<h1[^>]*>Página no encontrada<\/h1>/);
      assert.match(html, /href="\/"[^>]*>Volver al inicio<\/a>/);
      assert.match(html, /name="robots" content="noindex"/);
      assert.doesNotMatch(html, /foo=bar|%3Cscript%3E/);
    }
  });
}
for (const path of ["/assets/no-existe.js", "/models/no-existe", "/no-existe.png", "/api/no-existe"]) {
  test(`recurso inexistente no recibe shell SPA: ${path}`, { skip: !base }, async () => {
    const response = await fetch(new URL(path, base));
    assert.equal(response.status, 404);
    assert.doesNotMatch(await response.text(), /id="root"|<script|<!doctype/i);
  });
}
for (const path of ["/", "/acerca", "/batalla", "/donar", "/acerca/", "/ACERCA"]) {
  test(`ruta real conserva 200 y es indexable: ${path}`, { skip: !base }, async () => {
    const response = await fetch(new URL(`${path}?ref=test`, base));
    assert.equal(response.status, 200);
    assert.notEqual(response.headers.get("x-robots-tag"), "noindex");
    const html = await response.text();
    assert.doesNotMatch(html, /Página no encontrada|name="robots" content="noindex"/);
  });
}

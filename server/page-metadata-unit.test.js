import { test } from "node:test";
import assert from "node:assert/strict";
import { getPageMetadata } from "../src/pageMetadata.js";

test("cada página tiene título y descripción distintos sin URLs de entorno", () => {
  const metadata = ["/", "/acerca", "/batalla", "/donar"].map(getPageMetadata);
  assert.equal(new Set(metadata.map(({ title }) => title)).size, 4);
  assert.equal(new Set(metadata.map(({ description }) => description)).size, 4);
  for (const { title, description } of metadata) {
    assert.match(title, /Femboy Test/);
    assert.ok(description.length > 80);
    assert.doesNotMatch(`${title} ${description}`, /https?:|purprum|[<>"&]/);
  }
});

test("las barras finales conservan los metadatos de su ruta", () => {
  for (const path of ["/", "/acerca", "/batalla", "/donar"]) {
    assert.deepEqual(getPageMetadata(`${path}/`), getPageMetadata(path));
  }
});

test("una ruta desconocida usa un fallback seguro sin reflejar entrada", () => {
  assert.deepEqual(getPageMetadata('/<script>"&'), getPageMetadata("/"));
});

// Optional browser acceptance test. Install Playwright separately; see docs/frontend-validation.md.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.TEST_BASE_URL;
assert.ok(base && new URL(base).hostname === "127.0.0.1", "Use an explicit isolated loopback URL");
const artifacts = process.env.ARTIFACT_DIR;
assert.ok(artifacts, "Set ARTIFACT_DIR to a disposable directory outside the worktree");
await mkdir(artifacts, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(base);
  await page.waitForSelector("main");
  const documentId = await page.evaluate(() => (window.__frontendDocumentId = Math.random()));
  const routes = [
    ["/acerca", "Acerca del proyecto | Femboy Test"],
    ["/donar", "Apoya el proyecto | Femboy Test"],
    ["/batalla", "Batalla 1vs1 en vivo | Femboy Test"],
    ["/", "Femboy Test | Test facial con IA local"],
  ];
  for (const [path, title] of routes) {
    await page.locator(`nav[aria-label="Principal"] a[href="${path}"]`).click();
    await page.waitForFunction((expected) => document.title === expected, title);
    assert.equal(await page.evaluate(() => window.__frontendDocumentId), documentId, "Navigation stays client-side");
    const served = await (await page.request.get(new URL(path, base).href)).text();
    const description = served.match(/name="description" content="([^"]+)"/)[1];
    assert.equal(await page.locator('meta[name="description"]').getAttribute("content"), description);
    assert.equal(await page.locator('meta[property="og:title"]').getAttribute("content"), title);
    assert.equal(await page.locator('meta[property="og:description"]').getAttribute("content"), description);
    await page.screenshot({ path: `${artifacts}/desktop-${path.slice(1) || "inicio"}.png`, fullPage: true });
  }
  await page.goBack();
  await page.waitForFunction(() => document.title === "Batalla 1vs1 en vivo | Femboy Test");
  await page.goForward();
  await page.waitForFunction(() => document.title === "Femboy Test | Test facial con IA local");
  for (const width of [320, 375, 768]) {
    await page.setViewportSize({ width, height: 812 });
    for (const path of ["/", "/acerca", "/batalla", "/donar"]) {
      await page.goto(new URL(path, base).href);
      await page.waitForSelector("main");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No horizontal overflow: ${width} ${path}`);
      const banner = page.getByText("¿Quieres guardar tu historial de rasgos y estadísticas?");
      const card = page.locator("main");
      const [bannerBox, cardBox] = await Promise.all([banner.boundingBox(), card.boundingBox()]);
      if (bannerBox) assert.ok(bannerBox.y >= cardBox.y + cardBox.height, "Login invitation never covers content");
      if (path === "/batalla") {
        const battleIcon = page.getByRole("button", { name: "Buscar Oponente" }).locator("svg");
        await battleIcon.waitFor();
        assert.ok((await battleIcon.boundingBox()).width >= 20, "Battle action icon remains legible on narrow screens");
      }
      await page.screenshot({ path: `${artifacts}/${width}-${path.slice(1) || "inicio"}.png`, fullPage: true });
    }
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(base);
  const menu = page.getByRole("button", { name: "Abrir menú" });
  await menu.click();
  assert.equal(await page.getByRole("button", { name: "Cerrar menú" }).getAttribute("aria-expanded"), "true");
  await page.locator('nav[aria-label="Móvil"] a[href="/acerca"]').click();
  await page.waitForURL("**/acerca");
  assert.equal(await page.getByRole("button", { name: "Abrir menú" }).getAttribute("aria-expanded"), "false");
  await page.getByRole("button", { name: "Abrir menú" }).click();
  await page.keyboard.press("Escape");
  assert.equal(await page.getByRole("button", { name: "Abrir menú" }).getAttribute("aria-expanded"), "false");
  assert.equal(await page.locator('a[aria-current="page"]').count(), 1);
  assert.equal(await page.locator('a[href="/privacidad"], a[href="/terminos"]').count(), 0, "No dead legal links");
  assert.equal(await page.locator('[id^="tsparticles-"] canvas').count(), 0, "Reduced motion disables decorative particles");
  assert.deepEqual(errors, [], "No uncaught browser errors");
  console.log(JSON.stringify({ result: "PASS", routes: routes.length, responsiveWidths: [320, 375, 768], screenshots: artifacts, errors }, null, 2));
} finally {
  await browser.close();
}

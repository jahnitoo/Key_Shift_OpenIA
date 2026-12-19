// Exerce les prises de basse CC0 dans le vrai worklet et le worker, avec un flux Web Audio local.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const OUT = path.join(__dirname, "out");

function bass(name) {
  const b = fs.readFileSync(path.join(__dirname, "../fixtures/bass", name + ".wav"));
  const off = b.indexOf("data") + 8;
  const rate = b.readUInt32LE(24);
  // fakeMic joue les sons à 22 050 Hz.
  return Array.from({ length: Math.floor((22050 * (b.length - off)) / (2 * rate)) - 1 }, (_, i) => {
    const at = (i * rate) / 22050;
    const pos = off + 2 * Math.floor(at);
    const t = at % 1;
    return ((1 - t) * b.readInt16LE(pos) + t * b.readInt16LE(pos + 2)) / 32768;
  });
}

async function run() {
  fs.mkdirSync(OUT, { recursive: true });
  const { preview } = await import("vite");
  const server = await preview({ preview: { host: "127.0.0.1", port: 4177, strictPort: true } });
  let browser, page;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM || (fs.existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
    });
    page = await browser.newPage({
      viewport: { width: 412, height: 780 },
      isMobile: true,
      hasTouch: true,
      ignoreHTTPSErrors: true,
    });
    page.setDefaultTimeout(6500);
    page.on("dialog", (d) => d.accept());
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript({ path: path.join(__dirname, "fakeMic.js") });
    const button = (name) => page.getByRole("button", { name, exact: typeof name === "string" });
    const tap = (name) => button(name).tap();
    const shot = (name) => page.screenshot({ path: path.join(OUT, name + ".png"), fullPage: true });
    const proposal = page.getByTestId("proposal");
    const rows = async (expected) => assert.deepEqual(await page.getByTestId("original").allTextContents(), expected);
    const play = async (name, expected = name) => {
      await page.evaluate((n) => window.__strum(n), name);
      await proposal.waitFor();
      assert.equal(await proposal.innerText(), expected);
    };
    await page.goto(server.resolvedUrls.local[0]);
    const samples = { E1: bass("E1"), A1: bass("A1"), D2: bass("D2"), B1: bass("B1") };
    await page.evaluate((bank) => (window.__chords = bank), samples);
    assert.equal(await button("Guitare").getAttribute("aria-pressed"), "true");
    await tap("Activer le micro");
    await page.getByText("Micro actif").waitFor();
    await tap("Basse");
    await page.waitForTimeout(300);
    await play("E1");
    assert.equal(await page.locator(".choices button").count(), 1);
    await rows([]);
    await shot("basse-proposition");
    await tap("Valider E1");
    await page.waitForTimeout(1250);
    await rows(["E1"]);
    assert.equal(await proposal.count(), 0);
    await play("A1");
    await page.waitForTimeout(1250);
    await page.evaluate(() => window.__strum("D2"));
    await page.waitForTimeout(1400);
    assert.equal(await proposal.innerText(), "A1");
    await tap("Couper le micro");
    await tap("Valider A1");
    await rows(["E1", "A1"]);
    await tap("Saisie manuelle");
    await tap("B");
    await tap("0");
    assert.equal(await page.locator(".quality-grid").count(), 0);
    await page.waitForTimeout(200);
    await shot("basse-saisie");
    await tap("Valider B0");
    await tap("Un demi-ton plus aigu");
    await rows(["E1", "A1", "B0"]);
    assert.deepEqual(await page.getByTestId("transposed").allTextContents(), ["F1", "Bb1", "C1"]);
    assert.equal(await page.getByTestId("degrees").innerText(), "I – IV – V");
    await tap("Copier");
    assert.equal(await page.getByLabel("Texte à copier").inputValue(), "F1 Bb1 C1");
    await tap("Fermer");
    await tap("Vue complète");
    assert.deepEqual(await page.locator(".overview-grid span").allTextContents(), ["F1", "Bb1", "C1"]);
    await tap("Fermer");
    await page.reload();
    assert.equal(await button("Basse").getAttribute("aria-pressed"), "true");
    await rows(["E1", "A1", "B0"]);
    for (const [width, height] of [
      [320, 568],
      [360, 740],
      [412, 780],
      [780, 412],
      [1280, 768],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready);
      assert(await page.locator(".scope-toolbar").evaluate((el) => el.clientWidth >= el.scrollWidth));
      assert(await page.locator(".meter").evaluate((el) => el.clientWidth >= 20));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await shot("basse-" + width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await tap("Guitare");
    await tap(/^Note 3,/);
    await tap("1");
    await tap("Appliquer B1");
    await tap("Ajouter un accord");
    await tap("D");
    await tap("Mineur");
    await tap("Valider Dm");
    await rows(["E1", "A1", "B1", "Dm"]);
    await tap("Basse");
    await tap(/^Accord 4,/);
    await tap("Appliquer Dm");
    await tap("Réglages");
    await tap("Un demi-ton plus bas");
    await tap("Fermer");
    await page.evaluate((bank) => (window.__chords = bank), samples);
    await tap("Activer le micro");
    await page.getByText("Micro actif").waitFor();
    await page.waitForTimeout(300);
    await play("B1", "C2");
    await tap("Corriger");
    await tap("G");
    await tap("Valider G2");
    await rows(["E1", "A1", "B1", "Dm", "G2"]);
    await tap("Guitare");
    assert.equal(await page.evaluate(() => window.__track.readyState), "live");
    await tap("Couper le micro");
    await tap("Réglages");
    assert.equal(await button("Standard").getAttribute("aria-pressed"), "true");
    await tap("Fermer");
    await tap("Basse");
    await tap("Réglages");
    assert.equal(await button("Un demi-ton plus bas").getAttribute("aria-pressed"), "true");
    await tap("Fermer");
    await tap("Enregistrer");
    await page.getByLabel("Nom de la session").fill("Basse et guitare");
    await page.getByRole("dialog").getByRole("button", { name: "Enregistrer", exact: true }).tap();
    await tap("Vider");
    await rows([]);
    await tap("Mes sessions");
    await tap(/^Basse et guitare/);
    await rows(["E1", "A1", "B1", "Dm", "G2"]);
    assert.deepEqual(errors, []);
    console.log("Basse, changement en direct, validation, octave, degrés, copie, correction et grille mixte OK");
  } catch (e) {
    if (page) await page.screenshot({ path: path.join(OUT, "erreur-basse.png"), fullPage: true });
    throw e;
  } finally {
    await browser?.close();
    server.httpServer.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

// Exécute le vrai worklet et le worker de dist/. Seule l'entrée matérielle est remplacée.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const ROOT = path.resolve(__dirname, "../..");
const OUT = path.join(__dirname, "out");
const VOICINGS = {
  C: [48, 52, 55, 60, 64],
  Am: [45, 52, 57, 60, 64],
  F: [41, 48, 53, 57, 60, 65],
  G: [43, 47, 50, 55, 59, 67],
  D: [50, 57, 62, 66],
  Dm: [50, 57, 62, 65],
  D5: [50, 57, 62],
  E5: [40, 47],
  single: [55],
};
function readWav(file) {
  const b = fs.readFileSync(file);
  let o = 12;
  while (o < b.length - 8) {
    const id = b.toString("ascii", o, o + 4);
    const size = b.readUInt32LE(o + 4);
    if (id === "data") return Array.from({ length: size / 2 }, (_, i) => b.readInt16LE(o + 8 + i * 2) / 32768);
    o += 8 + size + (size & 1);
  }
  throw new Error(file);
}
function strum(midis) {
  const out = new Float32Array(Math.round(1.6 * 22050));
  midis.forEach((m, k) => {
    const s = readWav(path.join(ROOT, "tests/fixtures/notes", `m${m}.wav`));
    const at = Math.round(k * 0.012 * 22050);
    for (let i = 0; i + at < out.length && i < s.length; i++) out[i + at] += s[i] * 0.8;
  });
  const peak = out.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
  return Array.from(out, (v) => v / peak);
}
const CHORDS = Object.fromEntries(Object.entries(VOICINGS).map(([k, v]) => [k, strum(v)]));

async function run() {
  fs.mkdirSync(OUT, { recursive: true });
  const { preview } = await import("vite");
  const server = await preview({ preview: { host: "127.0.0.1", port: 4173, strictPort: true } });
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM || (fs.existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
    });
    const page = await browser.newPage({
      viewport: { width: 412, height: 780 },
      isMobile: true,
      hasTouch: true,
      ignoreHTTPSErrors: true,
    });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept());
    await page.addInitScript((chords) => {
      window.__chords = chords;
    }, CHORDS);
    await page.addInitScript({ path: path.join(__dirname, "fakeMic.js") });
    const shot = (name) => page.screenshot({ path: path.join(OUT, name + ".png"), fullPage: true });
    const button = (name) => page.getByRole("button", { name, exact: typeof name === "string" });
    const tap = async (name) => button(name).tap();
    const proposal = page.getByTestId("proposal");
    const rows = async (orig, moved = orig) => {
      assert.deepEqual(await page.getByTestId("original").allTextContents(), orig);
      assert.deepEqual(await page.getByTestId("transposed").allTextContents(), moved);
    };
    const slider = page.getByRole("slider", { name: "Transposition en demi-tons" });
    const shift = async (n) => assert.equal(await slider.getAttribute("aria-valuenow"), String(n));
    const strum = (name) => page.evaluate((n) => window.__strum(n), name);
    const play = async (name) => {
      await page.waitForTimeout(620);
      await strum(name);
      await proposal.waitFor();
      assert.equal(await proposal.innerText(), name);
      console.log("Proposition", name, await page.locator(".reading span").innerText());
    };
    await page.goto(server.resolvedUrls.local[0]);
    await page.evaluate(() => document.fonts.ready);
    await shot("accueil");
    assert.equal(await page.getByTestId("degrees").count(), 0);
    assert.equal(await page.locator(".strings, .idle-note").count(), 0);
    await rows([]);
    await shift(0);
    const panel = page.locator(".progression");
    const y = (await panel.boundingBox()).y;
    assert(await button("Valider").isDisabled());
    const micPos = await button("Activer le micro").boundingBox();
    const validationPos = await button("Valider").boundingBox();
    await tap("Activer le micro");
    await page.getByText("Micro actif").waitFor();
    assert.deepEqual(await page.evaluate(() => window.__requested), {
      echoCancellation: false,
      autoGainControl: false,
      noiseSuppression: false,
    });
    await page.waitForTimeout(350);
    await strum("single");
    await page.getByText(/Accord incertain/).waitFor();
    await rows([]);
    await play("C");
    assert.equal((await panel.boundingBox()).y, y);
    await shot("proposition");
    await page.setViewportSize({ width: 320, height: 568 });
    assert(await page.locator(".readout").evaluate((el) => el.clientWidth >= el.scrollWidth));
    await page.setViewportSize({ width: 412, height: 780 });
    await strum("G");
    await page.waitForTimeout(1250);
    assert.equal(await proposal.innerText(), "C");
    await rows([]);
    assert.equal((await button("Couper le micro").boundingBox()).y, micPos.y);
    assert.deepEqual(await button("Valider C").boundingBox(), validationPos);
    await tap("Couper le micro");
    await rows([]);
    assert.equal(await proposal.innerText(), "C");
    await tap("Activer le micro");
    await page.getByText("Micro actif").waitFor();
    assert.equal(await proposal.innerText(), "C");
    await tap("Valider C");
    assert.equal(await page.evaluate(() => window.__track.readyState), "live");
    for (const n of ["Am", "F", "G"]) {
      await play(n);
      await tap("Valider " + n);
    }
    const original = ["C", "Am", "F", "G"];
    const moved = ["Bb", "Gm", "Eb", "F"];
    await rows(original);
    await play("D");
    await tap("Dm");
    assert.equal(await proposal.innerText(), "Dm");
    await tap("D5");
    assert.equal(await proposal.innerText(), "D5");
    await rows(original);
    await tap("Rejouer");
    for (const n of ["Dm", "D5", "E5"]) {
      await play(n);
      if (n !== "E5") await tap("Rejouer");
    }
    await tap("Corriger");
    await tap("Fermer");
    await rows(original);
    await tap("Couper le micro");
    await rows(original);
    await tap("Valider E5");
    await rows([...original, "E5"]);
    assert.equal(await page.evaluate(() => window.__track.readyState), "ended");
    assert(await button("Activer le micro").isVisible());
    await tap(/^Accord 5,/);
    await tap("Supprimer");
    await rows(original);
    await tap("Un demi-ton plus grave");
    await tap("Un demi-ton plus grave");
    await shift(-2);
    await rows(original, moved);
    assert.equal(await page.getByTestId("degrees").innerText(), "I – vi – IV – V");
    assert.equal(await page.locator(".key-label").innerText(), "≈ C maj. → Bb");
    await shot("comparaison");
    await tap("Enregistrer");
    await page.getByLabel("Nom de la session").fill("Refrain");
    await page.getByRole("dialog").getByRole("button", { name: "Enregistrer" }).tap();
    await page.reload();
    await button("Mes sessions").waitFor();
    await rows(original, moved);
    await tap("Mes sessions");
    await tap("Nouvelle session");
    await rows([]);
    await tap("Mes sessions");
    await tap(/^Refrain/);
    await rows(original, moved);
    console.log("Validation, gel, comparaison, enregistrement et rechargement OK");

    await tap("Revenir à l’original");
    await slider.press("ArrowLeft");
    await shift(1);
    await slider.press("ArrowRight");
    await shift(0);
    const cdp = await page.context().newCDPSession(page);
    async function drag(dx, dy) {
      const b = await slider.boundingBox();
      const p = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      const send = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
      await send("touchStart", [p]);
      for (let j = 1; j <= 4; j++) await send("touchMove", [{ x: p.x + (dx * j) / 4, y: p.y + (dy * j) / 4 }]);
      await send("touchEnd", []);
    }
    const step = (await page.locator(".fader-track").boundingBox()).width / 24;
    await drag(0, 55);
    await shift(0);
    await drag(-step * 3, 0);
    await shift(3);
    await drag(step * 5, 0);
    await shift(-2);
    await rows(original, moved);
    await slider.press("Home");
    await shift(12);
    assert(await button("Un demi-ton plus aigu").isDisabled());
    await slider.press("End");
    await shift(-12);
    assert(await button("Un demi-ton plus grave").isDisabled());
    await tap("Revenir à l’original");
    console.log("Gestes, clavier et limites du curseur OK");

    await tap(/^Accord 2,/);
    await tap("Déplacer à gauche");
    await tap("Power (5)");
    await tap("Appliquer A5");
    await rows(["A5", "C", "F", "G"]);
    await tap(/^Accord 4,/);
    await tap("Supprimer");
    await rows(["A5", "C", "F"]);
    await tap("Saisie manuelle");
    await tap("D");
    assert.deepEqual(await page.locator(".quality-grid button").allTextContents(), ["Majeur", "Mineur", "Power (5)"]);
    await tap("Mineur");
    await tap("Valider Dm");
    await rows(["A5", "C", "F", "Dm"]);
    await tap("Un demi-ton plus grave");
    assert.equal(await page.getByTestId("transposed").last().innerText(), "C#m");
    await tap("Enregistrer");
    await page.getByLabel("Nom de la session").fill("Pont");
    await tap("Enregistrer une copie");
    await tap("Mes sessions");
    await tap(/^Refrain/);
    await rows(original, moved);
    await tap("Mes sessions");
    await tap("Supprimer Pont");
    assert.equal(await button(/^Pont/).count(), 0);
    await page.goBack();
    await page.locator("dialog").waitFor({ state: "detached" });
    console.log("Édition, copie indépendante, suppression, retour Android simulé OK");

    await page.evaluate(() => {
      window.__fakeDeny = "NotAllowedError";
    });
    await tap("Activer le micro");
    await page.getByRole("alert").waitFor();
    await tap("Saisie manuelle");
    await tap("Valider C");
    await page.reload();
    await button("Mes sessions").waitFor();
    await rows([...original, "C"], [...moved, "Bb"]);
    await tap("Réglages");
    await tap("Un demi-ton plus bas");
    await tap("Fermer");
    await tap("Activer le micro");
    await page.getByText(/Micro actif/).waitFor();
    await page.waitForTimeout(350);
    await strum("C");
    await proposal.waitFor();
    assert.equal(await proposal.innerText(), "C#");
    await tap("Corriger");
    await tap("G");
    await tap("Power (5)");
    await tap("Valider G5");
    await rows([...original, "C", "G5"], [...moved, "Bb", "F5"]);
    assert.equal(await page.getByTestId("degrees").innerText(), "I – vi – IV – V – I – V⁵");
    await tap("Couper le micro");
    console.log("Refus micro, saisie de secours, brouillon, accordage Eb et correction OK");

    for (const [width, height] of [
      [320, 568],
      [360, 740],
      [390, 844],
      [412, 780],
      [780, 412],
      [768, 1024],
      [1280, 768],
      [1366, 900],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.scrollTo(0, 0));
      const layout = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > innerWidth,
        bottom: document.querySelector(".transpose").getBoundingClientRect().bottom,
        misaligned: [...document.querySelectorAll("button.pair")].some(
          (b) => b.children[0].getBoundingClientRect().left !== b.children[1].getBoundingClientRect().left,
        ),
        small: [...document.querySelectorAll("button")]
          .filter((b) => b.offsetWidth < 44 || b.offsetHeight < 44)
          .map((b) => b.outerHTML.slice(0, 70)),
      }));
      assert.equal(layout.overflow, false);
      assert(await page.getByTestId("degrees").evaluate((el) => el.clientWidth >= el.scrollWidth));
      assert.equal(layout.misaligned, false);
      assert.deepEqual(layout.small, []);
      if (height >= 740) assert(layout.bottom <= height, JSON.stringify(layout));
      await shot("ecran-" + width);
      await tap(/^Accord 6,/);
      assert(await page.locator("dialog").evaluate((d) => d.scrollWidth <= d.clientWidth));
      await tap("Fermer");
      console.log(width + " × " + height, "OK");
    }
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new Error("QuotaExceededError");
      };
    });
    await tap("Un demi-ton plus aigu");
    await page.getByText(/Stockage local indisponible/).waitFor();
    assert.deepEqual(errors, []);
    console.log("Stockage refusé, aucune erreur JS. OK");
  } catch (e) {
    const page = browser?.contexts()[0]?.pages()[0];
    if (page) await page.screenshot({ path: path.join(OUT, "echec.png"), fullPage: true });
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

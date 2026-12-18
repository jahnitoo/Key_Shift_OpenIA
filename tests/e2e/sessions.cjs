const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const OUT = path.join(__dirname, "out");
const KEY = "keyshift-openia.library.v2";
const OLD = "keyshift-openia.library.v1";

async function run() {
  fs.mkdirSync(OUT, { recursive: true });
  const { preview } = await import("vite");
  const server = await preview({ preview: { host: "127.0.0.1", port: 4175, strictPort: true } });
  let browser, page;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM || (fs.existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
    });
    page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      ignoreHTTPSErrors: true,
      permissions: ["clipboard-read", "clipboard-write"],
    });
    page.setDefaultTimeout(6000);
    let accept = true;
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => (accept ? d.accept() : d.dismiss()));
    const button = (name) => page.getByRole("button", { name, exact: typeof name === "string" });
    const tap = (name) => button(name).tap();
    const shot = (name) => page.screenshot({ path: path.join(OUT, name + ".png") });
    const rows = async (expected) => assert.deepEqual(await page.getByTestId("original").allTextContents(), expected);
    const original = ["C", "Am", "F", "G"];
    const chords = [
      { root: 0, quality: "" },
      { root: 9, quality: "m" },
      { root: 5, quality: "" },
      { root: 7, quality: "" },
    ];
    const draft = { id: "v1", name: "Démo", shift: -2, chords };
    const legacy = {
      draft,
      saved: [draft, { id: "v1-b", name: "Ancien pont", chords: [{ root: 2, quality: "maj7", bass: 6 }], shift: 2 }],
    };
    await page.goto(server.resolvedUrls.local[0]);
    await page.evaluate(([key, lib]) => localStorage.setItem(key, JSON.stringify(lib)), [OLD, legacy]);
    await page.reload();
    await button("Renommer Démo").waitFor();
    await rows(original);
    const degrees = page.getByTestId("degrees");
    const tonality = page.getByLabel("Tonalité d’origine");
    assert.equal(await degrees.innerText(), "I – vi – IV – V");
    await tap(/^Tonalité et degrés/);
    await shot("degres");
    assert.deepEqual(await page.locator(".degree-grid span").allTextContents(), ["Bb", "Gm", "Eb", "F"]);
    await tonality.selectOption("A mineur");
    await tap("Appliquer");
    await page.reload();
    assert.equal(await degrees.innerText(), "III – i – VI – VII");
    assert.equal(await page.locator(".key-label").innerText(), "A min. → G");
    await tap("Renommer Démo");
    await tap("Couplet");
    await tap("Renommer");
    await tap("Ajouter une section");
    await page.getByLabel("Nom de la section").fill("Refrain");
    await page.getByLabel("Accords de départ").selectOption("0");
    await tap("Créer la section");
    await rows(original);
    assert.equal(await degrees.innerText(), "I – vi – IV – V");
    await tap("Vider");
    await rows([]);
    assert.equal(await degrees.count(), 0);
    await tap("Couplet");
    assert.equal(await degrees.innerText(), "III – i – VI – VII");
    await tap(/^Tonalité et degrés/);
    await tonality.selectOption({ value: "" });
    await tap("Appliquer");
    assert.equal(await degrees.innerText(), "I – vi – IV – V");
    console.log("Degrés automatiques, correction par section et retour au mode automatique OK");
    await rows(original);
    await tap("Copier");
    await tap("Tout désélectionner");
    assert(await button("Copier la sélection").isDisabled());
    await tap("Couplet, accord 3, Eb");
    await tap("Couplet, accord 1, Bb");
    assert.equal(await page.getByLabel("Texte à copier").inputValue(), "Bb Eb");
    await tap("Copier la sélection");
    await page.getByText("Copié dans le presse-papiers.").waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "Bb Eb");
    await tap("Original");
    assert.equal(await page.getByLabel("Texte à copier").inputValue(), "C F");
    await page.getByLabel("Dupliquer dans").selectOption("1");
    await shot("selection");
    await tap("Dupliquer");
    await rows(["C", "F"]);
    await tap("Ajouter une section");
    await page.getByLabel("Nom de la section").fill("Pont");
    await page.getByLabel("Accords de départ").selectOption({ label: "Ancien pont · Ancien pont (1)" });
    await tap("Créer la section");
    await rows(["Dmaj7/F#"]);
    assert.deepEqual(await page.getByTestId("transposed").allTextContents(), ["Cmaj7/E"]);
    await tap("Couplet");
    await tap("Enregistrer");
    await page.getByLabel("Nom de la session").fill("Ma chanson");
    await tap("Enregistrer une copie");
    await page.reload();
    await button("Renommer Couplet").waitFor();
    await rows(original);
    await shot("session");
    assert.deepEqual(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), OLD), legacy);
    await tap("Copier");
    await tap("Session entière");
    await tap("Original");
    const text = "Couplet\nC Am F G\n\nRefrain\nC F\n\nPont\nDmaj7/F#";
    assert.equal(await page.getByLabel("Texte à copier").inputValue(), text);
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", { value: undefined });
      document.execCommand = () => false;
    });
    await tap("Copier la sélection");
    await page.getByText(/Copie automatique indisponible/).waitFor();
    assert.equal(
      await page.getByLabel("Texte à copier").evaluate((t) => t.selectionEnd - t.selectionStart),
      text.length,
    );
    await tap("Fermer");
    accept = false;
    await tap("Vider");
    await rows(original);
    accept = true;
    await tap("Vider");
    await rows([]);
    assert(await button("Vider").isDisabled());
    await tap("Refrain");
    await rows(["C", "F"]);
    await tap("Renommer Refrain");
    await tap("Supprimer cette section");
    await rows(["Dmaj7/F#"]);
    await tap("Mes sessions");
    await tap(/^Ma chanson/);
    await rows(original);
    console.log("Migration, sections, copie réelle et manuelle, duplication, annulation et vidage isolé OK");

    await page.evaluate(
      ([key, seq]) => {
        const lib = JSON.parse(localStorage.getItem(key));
        lib.draft.sections[0].chords = Array.from({ length: 96 }, (_, i) => seq[i % 4]);
        localStorage.setItem(key, JSON.stringify(lib));
      },
      [KEY, chords],
    );
    await page.reload();
    await button("Vue complète").waitFor();
    assert.equal(await page.getByTestId("original").count(), 96);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await tap(/^Tonalité et degrés/);
    assert.equal(await page.locator(".degree-grid strong").count(), 96);
    await tap("Fermer");
    assert(await page.locator(".comparison").evaluate((el) => el.scrollWidth === el.clientWidth));
    await tap("Vue complète");
    assert.equal(await page.locator(".overview-grid span").count(), 96);
    await tap("Session entière");
    assert.equal(await page.locator(".overview-grid span").count(), 99);
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [1280, 768],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const layout = await page.locator(".overview").evaluate((el) => {
        const last = el.querySelector("section:last-child .overview-grid span:last-child");
        return {
          overflow: el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth,
          bottom: last.getBoundingClientRect().bottom,
          font: parseFloat(getComputedStyle(el).fontSize),
        };
      });
      assert(!layout.overflow && layout.bottom <= height && layout.font > 9, JSON.stringify(layout));
      await shot("vue-" + width);
    }
    await tap("Section active");
    await tap("Original");
    assert.equal(await page.locator(".overview-grid span").first().innerText(), "C");
    await tap("Fermer");
    await rows(Array.from({ length: 96 }, (_, i) => original[i % 4]));
    assert.deepEqual(errors, []);
    console.log("Vue complète de 96 accords et de 99 accords sur trois sections OK");
  } catch (e) {
    if (page) await page.screenshot({ path: path.join(OUT, "erreur-session.png") });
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

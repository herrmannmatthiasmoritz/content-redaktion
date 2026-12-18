#!/usr/bin/env node
/*
 * Infografik rendern:  node tools/visual/render.js <spec.json> <ausgabe-ohne-endung> [--theme config/visual.json]
 *
 * 1. prüft die Spezifikation (visualPruefen) — Fehler → Exit 2, nichts wird geschrieben
 * 2. schreibt <ausgabe>.html
 * 3. macht mit Playwright/Chromium <ausgabe>.png — kein Browser → Exit 3, HTML bleibt
 *
 * Ausgabe auf stdout ist immer genau ein JSON-Objekt, damit der Lauf es lesen kann:
 *   {"ok":true,"html":"…","png":"…","breite":1080,"hoehe":1350}
 *   {"ok":false,"stufe":"pruefung","fehler":[…]}
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { visualHtml, visualPruefen } = require("./visual.js");

function ende(obj, code) {
  process.stdout.write(JSON.stringify(obj) + "\n");
  process.exit(code);
}

async function main() {
  const args = process.argv.slice(2);
  const ti = args.indexOf("--theme");
  let themePfad = path.join(__dirname, "..", "..", "config", "visual.json");
  if (ti >= 0) { themePfad = args[ti + 1]; args.splice(ti, 2); }
  const [specPfad, ausgabe] = args;
  if (!specPfad || !ausgabe) {
    ende({ ok: false, stufe: "aufruf", fehler: ["node render.js <spec.json> <ausgabe> [--theme <datei>]"] }, 1);
  }

  let spec, theme = {};
  try { spec = JSON.parse(fs.readFileSync(specPfad, "utf8")); }
  catch (e) { ende({ ok: false, stufe: "pruefung", fehler: ["spec.json nicht lesbar: " + e.message] }, 2); }
  try { theme = JSON.parse(fs.readFileSync(themePfad, "utf8")); } catch (e) { /* Standard-Theme */ }

  const p = visualPruefen(spec);
  if (!p.ok) ende({ ok: false, stufe: "pruefung", fehler: p.fehler }, 2);

  const html = visualHtml(spec, theme);
  const htmlPfad = ausgabe + ".html";
  const pngPfad = ausgabe + ".png";
  fs.mkdirSync(path.dirname(path.resolve(htmlPfad)), { recursive: true });
  fs.writeFileSync(htmlPfad, html);
  const breite = theme.breite || 1080, hoehe = theme.hoehe || 1350;

  let chromium;
  try { ({ chromium } = require("playwright")); }
  catch (e) { ende({ ok: false, stufe: "png", html: htmlPfad, fehler: ["playwright nicht installiert"] }, 3); }

  let browser;
  try {
    browser = await chromium.launch();
    const seite = await browser.newPage({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: 1 });
    // Kein Netz: die Seite ist vollständig, Modelltext darf nichts nachladen.
    await seite.route("**/*", r => r.request().url().startsWith("data:") ? r.continue() : r.abort());
    await seite.setContent(html, { waitUntil: "load" });
    await seite.evaluate(() => document.fonts.ready);
    // Überlauf erkennen: Text, der aus der Seite ragt, wäre im PNG abgeschnitten.
    const ueberlauf = await seite.evaluate(() => {
      const k = document.querySelector(".koerper").getBoundingClientRect();
      const raus = [...document.querySelectorAll(".koerper *")].some(e => {
        const r = e.getBoundingClientRect();
        return r.top < k.top - 1 || r.bottom > k.bottom + 1 || r.right > k.right + 1;
      });
      const fuss = document.querySelector(".fuss").getBoundingClientRect();
      return raus || fuss.bottom > window.innerHeight;
    });
    if (ueberlauf) {
      await browser.close();
      ende({ ok: false, stufe: "layout", html: htmlPfad, fehler: ["Inhalt passt nicht auf die Seite — Texte kürzen"] }, 2);
    }
    await seite.screenshot({ path: pngPfad, type: "png" });
    await browser.close();
  } catch (e) {
    if (browser) await browser.close().catch(() => {});
    ende({ ok: false, stufe: "png", html: htmlPfad, fehler: ["Chromium: " + e.message.split("\n")[0]] }, 3);
  }
  ende({ ok: true, html: htmlPfad, png: pngPfad, breite, hoehe }, 0);
}

main();

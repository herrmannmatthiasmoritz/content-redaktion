// node tools/visual/visual.test.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { visualHtml, visualPruefen, zahlenIn } = require("./visual.js");

let ok = 0;
function fall(name, fn) { fn(); ok++; console.log("ok  " + name); }
const fixture = n => JSON.parse(fs.readFileSync(
  path.join(__dirname, "..", "..", "tests", "fixtures", "visual", n + ".json"), "utf8"));
const kopie = o => JSON.parse(JSON.stringify(o));

fall("alle Beispiel-Spezifikationen sind gültig", () => {
  for (const n of ["kennzahl", "balken", "gegenueberstellung", "ablauf", "matrix"]) {
    const p = visualPruefen(fixture(n));
    assert.ok(p.ok, n + ": " + p.fehler.join("; "));
    assert.ok(visualHtml(fixture(n)).startsWith("<!DOCTYPE html>"));
  }
});

fall("Zahlen kanonisch: Tausender und Dezimaltrenner zählen nicht", () => {
  assert.deepStrictEqual(zahlenIn("1,400 und 1.400 und 1 400"), ["1400", "1400", "1400"]);
  assert.deepStrictEqual(zahlenIn("−93 %"), ["93"]);
});

fall("Zahl ohne Beleg wird abgelehnt (Regel 4)", () => {
  const s = fixture("kennzahl");
  s.daten.kontext = "Measured at 3 sites";
  const p = visualPruefen(s);
  assert.ok(!p.ok);
  assert.ok(p.fehler.some(f => f.includes("Zahl 3 in daten.kontext ohne Beleg")), p.fehler.join("; "));
});

fall("Zahl im Alt-Text braucht auch einen Beleg", () => {
  const s = fixture("ablauf");
  s.alt_text += " Accuracy drops by 12 percent.";
  assert.ok(visualPruefen(s).fehler.some(f => f.includes("Zahl 12 in alt_text")));
});

fall("Beleg ohne https-Quelle oder Fundstelle ist ungültig", () => {
  const s = fixture("kennzahl");
  s.belege[0].quelle = "Hersteller";
  s.belege[0].fundstelle = "";
  const f = visualPruefen(s).fehler.join("; ");
  assert.ok(f.includes("keine https-URL") && f.includes("fundstelle fehlt"), f);
});

fall("Platzhalter aus Formatvorgaben werden erkannt (Vorfall 23.11.)", () => {
  const s = fixture("matrix");
  s.daten.felder.oben_links = "<kurzer Text>";
  assert.ok(visualPruefen(s).fehler.some(f => f.includes("Platzhalter")));
});

fall("Balken: Beschriftung muss zur Balkenlänge passen", () => {
  const s = fixture("balken");
  s.daten.werte[0].anzeige = "83 %";
  assert.ok(visualPruefen(s).fehler.some(f => f.includes("passt nicht zu wert 38")));
});

fall("Balken: negative Werte und zu viele Balken", () => {
  const s = fixture("balken");
  s.daten.werte[1].wert = -4;
  s.daten.werte = s.daten.werte.concat(s.daten.werte).slice(0, 8);
  const f = visualPruefen(s).fehler.join("; ");
  assert.ok(f.includes("negativ") && f.includes("2 bis 7"), f);
});

fall("Balkenlänge proportional, Start bei 0", () => {
  const html = visualHtml(fixture("balken"));
  assert.ok(html.includes("width:100.00%"));          // 38 = Maximum
  assert.ok(html.includes(`width:${(5 / 38 * 100).toFixed(2)}%`));
});

fall("unbekannter Typ und fehlender Titel", () => {
  const f = visualPruefen({ typ: "torte", sprache: "en" }).fehler.join("; ");
  assert.ok(f.includes("typ unbekannt") && f.includes("titel fehlt"), f);
});

fall("Modelltext wird escaped, kein HTML aus der Spezifikation", () => {
  const s = fixture("gegenueberstellung");
  s.daten.zeilen[0].links = "<img src=x onerror=alert(1)>";
  const html = visualHtml(s);
  assert.ok(!html.includes("<img"));
  assert.ok(html.includes("&lt;img src=x onerror=alert(1)&gt;"));
});

fall("Theme: Fußzeile und Farben aus config/visual.json", () => {
  const html = visualHtml(fixture("kennzahl"), { fusszeile: "Name", farben: { akzent: "#123456" } });
  assert.ok(html.includes('class="marke">Name<') && html.includes("#123456"));
});

fall("Quellenzeile in Postsprache", () => {
  const s = fixture("kennzahl"); s.sprache = "de";
  assert.ok(visualHtml(s).includes("Quelle: "));
  assert.ok(visualHtml(fixture("kennzahl")).includes("Source: "));
});

console.log(`\n${ok} Fälle ok`);

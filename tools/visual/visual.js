/*
 * Infografik-Renderer — aus einer Visual-Spezifikation (JSON vom Subagenten „grafiker")
 * wird eine HTML-Seite in fester Größe (Standard 1080×1350, LinkedIn-Hochformat).
 * render.js macht daraus ein PNG.
 *
 * Grundsatz wie im ganzen Repo: Das Modell liefert Text und Werte, der Code zeichnet.
 * Balkenlängen, Achsen und Layout rechnet diese Datei; sie erfindet keine Zahl, die nicht
 * in der Spezifikation steht (keine Deltas, keine Prozente, keine Summen).
 *
 * Ohne Abhängigkeiten, damit die Datei unverändert ins Cockpit-Artefakt passt
 * (setzt dort globalThis.visualHtml und globalThis.visualPruefen).
 *
 * Nutzung:  visualPruefen(spec)            -> { ok, fehler: [..] }
 *           visualHtml(spec, theme)        -> String (vollständiges HTML-Dokument)
 */
(function (global) {
  "use strict";

  const TYPEN = ["kennzahl", "balken", "gegenueberstellung", "ablauf", "matrix"];
  const QUADRANTEN = ["oben_links", "oben_rechts", "unten_links", "unten_rechts"];

  const STANDARD_THEME = {
    breite: 1080,
    hoehe: 1350,
    schrift: "Inter, 'Helvetica Neue', Arial, sans-serif",
    farben: {
      hintergrund: "#F6F4EF", text: "#16181D", gedaempft: "#6A6E76", linie: "#D9D5CC",
      akzent: "#D9480F", balken: "#BDB8AD", flaeche: "#FFFFFF"
    },
    fusszeile: ""
  };

  // ---------- Prüfung (Regel 4 und 8 aus CLAUDE.md, im Code statt im Modell) ----------

  const GRENZEN = {
    kicker: 40, titel: 90, untertitel: 140, quelle: 160, alt_text: 600,
    label: 48, kurz: 120, schritt_titel: 40, schritt_text: 110, feld: 90
  };

  function istText(s) { return typeof s === "string" && s.trim().length > 0; }

  // Platzhalter aus Formatvorgaben (Vorfall 23.11.) und typische Füllwörter.
  function istPlatzhalter(s) {
    return /<[^>]*>|\u2026\s*$|^\.\.\.$|\bTODO\b|lorem ipsum|\bxx+\b/i.test(String(s));
  }

  // Zahl in kanonischer Form: nur Ziffern. "1,400" / "1.400" / "1400" -> "1400".
  // Großzügig gewollt: Ob die Zahl dieselbe Größe meint, prüft der Kritiker.
  function zahlenIn(text) {
    const treffer = String(text).match(/\d+(?:[.,\u202f\u00a0 ]\d+)*/g) || [];
    return treffer.map(z => z.replace(/\D/g, ""));
  }

  function anzeigeBalken(w, einheit) {
    if (istText(w.anzeige)) return w.anzeige.trim();
    return String(w.wert) + (istText(einheit) ? " " + einheit.trim() : "");
  }

  // Alle Texte, die im Bild oder im Alt-Text stehen, mit ihrem Pfad für Fehlermeldungen.
  function sichtbareTexte(spec) {
    const t = [];
    const add = (pfad, s) => { if (s !== undefined && s !== null && s !== "") t.push([pfad, String(s)]); };
    add("kicker", spec.kicker); add("titel", spec.titel); add("untertitel", spec.untertitel);
    add("alt_text", spec.alt_text);
    const d = spec.daten || {};
    switch (spec.typ) {
      case "kennzahl":
        add("daten.wert", d.wert); add("daten.beschreibung", d.beschreibung);
        add("daten.kontext", d.kontext); break;
      case "balken":
        add("daten.einheit", d.einheit);
        (d.werte || []).forEach((w, i) => {
          add(`daten.werte[${i}].label`, w.label);
          add(`daten.werte[${i}].anzeige`, anzeigeBalken(w, d.einheit));
        });
        break;
      case "gegenueberstellung":
        (d.spalten || []).forEach((s, i) => add(`daten.spalten[${i}]`, s));
        (d.zeilen || []).forEach((z, i) => {
          add(`daten.zeilen[${i}].label`, z.label); add(`daten.zeilen[${i}].links`, z.links);
          add(`daten.zeilen[${i}].rechts`, z.rechts);
        });
        add("daten.fazit", d.fazit); break;
      case "ablauf":
        (d.schritte || []).forEach((s, i) => {
          add(`daten.schritte[${i}].titel`, s.titel); add(`daten.schritte[${i}].text`, s.text);
        });
        break;
      case "matrix":
        if (d.x) { add("daten.x.links", d.x.links); add("daten.x.rechts", d.x.rechts); }
        if (d.y) { add("daten.y.unten", d.y.unten); add("daten.y.oben", d.y.oben); }
        QUADRANTEN.forEach(q => add(`daten.felder.${q}`, (d.felder || {})[q]));
        break;
    }
    return t;
  }

  function visualPruefen(spec) {
    const f = [];
    if (!spec || typeof spec !== "object") return { ok: false, fehler: ["Spezifikation fehlt"] };
    const d = spec.daten || {};
    const laenge = (pfad, s, max, pflicht) => {
      if (!istText(s)) { if (pflicht) f.push(`${pfad} fehlt`); return; }
      if (s.length > max) f.push(`${pfad} zu lang (${s.length} > ${max} Zeichen)`);
    };

    if (!TYPEN.includes(spec.typ)) f.push(`typ unbekannt: ${spec.typ} (erlaubt: ${TYPEN.join(", ")})`);
    if (!["en", "de"].includes(spec.sprache)) f.push("sprache muss en oder de sein");
    laenge("kicker", spec.kicker, GRENZEN.kicker, false);
    laenge("titel", spec.titel, GRENZEN.titel, true);
    laenge("untertitel", spec.untertitel, GRENZEN.untertitel, false);
    laenge("quelle", spec.quelle, GRENZEN.quelle, true);
    laenge("alt_text", spec.alt_text, GRENZEN.alt_text, true);
    if (istText(spec.alt_text) && spec.alt_text.length < 40) f.push("alt_text zu kurz (< 40 Zeichen)");

    switch (spec.typ) {
      case "kennzahl":
        laenge("daten.wert", d.wert, 12, true);
        laenge("daten.beschreibung", d.beschreibung, GRENZEN.kurz, true);
        laenge("daten.kontext", d.kontext, GRENZEN.kurz, false);
        break;
      case "balken": {
        const w = Array.isArray(d.werte) ? d.werte : [];
        if (w.length < 2 || w.length > 7) f.push("balken braucht 2 bis 7 werte");
        w.forEach((x, i) => {
          laenge(`daten.werte[${i}].label`, x.label, GRENZEN.label, true);
          if (typeof x.wert !== "number" || !isFinite(x.wert)) f.push(`daten.werte[${i}].wert ist keine Zahl`);
          else if (x.wert < 0) f.push(`daten.werte[${i}].wert negativ (Balken beginnen bei 0)`);
          if (istText(x.anzeige) && typeof x.wert === "number") {
            // Beschriftung und Balkenlänge müssen dieselbe Zahl zeigen.
            const kanon = String(x.wert).replace(/\D/g, "");
            if (!zahlenIn(x.anzeige).includes(kanon)) {
              f.push(`daten.werte[${i}].anzeige „${x.anzeige}" passt nicht zu wert ${x.wert}`);
            }
          }
        });
        if (w.length && w.every(x => x.wert === 0)) f.push("alle balken-werte sind 0");
        break;
      }
      case "gegenueberstellung": {
        const s = Array.isArray(d.spalten) ? d.spalten : [];
        if (s.length !== 2) f.push("gegenueberstellung braucht genau 2 spalten");
        s.forEach((x, i) => laenge(`daten.spalten[${i}]`, x, GRENZEN.label, true));
        const z = Array.isArray(d.zeilen) ? d.zeilen : [];
        if (z.length < 1 || z.length > 5) f.push("gegenueberstellung braucht 1 bis 5 zeilen");
        z.forEach((x, i) => {
          laenge(`daten.zeilen[${i}].label`, x.label, GRENZEN.label, false);
          laenge(`daten.zeilen[${i}].links`, x.links, GRENZEN.feld, true);
          laenge(`daten.zeilen[${i}].rechts`, x.rechts, GRENZEN.feld, true);
        });
        laenge("daten.fazit", d.fazit, GRENZEN.kurz, false);
        break;
      }
      case "ablauf": {
        const s = Array.isArray(d.schritte) ? d.schritte : [];
        if (s.length < 3 || s.length > 6) f.push("ablauf braucht 3 bis 6 schritte");
        s.forEach((x, i) => {
          laenge(`daten.schritte[${i}].titel`, x.titel, GRENZEN.schritt_titel, true);
          laenge(`daten.schritte[${i}].text`, x.text, GRENZEN.schritt_text, false);
        });
        if (d.hervorheben !== undefined && !(Number.isInteger(d.hervorheben) &&
            d.hervorheben >= 0 && d.hervorheben < s.length)) f.push("daten.hervorheben ungültig");
        break;
      }
      case "matrix":
        laenge("daten.x.links", (d.x || {}).links, GRENZEN.label, true);
        laenge("daten.x.rechts", (d.x || {}).rechts, GRENZEN.label, true);
        laenge("daten.y.unten", (d.y || {}).unten, GRENZEN.label, true);
        laenge("daten.y.oben", (d.y || {}).oben, GRENZEN.label, true);
        QUADRANTEN.forEach(q => laenge(`daten.felder.${q}`, (d.felder || {})[q], GRENZEN.feld, true));
        if (d.hervorheben !== undefined && !QUADRANTEN.includes(d.hervorheben)) f.push("daten.hervorheben ungültig");
        break;
    }

    // Platzhalter
    const texte = sichtbareTexte(spec).concat([["quelle", spec.quelle || ""]]);
    texte.forEach(([pfad, s]) => { if (istPlatzhalter(s)) f.push(`${pfad} enthält einen Platzhalter`); });

    // Belege: jede Zahl im Bild braucht einen Beleg mit Quelle und Fundstelle.
    const belege = Array.isArray(spec.belege) ? spec.belege : [];
    const erlaubt = new Set();
    belege.forEach((b, i) => {
      if (!istText(b.zahl)) f.push(`belege[${i}].zahl fehlt`);
      if (!istText(b.quelle) || !/^https:\/\/\S+$/.test(b.quelle.trim())) f.push(`belege[${i}].quelle ist keine https-URL`);
      if (!istText(b.fundstelle)) f.push(`belege[${i}].fundstelle fehlt`);
      zahlenIn(b.zahl || "").forEach(z => erlaubt.add(z));
    });
    sichtbareTexte(spec).forEach(([pfad, s]) => {
      zahlenIn(s).forEach(z => {
        if (!erlaubt.has(z)) f.push(`Zahl ${z} in ${pfad} ohne Beleg`);
      });
    });

    return { ok: f.length === 0, fehler: [...new Set(f)] };
  }

  // ---------- Darstellung ----------

  function esc(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function mischeTheme(theme) {
    const t = theme || {};
    return {
      breite: t.breite || STANDARD_THEME.breite,
      hoehe: t.hoehe || STANDARD_THEME.hoehe,
      schrift: t.schrift || STANDARD_THEME.schrift,
      farben: Object.assign({}, STANDARD_THEME.farben, t.farben || {}),
      fusszeile: typeof t.fusszeile === "string" ? t.fusszeile : ""
    };
  }

  function titelGroesse(titel) {
    const n = String(titel || "").length;
    if (n <= 40) return 76;
    if (n <= 65) return 64;
    return 54;
  }

  function koerperKennzahl(d) {
    const n = String(d.wert).length;
    const groesse = n <= 4 ? 300 : n <= 7 ? 220 : 160;
    return `<div class="kennzahl">
      <div class="kz-wert" style="font-size:${groesse}px">${esc(d.wert)}</div>
      <div class="kz-text">${esc(d.beschreibung)}</div>
      ${istText(d.kontext) ? `<div class="kz-kontext">${esc(d.kontext)}</div>` : ""}
    </div>`;
  }

  function koerperBalken(d) {
    const werte = d.werte || [];
    const max = Math.max.apply(null, werte.map(w => w.wert)) || 1;
    const hoch = werte.some(w => w.hervorheben);
    const zeilen = werte.map(w => {
      const breite = Math.max(0.5, (w.wert / max) * 100);
      // Ohne Hervorhebung sind alle Balken Akzentfarbe, mit Hervorhebung nur die markierten.
      const akzent = hoch ? !!w.hervorheben : true;
      const b = breite.toFixed(2);
      return `<div class="bk-zeile${akzent ? " an" : ""}">
        <div class="bk-label">${esc(w.label)}</div>
        <div class="bk-bahn">
          <div class="bk-balken" style="width:${b}%"></div>
          <div class="bk-wert" style="left:calc(${b}% + 20px)">${esc(anzeigeBalken(w, d.einheit))}</div>
        </div>
      </div>`;
    }).join("");
    return `<div class="balken n${werte.length}">${zeilen}</div>`;
  }

  function koerperGegenueber(d) {
    const s = d.spalten || ["", ""];
    const zeilen = (d.zeilen || []).map(z => `
      ${istText(z.label) ? `<div class="gg-label">${esc(z.label)}</div>` : ""}
      <div class="gg-paar"><div class="gg-zelle">${esc(z.links)}</div><div class="gg-zelle rechts">${esc(z.rechts)}</div></div>`
    ).join("");
    return `<div class="gegenueber">
      <div class="gg-paar kopf"><div class="gg-kopf">${esc(s[0])}</div><div class="gg-kopf rechts">${esc(s[1])}</div></div>
      ${zeilen}
      ${istText(d.fazit) ? `<div class="gg-fazit">${esc(d.fazit)}</div>` : ""}
    </div>`;
  }

  function koerperAblauf(d) {
    const s = d.schritte || [];
    const items = s.map((x, i) => `<div class="ab-schritt${d.hervorheben === i ? " an" : ""}">
        <div class="ab-nr">${i + 1}</div>
        <div class="ab-inhalt"><div class="ab-titel">${esc(x.titel)}</div>
        ${istText(x.text) ? `<div class="ab-text">${esc(x.text)}</div>` : ""}</div>
      </div>`).join("");
    return `<div class="ablauf n${s.length}">${items}</div>`;
  }

  function koerperMatrix(d) {
    const fe = d.felder || {};
    const q = k => `<div class="mx-feld${d.hervorheben === k ? " an" : ""}">${esc(fe[k])}</div>`;
    return `<div class="matrix">
      <div class="mx-y"><span>${esc((d.y || {}).unten)}</span><span class="pfeil">→</span><span>${esc((d.y || {}).oben)}</span></div>
      <div class="mx-gitter">${q("oben_links")}${q("oben_rechts")}${q("unten_links")}${q("unten_rechts")}</div>
      <div class="mx-x"><span>${esc((d.x || {}).links)}</span><span class="pfeil">→</span><span>${esc((d.x || {}).rechts)}</span></div>
    </div>`;
  }

  function css(t) {
    const c = t.farben;
    return `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${t.breite}px;height:${t.hoehe}px;background:${c.hintergrund};color:${c.text};
  font-family:${t.schrift};-webkit-font-smoothing:antialiased}
.seite{width:100%;height:100%;padding:88px 84px 64px;display:flex;flex-direction:column}
.kicker{font-size:26px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:${c.akzent};margin-bottom:22px}
.titel{font-weight:800;line-height:1.08;letter-spacing:-.02em}
.untertitel{font-size:32px;line-height:1.3;color:${c.gedaempft};margin-top:22px}
.kicker,.titel,.untertitel,.fuss{flex:none}
.koerper{flex:1;display:flex;flex-direction:column;justify-content:safe center;min-height:0;padding:40px 0}
.fuss{display:flex;justify-content:space-between;align-items:flex-end;gap:32px;border-top:2px solid ${c.linie};
  padding-top:24px;font-size:21px;line-height:1.35;color:${c.gedaempft}}
.fuss .marke{font-weight:700;color:${c.text};white-space:nowrap}
/* kennzahl */
.kennzahl{display:flex;flex-direction:column;gap:24px}
.kz-wert{font-feature-settings:"tnum" 1;font-weight:800;line-height:.9;letter-spacing:-.04em;color:${c.akzent}}
.kz-text{font-size:46px;font-weight:600;line-height:1.2}
.kz-kontext{font-size:30px;line-height:1.35;color:${c.gedaempft}}
/* balken */
.balken{display:flex;flex-direction:column;gap:34px}
.balken.n6,.balken.n7{gap:22px}
.bk-label{font-size:30px;font-weight:600;margin-bottom:10px}
.bk-bahn{position:relative;width:calc(100% - 230px);height:64px}
.balken.n6 .bk-bahn,.balken.n7 .bk-bahn{height:48px}
.bk-balken{height:100%;background:${c.balken};border-radius:4px}
.bk-zeile.an .bk-balken{background:${c.akzent}}
.bk-wert{position:absolute;top:50%;transform:translateY(-50%);font-size:36px;font-weight:800;white-space:nowrap;font-feature-settings:"tnum" 1}
/* gegenüberstellung */
.gegenueber{display:flex;flex-direction:column;gap:14px}
.gg-paar{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.gg-kopf{font-size:34px;font-weight:800;padding:0 4px 8px;border-bottom:6px solid ${c.balken}}
.gg-kopf.rechts{border-color:${c.akzent}}
.gg-label{font-size:22px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:${c.gedaempft};margin-top:18px}
.gg-zelle{background:${c.flaeche};border:2px solid ${c.linie};border-radius:10px;padding:22px 24px;font-size:30px;line-height:1.3}
.gg-fazit{margin-top:30px;font-size:34px;font-weight:700;line-height:1.3;border-left:8px solid ${c.akzent};padding-left:24px}
/* ablauf */
.ablauf{display:flex;flex-direction:column;position:relative}
.ab-schritt{display:flex;gap:30px;position:relative;padding-bottom:34px}
.ablauf.n6 .ab-schritt,.ablauf.n5 .ab-schritt{padding-bottom:22px}
.ab-schritt:not(:last-child)::before{content:"";position:absolute;left:35px;top:72px;bottom:0;width:4px;background:${c.linie}}
.ab-nr{flex:none;width:74px;height:74px;border-radius:50%;background:${c.flaeche};border:4px solid ${c.balken};
  display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:800;color:${c.gedaempft}}
.ab-schritt.an .ab-nr{background:${c.akzent};border-color:${c.akzent};color:#fff}
.ab-inhalt{padding-top:12px}
.ab-titel{font-size:38px;font-weight:800;line-height:1.15}
.ab-text{font-size:28px;line-height:1.35;color:${c.gedaempft};margin-top:6px}
/* matrix */
.matrix{display:grid;grid-template-columns:56px 1fr;grid-template-rows:1fr auto;gap:14px;height:100%}
.mx-y{writing-mode:vertical-rl;transform:rotate(180deg);display:flex;justify-content:space-between;align-items:center;
  font-size:24px;font-weight:700;color:${c.gedaempft};text-transform:uppercase;letter-spacing:.05em}
.mx-x{grid-column:2;display:flex;justify-content:space-between;font-size:24px;font-weight:700;color:${c.gedaempft};
  text-transform:uppercase;letter-spacing:.05em}
.pfeil{color:${c.balken}}
.mx-gitter{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:14px;min-height:560px}
.mx-feld{background:${c.flaeche};border:2px solid ${c.linie};border-radius:12px;padding:28px;font-size:31px;
  font-weight:600;line-height:1.3;display:flex;align-items:flex-end}
.mx-feld.an{background:${c.akzent};border-color:${c.akzent};color:#fff}
`;
  }

  function visualHtml(spec, theme) {
    const t = mischeTheme(theme);
    const d = spec.daten || {};
    const koerper = {
      kennzahl: koerperKennzahl, balken: koerperBalken, gegenueberstellung: koerperGegenueber,
      ablauf: koerperAblauf, matrix: koerperMatrix
    }[spec.typ];
    if (!koerper) throw new Error("typ unbekannt: " + spec.typ);
    const quelleLabel = spec.sprache === "de" ? "Quelle" : "Source";
    return `<!DOCTYPE html>
<html lang="${spec.sprache === "de" ? "de" : "en"}"><head><meta charset="utf-8">
<title>${esc(spec.titel)}</title><style>${css(t)}</style></head>
<body><div class="seite" role="img" aria-label="${esc(spec.alt_text)}">
  ${istText(spec.kicker) ? `<div class="kicker">${esc(spec.kicker)}</div>` : ""}
  <div class="titel" style="font-size:${titelGroesse(spec.titel)}px">${esc(spec.titel)}</div>
  ${istText(spec.untertitel) ? `<div class="untertitel">${esc(spec.untertitel)}</div>` : ""}
  <div class="koerper">${koerper(d)}</div>
  <div class="fuss"><div>${esc(quelleLabel)}: ${esc(spec.quelle)}</div>
  ${istText(t.fusszeile) ? `<div class="marke">${esc(t.fusszeile)}</div>` : ""}</div>
</div></body></html>`;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { visualHtml, visualPruefen, zahlenIn, TYPEN };
  } else {
    global.visualHtml = visualHtml;
    global.visualPruefen = visualPruefen;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);

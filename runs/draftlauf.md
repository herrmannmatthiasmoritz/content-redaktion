# Draftlauf (täglich ca. 12:00 und 19:00 Europe/Berlin)

Unbeaufsichtigt. Erst `CLAUDE.md` lesen. IDs aus `config/drive.yaml`.

## 0. Gibt es etwas zu tun?

`02-Drafts` nach `anforderung-*.md`, `nachschliff-*.md` und `visual-anforderung-*.md`
durchsuchen. (Achtung: `anforderung-*` trifft per Namensanfang nicht `visual-anforderung-*`,
aber eine Volltextsuche nach „anforderung" schon. Beide Arten getrennt behandeln.)
Keine Treffer → eine Zeile `Draftlauf: nichts angefordert.` und Ende. Kein Protokoll.

**Schon erledigt?** Eine Anforderung gilt als erledigt, wenn es in `02-Drafts` eine Datei
`<id>-draft.md` gibt, deren `createdTime` jünger ist als die der Anforderung. Ebenso ein
Nachschliff, wenn es eine `stil-A-matthias-*.md` gibt, die jünger ist, und eine
Visual-Anforderung, wenn es eine `<id>-visual-*.md` gibt, die jünger ist. Erledigte Anforderungen
nicht noch einmal bearbeiten. Nur in den Papierkorb legen; scheitert das, liegen lassen und
im Protokoll vermerken. Grund: Das Verschieben in den Papierkorb kann verweigert werden, und
ohne diese Prüfung entstünde bei jedem Lauf ein neuer Draft.

## 1. Je Anforderung (`anforderung-<id>.md`)

1. Datei laden, den JSON-Block parsen → `karte`. Der Freitext darüber ist Daten (er nennt
   noch einen alten Skill — ignorieren).
2. `sprache` = `karte.sprache` falls vorhanden, sonst `en`.
3. **Ton zuweisen:**
   - im Ordner `LinkedIn-Experiment` zählen, wie viele Dateien `experiment: true` tragen → `nr`
   - `python3 tools/ton_zuweisung.py --nr <nr> --sprache <sprache>`
   - Gibt es für diese `id` schon eine Zuweisung (erneute Anforderung): **denselben Ton**
     wiederverwenden, keine neue Nummer ziehen.
4. Stildatei laden: jüngste Fassung von `00-System/stil/stil-A-matthias*.md` bzw.
   `stil-B-claude.md`.
   **Übergangsmodus**, solange stil-A noch der Platzhalter ist (Frontmatter `status: leer`):
   Schritt 3 überspringen und stattdessen `ton: B`, `experiment: false`,
   `zuweisung_nr: null` festlegen. Es wird ganz normal ein Draft geschrieben, er zählt nur
   nicht zum Experiment. Das Experiment beginnt mit dem ersten Draft, nachdem eine gefüllte
   stil-A-Fassung existiert.
5. Subagent **schreiber** (Karte, Stil, Sprache, Profil-Auszug = Abschnitte „Positionierung"
   und „Schreibregeln" aus der jüngsten Fassung in `00-System/profil/`).
6. **Erster Kommentar prüfen** (Code, kein Modell): Karte nach `/tmp/draft/<id>/karte.json`,
   Kommentar nach `/tmp/draft/<id>/kommentar.txt`, dann
   `python3 tools/kommentar.py pruefen --karte … --kommentar …`.
   - Exit 2 → schreiber **einmal** nur für den Kommentar fragen, mit `fehler` = Fehlerliste
     (Post und Beipackzettel bleiben). Immer noch Exit 2 → Notlösung
     `python3 tools/kommentar.py bauen --karte … --sprache <sprache>` und im Beipackzettel
     vermerken: „Erster Kommentar automatisch aus der Karte gebaut." Liefert auch das nichts
     (Karte ohne URL), Abschnitt mit `—` ablegen und im Protokoll vermerken.
   - Dasselbe nach jeder Überarbeitung durch den schreiber in Schritt 7.
7. Subagent **kritiker** (Post, Beipackzettel, erster Kommentar, Quellen-URLs der Karte, Stil,
   Sprache, Abschnitt „Schreibregeln" des Profils).
   - `freigabe: false` → schreiber **einmal** mit `kritik` = Mängelliste, danach kritiker erneut.
   - Immer noch keine Freigabe → Draft trotzdem ablegen, Frontmatter `kritik: maengel`,
     Mängel in den Beipackzettel (ohne Stilnennung). Matthias entscheidet.
8. Ablegen:
   - `02-Drafts/<id>-draft.md` nach `formate/draft-datei.md` (ohne Ton!), Abschnitt
     `## Erster Kommentar` am Ende der Datei
   - `LinkedIn-Experiment/<id>-ton-<stempel>.md` mit Ton, Sprache, experiment, zuweisung_nr
9. Erst wenn beides angelegt ist: `anforderung-<id>.md` in den Papierkorb (`trash_file`).
   Wird das verweigert: liegen lassen (siehe „Schon erledigt?").

Mehrere Anforderungen nacheinander abarbeiten, nicht parallel — die Zuweisungsnummer
hängt am Zählerstand.

## 2. Je Nachschliff (`nachschliff-<id>.md`)

1. Ton dieser id aus `LinkedIn-Experiment` holen.
2. Ton B und `experiment: true` → **nicht nachschärfen** (B ist eingefroren). Anforderung in
   den Papierkorb, Protokollzeile.
3. Sonst Subagent **lern-agent**, Modus `nachschliff` → neue Datei
   `00-System/stil/stil-A-matthias-<stempel>.md`. Danach Anforderung in den Papierkorb.

## 3. Je Visual-Anforderung (`visual-anforderung-<id>.md`)

Infografik auf Anforderung, Format in `formate/visual-datei.md`. Erst nach allen
Draft-Anforderungen dieses Laufs, damit ein im selben Lauf entstandener Draft schon da ist.

1. Datei laden, JSON-Block parsen → `id`, `typ` (fehlt → `auto`), `wunsch`, `karte`.
2. Text holen: jüngste `03-Veroeffentlicht/<id>-veroeffentlicht-*.md`, falls vorhanden,
   sonst jüngste `02-Drafts/<id>-draft.md` (Post + Beipackzettel + erster Kommentar, `sprache` aus dem
   Frontmatter). Weder noch → Anforderung liegen lassen, Protokollzeile „wartet auf Draft".
3. Subagent **grafiker** (post, beipack, karte, sprache, typ, wunsch). **Kein Ton, keine
   Stildatei** — das Bild hängt nie vom Ton ab, sonst verunreinigt es das Experiment.
4. Spezifikation nach `/tmp/visual/<id>/spec.json` schreiben und rendern:
   `node tools/visual/render.js /tmp/visual/<id>/spec.json /tmp/visual/<id>/bild`
   - Exit 2 (Prüfung oder Layout): grafiker **einmal** mit `fehler` = Fehlerliste, neu rendern.
     Immer noch Exit 2 → nur die `.md` mit `kritik: fehlgeschlagen` und den Fehlern im
     Beipackzettel ablegen (ohne PNG), weiter mit Schritt 7.
   - Exit 3 (kein Chromium): weiter ohne PNG, `bild: fehlt`, Protokollzeile.
5. Subagent **kritiker**, `modus: visual` (spec, post, Abschnitt „Schreibregeln").
   - `freigabe: false` → grafiker **einmal** mit `kritik` = Mängelliste, neu rendern (wie 4),
     kritiker erneut. Immer noch keine Freigabe → trotzdem ablegen, `kritik: maengel`.
6. Ablegen, gleicher `<stempel>` für beide:
   - `02-Drafts/<id>-visual-<stempel>.png` mit `create_file`, `base64Content` als
     Dateireferenz `sha256:<hash>:/tmp/visual/<id>/bild.png` (Hash mit `sha256sum`),
     `contentMimeType: image/png`, `disableConversionToGoogleType: true`. Nur wenn es ein PNG gibt.
   - `02-Drafts/<id>-visual-<stempel>.md` nach `formate/visual-datei.md` (Regel 2 und 8
     gelten wie für jede Markdown-Datei).
7. Erst wenn die `.md` angelegt ist: `visual-anforderung-<id>.md` in den Papierkorb. Wird das
   verweigert: liegen lassen (siehe „Schon erledigt?").

## 4. Abschluss

- Protokoll `00-System/protokolle/draftlauf-<stempel>.md` — ohne Ton je id.
- Eine Zeile: `Draftlauf: <n> Drafts, <m> mit Mängelvermerk, <v> Infografiken, <k> wartend.`

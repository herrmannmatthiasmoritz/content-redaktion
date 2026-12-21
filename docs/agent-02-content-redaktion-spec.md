# Agent 02 — Content-Redaktion als Multiagenten-System

**Status:** Phase 1 im Regelbetrieb: Der Parallelbetrieb ist beendet, die alten Recherche-Aufgaben sind seit 17.12.2026 pausiert, der Redaktionslauf recherchiert 7 aktive Themen. Phase 2 läuft: Cockpit-Umbau §1–3 ist live, der Draftlauf ist eingerichtet (erster Lauf 23.11. 18:59, Übergangsmodus). Infografiken auf Anforderung sind seit 18.12. im Repo, der Knopf im Cockpit fehlt noch.
**Datum:** 23.11.2026, nachgezogen am 18.12.2026 (Änderungen seit 23.11. in §10)
**Baut auf:** Recherche-Tasks (Mo 05:00 UTC, seit 17.12.2026 pausiert), Cockpit-Artefakt „Content-Kuration", Drive-Ordner `LinkedIn-Pipeline`
**Repo:** github.com/herrmannmatthiasmoritz/content-redaktion (privat, Branch `main`)
**Geplante Aufgaben:** „Redaktionslauf (Content-Redaktion)" Mo 05:54 · „Draftlauf (Content-Redaktion)" täglich 11:59 und 18:59 (beide Europe/Berlin, Läufe automatisch freigegeben)

---

## 1. Ist-Zustand (geprüft am 23.11.)

- Alte Scheduled Tasks rufen Skill `themen-recherche` auf, legen je eine .md in `01-Research` ab und schicken die Datei zusätzlich per Chat. Seit 23.11. sind es 4 aktive Tasks; „Wettbewerber-News Hardware-Scale-ups" ist **deaktiviert, nicht gelöscht**. *Nachtrag 17.12.: Alle alten Recherche-Aufgaben sind pausiert, der Redaktionslauf hat sie abgelöst.*
- Das Cockpit liest 01-Research als Rohkarten. Der Kurationszustand liegt als JSON **im Artefakt selbst** und wird bei jedem Klick neu publiziert.
- Draft-Kanal: Das Cockpit legt `anforderung-<id>.md` in `02-Drafts` ab, ein Draft erscheint, sobald `<id>-draft.md` dort liegt. Seit 23.11. arbeitet der Draftlauf die Anforderungen ab.
- Rückweg: veröffentlichte Fassungen als `<id>-veroeffentlicht-<stempel>.md` (append-only).
- **Drive-Connector kann keinen Dateiinhalt ändern** (`update_file` ändert nur Metadaten). Daraus folgt die Versionsregel in §3.

**Befunde:** Das Feld `hook` war bei allen Karten leer. In 03 liegt genau 1 Post (16.09., Englisch, praktisch unverändert aus dem Draft). 5 unbearbeitete Anforderungen vom 14./21.09. wurden am 23.11. auf Wunsch verworfen (Papierkorb). Der Engpass liegt beim Schreiben, nicht bei der Recherche.

## 2. Zielbild

```
Mo 05:54   REDAKTIONSLAUF   lern-agent → rechercheur ×N (parallel) → redakteur → 01-Research
11:59/18:59 DRAFTLAUF       ton_zuweisung.py → schreiber ⇄ kritiker (max. 1 Runde) → 02-Drafts
                            auf Anforderung: grafiker ⇄ kritiker → tools/visual → Infografik (PNG) → 02-Drafts
1. d. M.   SCOUTLAUF        scout → Vorschläge (noch nicht eingerichtet)
```

Architekturprinzip: **Nur die Hauptsession (der Lauf) liest und schreibt Drive.** Subagenten bekommen Text und geben Text zurück. **Zahlen rechnet Code** (`tools/`), nicht das Modell.

Mensch bleibt drin bei: Nehmen/Weg, Draft anfordern, Nachschliff, Veröffentlichen, Kennzahlen eintragen.
Ziel-Takt: 2 Posts pro Woche, also ca. 3 fertige Drafts pro Woche zur Auswahl.

## 3. Ablage

Drive ist das System of Record (Cloud-Läufe und Cockpit erreichen nur Drive; für iCloud gibt es keinen Connector). `LinkedIn-Pipeline` wird zugleich als **Obsidian-Vault „Content"** geöffnet (Drive for Desktop installiert).

```
LinkedIn-Pipeline/                    ← Obsidian-Vault „Content"
  00-System/   README, quellen.md, profil/, stil/, stil-korpus/, performance/,
               ton-experiment/ (nur Summen), scout/, protokolle/, vorlagen/, klicks/
  01-Research/ 02-Drafts/ 03-Veroeffentlicht/
LinkedIn-Experiment/                  ← AUSSERHALB des Vaults: Ton-Zuweisung je Draft
```

**Versionsregel:** Agenten überschreiben nie, sie legen `<name>-<YYYYMMDDTHHMMSS>.md` neu an, die jüngste Fassung gilt. Matthias darf in Obsidian direkt editieren (Drive for Desktop synchronisiert). Lokal in Claude Code wird nur gelesen; geschrieben wird nach `tests/out/`.

**Themen an- und abschalten:** in `config/themen.yaml` über das Feld `aktiv`. Aktiv sind seit 17.12.2026: AI Usecases Fertigung, Additive Fertigung, AI Trends Mittelstand, AI Releases, AI verstehen (`art: lernstoff`), Patente AM und AI-Fertigung, AI-Führung. Aus: Wettbewerber-News Hardware-Scale-ups.

**Auflagen je Thema:** Das Feld `hinweis` in `config/themen.yaml` ist eine harte Auflage (Beispiel Patente: Anmeldungen des Arbeitgebers nur als Fakt, nie als Winkel). Der Redaktionslauf gibt ihn wörtlich an Rechercheur und Redakteur und prüft jede Datei vor dem Anlegen dagegen; bei zweimaligem Verstoß wird nicht angelegt. `tests/test_hinweis.py` sichert die Durchreichung ab.

**Parallelbetrieb:** beendet am 17.12.2026 (`parallelbetrieb: false`). Bis dahin hängte der Redaktionslauf an seine Dateinamen „ (Redaktion)" an, damit sie nicht mit den alten Aufgaben kollidierten. Seitdem legt er unter dem bisherigen Namen ab.

**Idempotenz Draftlauf:** Eine Anforderung gilt als erledigt, wenn ein jüngerer `<id>-draft.md` existiert. Das schützt davor, dass ein verweigertes Verschieben in den Papierkorb zu Doppel-Drafts führt.

## 4. Feedback-Schleife aus Post-Erfolg

- LinkedIn Member Post Analytics API: nur für freigegebene Partner-Tools, ein eigener Zugang ist unrealistisch. Automatisches Auslesen der Seite verstößt gegen die Nutzungsbedingungen.
- **Bis zum Cockpit-Umbau §4:** Kennzahlen 7 Tage nach dem Post als Obsidian-Notiz aus der Vorlage `00-System/vorlagen/kennzahlen.md` erfassen. **Danach:** Eingabe direkt im Cockpit.
- Optionales Feld `visual: ja` in der Kennzahlen-Datei, wenn der Post mit Infografik erschien. `metriken.py` rechnet die Wirkung mit und ohne Infografik getrennt.
- Kennzahlen: Engagement-Rate = (Reaktionen + 2·Kommentare + 3·Reposts)/Impressionen; Nachschliff-Distanz (wortbasiert, Unicode-Fett wird vorher normalisiert); Annahmequote je Thema/Quelle.
- Lern-agent: Regeln erst ab n ≥ 5, jede mit Evidenz. Klicks steuern die Recherche, Kennzahlen steuern das Schreiben.

## 5. Ton-Experiment A (Matthias) vs. B (Claude)

- **Sprache:** Englisch ist Standard. Deutsch per Knopf „Sprache: EN/DE" an der Karte vor dem Anfordern. Deutsche Posts laufen immer in Ton A und **zählen nicht** zum Experiment.
- **A** wird aus 5–10 eigenen Posts aus der Zeit vor der Pipeline erzeugt (`stil-korpus/`). Die Posts können auch später nachgereicht werden.
- **Übergangsmodus**, solange A leer ist: Der Draftlauf schreibt normal in Ton B, die Drafts zählen aber **nicht** zum Experiment. Das Experiment beginnt mit dem ersten Draft nach einer gefüllten A-Fassung.
- **B** ist eine fest ausformulierte Stildatei und bleibt eingefroren (wird nie nachgeschärft).
- **Zuweisung:** `tools/ton_zuweisung.py`, blockrandomisiert (Blöcke à 4, je 2×A/2×B, fester Seed). Eine erneute Anforderung derselben Karte behält ihren Ton.
- **Blind:** Der Ton steht nur in `LinkedIn-Experiment/` außerhalb des Vaults.
- Messgrößen: Nachschliff-Distanz (Akzeptanz) und Engagement-Rate am Tag 7 (Wirkung). Ab einer Distanz > 0,4 gilt der Post als „durchgefallen" und fällt aus dem Wirkungsvergleich.
- Bei 2 Posts pro Woche: Zwischenstand nach 10 Posts, Entscheidung nach 20 Posts (etwa 10 Wochen nach Experimentstart), spätestens am 31.03.2027.
- **Infografiken** hängen nie vom Ton ab (der grafiker bekommt keine Stildatei). Weil ein Bild stärker wirken kann als der Ton, zählt `metriken.py` die Posts mit Infografik je Ton (`mit_visual`); ist der Anteil zwischen A und B deutlich verschieden, vermerkt der Lern-Agent das als Einschränkung.
- Ehrliche Grenze: 10 Posts je Ton zeigen nur große Unterschiede. Ein Unterschied unter Faktor 1,3 gilt als kein Befund, dann entscheidet die Akzeptanz.

## 6. Technik

- **Claude Code ist die Werkstatt, die Cloud betreibt.** Geplante Aufgaben klonen das Repo und führen `runs/<lauf>.md` aus. Die Subagenten kommen aus `.claude/agents/`; stehen sie nicht als Typen bereit, laufen allgemeine Subagenten mit dem Text der Agentendatei.
- Repo-Inhalt (Stand 18.12.): `CLAUDE.md`, 7 Agenten (rechercheur, redakteur, schreiber, kritiker, lern-agent, scout, grafiker), Skill `themen-recherche`, `runs/`, `config/` (u. a. `themen.yaml`, `experiment.yaml`, `visual.json`, `lernstoff/`), `formate/` (inkl. `visual-datei.md`), `tools/` (ton_zuweisung.py, metriken.py, linkedin-format.js, visual/), Tests (19 Python, 8 JS Formatter, 13 JS Visual, grün), `vault-seed/`, `docs/` (diese Spezifikation, `cockpit-umbau.md`).
- **Infografiken (seit 18.12.):** nur auf Anforderung aus dem Cockpit (`visual-anforderung-<id>.md`), nie automatisch. Der grafiker liefert Text und Werte als JSON, `tools/visual` zeichnet fünf Typen (Kennzahl, Balken, Gegenüberstellung, Ablauf, Matrix) als 1080×1350-PNG. Jede Zahl im Bild braucht einen Beleg, sonst lehnt der Code ab; der Kritiker prüft im Modus `visual`. Keine KI-Stockbilder. Gestaltung in `config/visual.json`.
- **Cockpit-Umbau 23.11. (live):** Score und „Warum jetzt" werden aus der Recherchedatei gelesen und angezeigt; „Neu" ist nach Score sortiert; Marke „Redaktion" für Karten aus dem neuen Lauf; Knopf „Für LinkedIn kopieren" mit eingebautem Formatter (geprüft: identisch zum Repo-Formatter); Knopf „Sprache: EN/DE" schreibt `sprache` in die Anforderung. Offen: §4 Kennzahlen, §5 Klick-Protokoll, §6 Knopf „Infografik anfordern". Die Marke „Redaktion" ist seit Ende des Parallelbetriebs ohne Funktion.

## 7. Phasen

| Phase | Inhalt | Stand |
|---|---|---|
| 0 Vorbereitung | Repo, 00-System, GitHub, Vault | ✅ bis auf Vault öffnen (Matthias) |
| 1 Redaktionslauf | Parallelbetrieb ab 30.11., danach alte Aufgaben pausieren | ✅ Testlauf 23.11. erfolgreich (siehe §9), Parallelbetrieb beendet und alte Aufgaben pausiert 17.12. |
| 2 Draft-Pipeline | Cockpit-Umbau §1–3, Draftlauf 2×/Tag (Übergangsmodus) | ⏳ eingerichtet 23.11., erster echter Draft steht aus |
| 2b Experimentstart | Stil-Korpus → Stil A | offen |
| 2c Infografiken | grafiker, tools/visual, Draftlauf Schritt 3, Cockpit §6 | ⏳ Repo fertig 18.12., Cockpit-Knopf offen |
| 3 Erfolgs-Schleife | Kennzahlen (Cockpit §4), Klick-Protokoll | offen |
| 4 Scout | monatlich | ab ca. 6 Wochen Daten |

## 8. Offene Punkte

- [ ] Vault öffnen: `LinkedIn-Pipeline` offline verfügbar machen, in Obsidian als Vault öffnen
- [ ] 5–10 eigene Posts in `00-System/stil-korpus/` (kann nachgereicht werden)
- [x] Cockpit-Artefakt ist aus der geplanten Aufgabe lesbar (Test 23.11.)
- [ ] Themennamen im Cockpit uneinheitlich („AI-Trends" vs. „AI Trends", drei Varianten für Additive). Dadurch zersplittern die Metriken je Thema. Abhilfe: in `metriken.py` auf die `themen.yaml`-IDs abbilden
- [ ] Karte `aiusecasesinderhardwarefertigung20260831` steht auf „ausgewählt", obwohl sie seit 16.09. veröffentlicht ist
- [ ] Aufräumen in Obsidian (Löschen durch Claude nicht freigegeben): 3 Platzhalterdateien mit Stempel `20261123T120247` in `profil/`, `performance/`, `ton-experiment/`; alte Stil-A-Datei ohne Stempel
- [ ] Erster echter Draft: Ablauf prüfen (Kritiker, Ton-Ablage außerhalb des Vaults, Papierkorb oder Idempotenz)
- [x] Scale-ups-Thema deaktiviert, nicht gelöscht (Aufgabe + themen.yaml)
- [x] Cockpit-Umbau §1–3 (23.11.)
- [x] Parallelbetrieb beendet, alte Recherche-Aufgaben pausiert (17.12.)
- [x] `hinweis` je Thema an Rechercheur und Redakteur durchgereicht; Patente und AI-Führung aktiv (17.12.)
- [ ] Cockpit-Umbau §6: Knopf „Infografik anfordern" (vorher Cockpit überall schließen)
- [ ] `config/visual.json`: Farben und Fußzeile anpassen; Kennzahlen-Vorlage in Drive um `visual` ergänzen

## 9. Testlauf 23.11.2026 — Ergebnis

- Cockpit gelesen (25 echte Karten), Metriken gerechnet, Redaktionsprofil mit ersten Regeln aus Klicks (AI Usecases 9/9 genommen, AI Trends Mittelstand 6/7).
- 4 Rechercheure parallel, alle erfolgreich. Der Redakteur hat Dubletten zwischen den Themen entfernt und ungeprüfte Suchtreffer nur unter „Offene Fragen" geführt.
- 3 Karten mit Score und „Warum jetzt": Additive Fertigung 5, AI Usecases 4, AI Releases 3. AI Mittelstand wurde verworfen (keine Funde).
- **Panne:** Weil beim Auslösen ein Zusatztext mitgegeben wurde, lief der Lauf zweimal in derselben Sitzung. Der zweite Durchgang legte 3 Platzhalterdateien an, korrigierte sie selbst mit neuen Fassungen und übersprang die Recherchedateien wegen der Namenskollision korrekt. Daraus folgt die neue harte Regel 8 in `CLAUDE.md`: Inhalt vor dem Anlegen auf Platzhalter prüfen. Testläufe künftig ohne Zusatztext auslösen.

## 10. Änderungen seit 23.11.2026

| Datum | Änderung |
|---|---|
| 25.11. | Thema „AI verstehen" (`art: lernstoff`): Erklärstücke entlang eines Lernpfads aus 8 Leitfragen statt Nachrichten, Rohnotizen in `config/lernstoff/` |
| 27.11. | Redaktion „interessant vor aktuell": Fundtypen (meldung, fallstudie, studie, widerspruch, patent, debatte) mit eigenen Zeitfenstern, Score nach Überraschung, Entscheidungsnähe, eigenem Winkel und Seltenheit, „Warum jetzt" = Hypothese + Winkel, Metriken je Fundtyp. Neue Themen Patente und AI-Führung, zunächst aus |
| 30.11. | Playbook-Regeln: Schreibregeln des Profils für beide Stile verbindlich, keine Links im Post, Kunden nie namentlich; Kritiker prüft dagegen. Positionierung: erste Meile industrieller AI (Proof of Value) |
| 17.12. | Parallelbetrieb beendet, `hinweis` durchgereicht, Patente und AI-Führung aktiv (PR #5) |
| 18.12. | Infografiken auf Anforderung (PR #4); diese Spezifikation liegt im Repo unter `docs/` |

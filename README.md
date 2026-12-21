# content-redaktion

Multiagenten-System für Matthias' LinkedIn-Pipeline. Spezifikation:
[`docs/agent-02-content-redaktion-spec.md`](docs/agent-02-content-redaktion-spec.md). Regeln für alle Läufe:
[`CLAUDE.md`](CLAUDE.md).

```
Mo  Redaktionslauf   lern-agent → rechercheur ×7 (parallel) → redakteur → 01-Research
                     ↓
    Cockpit          Matthias: Nehmen / Weg / Draft anfordern
                     ↓
2×/Tag Draftlauf     ton_zuweisung.py → schreiber ⇄ kritiker → 02-Drafts
                     auf Anforderung: grafiker ⇄ kritiker → render.js → Infografik (PNG)
                     ↓
    LinkedIn         Matthias postet, erfasst Fassung + nach 7 Tagen Kennzahlen
                     ↓
1. d. M. Scoutlauf   scout → Vorschläge
```

## Aufbau

| Pfad | Inhalt |
|---|---|
| `.claude/agents/` | 7 Subagenten — bekommen Text, geben Text zurück, kein Drive-Zugriff |
| `.claude/skills/themen-recherche/` | Recherche-Skill (übernommen, Speicherort angepasst) |
| `runs/` | Ablauf je geplanter Aufgabe — die Hauptsession macht alle Drive-Zugriffe |
| `config/` | Themen, Drive-IDs, Regeln des Ton-Experiments |
| `formate/` | Dateiformate = Verträge mit dem Cockpit |
| `tools/` | Code statt Modell: Ton-Zuweisung, Kennzahlen, LinkedIn-Formatter, Prüfung des ersten Kommentars (`kommentar.py`), Infografik-Renderer (`tools/visual/`) |
| `tests/` | `python3 -m unittest discover -s tests` · `node tools/linkedin-format/linkedin-format.test.js` · `node tools/visual/visual.test.js` |
| `vault-seed/` | Startinhalt von `00-System` (schon in Drive angelegt am 23.11.2026) |
| `docs/agent-02-content-redaktion-spec.md` | Spezifikation: Zielbild, Ablage, Ton-Experiment, Phasen, offene Punkte |
| `docs/cockpit-umbau.md` | geplante Änderungen am Cockpit-Artefakt |

## Infografiken

Nur auf Anforderung aus dem Cockpit (Knopf „Infografik anfordern", Cockpit-Umbau Punkt 6),
nie automatisch. Der Subagent `grafiker` liefert Text und Werte als JSON, `tools/visual/`
zeichnet: Kennzahl, Balken, Gegenüberstellung, Ablauf, Matrix, je 1080×1350 px. Jede Zahl im
Bild braucht einen Beleg, sonst lehnt der Code ab. Keine KI-Bilder (Playbook G9).

```bash
node tools/visual/render.js tests/fixtures/visual/balken.json tests/out/visual/balken
```

Farben, Schrift und Fußzeile: `config/visual.json`. PNG braucht Playwright mit Chromium in der
Umgebung; fehlt es, legt der Lauf nur die Spezifikation ab und das Cockpit zeigt sie selbst an.

## Lokal arbeiten: echte Daten ohne Drive-Connector

Drive for Desktop spiegelt den Vault auf den Mac, typischerweise unter
`~/Library/CloudStorage/GoogleDrive-<mail>/Meine Ablage/LinkedIn-Pipeline/`.
Claude Code kann diese Dateien direkt **lesen**, z. B. echte Reports aus `01-Research` als
Eingabe für einen Trockenlauf. **Geschrieben wird lokal nur nach `tests/out/`.** In den Vault
schreiben ausschließlich die Läufe in der Cloud, sonst kommen Versionsregel und Cockpit
durcheinander.

## Lokal ausprobieren (Claude Code)

```bash
cd content-redaktion
claude
> Lies runs/draftlauf.md und mach einen Trockenlauf mit tests/fixtures/anforderung-beispiel.md.
  Schreib nach tests/out/ statt nach Drive.
```

## Geplante Aufgaben

Die Aufgaben laufen in der Cloud in einer Umgebung mit diesem Repo. Prompt jeweils nur:

| Aufgabe | Zeitplan | Prompt |
|---|---|---|
| Redaktionslauf | Mo 06:00 Europe/Berlin | `Führe runs/redaktionslauf.md aus. Unbeaufsichtigt.` |
| Draftlauf | täglich 12:00 und 19:00 | `Führe runs/draftlauf.md aus. Unbeaufsichtigt.` |
| Scoutlauf | am 1. um 06:00 | `Führe runs/scoutlauf.md aus. Unbeaufsichtigt.` |

Benötigte Connectoren: Google Drive. Für den Kurationszustand zusätzlich Lesezugriff auf das
Cockpit-Artefakt (sonst Klick-Protokoll aus dem Cockpit-Umbau, Punkt 5).

## Inbetriebnahme

1. Stil-Korpus füllen (`00-System/stil-korpus/`, 5–10 eigene Posts) → Stil A erzeugen lassen,
   abnicken.
2. Redaktionslauf eine Woche **parallel** zu den 5 alten Recherche-Aufgaben laufen lassen,
   vergleichen, dann die alten pausieren.
3. Cockpit-Umbau Punkt 1–3, dann Draftlauf einschalten → Ton-Experiment beginnt.
4. Cockpit-Umbau Punkt 4–5.
5. Scoutlauf nach ca. 6 Wochen einschalten.

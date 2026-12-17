"""Vertragstest: Das Feld `hinweis` aus config/themen.yaml erreicht Rechercheur und Redakteur.

Hintergrund: Bis Dezember 2026 stand `hinweis` nur in themen.yaml, wurde aber vom
Redaktionslauf nicht mitgegeben. Themen mit einer Auflage (z. B. patente-am-ai) blieben
deshalb inaktiv. Dieser Test bricht, sobald die Durchreichung wieder verloren geht.

python3 -m unittest discover -s tests
"""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def themen_bloecke():
    """Einträge unter `themen:` als {id: text}, ohne YAML-Bibliothek (Tools sind stdlib-only)."""
    text = (ROOT / "config/themen.yaml").read_text(encoding="utf-8")
    teil = text.split("\nthemen:\n", 1)[1]
    bloecke = {}
    for block in re.split(r"\n  - id: ", "\n" + teil)[1:]:
        tid, _, rest = block.partition("\n")
        bloecke[tid.strip()] = rest
    return bloecke


def abschnitt(datei, ueberschrift):
    """Text eines Markdown-Abschnitts bis zur nächsten Überschrift gleicher oder höherer Ebene."""
    text = (ROOT / datei).read_text(encoding="utf-8")
    ebene = ueberschrift.split(" ", 1)[0]
    start = text.index(ueberschrift + "\n")
    rest = text[start + len(ueberschrift) + 1:]
    m = re.search(r"^#{1,%d} " % len(ebene), rest, re.M)
    return rest[: m.start()] if m else rest


def aktiv(block):
    return re.search(r"^    aktiv: true\b", block, re.M) is not None


class HinweisDurchreichen(unittest.TestCase):
    def test_parser_findet_themen_mit_hinweis(self):
        mit_hinweis = {t for t, b in themen_bloecke().items() if "\n    hinweis:" in b}
        self.assertIn("patente-am-ai", mit_hinweis)

    def test_redaktionslauf_gibt_hinweis_an_rechercheur(self):
        s = abschnitt("runs/redaktionslauf.md", "## 3. Recherche (parallel)")
        self.assertIn("`hinweis`", s)
        self.assertIn("wörtlich", s)

    def test_redaktionslauf_gibt_hinweis_an_redakteur_und_prueft(self):
        s = abschnitt("runs/redaktionslauf.md", "## 4. Redaktion")
        self.assertIn("`hinweis`", s)
        self.assertIn("wörtlich", s)
        self.assertIn("nicht anlegen", s)

    def test_agenten_kennen_hinweis_als_eingabe_und_harte_auflage(self):
        for datei, eingaben in [(".claude/agents/rechercheur.md", None),
                                (".claude/agents/redakteur.md", "## Eingaben (von der Hauptsession)")]:
            with self.subTest(datei=datei):
                text = (ROOT / datei).read_text(encoding="utf-8")
                kopf = abschnitt(datei, eingaben) if eingaben else text.split("\n## ", 1)[0]
                self.assertRegex(kopf, r"(?m)^- .*`hinweis`", "hinweis fehlt in den Eingaben")
                auflage = abschnitt(datei, "## Harte Auflage: `hinweis`")
                self.assertIn("vorsichtigere Lesart", auflage)

    def test_aktive_themen_mit_hinweis_nur_bei_durchreichung(self):
        # Doppelte Sicherung: Ein aktives Thema mit hinweis setzt alle Prüfungen oben voraus.
        aktiv_mit_hinweis = [t for t, b in themen_bloecke().items()
                             if aktiv(b) and "\n    hinweis:" in b]
        if aktiv_mit_hinweis:
            self.test_redaktionslauf_gibt_hinweis_an_rechercheur()
            self.test_redaktionslauf_gibt_hinweis_an_redakteur_und_prueft()
            self.test_agenten_kennen_hinweis_als_eingabe_und_harte_auflage()


if __name__ == "__main__":
    unittest.main()

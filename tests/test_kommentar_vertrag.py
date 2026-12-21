"""Vertragstest: Der erste Kommentar steht in Format, schreiber, kritiker und Draftlauf.

Das Cockpit sucht den Abschnitt `## Erster Kommentar` am Ende des Drafts. Steht er vor dem
Beipackzettel, landet er bei einem Cockpit ohne Umbau Punkt 7 im kopierten Post-Text.

python3 -m unittest discover -s tests
"""
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def lesen(datei):
    return (ROOT / datei).read_text(encoding="utf-8")


class KommentarVertrag(unittest.TestCase):
    def test_reihenfolge_in_format_und_schreiber(self):
        for datei in ("formate/draft-datei.md", ".claude/agents/schreiber.md"):
            text = lesen(datei)
            post = text.index("## Post\n")
            bei = text.index("## Beipackzettel\n", post)
            self.assertIn("## Erster Kommentar\n", text[bei:], datei)

    def test_kritiker_bekommt_kommentar(self):
        self.assertIn("`kommentar`", lesen(".claude/agents/kritiker.md"))

    def test_draftlauf_prueft_mit_code(self):
        text = lesen("runs/draftlauf.md")
        self.assertIn("tools/kommentar.py pruefen", text)
        self.assertIn("tools/kommentar.py bauen", text)


if __name__ == "__main__":
    unittest.main()

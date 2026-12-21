#!/usr/bin/env python3
"""Erster Kommentar unter dem Post — prüfen und notfalls aus der Karte bauen.

Links stehen nie im Post (LinkedIn drosselt die Reichweite). Die Quellen kommen deshalb in
einen Kommentar, den Matthias direkt nach dem Posten selbst darunter setzt. Der schreiber
formuliert ihn, dieser Code prüft ihn: jede URL muss aus der Karte stammen, sonst wäre es
eine erfundene Quelle (Regel 4), und er muss in ein LinkedIn-Kommentarfeld passen.

Aufruf:
    python3 tools/kommentar.py pruefen --karte karte.json --kommentar kommentar.txt
    -> {"ok": true, "fehler": [], "urls": [...]}      Exit 0, sonst Exit 2
    python3 tools/kommentar.py bauen --karte karte.json --sprache en
    -> Kommentartext aus den ersten Quellen der Karte (Notlösung, wenn der schreiber keinen
       brauchbaren liefert)

stdlib-only wie alle Tools.
"""
import argparse
import json
import re
import sys

MAX_ZEICHEN = 1250  # Grenze eines LinkedIn-Kommentars
MAX_QUELLEN = 5
MIN_QUELLEN = 1
NOTFALL_QUELLEN = 3

URL_RE = re.compile(r"https?://[^\s<>\"')\]]+")
KOPF = {"en": "Sources:", "de": "Quellen:"}


def _norm(url: str) -> str:
    return url.rstrip(".,;:!?").rstrip("/")


def urls_in(text: str) -> list:
    """Alle http(s)-Adressen im Text, Satzzeichen am Ende abgeschnitten, Reihenfolge wie im Text."""
    gesehen, raus = set(), []
    for treffer in URL_RE.findall(text or ""):
        u = treffer.rstrip(".,;:!?")
        if _norm(u) not in gesehen:
            gesehen.add(_norm(u))
            raus.append(u)
    return raus


def karten_urls(karte: dict) -> list:
    quellen = karte.get("sources") or karte.get("quellen") or []
    raus = []
    for q in quellen:
        url = q.get("url") if isinstance(q, dict) else q
        if isinstance(url, str) and url.startswith(("http://", "https://")):
            raus.append(url)
    return raus


def pruefen(kommentar: str, karte: dict) -> dict:
    text = (kommentar or "").strip()
    fehler = []
    if not text:
        fehler.append("Kommentar fehlt.")
        return {"ok": False, "fehler": fehler, "urls": []}
    if re.search(r"<[^>\n]*>", text):
        fehler.append("Platzhalter aus der Formatvorgabe im Kommentar (<…>).")
    if len(text) > MAX_ZEICHEN:
        fehler.append(f"Kommentar hat {len(text)} Zeichen, LinkedIn erlaubt {MAX_ZEICHEN}.")
    if re.search(r"\[[^\]]+\]\(https?://", text):
        fehler.append("Markdown-Link im Kommentar; LinkedIn zeigt ihn roh. URL ausschreiben.")
    if "**" in text or re.search(r"^\s*#", text, re.M):
        fehler.append("Formatierung im Kommentar (** oder #); Kommentare sind reiner Text.")

    urls = urls_in(text)
    erlaubt = {_norm(u) for u in karten_urls(karte)}
    fremd = [u for u in urls if _norm(u) not in erlaubt]
    for u in fremd:
        fehler.append(f"URL steht nicht in den Quellen der Karte: {u}")
    if len(urls) < MIN_QUELLEN:
        fehler.append("Keine Quellen-URL im Kommentar.")
    if len(urls) > MAX_QUELLEN:
        fehler.append(f"{len(urls)} Quellen im Kommentar, höchstens {MAX_QUELLEN}.")
    return {"ok": not fehler, "fehler": fehler, "urls": urls}


def bauen(karte: dict, sprache: str = "en") -> str:
    """Notlösung ohne Sprachmodell: Kopfzeile plus die ersten Quellen der Karte."""
    zeilen = [KOPF.get(sprache, KOPF["en"])]
    for q in (karte.get("sources") or [])[:NOTFALL_QUELLEN]:
        if not isinstance(q, dict):
            continue
        url = q.get("url")
        if not (isinstance(url, str) and url.startswith(("http://", "https://"))):
            continue
        titel = re.sub(r"\s+", " ", str(q.get("title") or "")).strip()
        zeilen.append(f"- {titel}: {url}" if titel else f"- {url}")
    return "\n".join(zeilen) if len(zeilen) > 1 else ""


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    unter = ap.add_subparsers(dest="befehl", required=True)
    p = unter.add_parser("pruefen")
    p.add_argument("--karte", required=True)
    p.add_argument("--kommentar", required=True)
    b = unter.add_parser("bauen")
    b.add_argument("--karte", required=True)
    b.add_argument("--sprache", default="en", choices=["en", "de"])
    args = ap.parse_args(argv)

    with open(args.karte, encoding="utf-8") as f:
        karte = json.load(f)
    if args.befehl == "bauen":
        text = bauen(karte, args.sprache)
        print(text)
        return 0 if text else 2
    with open(args.kommentar, encoding="utf-8") as f:
        ergebnis = pruefen(f.read(), karte)
    print(json.dumps(ergebnis, ensure_ascii=False))
    return 0 if ergebnis["ok"] else 2


if __name__ == "__main__":
    sys.exit(main())

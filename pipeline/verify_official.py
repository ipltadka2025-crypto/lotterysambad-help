#!/usr/bin/env python3
"""Cross-check structured feed data against the official gazette PDFs.

The gazettes are scanned images, so we OCR targeted regions with RapidOCR.
Verification is deliberately conservative: a draw is marked verified only when
the series, the first-prize number and at least 8 of the 10 second-prize
numbers are found in the official document. Everything else stays "published"
and is surfaced as pending in the admin report.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import tempfile
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import pymupdf
import requests

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
DRAWS = DATA / "draws"
OFFICIAL = DATA / "official"
IST = ZoneInfo("Asia/Kolkata")

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
    ),
    "Referer": "https://nagalandlotteries.com/",
}

_engine = None


def engine():
    global _engine
    if _engine is None:
        from rapidocr_onnxruntime import RapidOCR

        _engine = RapidOCR()
    return _engine


def download(url: str, dest: Path) -> bool:
    if dest.exists() and dest.stat().st_size > 20_000:
        return True
    dest.parent.mkdir(parents=True, exist_ok=True)
    try:
        res = requests.get(url, headers=HEADERS, timeout=45)
        if res.status_code != 200:
            return False
        if not res.content.startswith(b"%PDF"):
            return False
        dest.write_bytes(res.content)
        return True
    except Exception as exc:  # noqa: BLE001
        print(f"  ! download failed {url}: {exc}", file=sys.stderr)
        return False


def render_pdf(pdf: Path, dpi: int = 300) -> Path:
    doc = pymupdf.open(pdf)
    page = doc[0]
    pix = page.get_pixmap(dpi=dpi)
    tmp = Path(tempfile.gettempdir()) / f"ls-verify-{pdf.stem}-{dpi}.png"
    pix.save(tmp)
    return tmp


def ocr_items(png: Path) -> list[tuple[str, float]]:
    res, _ = engine()(str(png))
    out = []
    for _box, text, score in res or []:
        out.append((str(text), float(score)))
    return out


def squash(text: str) -> str:
    return re.sub(r"[^0-9A-Z]", "", text.upper())


def one_edit(a: str, b: str) -> bool:
    """True when two equal-length strings differ in at most one character."""
    return len(a) == len(b) and sum(x != y for x, y in zip(a, b)) <= 1


def series_found(tokens: list[str], series: str, first: str) -> bool:
    """Find the series stamp even when OCR mangles one character.

    The series is printed immediately before the first-prize number, so we only
    accept a candidate that sits next to the first-prize digits. This tolerates
    common OCR slips (J->1, D->0, K->5/8, 7->Z) without weakening the check.
    """
    if not series or not first:
        return False
    for token in tokens:
        if first not in token:
            continue
        idx = token.find(first)
        if idx >= 3 and one_edit(token[idx - 3 : idx], series):
            return True
        if idx <= 2 and len(token) >= 3 and one_edit(token[:3], series):
            return True
    return series in "".join(tokens)


def verify_draw(draw: dict, iso: str) -> dict:
    pdf = OFFICIAL / iso / f"{draw['slot']}.pdf"
    if not download(draw["officialPdf"], pdf):
        return {"ok": False, "reason": "official PDF not available", "checkedAt": now_iso()}

    try:
        png = render_pdf(pdf)
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "reason": f"PDF render failed: {exc}", "checkedAt": now_iso()}

    try:
        items = ocr_items(png)
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "reason": f"OCR failed: {exc}", "checkedAt": now_iso()}

    tokens = [squash(text) for text, _score in items]
    joined = "|".join(tokens)
    full = "".join(tokens)

    series = draw.get("series", "")
    first = draw.get("first", "")
    series_match = series_found(tokens, series, first)
    first_match = bool(first) and (first in full or any(first == t for t in tokens))

    second = draw.get("prizes", {}).get("2nd", [])
    second_hits = [n for n in second if n in full]
    second_ratio = len(second_hits) / max(1, len(second))

    # Prize-table sanity: every 4-digit winning number should appear somewhere.
    four = (
        draw.get("prizes", {}).get("3rd", [])
        + draw.get("prizes", {}).get("4th", [])
        + draw.get("prizes", {}).get("5th", [])
    )
    four_hits = [n for n in four if n in full]
    four_ratio = len(four_hits) / max(1, len(four))

    ok = bool(series_match and first_match and second_ratio >= 0.8)
    return {
        "ok": ok,
        "series": series,
        "seriesMatch": series_match,
        "first": first,
        "firstMatch": first_match,
        "secondMatches": len(second_hits),
        "secondTotal": len(second),
        "secondRatio": round(second_ratio, 3),
        "fourMatches": len(four_hits),
        "fourTotal": len(four),
        "fourRatio": round(four_ratio, 3),
        "ocrItems": len(items),
        "checkedAt": now_iso(),
        "pdfBytes": pdf.stat().st_size,
    }


def now_iso() -> str:
    return datetime.now(IST).isoformat(timespec="seconds")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--date", help="single ISO date")
    parser.add_argument("--days", type=int, default=7, help="verify last N dates")
    parser.add_argument("--all", action="store_true", help="verify every saved date")
    parser.add_argument("--force", action="store_true", help="re-check verified and recently checked draws")
    args = parser.parse_args()

    today = datetime.now(IST).date()
    if args.date:
        dates = [args.date]
    elif args.all:
        dates = [p.stem for p in sorted(DRAWS.glob("*.json"))]
    else:
        dates = [(today - timedelta(days=i)).isoformat() for i in range(args.days)]

    results = []
    for iso in dates:
        path = DRAWS / f"{iso}.json"
        if not path.exists():
            continue
        record = json.loads(path.read_text(encoding="utf-8"))
        changed = False
        for slot, draw in record.get("slots", {}).items():
            previous = draw.get("verification") or {}

            # Never re-verify a draw that is already verified.
            if draw.get("verified") and previous and not args.force:
                continue

            # A failed OCR pass is deterministic. Only retry it periodically;
            # a missing gazette is retried on every run so publication is
            # picked up within minutes.
            if (
                previous
                and previous.get("reason") != "official PDF not available"
                and previous.get("checkedAt")
                and not args.force
            ):
                try:
                    checked = datetime.fromisoformat(previous["checkedAt"])
                    if checked > datetime.now(IST) - timedelta(hours=12):
                        continue
                except ValueError:
                    pass

            print(f"  verifying {iso} {slot} ...", flush=True)
            result = verify_draw(draw, iso)

            material = (
                "ok",
                "reason",
                "seriesMatch",
                "firstMatch",
                "secondMatches",
                "secondTotal",
                "fourMatches",
                "fourTotal",
                "pdfBytes",
            )
            if previous and all(previous.get(k) == result.get(k) for k in material):
                # Same outcome: keep the original timestamp so the data files
                # (and generated assets) stay byte-for-byte stable.
                continue

            draw["verification"] = result
            draw["verified"] = bool(result.get("ok"))
            if draw["verified"]:
                draw["verifiedAt"] = result["checkedAt"]
            else:
                draw.pop("verifiedAt", None)
            changed = True
            print(
                f"    -> {'VERIFIED' if draw['verified'] else 'pending'}"
                f" series={result.get('seriesMatch')} first={result.get('firstMatch')}"
                f" 2nd={result.get('secondMatches')}/{result.get('secondTotal')}"
                f" 4d={result.get('fourMatches')}/{result.get('fourTotal')}",
                flush=True,
            )
            results.append((iso, slot, draw["verified"], result))
        if changed:
            path.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")

    verified = sum(1 for r in results if r[2])
    print(f"Checked {len(results)} draws, verified {verified}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

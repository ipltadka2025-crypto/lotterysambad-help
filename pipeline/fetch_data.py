#!/usr/bin/env python3
"""Fetch and validate Lottery Sambad result data for the last N days.

Primary structured feed: lotterysambad.tv (fast, complete, 3 draws/day).
The feed is cross-checked against official gazette PDFs by verify_official.py.
"""
from __future__ import annotations

import argparse
import html as html_lib
import json
import re
import sys
import time
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import requests

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
RAW = DATA / "raw"
DRAWS = DATA / "draws"
IST = ZoneInfo("Asia/Kolkata")

SLOTS = {
    "1pm": {
        "label": "1 PM",
        "state": "Nagaland",
        "site": "nagalandlotteries.com",
        "pdf_prefix": "MN",
        "pdf_host": "https://nagalandlotteries.com/old_results",
    },
    "6pm": {
        "label": "6 PM",
        "state": "Sikkim",
        "site": "sikkimlotteries.com",
        "pdf_prefix": "DN",
        "pdf_host": "https://www.sikkimlotteries.com/old_results",
    },
    "8pm": {
        "label": "8 PM",
        "state": "Nagaland",
        "site": "nagalandlotteries.com",
        "pdf_prefix": "EN",
        "pdf_host": "https://nagalandlotteries.com/old_results",
    },
}

FEED = "https://lotterysambad.tv/wp-content/uploads/sambad-json/{slot}-{iso}.json"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
    ),
    "Accept": "application/json,text/plain,*/*",
    "Referer": "https://lotterysambad.tv/",
}

SESSION = requests.Session()
SESSION.headers.update(HEADERS)


def iso_to_ddmmyy(iso: str) -> str:
    d = datetime.strptime(iso, "%Y-%m-%d")
    return d.strftime("%d%m%y")


def official_pdf_url(iso: str, slot: str) -> str:
    meta = SLOTS[slot]
    return f"{meta['pdf_host']}/{meta['pdf_prefix']}{iso_to_ddmmyy(iso)}.PDF"


def norm_number(value: object) -> str:
    text = str(value or "").upper()
    return re.sub(r"[^0-9A-Z]", "", text)


def norm_series(value: object) -> str:
    text = norm_number(value)
    return text if re.fullmatch(r"\d{2}[A-Z]", text) else text


def fetch_json(url: str, tries: int = 3) -> dict | None:
    for attempt in range(tries):
        try:
            res = SESSION.get(url, timeout=25)
            if res.status_code == 404:
                return None
            res.raise_for_status()
            payload = res.json()
            if isinstance(payload, dict):
                return payload
        except Exception as exc:  # noqa: BLE001
            if attempt == tries - 1:
                print(f"  ! {url} -> {exc}", file=sys.stderr)
            else:
                time.sleep(1.2 * (attempt + 1))
    return None


def validate(payload: dict, iso: str, slot: str) -> tuple[dict | None, list[str]]:
    issues: list[str] = []
    if payload.get("status") != "ok":
        issues.append(f"status={payload.get('status')!r}")
    if str(payload.get("date")) != iso:
        issues.append(f"date mismatch {payload.get('date')!r} != {iso}")
    if str(payload.get("slot")) != slot:
        issues.append(f"slot mismatch {payload.get('slot')!r} != {slot}")

    series = norm_series(payload.get("series"))
    first = norm_number(payload.get("1st"))
    consolation = norm_number(payload.get("consolation") or first)

    if not re.fullmatch(r"\d{2}[A-Z]", series):
        issues.append(f"bad series {series!r}")
    if not re.fullmatch(r"\d{5}", first):
        issues.append(f"bad 1st {first!r}")
    if not re.fullmatch(r"\d{5}", consolation):
        issues.append(f"bad consolation {consolation!r}")

    tiers: dict[str, list[str]] = {}
    expected = {"2nd": (10, 5), "3rd": (10, 4), "4th": (10, 4), "5th": (100, 4)}
    for tier, (count, digits) in expected.items():
        values = [norm_number(v) for v in (payload.get(tier) or [])]
        good = [v for v in values if re.fullmatch(rf"\d{{{digits}}}", v)]
        if len(good) != count:
            issues.append(f"{tier}: expected {count} numbers, got {len(good)}/{len(values)}")
        if len(set(good)) != len(good):
            issues.append(f"{tier}: duplicate numbers")
        tiers[tier] = good

    name = re.sub(r"\s+", " ", str(payload.get("name") or "")).strip()
    if len(name) < 6:
        issues.append(f"weak draw name {name!r}")

    draw = {
        "slot": slot,
        "label": SLOTS[slot]["label"],
        "state": SLOTS[slot]["state"],
        "drawName": name,
        "drawNumber": str(payload.get("draw") or ""),
        "series": series,
        "first": first,
        "consolation": consolation,
        "prizes": {
            "1st": first,
            "consolation": consolation,
            "2nd": tiers["2nd"],
            "3rd": tiers["3rd"],
            "4th": tiers["4th"],
            "5th": tiers["5th"],
        },
        "officialPdf": official_pdf_url(iso, slot),
        "feedUrl": FEED.format(slot=slot, iso=iso),
        "source": "lotterysambad.tv feed",
        "valid": not issues,
        "issues": issues,
        "verified": False,
        "verification": None,
    }
    return (draw if first else None), issues


def published_page_url(slot: str) -> str:
    return f"https://nagalandlottery.in/today-{slot}"


def infer_draw_meta(iso: str, slot: str) -> tuple[str, str]:
    """Use the previous same-weekday draw for the weekly name and number.

    The weekly lotteries keep their name and increment once a week. When the
    previous week is in the archive this is exact; if a week is missing we skip
    the inferred number rather than print a guess.
    """
    day = date.fromisoformat(iso)
    best: tuple[date, dict] | None = None
    for path in DRAWS.glob("*.json"):
        try:
            rec = json.loads(path.read_text(encoding="utf-8"))
            rec_date = date.fromisoformat(rec["date"])
            draw = (rec.get("slots") or {}).get(slot) or {}
        except Exception:
            continue
        if rec_date >= day or rec_date.weekday() != day.weekday() or not draw:
            continue
        if best is None or rec_date > best[0]:
            best = (rec_date, draw)
    if not best:
        return "", ""
    prev_date, prev = best
    weeks = (day - prev_date).days // 7
    name = str(prev.get("drawName") or "")
    try:
        number = str(int(str(prev.get("drawNumber"))) + weeks)
    except (TypeError, ValueError):
        number = ""
    return name, number


def page_text(raw: str) -> str:
    text = re.sub(r"<script.*?</script>", " ", raw, flags=re.S | re.I)
    text = re.sub(r"<style.*?</style>", " ", text, flags=re.S | re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html_lib.unescape(text)
    return re.sub(r"\s+", " ", text)


def published_draw(iso: str, slot: str) -> tuple[dict | None, list[str]]:
    """Read the full result from a published result page.

    This is the fallback for the days when the upstream JSON feed is broken.
    It only accepts the exact date requested and only returns a draw when the
    complete 10/10/10/100 prize table is present. Verification against the
    official gazette still happens separately, so the draw stays "pending"
    until the OCR pass confirms it.
    """
    url = published_page_url(slot)
    try:
        res = SESSION.get(url, timeout=30)
        res.raise_for_status()
    except Exception as exc:  # noqa: BLE001
        return None, [f"published page unavailable: {exc}"]

    text = page_text(res.text)
    stamp = date.fromisoformat(iso).strftime("%d.%m.%Y")
    marker = re.search(rf"Winning Numbers\s*[-–—]\s*{re.escape(stamp)}", text)
    if not marker:
        return None, [f"published page has no result for {stamp}"]

    block = text[marker.end() :]
    stop = block.find("Tickets for")
    if stop != -1:
        block = block[:stop]
    for label in ("NOTE", "Recent Results", "Information"):
        cut = block.find(label)
        if cut != -1:
            block = block[:cut]

    first_match = re.search(
        r"1st Prize.{0,60}?(\d{2})\s*([A-Z])\s*(\d{5})", block, re.S
    )
    if not first_match:
        return None, ["published page: first prize not found"]
    series = first_match.group(1) + first_match.group(2)
    first = first_match.group(3)

    def slice_between(start: str, end: str | None) -> str:
        i = block.find(start)
        if i == -1:
            return ""
        j = block.find(end, i) if end else len(block)
        return block[i:j]

    second = re.findall(r"\b\d{5}\b", slice_between("2nd Prize", "3rd Prize"))
    third = re.findall(r"\b\d{4}\b", slice_between("3rd Prize", "4th Prize"))
    fourth = re.findall(r"\b\d{4}\b", slice_between("4th Prize", "5th Prize"))
    fifth = re.findall(r"\b\d{4}\b", slice_between("5th Prize", None))

    issues: list[str] = []
    for tier, values, count in (
        ("2nd", second, 10),
        ("3rd", third, 10),
        ("4th", fourth, 10),
        ("5th", fifth, 100),
    ):
        if len(values) != count:
            issues.append(f"published page {tier}: got {len(values)}/{count}")
        elif len(set(values)) != count:
            issues.append(f"published page {tier}: duplicate numbers")
    if issues:
        return None, issues

    name, number = infer_draw_meta(iso, slot)
    payload = {
        "status": "ok",
        "date": iso,
        "slot": slot,
        "series": series,
        "1st": first,
        "consolation": first,
        "2nd": second,
        "3rd": third,
        "4th": fourth,
        "5th": fifth,
        "name": name,
        "draw": number,
    }
    draw, issues = validate(payload, iso, slot)
    if draw is None:
        return None, issues
    draw["feedUrl"] = url
    draw["source"] = "nagalandlottery.in published result (gazette verification pending)"
    return draw, issues


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--days", type=int, default=30, help="calendar days including today")
    parser.add_argument("--date", help="single ISO date (YYYY-MM-DD)")
    parser.add_argument("--refresh", action="store_true", help="refetch today's already-saved slots")
    args = parser.parse_args()

    today = datetime.now(IST).date()
    if args.date:
        dates = [date.fromisoformat(args.date)]
    else:
        dates = [today - timedelta(days=i) for i in range(args.days - 1, -1, -1)]

    RAW.mkdir(parents=True, exist_ok=True)
    DRAWS.mkdir(parents=True, exist_ok=True)

    summary = []
    for d in dates:
        iso = d.isoformat()
        out_path = DRAWS / f"{iso}.json"
        existing = {}
        if out_path.exists():
            try:
                existing = json.loads(out_path.read_text(encoding="utf-8"))
            except Exception:
                existing = {}
        slots = dict(existing.get("slots") or {})
        changed = False

        for slot in SLOTS:
            if slot in slots and not (args.refresh and iso == today.isoformat()):
                # Keep existing data, but retry a slot that was previously missing.
                if slots[slot].get("valid"):
                    continue
            url = FEED.format(slot=slot, iso=iso)
            payload = fetch_json(url)
            draw = None
            issues: list[str] = []
            if payload is not None:
                (RAW / f"{slot}-{iso}.json").write_text(
                    json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
                )
                draw, issues = validate(payload, iso, slot)
            if draw is None and iso == today.isoformat():
                draw, issues = published_draw(iso, slot)
                if draw:
                    print(f"  + {iso} {slot}: published-page fallback")
            if draw is None:
                continue
            if issues:
                print(f"  ~ {iso} {slot}: {'; '.join(issues)}", file=sys.stderr)

            previous = slots.get(slot)
            if previous:
                # Keep the verification record when the feed is merely re-read.
                for key in ("verified", "verifiedAt", "verification"):
                    if key in previous:
                        draw[key] = previous[key]
                draw["officialPdf"] = previous.get("officialPdf") or draw.get("officialPdf")

                core = ("series", "first", "consolation", "prizes", "drawName", "drawNumber")
                numbers_changed = any(previous.get(k) != draw.get(k) for k in core)
                if numbers_changed:
                    # A corrected number invalidates the previous OCR check.
                    draw["verified"] = False
                    draw["verification"] = None
                    draw.pop("verifiedAt", None)
                if numbers_changed or previous.get("valid") != draw.get("valid"):
                    changed = True
            else:
                changed = True
            slots[slot] = draw

        if not slots:
            continue

        ordered = {k: slots[k] for k in ("1pm", "6pm", "8pm") if k in slots}
        record = {
            "date": iso,
            "dateLabel": d.strftime("%d %B %Y"),
            "dateShort": d.strftime("%d %b %Y"),
            "weekday": d.strftime("%A"),
            "isoWeekday": d.isoweekday(),
            "slots": ordered,
            "slotCount": len(ordered),
            "complete": len(ordered) == 3,
            "generatedAt": datetime.now(IST).isoformat(timespec="seconds"),
        }
        if changed or not out_path.exists():
            out_path.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
        summary.append((iso, len(ordered), [k for k in ordered]))

    # Aggregate index
    all_dates = []
    for path in sorted(DRAWS.glob("*.json")):
        try:
            rec = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            continue
        all_dates.append(
            {
                "date": rec["date"],
                "dateLabel": rec.get("dateLabel"),
                "dateShort": rec.get("dateShort"),
                "weekday": rec.get("weekday"),
                "slotCount": rec.get("slotCount", 0),
                "complete": rec.get("complete", False),
                "slots": list((rec.get("slots") or {}).keys()),
            }
        )
    all_dates.sort(key=lambda r: r["date"], reverse=True)

    latest_date = all_dates[0]["date"] if all_dates else today.isoformat()
    meta_core = {
        "today": today.isoformat(),
        "latestDate": latest_date,
        "dataThrough": latest_date,
        "totalDates": len(all_dates),
        "totalDraws": sum(r["slotCount"] for r in all_dates),
        "dates": all_dates,
    }
    index_path = DATA / "index.json"
    previous_meta = {}
    if index_path.exists():
        try:
            previous_meta = json.loads(index_path.read_text(encoding="utf-8"))
        except Exception:
            previous_meta = {}
    # `today` is the calendar date; `generatedAt` is when the underlying draw
    # data last changed. A midnight rollover alone must not make the site claim
    # that yesterday's results were "updated today".
    stable_core = {k: v for k, v in meta_core.items() if k != "today"}
    previous_stable = {k: previous_meta.get(k) for k in stable_core}
    if previous_meta.get("generatedAt") and previous_stable == stable_core:
        meta = {**previous_meta, **meta_core}
    else:
        meta = {
            "generatedAt": datetime.now(IST).isoformat(timespec="seconds"),
            "generatedAtLabel": datetime.now(IST).strftime("%d %b %Y, %I:%M %p IST"),
            **meta_core,
        }
    index_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    # latest.json for client-side freshness polling: always the newest record
    # that actually has at least one draw, never an empty "today" placeholder.
    latest_path = None
    for path in sorted(DRAWS.glob("*.json"), reverse=True):
        try:
            candidate = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            continue
        if candidate.get("slotCount", 0) > 0 and candidate.get("slots"):
            latest_path = path
            break
    if latest_path:
        latest = json.loads(latest_path.read_text(encoding="utf-8"))
        (DATA / "latest.json").write_text(json.dumps(latest, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Fetched {len(summary)} dates, {meta['totalDraws']} draws total")
    for iso, count, present in summary[-5:]:
        print(f"  {iso}: {count}/3 {','.join(present)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
"""Generate branded result images, social cards and downloadable PDFs.

Outputs (per draw):
  assets/results/<date>/lottery-sambad-<slot>-<dd-mm-yyyy>.png
  assets/results/<date>/...webp  (+ -thumb.webp)
  assets/results/<date>/...pdf
  assets/og/lottery-sambad-<slot>-<dd-mm-yyyy>.png
Plus a combined daily PDF and a default OG image.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import tempfile
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import pymupdf
import qrcode
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
DRAWS = DATA / "draws"
ASSETS = ROOT / "assets"
RESULTS = ASSETS / "results"
OG = ASSETS / "og"
MANIFESTS = ASSETS / ".asset-manifests"
FONTS = ROOT / "pipeline" / "fonts"
IST = ZoneInfo("Asia/Kolkata")

# Bump when the visual output changes without a code edit (e.g. a new font).
ASSET_VERSION = 1
CODE_SIG = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()[:12]
FONT_SIG = hashlib.sha256(
    b"".join(p.read_bytes() for p in sorted(FONTS.glob("*.ttf")))
).hexdigest()[:12]

W, H = 1080, 1620
PAPER = (246, 241, 228)
INK = (7, 17, 14)
CARD = (13, 29, 24)
MUTED = (155, 176, 166)
GOLD = (233, 185, 73)
WHITE = (255, 255, 255)

ACCENTS = {
    "1pm": (242, 184, 75),
    "6pm": (61, 214, 192),
    "8pm": (167, 139, 250),
}
SLOT_LABEL = {"1pm": "1 PM", "6pm": "6 PM", "8pm": "8 PM"}
STATE = {"1pm": "Nagaland", "6pm": "Sikkim", "8pm": "Nagaland"}

AMOUNTS = {
    "1st": "Rs. 1,00,00,000",
    "consolation": "Rs. 1,000",
    "2nd": "Rs. 10,000",
    "3rd": "Rs. 500",
    "4th": "Rs. 250",
    "5th": "Rs. 120",
}

_font_cache: dict[tuple[str, int], ImageFont.FreeTypeFont] = {}


def font(weight: str, size: int) -> ImageFont.FreeTypeFont:
    key = (weight, size)
    if key not in _font_cache:
        path = FONTS / f"Sora-{weight}.ttf"
        _font_cache[key] = ImageFont.truetype(str(path), size)
    return _font_cache[key]


def fraunces(size: int, italic: bool = False) -> ImageFont.FreeTypeFont:
    name = "Fraunces-SemiBoldItalic.ttf" if italic else "Fraunces-SemiBold.ttf"
    key = (name, size)
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(str(FONTS / name), size)
    return _font_cache[key]


def text(draw: ImageDraw.ImageDraw, xy, s, f, fill, anchor="la"):
    draw.text(xy, s, font=f, fill=fill, anchor=anchor)


def text_len(draw: ImageDraw.ImageDraw, s, f) -> float:
    return draw.textlength(s, font=f)


def wrap(draw: ImageDraw.ImageDraw, s: str, f, max_width: float) -> list[str]:
    words = s.split()
    lines: list[str] = []
    current = ""
    for word in words:
        trial = f"{current} {word}".strip()
        if text_len(draw, trial, f) <= max_width or not current:
            current = trial
        else:
            lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def accent_for(slot: str):
    return ACCENTS.get(slot, GOLD)


def with_alpha(rgb, alpha: int):
    return (rgb[0], rgb[1], rgb[2], alpha)


def background(slot: str) -> Image.Image:
    accent = accent_for(slot)
    base = Image.new("RGB", (W, H), INK)
    # radial accent glow, top right
    glow = Image.new("L", (W, H), 0)
    gd = ImageDraw.Draw(glow)
    cx, cy, r = int(W * 0.88), int(H * 0.06), int(W * 0.9)
    for i in range(18, 0, -1):
        rr = int(r * i / 18)
        a = int(20 * (1 - i / 18) ** 1.6) + 2
        gd.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=a)
    glow = glow.filter(ImageFilter.GaussianBlur(60))
    tint = Image.new("RGB", (W, H), accent)
    base = Image.composite(tint, base, glow)
    img = base.convert("RGBA")

    # fine grid
    grid = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grid)
    for x in range(0, W, 54):
        gd.line([(x, 0), (x, H)], fill=(255, 255, 255, 7), width=1)
    for y in range(0, H, 54):
        gd.line([(0, y), (W, y)], fill=(255, 255, 255, 7), width=1)
    img = Image.alpha_composite(img, grid)

    # faint giant circle
    ring = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    rd = ImageDraw.Draw(ring)
    rd.ellipse((W - 520, 250, W + 260, 1030), outline=with_alpha(accent, 26), width=2)
    rd.ellipse((W - 460, 310, W + 200, 970), outline=with_alpha(accent, 14), width=1)
    img = Image.alpha_composite(img, ring)
    return img


def logo(draw: ImageDraw.ImageDraw, x: int, y: int, scale: float = 1.0):
    w, h = int(46 * scale), int(32 * scale)
    r = int(8 * scale)
    draw.rounded_rectangle((x, y, x + w, y + h), radius=r, fill=GOLD)
    # ticket notches
    nr = int(6 * scale)
    draw.ellipse((x - nr, y + h // 2 - nr, x + nr, y + h // 2 + nr), fill=INK)
    draw.ellipse((x + w - nr, y + h // 2 - nr, x + w + nr, y + h // 2 + nr), fill=INK)
    # monogram
    f = font("Bold", int(15 * scale))
    draw.text((x + w / 2, y + h / 2 - 1), "LS", font=f, fill=INK, anchor="mm")


def badge(draw: ImageDraw.ImageDraw, xy, label: str, color, dark_text=True, size=18):
    f = font("Bold", size)
    tw = text_len(draw, label, f)
    pad_x, pad_y = 16, 9
    w = int(tw + pad_x * 2)
    h = int(size + pad_y * 2)
    x, y = xy
    draw.rounded_rectangle((x, y, x + w, y + h), radius=h // 2, fill=color)
    draw.text((x + w / 2, y + h / 2 - 1), label, font=f, fill=INK if dark_text else WHITE, anchor="mm")
    return w, h


def draw_stamp(img: Image.Image, slot: str, verified: bool, xy=None):
    accent = accent_for(slot)
    layer = Image.new("RGBA", (300, 84), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    color = accent if verified else GOLD
    d.rounded_rectangle((2, 2, 298, 82), radius=14, outline=with_alpha(color, 220), width=3)
    d.rounded_rectangle((10, 10, 290, 74), radius=10, outline=with_alpha(color, 90), width=1)
    f = font("Bold", 21)
    label = "GAZETTE VERIFIED" if verified else "PUBLISHED"
    d.text((150, 30), label, font=f, fill=color, anchor="mm")
    d.text((150, 56), "lotterysambad.help", font=font("Regular", 13), fill=with_alpha(PAPER, 190), anchor="mm")
    layer = layer.rotate(-7, expand=True, resample=Image.BICUBIC)
    if xy is None:
        xy = (W - 64 - layer.width + 8, 118)
    img.alpha_composite(layer, xy)


def number_grid(draw: ImageDraw.ImageDraw, numbers: list[str], x: int, y: int, cols: int, rows: int,
                col_w: int, row_h: int, f, fill, align="left"):
    for i, n in enumerate(numbers):
        c, r = i % cols, i // cols
        if r >= rows:
            break
        px = x + c * col_w
        py = y + r * row_h
        if align == "center":
            draw.text((px + col_w / 2, py), n, font=f, fill=fill, anchor="ma")
        else:
            draw.text((px, py), n, font=f, fill=fill, anchor="la")


def render_result(record: dict, slot: str, draw: dict) -> Image.Image:
    accent = accent_for(slot)
    img = background(slot)
    d = ImageDraw.Draw(img)

    # top accent line
    d.rectangle((0, 0, W, 10), fill=accent)
    logo(d, 64, 46, 1.0)
    text(d, (126, 50), "LOTTERYSAMBAD", font("ExtraBold", 24), PAPER)
    text(d, (126 + text_len(d, "LOTTERYSAMBAD", font("ExtraBold", 24)), 50), ".HELP", font("Regular", 24), accent)
    text(d, (W - 64, 56), "18+  ·  PLAY RESPONSIBLY", font("SemiBold", 14), MUTED, anchor="ra")
    d.line((64, 104, W - 64, 104), fill=(255, 255, 255, 22), width=1)

    # draw meta
    state = STATE.get(slot, "")
    text(d, (64, 136), f"{state.upper()} STATE LOTTERY  ·  {SLOT_LABEL[slot]} DRAW", font("Bold", 19), accent)
    name = draw.get("displayName") or draw.get("drawName", "")
    name_f = font("Bold", 42)
    lines = wrap(d, name.upper(), name_f, W - 128)[:2]
    y = 172
    for line in lines:
        text(d, (64, y), line, name_f, PAPER)
        y += 50
    text(d, (64, y + 4), f"{record['dateLabel'].upper()}  ·  {record['weekday'].upper()}  ·  DRAW {draw.get('drawNumber','')}",
         font("SemiBold", 20), MUTED)

    # first prize card
    top = y + 58
    card_h = 240
    card = Image.new("RGBA", (W - 128, card_h), (0, 0, 0, 0))
    cd = ImageDraw.Draw(card)
    cd.rounded_rectangle((0, 0, W - 129, card_h - 1), radius=26, fill=with_alpha(accent, 18),
                         outline=with_alpha(accent, 120), width=2)
    img.alpha_composite(card, (64, top))
    d = ImageDraw.Draw(img)
    text(d, (96, top + 26), "1ST PRIZE  ·  1 WINNER", font("Bold", 19), accent)
    series = draw.get("series", "")
    sb = badge(d, (96, top + 58), series, accent, True, 24)
    number = draw.get("first", "")
    nf = font("ExtraBold", 108)
    text(d, (96 + sb[0] + 28, top + 46), number, nf, PAPER)
    text(d, (96, top + 176), AMOUNTS["1st"], font("Bold", 34), GOLD)
    text(d, (W - 96, top + 186), "All series", font("SemiBold", 18), MUTED, anchor="ra")
    text(d, (W - 96, top + 212), "Winning number applies to the series shown", font("Regular", 13), MUTED, anchor="ra")
    draw_stamp(img, slot, bool(draw.get("verified")), (W - 64 - 306, top + 26))

    # prize sections
    y2 = top + card_h + 40
    sections = [
        ("2ND PRIZE  ·  " + AMOUNTS["2nd"], draw["prizes"]["2nd"], 5, 2),
        ("3RD PRIZE  ·  " + AMOUNTS["3rd"], draw["prizes"]["3rd"], 5, 2),
        ("4TH PRIZE  ·  " + AMOUNTS["4th"], draw["prizes"]["4th"], 5, 2),
    ]
    for label, nums, cols, rows in sections:
        text(d, (64, y2), label, font("Bold", 18), accent)
        number_grid(d, nums, 64, y2 + 30, cols, rows, 190, 44, font("SemiBold", 30), PAPER)
        y2 += 30 + rows * 44 + 26

    # 5th prize
    text(d, (64, y2), "5TH PRIZE  ·  " + AMOUNTS["5th"], font("Bold", 18), accent)
    number_grid(d, draw["prizes"]["5th"], 64, y2 + 30, 10, 10, 95, 38, font("SemiBold", 24), PAPER)
    y2 += 30 + 10 * 38

    # footer
    d.line((64, H - 86, W - 64, H - 86), fill=(255, 255, 255, 22), width=1)
    text(d, (64, H - 66), "Verified against the official state lottery gazette", font("SemiBold", 15), PAPER)
    text(d, (64, H - 44), f"Source: {STATE.get(slot,'').lower()}lotteries.com  ·  Image & PDF: lotterysambad.help",
         font("Regular", 13), MUTED)
    text(d, (W - 64, H - 58), "LOTTERYSAMBAD.HELP", font("Bold", 14), accent, anchor="ra")
    return img


def render_og(draw: dict, record: dict, slot: str) -> Image.Image:
    W2, H2 = 1200, 630
    accent = accent_for(slot)
    img = Image.new("RGB", (W2, H2), INK).convert("RGBA")
    # accent glow
    glow = Image.new("RGBA", (W2, H2), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for i in range(12, 0, -1):
        r = int(700 * i / 12)
        gd.ellipse((W2 - 120 - r, -r, W2 - 120 + r, r), fill=with_alpha(accent, 7))
    glow = glow.filter(ImageFilter.GaussianBlur(40))
    img = Image.alpha_composite(img, glow)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, W2, 8), fill=accent)
    logo(d, 56, 44, 1.1)
    text(d, (124, 46), "LOTTERYSAMBAD.HELP", font("ExtraBold", 26), PAPER)
    text(d, (W2 - 56, 54), "OFFICIAL GAZETTE RESULTS", font("Bold", 15), accent, anchor="ra")

    text(d, (56, 132), f"{STATE.get(slot,'').upper()} STATE LOTTERY  ·  {SLOT_LABEL[slot]} DRAW", font("Bold", 18), accent)
    name = (draw.get("displayName") or draw.get("drawName", "")).upper()
    text(d, (56, 166), name, font("Bold", 36), PAPER)
    text(d, (56, 214), f"{record['dateLabel']}  ·  {record['weekday']}", font("SemiBold", 20), MUTED)

    # first prize
    text(d, (56, 286), "1ST PRIZE", font("Bold", 18), accent)
    text(d, (56, 316), f"{draw.get('series','')}  {draw.get('first','')}", font("ExtraBold", 92), PAPER)
    text(d, (58, 424), AMOUNTS["1st"], font("Bold", 32), GOLD)

    # right panel: 2nd/3rd/4th highlights
    px = 760
    d.rounded_rectangle((px, 270, W2 - 56, 540), radius=22, fill=CARD, outline=with_alpha(accent, 80), width=2)
    text(d, (px + 28, 296), "WINNING NUMBERS", font("Bold", 15), accent)
    yy = 334
    for label, key, color in [("2ND", "2nd", PAPER), ("3RD", "3rd", PAPER), ("4TH", "4th", PAPER)]:
        text(d, (px + 28, yy), label, font("Bold", 13), MUTED)
        nums = draw["prizes"][key][:4]
        text(d, (px + 78, yy - 3), "  ".join(nums), font("SemiBold", 16), color)
        yy += 46
    text(d, (px + 28, 480), "Full result, image & PDF:", font("Regular", 14), MUTED)
    text(d, (px + 28, 502), "lotterysambad.help", font("Bold", 20), accent)

    d.line((56, H2 - 66, W2 - 56, H2 - 66), fill=(255, 255, 255, 24), width=1)
    text(d, (56, H2 - 48), "Verified against the official gazette  ·  Free image & PDF  ·  18+", font("Regular", 15), MUTED)
    text(d, (W2 - 56, H2 - 48), record["dateShort"], font("Bold", 15), PAPER, anchor="ra")
    return img


# ---------------------------------------------------------------------------
# PDF
# ---------------------------------------------------------------------------

PDF_W, PDF_H = 595, 842
PDF_PAPER = (0.969, 0.945, 0.894)
PDF_INK = (0.027, 0.067, 0.055)
PDF_MUTED = (0.42, 0.48, 0.45)
PDF_GOLD = (0.914, 0.725, 0.286)
PDF_ACCENT = {
    "1pm": (0.949, 0.722, 0.294),
    "6pm": (0.239, 0.839, 0.753),
    "8pm": (0.655, 0.545, 0.980),
}

_pdf_fonts = {
    "sora": FONTS / "Sora-Regular.ttf",
    "sora-sb": FONTS / "Sora-SemiBold.ttf",
    "sora-b": FONTS / "Sora-Bold.ttf",
    "sora-xb": FONTS / "Sora-ExtraBold.ttf",
}
_pdf_metrics = {k: pymupdf.Font(fontfile=str(v)) for k, v in _pdf_fonts.items()}


def register_fonts(page) -> None:
    for name, path in _pdf_fonts.items():
        page.insert_font(fontname=name, fontfile=str(path))


def ptext(page, x, y, s, fname, size, color):
    page.insert_text((x, y), s, fontname=fname, fontsize=size, color=color)


def ptext_right(page, x, y, s, fname, size, color):
    w = _pdf_metrics[fname].text_length(s, size)
    page.insert_text((x - w, y), s, fontname=fname, fontsize=size, color=color)


def pwrap(page, x, y, s, fname, size, color, max_w, line_h):
    words = s.split()
    line = ""
    lines = []
    for word in words:
        trial = f"{line} {word}".strip()
        if _pdf_metrics[fname].text_length(trial, size) <= max_w or not line:
            line = trial
        else:
            lines.append(line)
            line = word
    if line:
        lines.append(line)
    for i, ln in enumerate(lines):
        ptext(page, x, y + i * line_h, ln, fname, size, color)
    return y + len(lines) * line_h


def render_pdf(record: dict, slot: str, draw: dict) -> pymupdf.Document:
    accent = PDF_ACCENT.get(slot, PDF_GOLD)
    doc = pymupdf.open()
    page = doc.new_page(width=PDF_W, height=PDF_H)
    register_fonts(page)
    page.draw_rect(pymupdf.Rect(0, 0, PDF_W, PDF_H), color=None, fill=PDF_PAPER)
    page.draw_rect(pymupdf.Rect(0, 0, PDF_W, 7), color=None, fill=accent)

    # header
    page.draw_rect(pymupdf.Rect(36, 28, 66, 49), color=None, fill=PDF_GOLD, radius=0.25)
    ptext(page, 41, 44, "LS", "sora-b", 11, PDF_INK)
    ptext(page, 74, 44, "LOTTERYSAMBAD.HELP", "sora-xb", 11, PDF_INK)
    ptext_right(page, PDF_W - 36, 43, "GAZETTE VERIFIED" if draw.get("verified") else "PUBLISHED",
                "sora-b", 8, accent)
    page.draw_line(pymupdf.Point(36, 58), pymupdf.Point(PDF_W - 36, 58), color=(0.85, 0.82, 0.75), width=0.6)

    # draw info
    ptext(page, 36, 82, f"{STATE.get(slot,'').upper()} STATE LOTTERY  ·  {SLOT_LABEL[slot]} DRAW", "sora-b", 8, accent)
    y = pwrap(page, 36, 104, (draw.get("displayName") or draw.get("drawName", "")).upper(), "sora-b", 17, PDF_INK, 420, 20)
    ptext(page, 36, y + 8, f"{record['dateLabel']}  ·  {record['weekday']}  ·  Draw {draw.get('drawNumber','')}",
          "sora-sb", 8, PDF_MUTED)

    # first prize box
    box_y = y + 22
    page.draw_rect(pymupdf.Rect(36, box_y, PDF_W - 36, box_y + 106), color=None, fill=(0.043, 0.098, 0.078), radius=0.12)
    ptext(page, 52, box_y + 20, "1ST PRIZE  ·  1 WINNER", "sora-b", 8, accent)
    page.draw_rect(pymupdf.Rect(52, box_y + 30, 92, box_y + 52), color=None, fill=accent, radius=0.25)
    ptext(page, 58, box_y + 45, draw.get("series", ""), "sora-b", 9, PDF_INK)
    ptext(page, 102, box_y + 65, draw.get("first", ""), "sora-xb", 38, (0.98, 0.96, 0.91))
    ptext(page, 52, box_y + 88, AMOUNTS["1st"], "sora-b", 15, PDF_GOLD)
    ptext_right(page, PDF_W - 52, box_y + 88, "All series", "sora-sb", 8, (0.65, 0.72, 0.69))

    # prize sections
    y2 = box_y + 130
    for label, key, cols in [("2ND PRIZE", "2nd", 5), ("3RD PRIZE", "3rd", 5), ("4TH PRIZE", "4th", 5)]:
        ptext(page, 36, y2, f"{label}  ·  {AMOUNTS[key]}", "sora-b", 8, accent)
        nums = draw["prizes"][key]
        for i, n in enumerate(nums):
            c, r = i % cols, i // cols
            ptext(page, 36 + c * 104, y2 + 20 + r * 18, n, "sora-sb", 12, PDF_INK)
        y2 += 64

    # 5th prize
    ptext(page, 36, y2, f"5TH PRIZE  ·  {AMOUNTS['5th']}", "sora-b", 8, accent)
    nums = draw["prizes"]["5th"]
    for i, n in enumerate(nums):
        c, r = i % 10, i // 10
        ptext(page, 36 + c * 52, y2 + 18 + r * 15, n, "sora-sb", 8.5, PDF_INK)
    y2 += 18 + 10 * 15 + 10

    # how-to-claim box + QR to the live result page
    claim_top = PDF_H - 184
    page.draw_rect(
        pymupdf.Rect(36, claim_top, PDF_W - 130, PDF_H - 70),
        color=None,
        fill=(0.933, 0.902, 0.827),
        radius=0.05,
    )
    ptext(page, 48, claim_top + 17, "HOW TO CLAIM", "sora-b", 7.5, accent)
    claim_lines = [
        "1. 3rd, 4th and 5th prizes match the last 4 digits of your ticket.",
        "2. 2nd prize matches all 5 digits; 1st prize also needs the series.",
        "3. Submit your claim to the official state lottery within 30 days.",
        "4. Never pay anyone to release a prize. Verify with the official site.",
    ]
    for i, line in enumerate(claim_lines):
        ptext(page, 48, claim_top + 31 + i * 11, line, "sora", 6.4, PDF_MUTED)

    dd = datetime.strptime(record["date"], "%Y-%m-%d").strftime("%d-%m-%Y")
    qr_url = f"https://lotterysambad.help/result/{record['date']}/{slot}/"
    qr = qrcode.QRCode(box_size=8, border=1)
    qr.add_data(qr_url)
    qr.make(fit=True)
    qr_img = qr.make_image(fill_color="#07110E", back_color="#F6F1E4").convert("RGB")
    qr_path = Path(tempfile.gettempdir()) / f"ls-qr-{record['date']}-{slot}.png"
    qr_img.save(qr_path)
    page.insert_image(pymupdf.Rect(PDF_W - 120, claim_top + 8, PDF_W - 42, claim_top + 86), filename=str(qr_path))
    ptext(page, PDF_W - 81, claim_top + 98, "Scan for live result", "sora-sb", 6, PDF_MUTED)

    # footer
    page.draw_line(pymupdf.Point(36, PDF_H - 58), pymupdf.Point(PDF_W - 36, PDF_H - 58), color=(0.85, 0.82, 0.75), width=0.6)
    ptext(page, 36, PDF_H - 42, "Verified against the official state lottery gazette. Numbers are transcribed and cross-checked; always confirm with the official source.",
          "sora", 6.5, PDF_MUTED)
    ptext(page, 36, PDF_H - 30, f"Official source: {draw.get('officialPdf','')}", "sora", 6.5, PDF_MUTED)
    ptext(page, 36, PDF_H - 18, "lotterysambad.help  ·  Independent archive, not affiliated with any state lottery. 18+  ·  Play responsibly.",
          "sora-sb", 6.5, PDF_MUTED)
    return doc


def record_hash(record: dict) -> str:
    payload = json.dumps(record, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    digest = hashlib.sha256()
    digest.update(f"{ASSET_VERSION}:{CODE_SIG}:{FONT_SIG}:".encode("utf-8"))
    digest.update(payload.encode("utf-8"))
    return digest.hexdigest()[:20]


def expected_files(record: dict, dd: str) -> list[Path]:
    outdir = RESULTS / record["date"]
    slots = [s for s in ("1pm", "6pm", "8pm") if s in (record.get("slots") or {})]
    files: list[Path] = []
    for slot in slots:
        stem = f"lottery-sambad-{slot}-{dd}"
        files.extend(
            [
                outdir / f"{stem}.png",
                outdir / f"{stem}.webp",
                outdir / f"{stem}-thumb.webp",
                outdir / f"{stem}.pdf",
                OG / f"{stem}.png",
            ]
        )
    if len(slots) > 1:
        files.append(outdir / f"lottery-sambad-results-{dd}.pdf")
    return files


def up_to_date(record: dict, dd: str, digest: str) -> bool:
    manifest = MANIFESTS / f"{record['date']}.json"
    if not manifest.exists():
        return False
    try:
        meta = json.loads(manifest.read_text(encoding="utf-8"))
    except Exception:
        return False
    if meta.get("hash") != digest:
        return False
    for path in expected_files(record, dd):
        if not path.exists() or path.stat().st_size < 1024:
            return False
    return True


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="regenerate every date")
    parser.add_argument("--date", help="regenerate a single ISO date")
    args = parser.parse_args()

    RESULTS.mkdir(parents=True, exist_ok=True)
    OG.mkdir(parents=True, exist_ok=True)
    MANIFESTS.mkdir(parents=True, exist_ok=True)
    count = 0
    skipped = 0
    for path in sorted(DRAWS.glob("*.json")):
        record = json.loads(path.read_text(encoding="utf-8"))
        date = record["date"]
        if args.date and date != args.date:
            continue
        dd = datetime.strptime(date, "%Y-%m-%d").strftime("%d-%m-%Y")
        outdir = RESULTS / date
        digest = record_hash(record)
        if not args.force and up_to_date(record, dd, digest):
            skipped += 1
            continue
        outdir.mkdir(parents=True, exist_ok=True)
        docs = []
        for slot in ("1pm", "6pm", "8pm"):
            draw = record["slots"].get(slot)
            if not draw:
                continue
            draw.setdefault("displayName", "Dear " + draw["drawName"].title())
            stem = f"lottery-sambad-{slot}-{dd}"
            png = outdir / f"{stem}.png"
            webp = outdir / f"{stem}.webp"
            thumb = outdir / f"{stem}-thumb.webp"
            pdf_path = outdir / f"{stem}.pdf"

            img = render_result(record, slot, draw)
            img.convert("RGB").save(png, "PNG", optimize=True)
            img.convert("RGB").save(webp, "WEBP", quality=88, method=4)
            img.convert("RGB").resize((540, 810), Image.LANCZOS).save(thumb, "WEBP", quality=82, method=4)

            og = render_og(draw, record, slot)
            og.convert("RGB").save(OG / f"{stem}.png", "PNG", optimize=True)

            doc = render_pdf(record, slot, draw)
            doc.save(pdf_path, garbage=4, deflate=True)
            docs.append((slot, draw, pdf_path))
            doc.close()
            count += 1
            print(f"  {date} {slot} -> {stem}")

        if len(docs) > 1:
            combined = pymupdf.open()
            # cover
            cover = combined.new_page(width=PDF_W, height=PDF_H)
            register_fonts(cover)
            cover.draw_rect(pymupdf.Rect(0, 0, PDF_W, PDF_H), color=None, fill=PDF_PAPER)
            cover.draw_rect(pymupdf.Rect(0, 0, PDF_W, 7), color=None, fill=PDF_GOLD)
            ptext(cover, 36, 60, "LOTTERYSAMBAD.HELP", "sora-xb", 12, PDF_INK)
            ptext(cover, 36, 130, "Lottery Sambad Results", "sora-xb", 30, PDF_INK)
            ptext(cover, 36, 164, record["dateLabel"] + "  ·  " + record["weekday"], "sora-sb", 12, PDF_MUTED)
            yy = 220
            for slot, draw, _p in docs:
                accent = PDF_ACCENT.get(slot, PDF_GOLD)
                cover.draw_rect(pymupdf.Rect(36, yy, PDF_W - 36, yy + 92), color=None, fill=(0.043, 0.098, 0.078), radius=0.12)
                ptext(cover, 52, yy + 22, f"{SLOT_LABEL[slot]} DRAW  ·  {draw.get('series','')}", "sora-b", 9, accent)
                ptext(cover, 52, yy + 52, draw.get("first", ""), "sora-xb", 26, (0.98, 0.96, 0.91))
                ptext(cover, 52, yy + 76, (draw.get("displayName") or "").upper(), "sora", 7, (0.65, 0.72, 0.69))
                yy += 108
            ptext(cover, 36, PDF_H - 40, "Free result images and PDFs at lotterysambad.help", "sora-sb", 8, PDF_MUTED)
            for _slot, _draw, pdf_path in docs:
                src = pymupdf.open(pdf_path)
                combined.insert_pdf(src)
                src.close()
            combined.save(outdir / f"lottery-sambad-results-{dd}.pdf", garbage=4, deflate=True)
            combined.close()

        (MANIFESTS / f"{date}.json").write_text(
            json.dumps(
                {
                    "date": date,
                    "hash": digest,
                    "slots": [s for s in ("1pm", "6pm", "8pm") if s in record.get("slots", {})],
                    "generatedAt": datetime.now(IST).isoformat(timespec="seconds"),
                },
                indent=2,
            ),
            encoding="utf-8",
        )

    # default OG image
    make_default_og()
    make_icons()
    print(f"Generated {count} draw asset sets ({skipped} dates up to date)")


def make_default_og() -> None:
    W2, H2 = 1200, 630
    img = Image.new("RGB", (W2, H2), INK).convert("RGBA")
    glow = Image.new("RGBA", (W2, H2), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for i in range(12, 0, -1):
        r = int(760 * i / 12)
        gd.ellipse((W2 - 140 - r, -r, W2 - 140 + r, r), fill=(233, 185, 73, 7))
    glow = glow.filter(ImageFilter.GaussianBlur(40))
    img = Image.alpha_composite(img, glow)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, W2, 8), fill=GOLD)
    logo(d, 56, 44, 1.1)
    text(d, (124, 46), "LOTTERYSAMBAD.HELP", font("ExtraBold", 26), PAPER)
    text(d, (56, 140), "Lottery Sambad results,", font("Bold", 54), PAPER)
    text(d, (56, 204), "verified against the gazette.", font("Bold", 54), PAPER)
    text(d, (56, 292), "1 PM  ·  6 PM  ·  8 PM   |   Nagaland & Sikkim State Lotteries", font("SemiBold", 21), MUTED)
    text(d, (56, 340), "Full numbers, result images and PDFs. Free. Updated within minutes.", font("Regular", 18), MUTED)
    d.rounded_rectangle((56, 410, 380, 470), radius=30, fill=GOLD)
    text(d, (218, 440), "Check your ticket", font("Bold", 19), INK, anchor="mm")
    d.rounded_rectangle((404, 410, 620, 470), radius=30, outline=with_alpha(PAPER, 120), width=2)
    text(d, (512, 440), "Old results", font("Bold", 19), PAPER, anchor="mm")
    text(d, (56, H2 - 54), "Official source links  ·  Verified timestamps  ·  18+", font("Regular", 15), MUTED)
    text(d, (W2 - 56, H2 - 54), "lotterysambad.help", font("Bold", 15), GOLD, anchor="ra")
    img.convert("RGB").save(OG / "default.png", "PNG", optimize=True)


def make_icons() -> None:
    icons = ASSETS / "icons"
    icons.mkdir(parents=True, exist_ok=True)
    for size in (192, 512):
        img = Image.new("RGB", (size, size), INK)
        d = ImageDraw.Draw(img)
        pad = int(size * 0.14)
        # gold ticket
        tw, th = size - pad * 2, int((size - pad * 2) * 0.68)
        x0, y0 = pad, (size - th) // 2
        d.rounded_rectangle((x0, y0, x0 + tw, y0 + th), radius=int(size * 0.08), fill=GOLD)
        nr = int(size * 0.055)
        cy = y0 + th // 2
        d.ellipse((x0 - nr, cy - nr, x0 + nr, cy + nr), fill=INK)
        d.ellipse((x0 + tw - nr, cy - nr, x0 + tw + nr, cy + nr), fill=INK)
        d.text((size / 2, cy - 2), "LS", font=font("ExtraBold", int(size * 0.24)), fill=INK, anchor="mm")
        img.save(icons / f"icon-{size}.png", "PNG", optimize=True)
    # apple touch icon 180
    src = Image.open(icons / "icon-192.png")
    src.resize((180, 180), Image.LANCZOS).save(icons / "apple-touch-icon.png", "PNG", optimize=True)


if __name__ == "__main__":
    main()

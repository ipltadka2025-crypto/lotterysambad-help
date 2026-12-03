"""Decode-check every generated result asset: PNG/WebP via Pillow, PDFs via PyMuPDF."""
from pathlib import Path
import sys
from PIL import Image
import fitz

root = Path("assets/results")
errors = []
counts = {"png": 0, "webp": 0, "pdf": 0}
sizes = {}

for p in sorted(root.rglob("*")):
    if not p.is_file():
        continue
    suf = p.suffix.lower()
    if suf in (".png", ".webp"):
        try:
            with Image.open(p) as im:
                im.verify()
            with Image.open(p) as im:
                w, h = im.size
            counts[suf[1:]] += 1
            if w < 200 or h < 200:
                errors.append(f"{p}: suspicious size {w}x{h}")
        except Exception as exc:
            errors.append(f"{p}: {exc}")
    elif suf == ".pdf":
        try:
            with fitz.open(p) as doc:
                pages = doc.page_count
                text = doc[0].get_text().strip()
            counts["pdf"] += 1
            sizes[p.name] = pages
            if pages < 1:
                errors.append(f"{p}: no pages")
            if len(text) < 20:
                errors.append(f"{p}: first page has too little text ({len(text)} chars)")
        except Exception as exc:
            errors.append(f"{p}: {exc}")

print(f"PNG {counts['png']}  WebP {counts['webp']}  PDF {counts['pdf']}")
print(f"PDF pages: min {min(sizes.values())} max {max(sizes.values())}")
if errors:
    print(f"ERRORS {len(errors)}")
    for e in errors[:30]:
        print(" ", e)
    sys.exit(1)
print("All generated assets decode cleanly.")

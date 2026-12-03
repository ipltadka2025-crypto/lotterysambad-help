#!/usr/bin/env python3
"""Prepare static font instances for image/PDF generation and WOFF2 subsets for the site."""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "pipeline" / "fonts"
WEB = ROOT / "src" / "static" / "assets" / "fonts"
WEB.mkdir(parents=True, exist_ok=True)

LATIN = "U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2013-2014,U+2018-201D,U+2022,U+20B9,U+2212"
BENGALI = "U+0020-007E,U+00A0-00FF,U+0980-09FF,U+2013-2014,U+2018-201D,U+2022,U+20B9"


def static_instance(src: Path, axes: dict[str, float], dest: Path) -> None:
    font = TTFont(src)
    instance = instantiateVariableFont(font, axes, inplace=False, updateFontNames=True)
    instance.save(dest)
    print(f"  {dest.name}: {dest.stat().st_size:,} bytes")


def subset(src: Path, dest: Path, unicodes: str) -> None:
    cmd = [
        sys.executable,
        "-m",
        "fontTools.subset",
        str(src),
        f"--unicodes={unicodes}",
        "--layout-features=*",
        "--flavor=woff2",
        f"--output-file={dest}",
    ]
    subprocess.run(cmd, check=True)
    print(f"  {dest.name}: {dest.stat().st_size:,} bytes")


def main() -> None:
    sora = FONTS / "Sora-Variable.ttf"
    fraunces = FONTS / "Fraunces-Variable.ttf"
    fraunces_italic = FONTS / "Fraunces-Italic-Variable.ttf"
    bengali = FONTS / "NotoSansBengali-Variable.ttf"

    print("Static instances for assets:")
    static_instance(sora, {"wght": 400}, FONTS / "Sora-Regular.ttf")
    static_instance(sora, {"wght": 600}, FONTS / "Sora-SemiBold.ttf")
    static_instance(sora, {"wght": 700}, FONTS / "Sora-Bold.ttf")
    static_instance(sora, {"wght": 800}, FONTS / "Sora-ExtraBold.ttf")
    static_instance(fraunces, {"wght": 600, "opsz": 72}, FONTS / "Fraunces-SemiBold.ttf")
    static_instance(
        fraunces_italic, {"wght": 600, "opsz": 72}, FONTS / "Fraunces-SemiBoldItalic.ttf"
    )

    print("WOFF2 subsets for the website:")
    subset(sora, WEB / "sora-latin.woff2", LATIN)
    subset(FONTS / "Fraunces-SemiBold.ttf", WEB / "fraunces-semibold.woff2", LATIN)
    subset(
        FONTS / "Fraunces-SemiBoldItalic.ttf",
        WEB / "fraunces-semibold-italic.woff2",
        LATIN,
    )
    subset(bengali, WEB / "noto-bengali.woff2", BENGALI)


if __name__ == "__main__":
    main()

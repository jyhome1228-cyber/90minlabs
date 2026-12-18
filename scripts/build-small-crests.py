#!/usr/bin/env python3
"""Render 162 trusted, repository-local club SVGs to small square WebP crests.

Source SVGs and metadata are tracked in data/club-crest-manifest.json. Images are
saved unmodified for archival/reference, while the UI uses retina-sized, cached
WebP thumbnails to avoid decoding very complex SVGs in a scrollable club list.
"""
from __future__ import annotations

import io
import json
from pathlib import Path

import cairosvg
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "data/club-crest-manifest.json"
DEST = ROOT / "assets/club-crests-96"
MAX_TOTAL_BYTES = 3_500_000
CANVAS = 128
CONTENT = 116


def convert(record: dict[str, str]) -> int:
    source = ROOT / record["localPath"]
    expected = source.relative_to(ROOT).as_posix()
    if not expected.startswith("assets/club-crests/") or source.suffix != ".svg":
        raise ValueError(f"Untrusted SVG path: {source}")
    if not source.is_file():
        raise FileNotFoundError(source)

    # Rendering to a fixed transparent viewport preserves the SVG viewBox,
    # and cropping its alpha bounds removes excessive margins.
    rendered = cairosvg.svg2png(bytestring=source.read_bytes(),
                                output_width=160, output_height=160, unsafe=False)
    image = Image.open(io.BytesIO(rendered)).convert("RGBA")
    bounds = image.getchannel("A").getbbox()
    if bounds is None:
        raise ValueError(f"Rendered crest is fully transparent: {record['clubId']}")
    image = ImageOps.contain(image.crop(bounds), (CONTENT, CONTENT),
                             method=Image.Resampling.LANCZOS)
    sheet = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    sheet.alpha_composite(image, ((CANVAS - image.width) // 2,
                                  (CANVAS - image.height) // 2))

    out = DEST / (source.stem + ".webp")
    sheet.save(out, "WEBP", quality=88, method=5, lossless=False)
    return out.stat().st_size


def main() -> None:
    metadata = json.loads(MANIFEST.read_text(encoding="utf-8"))
    entries = metadata["clubs"]
    if len(entries) != 162:
        raise ValueError(f"Expected 162 club logos, got {len(entries)}")
    DEST.mkdir(parents=True, exist_ok=True)
    expected = set()
    total = 0
    for n, record in enumerate(entries, start=1):
        filename = Path(record["localPath"]).stem + ".webp"
        if filename in expected:
            raise ValueError(f"Output name collision: {filename}")
        expected.add(filename)
        size = convert(record)
        total += size
        print(f"[{n:03d}/{len(entries)}] {record['clubId']}: {size} bytes", flush=True)

    # Remove thumbnails of clubs not present in the current manifest.
    for leftover in DEST.glob("*.webp"):
        if leftover.name not in expected:
            leftover.unlink()
    if len(list(DEST.glob("*.webp"))) != len(entries):
        raise AssertionError("Local badge count is incomplete")
    if total > MAX_TOTAL_BYTES:
        raise AssertionError(f"Badge thumbnails unexpectedly large: {total} bytes")
    print(f"OK: 162 WebP crests, {total:,} bytes combined (128px retina), "
          f"source SVG files unchanged.", flush=True)


if __name__ == "__main__":
    main()

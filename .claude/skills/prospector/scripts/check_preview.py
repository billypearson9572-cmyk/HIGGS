#!/usr/bin/env python3
"""Gate a prospector preview before it is deployed.

Usage: check_preview.py path/to/index.html

Exits 0 when the page is safe to publish, 1 with a list of failures otherwise.
It checks the things that must be true of every preview no matter how it was
designed: it is labelled, it cannot be indexed, it can be claimed, nothing is
left unfilled, and it loads nothing from anywhere else.
"""
import re
import sys
from pathlib import Path

MAX_BYTES = 250_000


def check(html: str) -> list[str]:
    fails = []
    low = html.lower()

    if re.search(r"\{\{[^}]*\}\}", html):
        left = sorted(set(re.findall(r"\{\{[^}]*\}\}", html)))
        fails.append(f"unfilled tokens: {', '.join(left[:8])}")

    if not re.search(r'<meta[^>]+name=["\']robots["\'][^>]+noindex', low):
        fails.append('missing <meta name="robots" content="noindex, nofollow">')

    title = re.search(r"<title>(.*?)</title>", html, re.S | re.I)
    if not title or "(concept preview)" not in title.group(1).lower():
        fails.append('<title> must end with "(concept preview)"')

    banner = re.search(r'<div[^>]+data-vp=["\']banner["\'].*?</div>\s*</div>', html, re.S)
    if not banner:
        fails.append('missing the concept banner (data-vp="banner")')
    else:
        b = banner.group(0).lower()
        for needle, why in [
            ("concept preview", "say it is a concept preview"),
            ("voltara digital", "name Voltara Digital"),
            ("not their official site", "say it is not the official site"),
            ("mailto:", "give the takedown email"),
        ]:
            if needle not in b:
                fails.append(f"banner must {why}")
        body_at = low.find("<body")
        if body_at != -1 and html.find(banner.group(0)) - body_at > 400:
            fails.append("banner must be the first thing in <body>")

    if 'data-vp="claim"' not in html or "data-vp-open" not in html:
        fails.append("missing the claim button or dialog")

    cfg = re.search(r"window\.VOLTARA_PREVIEW\s*=\s*\{(.*?)\};", html, re.S)
    if not cfg:
        fails.append("missing the VOLTARA_PREVIEW config block")
    else:
        for key in ("business", "slug", "claimEmail", "growthUrl"):
            m = re.search(rf'{key}\s*:\s*"([^"]*)"', cfg.group(1))
            if not m or not m.group(1).strip():
                fails.append(f"config: {key} is empty")
        slug = re.search(r'slug\s*:\s*"([^"]*)"', cfg.group(1))
        if slug and not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug.group(1)):
            fails.append("config: slug must be lowercase letters, digits and hyphens")
        biz = re.search(r'business\s*:\s*"([^"]*)"', cfg.group(1))
        if biz and banner and biz.group(1) and biz.group(1) not in banner.group(0):
            fails.append("banner does not name the same business as the config")

    # Nothing loaded from elsewhere: no trackers, fonts, CDNs or hotlinked images.
    for tag, attr in re.findall(
        r'<(script|link|img|iframe|video|audio|source)\b[^>]*?\b(?:src|href)=["\'](https?:)?//', low
    ):
        fails.append(f"<{tag}> loads an external resource; previews must be self-contained")
        break
    if re.search(r"url\(\s*['\"]?(https?:)?//", low) or "@import" in low:
        fails.append("CSS loads an external resource")

    # A preview must never collect a customer's enquiry on the business's behalf.
    forms = re.findall(r"<form\b[^>]*>", html, re.I)
    if any("data-vp-form" not in f for f in forms):
        fails.append("only the claim form is allowed; remove other forms")

    for word in ("lorem ipsum", "testimonial", "placeholder text", "your business name"):
        if word in low:
            fails.append(f'contains "{word}"')

    if "\u2014" in html:
        fails.append("contains an em dash; use plain punctuation")

    if not re.search(r'href=["\']tel:\+?[0-9]', html):
        fails.append("no tap-to-call link with a real number")

    size = len(html.encode("utf-8"))
    if size > MAX_BYTES:
        fails.append(f"page is {size:,} bytes; keep it under {MAX_BYTES:,}")

    return fails


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    path = Path(sys.argv[1])
    fails = check(path.read_text(encoding="utf-8"))
    if fails:
        print(f"FAIL {path}")
        for f in fails:
            print(f"  - {f}")
        return 1
    print(f"OK   {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

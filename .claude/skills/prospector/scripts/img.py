#!/usr/bin/env python3
"""Image and colour tooling for the prospector. Frozen interface: every command
prints one JSON object on stdout and exits non-zero (with {"error": ...}) on failure.

  img.py info <file>
  img.py photo <src> <outdir> <name> [--max 1600] [--small 800] [--quality 78]
  img.py logo <src> <outdir> [--name logo] [--svg original.svg]
  img.py palette <src> [--k 6] [--keep-bg]
  img.py tokens --brand "#hex" [--accent "#hex"] [--paper warm|cool|white|brand|"#hex"] [--dark]
  img.py og <src> <out.jpg> [--w 1200] [--h 630] [--focus "50% 30%"]
  img.py contrast "#a" "#b"

Source images are untrusted downloads: run as `python3 -I img.py ...`.
"""
import argparse
import colorsys
import json
import os
import shutil
import sys

from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = 80_000_000


# ---------- colour maths ----------

def hex_to_rgb(h):
    h = h.strip().lstrip('#')
    if len(h) == 3:
        h = ''.join(c * 2 for c in h)
    if len(h) != 6:
        raise ValueError(f'bad colour: {h}')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def rgb_to_hex(rgb):
    return '#%02x%02x%02x' % tuple(max(0, min(255, int(round(c)))) for c in rgb[:3])


def rel_luma(rgb):
    def lin(c):
        c = c / 255
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = rgb[:3]
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)


def contrast(a, b):
    la, lb = rel_luma(a), rel_luma(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


def hls(rgb):
    r, g, b = (c / 255 for c in rgb[:3])
    return colorsys.rgb_to_hls(r, g, b)  # h, l, s


def from_hls(h, l, s):
    return tuple(round(c * 255) for c in colorsys.hls_to_rgb(h % 1.0, max(0, min(1, l)), max(0, min(1, s))))


def mix(a, b, t):
    """t=0 -> a, t=1 -> b."""
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def dist(a, b):
    return sum((a[i] - b[i]) ** 2 for i in range(3)) ** 0.5


def toward_contrast(colour, against, target, darken=True):
    """Move `colour` darker (or lighter) until it reaches `target` contrast against `against`."""
    h, l, s = hls(colour)
    c = colour
    for _ in range(60):
        if contrast(c, against) >= target:
            return c
        l = l - 0.015 if darken else l + 0.015
        if l <= 0 or l >= 1:
            break
        c = from_hls(h, l, s)
    return c


def best_ink(bg, target=4.5):
    white, black = (255, 255, 255), (17, 17, 17)
    cw, cb = contrast(white, bg), contrast(black, bg)
    # Prefer white on anything it clears AA on: white on a brand colour reads as a brand, black reads as a warning sign.
    if cw >= target:
        return white
    if cb >= target:
        return black
    return white if cw >= cb else black


# ---------- image helpers ----------

def open_image(path):
    im = Image.open(path)
    fmt = im.format
    try:
        im.seek(0)
    except Exception:
        pass
    im = ImageOps.exif_transpose(im)
    im.format = fmt  # exif_transpose returns a copy without it
    return im


def pixels(im):
    """All pixels as a flat sequence, on old and new Pillow alike."""
    get = getattr(im, 'get_flattened_data', None)
    return get() if get else im.getdata()


def has_alpha(im):
    if im.mode in ('RGBA', 'LA'):
        return im.getchannel('A').getextrema()[0] < 250
    if im.mode == 'P' and 'transparency' in im.info:
        return True
    return False


def quantised(im, n=16, size=360):
    """[(rgb, weight)] sorted by weight, ignoring fully transparent pixels.

    Sampled with NEAREST so thin lettering keeps its true colour instead of being
    averaged into the background."""
    rgba = im.convert('RGBA')
    rgba.thumbnail((size, size), Image.Resampling.NEAREST)
    opaque = [p for p in pixels(rgba) if p[3] > 160]
    if not opaque:
        return []
    flat = Image.new('RGB', (len(opaque), 1))
    flat.putdata([p[:3] for p in opaque])
    q = flat.quantize(colors=n, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()
    counts = sorted(q.getcolors(), reverse=True)
    total = float(len(opaque))
    return [((pal[i * 3], pal[i * 3 + 1], pal[i * 3 + 2]), c / total) for c, i in counts]


def is_neutral(rgb):
    h, l, s = hls(rgb)
    spread = max(rgb) - min(rgb)
    return spread < 26 or l > 0.94 or l < 0.07 or s < 0.12


def merge_similar(colours, threshold=42):
    out = []
    for rgb, w in colours:
        for item in out:
            if dist(item[0], rgb) < threshold:
                tw = item[1] + w
                item[0] = tuple((item[0][i] * item[1] + rgb[i] * w) / tw for i in range(3))
                item[1] = tw
                break
        else:
            out.append([tuple(rgb), w])
    return [(tuple(round(c) for c in rgb), w) for rgb, w in out]


def drop_blends(colours, bg):
    """Remove anti-aliasing fringe: colours that sit on the line between the
    background and a heavier colour are edges, not brand colours."""
    if bg is None:
        return colours
    keep = []
    ordered = sorted(colours, key=lambda cw: -cw[1])
    for i, (c, w) in enumerate(ordered):
        fringe = False
        for d, dw in ordered:
            if d == c or dw < w * 0.6:
                continue
            axis = [d[k] - bg[k] for k in range(3)]
            length2 = sum(a * a for a in axis)
            if length2 < 1:
                continue
            t = sum((c[k] - bg[k]) * axis[k] for k in range(3)) / length2
            if not 0.08 < t < 0.92:
                continue
            foot = [bg[k] + axis[k] * t for k in range(3)]
            if dist(c, foot) < 20:
                fringe = True
                break
        if not fringe:
            keep.append((c, w))
    return keep


def describe(rgb, w):
    h, l, s = hls(rgb)
    return {'hex': rgb_to_hex(rgb), 'weight': round(w, 4), 'sat': round(s, 3), 'luma': round(rel_luma(rgb), 3)}


def corner_background(im):
    """Return the background colour if the four corners agree, else None."""
    rgb = im.convert('RGB')
    w, h = rgb.size
    k = max(2, min(w, h) // 40)
    samples = []
    for box in ((0, 0, k, k), (w - k, 0, w, k), (0, h - k, k, h), (w - k, h - k, w, h)):
        patch = rgb.crop(box).resize((1, 1), Image.Resampling.BOX)
        samples.append(patch.getpixel((0, 0)))
    base = samples[0]
    if all(dist(base, s) < 24 for s in samples):
        return tuple(round(sum(s[i] for s in samples) / 4) for i in range(3))
    return None


def trim(im, bg, alpha, pad_ratio=0.04):
    if alpha:
        bbox = im.convert('RGBA').getchannel('A').point(lambda a: 255 if a > 12 else 0).getbbox()
    elif bg is not None:
        rgb = im.convert('RGB')
        diff = Image.new('L', rgb.size)
        diff.putdata([255 if dist(p, bg) > 30 else 0 for p in pixels(rgb)])
        bbox = diff.getbbox()
    else:
        bbox = None
    if not bbox:
        return im
    w, h = im.size
    pad = int(max(bbox[2] - bbox[0], bbox[3] - bbox[1]) * pad_ratio)
    box = (max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(w, bbox[2] + pad), min(h, bbox[3] + pad))
    return im.crop(box)


def parse_focus(focus):
    try:
        x, y = focus.replace('%', '').split()
        return float(x) / 100, float(y) / 100
    except Exception:
        return 0.5, 0.5


def cover(im, w, h, focus='50% 50%'):
    fx, fy = parse_focus(focus)
    sw, sh = im.size
    scale = max(w / sw, h / sh)
    nw, nh = max(w, round(sw * scale)), max(h, round(sh * scale))
    im = im.resize((nw, nh), Image.Resampling.LANCZOS)
    left = round((nw - w) * fx)
    top = round((nh - h) * fy)
    return im.crop((left, top, left + w, top + h))


# ---------- commands ----------

def cmd_info(a):
    im = open_image(a.file)
    return {'w': im.size[0], 'h': im.size[1], 'format': im.format, 'mode': im.mode,
            'has_alpha': has_alpha(im), 'bytes': os.path.getsize(a.file)}


def cmd_photo(a):
    im = open_image(a.src)
    if has_alpha(im):
        base = Image.new('RGB', im.size, (255, 255, 255))
        base.paste(im.convert('RGBA'), mask=im.convert('RGBA').getchannel('A'))
        im = base
    else:
        im = im.convert('RGB')
    os.makedirs(a.outdir, exist_ok=True)
    w0, h0 = im.size
    files = []
    widths = []
    for target in (a.max, a.small):
        wt = min(target, w0)
        if wt in widths:
            continue
        widths.append(wt)
        ht = round(h0 * wt / w0)
        out = im if wt == w0 else im.resize((wt, ht), Image.Resampling.LANCZOS)
        name = f'{a.name}-{wt}.webp'
        path = os.path.join(a.outdir, name)
        out.save(path, 'WEBP', quality=a.quality, method=6)
        files.append({'file': name, 'w': wt, 'h': ht, 'bytes': os.path.getsize(path)})
    tiny = im.resize((1, 1), Image.Resampling.BOX).getpixel((0, 0))
    return {'files': files, 'w': files[0]['w'], 'h': files[0]['h'], 'source_w': w0, 'source_h': h0,
            'dominant': rgb_to_hex(tiny), 'luma': round(rel_luma(tiny), 3)}


def cmd_logo(a):
    im = open_image(a.src)
    alpha = has_alpha(im)
    im = im.convert('RGBA')
    bg = None if alpha else corner_background(im)
    im = trim(im, bg, alpha)
    os.makedirs(a.outdir, exist_ok=True)

    if alpha:
        kind, bg_hex = 'transparent', None
    elif bg is None:
        kind, bg_hex = 'photo', None  # busy background: not a clean logo, treat as a picture
    else:
        bg_hex = rgb_to_hex(bg)
        l = rel_luma(bg)
        spread = max(bg) - min(bg)
        kind = 'light' if (l > 0.80 and spread < 30) else 'dark' if l < 0.06 else 'color'

    colours = quantised(im, 16)
    if bg is not None:
        colours = [(c, w) for c, w in colours if dist(c, bg) > 34]
    colours = drop_blends(merge_similar(colours), bg if bg is not None else ((255, 255, 255) if alpha else None))
    total = sum(w for _, w in colours) or 1
    colours = [(c, w / total) for c, w in colours]
    colours.sort(key=lambda cw: -cw[1])
    brandish = [describe(c, w) for c, w in colours if not is_neutral(c)]
    neutrals = [describe(c, w) for c, w in colours if is_neutral(c)]
    fg_luma = sum(rel_luma(c) * w for c, w in colours) / (sum(w for _, w in colours) or 1) if colours else 0.5
    ink = 'dark' if fg_luma < 0.28 else 'light' if fg_luma > 0.62 else 'mixed'

    out = im
    if out.size[0] > 640:
        out = out.resize((640, round(out.size[1] * 640 / out.size[0])), Image.Resampling.LANCZOS)
    name = f'{a.name}.png'
    path = os.path.join(a.outdir, name)
    out.save(path, 'PNG', optimize=True)
    result = {'file': name, 'w': out.size[0], 'h': out.size[1], 'aspect': round(out.size[0] / out.size[1], 3),
              'bg': kind, 'bg_hex': bg_hex, 'ink': ink, 'mono': len(brandish) <= 1 and len(colours) <= 3,
              'colors': brandish[:5], 'neutrals': neutrals[:3], 'bytes': os.path.getsize(path)}
    if a.svg:
        svg_name = f'{a.name}.svg'
        shutil.copyfile(a.svg, os.path.join(a.outdir, svg_name))
        result['svg'] = svg_name

    # Square icons: the mark on its own background (or white for transparent dark marks, near-black for light marks).
    plate = bg if bg is not None else ((17, 17, 17) if ink == 'light' else (255, 255, 255))
    for size in (180, 32):
        canvas = Image.new('RGBA', (size, size), tuple(plate) + (255,))
        inner = int(size * 0.76)
        mark = im.copy()
        mark.thumbnail((inner, inner), Image.Resampling.LANCZOS)
        canvas.alpha_composite(mark, ((size - mark.size[0]) // 2, (size - mark.size[1]) // 2))
        canvas.convert('RGB').save(os.path.join(a.outdir, f'icon-{size}.png'), 'PNG', optimize=True)
    result['icons'] = ['icon-180.png', 'icon-32.png']
    result['icon_bg'] = rgb_to_hex(plate)
    return result


def cmd_palette(a):
    im = open_image(a.src)
    bg = None if (a.keep_bg or has_alpha(im)) else corner_background(im)
    colours = quantised(im, 18)
    if bg is not None:
        colours = [(c, w) for c, w in colours if dist(c, bg) > 34]
    colours = drop_blends(merge_similar(colours), bg)
    total = sum(w for _, w in colours) or 1
    colours = [(c, w / total) for c, w in colours]
    colours.sort(key=lambda cw: -(cw[1] * (0.35 + hls(cw[0])[2])))
    vivid = [describe(c, w) for c, w in colours if not is_neutral(c)][:a.k]
    neutrals = [describe(c, w) for c, w in colours if is_neutral(c)][:4]
    return {'colors': vivid, 'neutrals': neutrals, 'bg_hex': rgb_to_hex(bg) if bg else None}


def paper_for(kind, brand, dark):
    h, l, s = hls(brand)
    if kind.startswith('#'):
        return hex_to_rgb(kind)
    if dark:
        return {'warm': from_hls(0.08, 0.075, 0.18), 'cool': from_hls(0.60, 0.085, 0.22),
                'white': (14, 14, 15), 'brand': from_hls(h, 0.08, min(s, 0.30))}.get(kind, (14, 14, 15))
    return {'warm': from_hls(0.105, 0.945, 0.42), 'cool': from_hls(0.58, 0.968, 0.30),
            'white': (255, 255, 255), 'brand': from_hls(h, 0.966, min(s, 0.32))}.get(kind, (255, 255, 255))


def cmd_tokens(a):
    brand = hex_to_rgb(a.brand)
    paper = paper_for(a.paper, brand, a.dark)
    h, l, s = hls(brand)
    if a.dark:
        ink = from_hls(h, 0.93, min(s, 0.12))
        brand_text = toward_contrast(brand, paper, 4.5, darken=False)
        brand_deep = from_hls(h, min(0.92, l + 0.14), s)
        paper2 = from_hls(*[v for v in (hls(paper)[0], hls(paper)[1] + 0.035, hls(paper)[2])])
    else:
        ink = from_hls(h, 0.085, min(s, 0.22))
        brand_text = toward_contrast(brand, paper, 4.5, darken=True)
        brand_deep = from_hls(h, max(0.06, l * 0.62), min(1, s * 1.05))
        ph, pl, ps = hls(paper)
        paper2 = from_hls(ph, pl - 0.035, ps)
    ink2 = toward_contrast(mix(ink, paper, 0.38), paper, 4.6, darken=not a.dark)
    rule = mix(ink, paper, 0.84)
    brand_tint = mix(brand, paper, 0.90)
    accent = hex_to_rgb(a.accent) if a.accent else ink
    tokens = {
        '--brand': rgb_to_hex(brand),
        '--brand-ink': rgb_to_hex(best_ink(brand)),
        '--brand-deep': rgb_to_hex(brand_deep),
        '--brand-deep-ink': rgb_to_hex(best_ink(brand_deep)),
        '--brand-tint': rgb_to_hex(brand_tint),
        '--brand-text': rgb_to_hex(brand_text),
        '--accent': rgb_to_hex(accent),
        '--accent-ink': rgb_to_hex(best_ink(accent)),
        '--ink': rgb_to_hex(ink),
        '--ink-2': rgb_to_hex(ink2),
        '--paper': rgb_to_hex(paper),
        '--paper-2': rgb_to_hex(paper2),
        '--rule': rgb_to_hex(rule),
    }
    checks = {
        'ink_on_paper': round(contrast(ink, paper), 2),
        'ink2_on_paper': round(contrast(ink2, paper), 2),
        'brand_ink_on_brand': round(contrast(hex_to_rgb(tokens['--brand-ink']), brand), 2),
        'brand_text_on_paper': round(contrast(brand_text, paper), 2),
        'brand_on_paper': round(contrast(brand, paper), 2),
        'accent_ink_on_accent': round(contrast(hex_to_rgb(tokens['--accent-ink']), accent), 2),
    }
    css = ':root{' + ';'.join(f'{k}:{v}' for k, v in tokens.items()) + '}'
    return {'tokens': tokens, 'contrast': checks, 'css': css}


def cmd_og(a):
    im = open_image(a.src).convert('RGB')
    out = cover(im, a.w, a.h, a.focus)
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    out.save(a.out, 'JPEG', quality=82, optimize=True, progressive=True)
    return {'file': os.path.basename(a.out), 'w': a.w, 'h': a.h, 'bytes': os.path.getsize(a.out)}


def cmd_contrast(a):
    return {'ratio': round(contrast(hex_to_rgb(a.a), hex_to_rgb(a.b)), 2)}


def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest='cmd', required=True)

    s = sub.add_parser('info'); s.add_argument('file'); s.set_defaults(fn=cmd_info)

    s = sub.add_parser('photo'); s.add_argument('src'); s.add_argument('outdir'); s.add_argument('name')
    s.add_argument('--max', type=int, default=1600); s.add_argument('--small', type=int, default=800)
    s.add_argument('--quality', type=int, default=78); s.set_defaults(fn=cmd_photo)

    s = sub.add_parser('logo'); s.add_argument('src'); s.add_argument('outdir')
    s.add_argument('--name', default='logo'); s.add_argument('--svg'); s.set_defaults(fn=cmd_logo)

    s = sub.add_parser('palette'); s.add_argument('src'); s.add_argument('--k', type=int, default=6)
    s.add_argument('--keep-bg', action='store_true'); s.set_defaults(fn=cmd_palette)

    s = sub.add_parser('tokens'); s.add_argument('--brand', required=True); s.add_argument('--accent')
    s.add_argument('--paper', default='white'); s.add_argument('--dark', action='store_true'); s.set_defaults(fn=cmd_tokens)

    s = sub.add_parser('og'); s.add_argument('src'); s.add_argument('out'); s.add_argument('--w', type=int, default=1200)
    s.add_argument('--h', type=int, default=630); s.add_argument('--focus', default='50% 50%'); s.set_defaults(fn=cmd_og)

    s = sub.add_parser('contrast'); s.add_argument('a'); s.add_argument('b'); s.set_defaults(fn=cmd_contrast)

    a = p.parse_args()
    try:
        print(json.dumps(a.fn(a)))
    except Exception as e:  # one JSON object either way
        print(json.dumps({'error': f'{type(e).__name__}: {e}'}))
        sys.exit(1)


if __name__ == '__main__':
    main()

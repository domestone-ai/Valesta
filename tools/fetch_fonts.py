# Copyright (C) 2026 Domestone S.r.l.
#
# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU Affero General Public License as
# published by the Free Software Foundation, either version 3 of the
# License, or (at your option) any later version.
#
# This program is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
# GNU Affero General Public License for more details.
#
# You should have received a copy of the GNU Affero General Public License
# along with this program. If not, see <https://www.gnu.org/licenses/>.
"""Makes src/css/fonts.css again with all the families that the report can use (variable woff2, base64): the Latin letters of every
day as Google Fonts serves them, and beside them, cut to what Valesta needs, the letters of the other languages.

Usage: <python with fonttools and brotli> -I tools/fetch_fonts.py <cache_dir>
Families (Google Fonts, SIL Open Font License 1.1): Inter, Cormorant Garamond, Literata, Montserrat, Open Sans, Figtree. None of them
declares a Reserved Font Name: a cut keeps the name. The test "the fonts have the letters of the 17 languages" says when to run it again.
"""
import base64
import hashlib
import io
import os
import re
import sys
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont

sys.stdout.reconfigure(encoding="utf-8")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"}
FAMILIES = [
    "Inter:wght@400..800",
    "Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600",
    "Literata:ital,wght@0,400..700;1,400..700",
    "Montserrat:wght@400..800",
    "Open+Sans:wght@400..800",
    "Figtree:wght@400..800",
]
# Beside "latin", as served: the other Latin letters of Europe and the Cyrillic ones (the languages of Valesta, and the names of persons
# and places), the signs of the formulas, the ruble, the lira and the number sign. A family gives those that it has: Figtree has no
# Cyrillic and no old Romanian "ţ", and there its text goes on in Inter.
MORE = {
    "latin-ext": {*range(0x100, 0x180), *range(0x218, 0x21C), 0x1E9E, 0x20BA, 0x20BD},
    "cyrillic": {*range(0x400, 0x460), 0x490, 0x491, 0x2116},
    "greek": {ord(c) for c in "ΔΣδσμ"},
}


def header(note):
    h = open(os.path.join(ROOT, 'tools', 'source-header.txt'), encoding='utf-8').read().strip()
    lines = (h + '\n\n' + note).split('\n')
    return '/*\n' + '\n'.join((' * ' + l) if l else ' *' for l in lines) + '\n */'


def fetch(cache, url, name):
    path = os.path.join(cache, name)
    if os.path.exists(path):
        return open(path, "rb").read()
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        data = r.read()
    open(path, "wb").write(data)
    return data


def woff2(font):
    font.flavor = "woff2"
    out = io.BytesIO()
    font.save(out)
    return out.getvalue()


# Without the hour of the work in the file: the same letters give the same bytes.
def opened(data):
    return TTFont(io.BytesIO(data), recalcTimestamp=False)


def signs(data):
    return set(opened(data).getBestCmap())


# A drawing for one sign only. A PDF gives back the first sign that a drawing has: Inter draws ’ and ʼ (U+02BC, a letter of other languages)
# with the same one, and who looks for a word of the report with ’, or copies it, would get the other. e2e/print.e2e.test.js looks at the PDF.
def one_sign(data):
    font = opened(data)
    drawn = {}
    for sign, drawing in font.getBestCmap().items():
        drawn.setdefault(drawing, []).append(sign)
    lost = {s for twins in drawn.values() if len(twins) > 1 for s in twins if 0x02B0 <= s <= 0x02FF}
    if not lost:
        return data
    for table in font["cmap"].tables:
        if table.format != 14:
            table.cmap = {s: d for s, d in table.cmap.items() if s not in lost}
    return woff2(font)


# The file with these signs only, with its weights and its kerning.
def cut(data, keep):
    font = opened(data)
    options = subset.Options()
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    options.notdef_outline = True
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=sorted(keep))
    cutter.subset(font)
    return woff2(font)


# The signs of a unicode-range: "U+0000-00FF, U+0131".
def declared(text):
    out = set()
    for part in text.split(","):
        first, _, last = part.strip()[2:].partition("-")
        out.update(range(int(first, 16), int(last or first, 16) + 1))
    return out


def ranges(points):
    out = []
    for p in sorted(points):
        if out and p == out[-1][1] + 1:
            out[-1][1] = p
        else:
            out.append([p, p])
    return ", ".join(f"U+{a:04X}" if a == b else f"U+{a:04X}-{b:04X}" for a, b in out)


def main():
    cache = sys.argv[1]
    os.makedirs(cache, exist_ok=True)
    out = [header("The fonts embedded below (as served by Google Fonts; the letters beyond the Latin subset cut to what Valesta needs; Inter without\n"
                  "the sign U+02BC) are licensed under the SIL Open Font License 1.1; see LICENSES/ and NOTICE. Generated by tools/fetch_fonts.py.")]
    total = 0
    for fam in FAMILIES:
        css = fetch(cache, "https://fonts.googleapis.com/css2?family=" + fam + "&display=swap", "css_" + re.sub(r"\W", "_", fam) + ".css").decode("utf-8")
        files = {}  # one file has all the weights: Google Fonts names it once for each weight
        for m in re.finditer(r"/\*\s*([\w-]+)\s*\*/\s*@font-face\s*\{(.*?)\}", css, re.S):
            part, block = m.groups()
            if part != "latin" and part not in MORE:
                continue
            get = lambda what: re.search(what + r":\s*([^;]+);", block).group(1).strip("'")
            url = re.search(r"url\((https://[^)]+)\)\s*format\(['\"]woff2['\"]\)", block).group(1)
            face = files.setdefault(url, {"part": part, "name": get("font-family"), "style": get("font-style"), "range": get("unicode-range"), "weights": []})
            face["weights"] += [int(w) for w in get("font-weight").split()]
        order = ["latin", *MORE]
        plain = {}  # the signs that the browser takes from the Latin file of a style: it can have others, and nobody asks it for them
        for url, f in sorted(files.items(), key=lambda e: (e[1]["style"] != "normal", order.index(e[1]["part"]))):
            data = fetch(cache, url, "f_" + hashlib.sha1(url.encode()).hexdigest()[:20] + ".woff2")
            if f["part"] == "latin":
                data = one_sign(data)
                plain[f["style"]] = signs(data) & declared(f["range"])
            else:
                keep = (MORE[f["part"]] & signs(data)) - plain[f["style"]]
                if not keep:
                    continue
                data = cut(data, keep)
                f["range"] = ranges(keep)
            total += len(data)
            low, high = min(f["weights"]), max(f["weights"])
            out.append(f"/* {f['name']} {f['style']} {f['part']} */\n@font-face {{\n  font-family: '{f['name']}';\n  font-style: {f['style']};\n"
                       f"  font-weight: {low if low == high else f'{low} {high}'};\n  font-display: swap;\n"
                       f"  src: url(data:font/woff2;base64,{base64.b64encode(data).decode()}) format('woff2');\n  unicode-range: {f['range']};\n}}")
            print(f"{f['name']} {f['style']} {f['part']}: {len(data) / 1024:.0f} KB")
    css = "\n".join(out) + "\n"
    open(os.path.join(ROOT, "src", "css", "fonts.css"), "w", encoding="utf-8", newline="\n").write(css)
    print(f"fonts.css: {len(css) // 1024} KB (woff2 {total // 1024} KB)")


if __name__ == "__main__":
    main()

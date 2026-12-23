#!/usr/bin/env python3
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
"""The letters of the drawings (tools/drawings/kit.js): Inter and Literata of the app (src/css/fonts.css, SIL OFL 1.1), each weight cut to
the signs of English and Italian, with the width of every sign. A picture on GitHub cannot load a font: it carries its own.

Usage: <python with fonttools and brotli> -I -X utf8 tools/drawings/fonts.py   (it writes tools/drawings/fonts.json)"""
import base64
import io
import json
import os
import re

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SIGNS = ''.join(chr(c) for c in range(0x20, 0x7F)) + 'ÀÈÉÌÒÙàèéìòù«»“”‘’–—·…×±−§€²°'
FACES = [('Inter', 'normal', 400), ('Inter', 'normal', 600), ('Literata', 'normal', 600), ('Literata', 'italic', 500)]


def source(css, family, style):
    for block in re.findall(r'@font-face\s*\{[^}]*\}', css):
        if f"font-family: '{family}'" in block and f'font-style: {style}' in block and 'U+0000-00FF' in block:
            return base64.b64decode(re.search(r'base64,([A-Za-z0-9+/=]+)', block).group(1))
    raise SystemExit(f'{family} {style}: not in src/css/fonts.css')


def main():
    with open(os.path.join(ROOT, 'src', 'css', 'fonts.css'), encoding='utf-8') as f:
        css = f.read()
    out = []
    for family, style, weight in FACES:
        font = TTFont(io.BytesIO(source(css, family, style)))
        font = instancer.instantiateVariableFont(font, {a.axisTag: weight if a.axisTag == 'wght' else a.defaultValue for a in font['fvar'].axes})
        options = subset.Options()
        options.layout_features = ['kern', 'mark', 'ccmp']
        options.name_IDs = []
        options.hinting = False
        cut = subset.Subsetter(options)
        cut.populate(text=SIGNS)
        cut.subset(font)
        cmap = font.getBestCmap()
        lost = [c for c in SIGNS if ord(c) not in cmap]
        if lost:
            raise SystemExit(f'{family}: no {lost}')
        em = font['head'].unitsPerEm
        font.flavor = 'woff2'
        file = io.BytesIO()
        font.save(file)
        out.append({'family': family, 'style': style, 'weight': weight,
                    'widths': {c: round(font['hmtx'][cmap[ord(c)]][0] / em, 4) for c in SIGNS},
                    'woff2': base64.b64encode(file.getvalue()).decode('ascii')})
        print(f'{family} {style} {weight}: {len(file.getvalue())} bytes')
    with open(os.path.join(ROOT, 'tools', 'drawings', 'fonts.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')


main()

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
"""Source images for the native app icons and splash screens (rendered with headless Chrome).

Usage: python -I make_icons.py   →   assets/icon-only.png, icon-foreground.png, icon-background.png, splash.png, splash-dark.png
Then: npx @capacitor/assets@4.0.0 generate --android --ios
"""
import json
import os
import sys

# The screenshots of build.py, which leave nothing in the temporary folder.
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from build import screenshot  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "assets")
# Symbol and colours from brand/brand.json (brand files are not under AGPL-3.0, see brand/README.md).
with open(os.path.join(HERE, "..", "brand", "brand.json"), encoding="utf-8") as _f:
    BRAND = json.load(_f)
C = BRAND["colors"]
GRAD = (f'<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{C["tealDeep"]}"/>'
        f'<stop offset="1" stop-color="{C["teal"]}"/></linearGradient></defs>')
MARK = BRAND["symbolOnDark"]


def svg(body, size, bg=True, scale=1.0):
    rect = '<rect width="64" height="64" fill="url(#g)"/>' if bg else ""
    mark = f'<g transform="translate(32 32) scale({scale}) translate(-32 -32)">{MARK}</g>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="{size}" height="{size}" style="display:block">{GRAD}{rect}{mark if body else ""}</svg>'


def chrome():
    for p in [os.environ.get("CHROME_PATH"), r"C:\Program Files\Google\Chrome\Application\chrome.exe", r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"]:
        if p and os.path.exists(p):
            return p
    raise SystemExit("Chrome/Edge not found")


def shot(name, html, size, transparent):
    screenshot(chrome(), html, os.path.join(OUT, name), size, transparent, timeout=120)


def main():
    os.makedirs(OUT, exist_ok=True)
    shot("icon-only.png", svg(True, 1024, True, 0.74), 1024, False)
    shot("icon-background.png", svg(False, 1024, True), 1024, False)
    shot("icon-foreground.png", svg(True, 1024, False, 0.6), 1024, True)
    splash = lambda: (f'<div style="width:2732px;height:2732px;background:linear-gradient(135deg,{C["tealDeep"]},{C["teal"]});'
                      f'display:grid;place-items:center">{svg(True, 480, False, 1.0)}</div>')
    shot("splash.png", splash(), 2732, False)
    shot("splash-dark.png", splash(), 2732, False)
    print("assets:", ", ".join(sorted(os.listdir(OUT))))


if __name__ == "__main__":
    main()

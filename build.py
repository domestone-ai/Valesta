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
"""Builds Valesta.

Usage:  python -I build.py          (from the folder of the app)
Output (in the folder dist/):
  Valesta.html            the full app in one file (it works offline from file://)
  Web/                    the same app as a PWA to install on a phone (index.html, manifest, service worker, icons)
  Web/install/            the page that installs Valesta on every device (src/install), with the links to the files of this version
  Web/privacy/            the privacy policy, in English and in Italian (src/privacy)
  mcp/                    MCP server for the AI programs of the same computer (Node.js, no dependencies)
"""
import base64
import hashlib
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import time

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "dist")
VERSION = "1.2"

PARTS = {
    "FONTS_CSS": "src/css/fonts.css", "FONTS_CJK_CSS": "src/css/fonts-cjk.css", "REPORT_CSS": "src/css/report.css", "APP_CSS": "src/css/app.css",
    "I18N_JS": "src/js/i18n.js", "NUMWORDS_JS": "src/js/numwords.js", "ENGINE_JS": "src/js/engine.js", "DATA_JS": "src/js/data.js", "ASSETS_JS": "src/js/assets.js",
    "CHARTS_JS": "src/js/charts.js", "REPORT_I18N_JS": "src/js/report_i18n.js", "LANG_PACKS_JS": "src/js/lang", "REFERENCES_JS": "src/js/references.js", "METHOD_JS": "src/js/method.js", "SHEET_JS": "src/js/sheet.js", "REPORT_JS": "src/js/report.js", "PROFILES_ASSETS_JS": "src/js/profiles_assets.js", "PROFILES_JS": "src/js/profiles.js", "APPCORE_JS": "src/js/appcore.js",
    "REVIEW_JS": "src/js/review.js", "UI_I18N_JS": "src/js/ui_i18n.js", "UI_PACKS_JS": "src/js/lang-ui", "AITOOLS_JS": "src/js/aitools.js", "PROVIDERS_JS": "src/js/providers.js",
    "TAXONOMY_JS": "src/js/taxonomy.js", "CHECKS_JS": "src/js/checks.js", "AIREVIEW_JS": "src/js/aireview.js", "WORKFLOW_JS": "src/js/workflow.js", "MAPS_JS": "src/js/maps.js", "GEO_JS": "src/js/geo.js", "GEOCODE_JS": "src/js/geocode.js", "MAPVIEW_JS": "src/js/mapview.js", "ZIP_JS": "src/js/zip.js", "STORE_JS": "src/js/store.js", "KEEP_JS": "src/js/keep.js", "ASSISTANT_JS": "src/js/assistant.js", "EDITOR_JS": "src/js/editor.js",
    "SUPPORT_JS": "src/js/support.js",
}
PARTS["OLDBROWSER_JS"] = "src/js/oldbrowser.js"  # the notice for a browser that is too old; the first program of the page
PARTS["POINTER_JS"] = "src/js/pointer.js"  # a finger or a mouse, also where the browser answers wrong
PARTS["THEME_JS"] = "src/js/theme.js"  # light, dark or automatic theme of the interface (menu "View")
PARTS["LAYOUT_JS"] = "src/js/layout.js"  # workspace modes (Form, Form + document, Document review) and the preview divider
PARTS["MOTION_JS"] = "src/js/motion.js"  # sliding indicators of segmented controls and tabs
PARTS["HISTORY_JS"] = "src/js/history.js"  # the Back button: entries of the browser history for the screens
PARTS["DATA_IT_JS"] = "src/js/data_it.js"  # the Italian example (data.js: that of the other languages); after the engine and the rooms
PARTS["DATA_LANGS_JS"] = "src/js/data_langs.js"  # the words of the first example and of a new valuation in the other 14 languages
PARTS["ROOMS_JS"] = "src/js/rooms.js"  # the names of rooms and places in every language, measures, names and order of the photos
PARTS["PHOTOS_JS"] = "src/js/photos.js"  # the photos on the screen: import, small pictures, the window of a photo
PARTS["PHOTOGRID_JS"] = "src/js/photogrid.js"  # the step of the photos: the cards in the order of the report, moved with mouse, finger or keys
PARTS["VISIT_JS"] = "src/js/visit.js"  # the screen of the site visit: room by room, photos and measures together
PARTS["VALUEPLOT_JS"] = "src/js/valueplot.js"  # the comparables, the range and the value on one line
PARTS["HOME_JS"] = "src/js/home.js"  # the first screen: what Valesta is, then the valuations of this device
PARTS["QUICK_JS"] = "src/js/quick.js"  # the short path: a value and its report in three screens
PARTS["AIPASTE_JS"] = "src/js/aipaste.js"  # the data of a valuation through any chat: the instruction to copy, the answer to read
PARTS["PASTEBOX_JS"] = "src/js/pastebox.js"  # its window: "Prepare with your AI"
# Valesta in a browser: how it is installed, what the browser keeps, a new version.
PARTS["WEBAPP_JS"] = "src/js/webapp.js"
# The phone and the computer on one valuation: QR code, sealed boxes, union of the changes, messages, session, page.
PARTS.update({"QR_JS": "src/js/qr.js", "QRREAD_JS": "src/js/qrread.js", "GCM_JS": "src/js/gcm.js", "SEALED_JS": "src/js/sealed.js", "SYNC_JS": "src/js/sync.js", "WIRE_JS": "src/js/wire.js", "LINK_JS": "src/js/link.js",
              "PHONE_JS": "src/js/phone.js", "MOBILE_JS": "src/js/mobile.js"})
MCP_LIB = ["i18n.js", "engine.js", "data.js", "assets.js", "charts.js", "report_i18n.js", "references.js", "method.js", "sheet.js", "report.js", "profiles_assets.js", "profiles.js", "appcore.js", "review.js", "aitools.js", "taxonomy.js", "checks.js", "aireview.js", "maps.js", "numwords.js", "rooms.js", "data_it.js", "data_langs.js", "sync.js"]
# Brand files (not under AGPL-3.0, see brand/README.md): app icons, favicon and the name in the header.
BRAND = os.path.join(ROOT, "brand")
# The files of a release, as the installation page names them, with their size in MB: to correct when the files of a version are made.
RELEASES = "https://github.com/domestone-ai/Valesta/releases"
FILES = {"apk": (f"Valesta-{VERSION}.0.apk", 12), "exe": (f"Valesta-Setup-{VERSION}.0.exe", 124)}
# The address of Valesta in the App Store. Empty until Apple publishes it: with it, the installation page sends an iPhone and an iPad to the
# store first, and the page of the computer in Safari offers to open the valuation in the app.
APP_STORE = ""


def brand_svg(name):
    with open(os.path.join(BRAND, name), encoding="utf-8") as f:
        return f.read().strip()


def brand_uri(name):
    return "data:image/svg+xml;base64," + base64.b64encode(brand_svg(name).encode("utf-8")).decode("ascii")


ICON_ROUND = brand_svg("valesta-app-icon.svg")
ICON_FULL = brand_svg("valesta-app-icon-maskable.svg")


def inline_svg(svg, current_color=False):
    """SVG for inline use in the page: decorative (the name is in the text), no title, optional currentColor."""
    svg = re.sub(r"<title>.*?</title>", "", svg, count=1).replace("<svg ", '<svg aria-hidden="true" focusable="false" ', 1)
    return re.sub(r'fill="#[0-9A-Fa-f]{6}"', 'fill="currentColor"', svg) if current_color else svg


def read(rel):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
        return f.read()


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def build_info():
    """The commit of the app and its date, shown in the menu next to the version: the same commit makes the same files. With
    changes that are not committed ("dirty") and outside a git checkout, the date is that of the build."""
    info = {"time": int(time.time() * 1000), "commit": "", "dirty": False}

    def git(*args):
        return subprocess.run(["git", "-C", ROOT, *args], capture_output=True, text=True, check=True, timeout=30).stdout.strip()

    try:
        info["commit"] = git("rev-parse", "--short=7", "HEAD")
        info["dirty"] = bool(git("status", "--porcelain"))
        if not info["dirty"]:
            info["time"] = int(git("log", "-1", "--format=%ct")) * 1000
    except (OSError, subprocess.SubprocessError):
        pass
    return info


def assemble():
    html = read("src/index.template.html")
    markers = {"@FAVICON@": "data:image/svg+xml;base64," + base64.b64encode(ICON_ROUND.encode("utf-8")).decode("ascii"),
               "<!--@APP_ICON@-->": inline_svg(ICON_ROUND), "<!--@WORDMARK@-->": inline_svg(brand_svg("valesta-wordmark.svg"), True),
               "/*@BRAND_JS@*/": "self.VALESTA_LOGO = " + json.dumps({"light": brand_uri("valesta-logo.svg"), "dark": brand_uri("valesta-logo-reverse.svg")}) + ";",
               "/*@BUILD_JS@*/": "self.VALESTA_BUILD = " + json.dumps({**build_info(), "store": APP_STORE}) + ";"}
    for marker, value in markers.items():
        if marker not in html:
            sys.exit(f"marker {marker} missing in template")
        html = html.replace(marker, value, 1)
    for key, rel in PARTS.items():
        src = read_part(rel)
        tag = "script" if key.endswith("_JS") else "style"
        src = re.sub(r"</(%s)" % tag, r"<\\/\1", src, flags=re.I)
        marker = f"/*@{key}@*/"
        if marker not in html:
            sys.exit(f"marker {marker} missing in template")
        html = html.replace(marker, src, 1)
    left = re.findall(r"/\*@[A-Z0-9_]+@\*/", html)
    if left:
        sys.exit(f"unresolved markers: {left}")
    if re.search(r"<script[^>]+src=", html, flags=re.I):
        sys.exit("external scripts are not allowed in the distributable")
    if re.search(r"<[a-z][^>]*\son[a-z]+\s*=", read("src/index.template.html"), flags=re.I):
        sys.exit("inline event handlers are not allowed (Content-Security-Policy)")
    return with_csp(html)


def script_hashes(html):
    """The hash of each inline script, for the Content-Security-Policy; a page has no other script."""
    if re.search(r"<script\b", re.sub(r"<script>.*?</script>", "", html, flags=re.S), flags=re.I):
        sys.exit("every script must be a plain inline <script> (Content-Security-Policy)")
    scripts = re.findall(r"<script>(.*?)</script>", html, flags=re.S)
    return sorted({"'sha256-" + base64.b64encode(hashlib.sha256(s.encode("utf-8")).digest()).decode("ascii") + "'" for s in scripts})


def add_policy(html, rules):
    marker = '<meta charset="utf-8">'
    if marker not in html:
        sys.exit("charset meta missing in template")
    return html.replace(marker, marker + '\n<meta http-equiv="Content-Security-Policy" content="' + "; ".join(rules) + '">', 1)


def with_csp(html):
    """Content-Security-Policy: only the inline scripts of this build run (by hash); no plug-ins, base or form targets;
    images, fonts and connections to the app itself, data: and blob: URLs, https services the user turns on and local
    AI models."""
    return add_policy(html, ["default-src 'self'", "script-src " + " ".join(script_hashes(html)), "style-src 'self' 'unsafe-inline'",
                             "img-src 'self' data: blob: https:", "font-src 'self' data:", "connect-src 'self' https: http://localhost:* http://127.0.0.1:*",
                             "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"])


def part_files(rel):
    path = os.path.join(ROOT, rel)
    if os.path.isdir(path):
        return [os.path.join(path, f) for f in sorted(os.listdir(path)) if f.endswith(".js")]
    return [path]


def read_part(rel):
    return "\n".join(open(f, encoding="utf-8").read() for f in part_files(rel))


def find_chrome():
    env = os.environ
    for p in [env.get("CHROME_PATH"), os.path.join(env.get("ProgramFiles", r"C:\Program Files"), r"Google\Chrome\Application\chrome.exe"),
              os.path.join(env.get("ProgramFiles(x86)", r"C:\Program Files (x86)"), r"Google\Chrome\Application\chrome.exe"),
              os.path.join(env.get("LOCALAPPDATA", ""), r"Google\Chrome\Application\chrome.exe"),
              os.path.join(env.get("ProgramFiles(x86)", r"C:\Program Files (x86)"), r"Microsoft\Edge\Application\msedge.exe"),
              "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"]:
        if p and os.path.exists(p):
            return p
    return None


# On Windows Edge relaunches itself when it runs with a compatibility layer, and Chromium when it is started from an
# elevated process: the process started here then ends at once, before the image exists, and the browser that takes it
# runs on out of reach, with its profile. In a new profile the browser would also download components.
HEADLESS = ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--edge-skip-compat-layer-relaunch",
            "--do-not-de-elevate", "--disable-component-update", "--disable-background-networking"]


def kill_tree(pid):
    """Ends a process and its child processes at once."""
    if os.name == "nt":
        subprocess.run(["taskkill", "/PID", str(pid), "/T", "/F"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    else:
        try:
            os.kill(pid, signal.SIGKILL)
        except OSError:
            pass


def kill_users(folder):
    """Ends the processes whose command line names the folder: a browser that has it as its profile, and its child processes."""
    name = os.path.basename(folder)
    if os.name == "nt":
        # the name goes in through the environment, so that PowerShell does not find its own command line
        cmd = ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", "Get-CimInstance Win32_Process -Filter "
               "\"CommandLine LIKE '%$($env:VALESTA_FOLDER)%'\" | ForEach-Object { '{0} {1}' -f $_.ProcessId, $_.CommandLine }"]
    else:
        cmd = ["ps", "-eo", "pid=,args="]
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, timeout=30, env={**os.environ, "VALESTA_FOLDER": name}).stdout
    except (OSError, subprocess.SubprocessError):
        return
    for line in out.splitlines():
        m = re.match(r"\s*(\d+)\s+(.*)", line)
        if m and name in m.group(2) and int(m.group(1)) != os.getpid():
            kill_tree(int(m.group(1)))


def remove_dir(folder):
    """Removes a temporary folder, trying again while Windows keeps the files of a process that has just ended locked; a
    process that still holds one of its files is ended first."""
    error = None
    for seconds in (3, 10):
        end = time.monotonic() + seconds
        while True:
            try:
                shutil.rmtree(folder)
            except OSError as e:
                error = e
            if not os.path.exists(folder):
                return
            if time.monotonic() >= end:
                break
            time.sleep(0.1)
        if seconds == 3:
            kill_users(folder)
    print(f"could not remove {folder}: {error}", file=sys.stderr)


def screenshot(browser, body, out, size, transparent=False, timeout=90):
    """Renders an HTML body into a PNG image of size x size pixels with a headless browser. The browser has a folder of its
    own in the temporary folder, for its profile, its temporary files and the image, removed when it has ended; one that
    does not end in time is ended with its child processes. Fails (RuntimeError) when no image comes out; out is then left
    as it was."""
    tmp = tempfile.mkdtemp(prefix="valesta-icons-")
    ok = False
    try:
        page = os.path.join(tmp, "page.html")
        write(page, f'<!doctype html><html><body style="margin:0;background:transparent">{body}</body></html>')
        shot = os.path.join(tmp, "shot.png")
        args = [browser, *HEADLESS, f"--user-data-dir={os.path.join(tmp, 'profile')}", "--hide-scrollbars", "--force-device-scale-factor=1",
                f"--window-size={size},{size}", f"--screenshot={shot}"]
        if transparent:
            args.append("--default-background-color=00000000")
        args.append("file:///" + page.replace("\\", "/"))
        # the temporary folder of the browser, where one that is ended leaves files (Edge: .ses, cv_debug.log, Importer_0_4)
        temp = os.path.join(tmp, "temp")
        os.mkdir(temp)
        proc = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env={**os.environ, "TEMP": temp, "TMP": temp, "TMPDIR": temp})
        try:
            code = proc.wait(timeout)
        except subprocess.TimeoutExpired:
            kill_tree(proc.pid)
            try:
                proc.wait(10)
            except subprocess.TimeoutExpired:
                pass
            raise RuntimeError(f"{os.path.basename(out)}: the browser did not take the screenshot in {timeout} s") from None
        if not os.path.isfile(shot):
            raise RuntimeError(f"{os.path.basename(out)}: the browser ended (exit code {code}) without taking the screenshot")
        shutil.copyfile(shot, out)
        ok = True
    finally:
        if not ok:
            kill_users(tmp)  # a browser that has not ended, or that relaunched itself, still uses the folder
        remove_dir(tmp)


def icons(web):
    """PNG icons rendered from the SVG mark with headless Chrome. Without them the service worker does not install, so a build
    on GitHub, where the web app is published, stops when there is no browser."""
    out = os.path.join(web, "icons")
    os.makedirs(out, exist_ok=True)
    stamp = os.path.join(ROOT, ".icons-stamp")
    digest = hashlib.sha1((ICON_ROUND + ICON_FULL).encode()).hexdigest()
    jobs = [("icon-192.png", ICON_ROUND, 192, True), ("icon-512.png", ICON_ROUND, 512, True), ("maskable-512.png", ICON_FULL, 512, False), ("apple-touch-icon.png", ICON_FULL, 180, False)]
    if os.path.exists(stamp) and open(stamp).read() == digest and all(os.path.isfile(os.path.join(out, name)) for name, *_ in jobs):
        return "icons up to date"
    chrome = find_chrome()
    if not chrome:
        if os.environ.get("CI"):
            sys.exit("icons not rendered: Chrome or Edge not found")
        return "icons skipped (Chrome/Edge not found)"
    for name, svg, size, transparent in jobs:
        try:
            screenshot(chrome, svg.replace("<svg ", f'<svg width="{size}" height="{size}" style="display:block" ', 1), os.path.join(out, name), size, transparent)
        except RuntimeError as e:
            sys.exit(f"icons not rendered: {e}")
    open(stamp, "w").write(digest)
    return "icons rendered"


def pwa(web, html):
    write(os.path.join(web, "index.html"), html)
    manifest = {
        "name": "Valesta — Property valuation", "short_name": "Valesta", "id": "./", "start_url": "./", "scope": "./", "display": "standalone", "orientation": "any",
        "description": "Valesta (Value Estate Assistant): property valuation with A4 reports in 17 languages and an AI assistant.",
        "background_color": "#F9F4EA", "theme_color": "#FFFDFA", "lang": "en", "categories": ["business", "productivity", "finance"],
        "icons": [{"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
                  {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
                  {"src": "icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}],
    }
    write(os.path.join(web, "manifest.webmanifest"), json.dumps(manifest, ensure_ascii=False, indent=1))
    cache = "valesta-" + hashlib.sha1(html.encode("utf-8")).hexdigest()[:12]
    write(os.path.join(web, "sw.js"), f"""/* Valesta service worker: app shell offline; live sync, MCP, the installation page and the privacy policy always on the network. */
const CACHE = '{cache}';
const ASSETS = ['./', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png'];
// The browser asks the server again for each file: an old copy of its own must not enter the cache of a new version.
self.addEventListener('install', (e) => {{ e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((a) => new Request(a, {{ cache: 'no-cache' }})))).then(() => self.skipWaiting())); }});
// A page says that a new version is ready, and the person reloads it. The page of 1.1.0 cannot: just opened, it becomes the new one by
// itself. Only the cache of 1.1.0 has index.html.
const BEGAN = Date.now();
self.addEventListener('activate', (e) => {{
  e.waitUntil((async () => {{
    const old = (await caches.keys()).filter((k) => (k.startsWith('valesta-') || k.startsWith('valorem-')) && k !== CACHE);
    const silent = (await Promise.all(old.map((k) => caches.open(k).then((c) => c.match('./index.html'))))).some(Boolean);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    if (silent && Date.now() - BEGAN < 10000) (await self.clients.matchAll({{ type: 'window' }})).forEach((c) => c.navigate && c.navigate(c.url).catch(() => {{}}));
  }})());
}});
self.addEventListener('fetch', (e) => {{
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.includes('/api/') || url.pathname.endsWith('/mcp') || /\\/(install|privacy)\\//.test(url.pathname)) return;
  const page = url.pathname.endsWith('/index.html'); // the same page as the folder, kept once
  e.respondWith(caches.match(page ? './' : req, {{ ignoreSearch: true }}).then((hit) => hit || fetch(req).then((res) => {{
    if (res.ok && res.type === 'basic') {{ const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }}
    return res;
  }}).catch(() => caches.match('./'))));
}});
""")
    return cache


def design_tokens():
    """The colours, the letters and the spacing of the app (app.css), light and dark, for the pages of their own."""
    app = read("src/css/app.css")
    tokens = [re.search(r"^" + re.escape(selector) + r" \{.*?^\}", app, flags=re.S | re.M) for selector in (":root", ':root[data-theme="dark"]')]
    if not all(tokens):
        sys.exit("design tokens missing in app.css")
    return re.sub(r"/\*.*?\*/\s*", "", "\n".join(m.group(0) for m in tokens), flags=re.S)


def fill(rel, parts):
    html = read(rel)
    for marker, value in parts.items():
        if marker not in html:
            sys.exit(f"marker {marker} missing in {rel}")
        html = html.replace(marker, value)
    return html


def page_fonts(dest):
    """The two fonts of the app as files, one for each group of letters, and their rules: a browser gets only those that the page shows."""
    rules = []
    for family, part, face in re.findall(r"/\* (Inter|Literata) normal (latin|latin-ext|cyrillic) \*/\n(@font-face \{.*?\n\})", read("src/css/fonts.css"), flags=re.S):
        name = family.lower() + ("" if part == "latin" else "-" + part) + ".woff2"
        with open(os.path.join(dest, name), "wb") as f:
            f.write(base64.b64decode(re.search(r"base64,([A-Za-z0-9+/=]+)\)", face).group(1)))
        rules.append(re.sub(r"url\(data:[^)]+\)", f"url({name})", face))
    if len(rules) != 6:
        sys.exit("a font of the installation page is missing in fonts.css")
    return "\n".join(rules)


def install_page(web):
    """The page that installs Valesta (install/): the 17 languages, the look of the app (its tokens and its two fonts, here as
    files) and the links to the files of this version. It connects to no other server: its policy allows its own parts only."""
    dest = os.path.join(web, "install")
    os.makedirs(dest, exist_ok=True)
    links = {k: {"name": name, "mb": mb, "url": f"{RELEASES}/download/v{VERSION}.0/{name}"} for k, (name, mb) in FILES.items()}
    parts = {"/*@TOKENS@*/": design_tokens(), "/*@PAGE_CSS@*/": read("src/install/page.css"), "/*@FONTS@*/": page_fonts(dest),
             "<!--@APP_ICON@-->": inline_svg(ICON_ROUND), "<!--@WORDMARK@-->": inline_svg(brand_svg("valesta-wordmark.svg"), True),
             "@APK@": links["apk"]["url"], "@EXE@": links["exe"]["url"], "@RELEASE@": RELEASES + "/latest",
             "/*@RELEASE_JS@*/": "self.VALESTA_RELEASE = " + json.dumps({"version": VERSION + ".0", "store": APP_STORE, **links}) + ";",
             "/*@TEXTS_JS@*/": read("src/install/texts.js"), "/*@DEVICE_JS@*/": read("src/install/device.js"), "/*@QR_JS@*/": read("src/js/qr.js"), "/*@PAGE_JS@*/": read("src/install/page.js")}
    html = fill("src/install/page.html", parts)
    html = add_policy(html, ["default-src 'none'", "script-src " + " ".join(script_hashes(html)), "style-src 'unsafe-inline'", "img-src 'self' data:", "font-src 'self'",
                             "manifest-src 'self'", "worker-src 'self'", "base-uri 'none'", "form-action 'none'"])
    write(os.path.join(dest, "index.html"), html)
    return len(html.encode("utf-8"))


def privacy_page(web):
    """The privacy policy (privacy/), in English and in Italian: what stays on the device, what can leave it and who receives it. The
    stores ask for it, and the app leads to it. It has the look of the installation page and its fonts, and the drawing of the documents."""
    dest = os.path.join(web, "privacy")
    os.makedirs(dest, exist_ok=True)
    parts = {"/*@TOKENS@*/": design_tokens(), "/*@PAGE_CSS@*/": read("src/install/page.css"),
             "/*@FONTS@*/": page_fonts(os.path.join(web, "install")).replace("url(", "url(../install/"),
             "<!--@APP_ICON@-->": inline_svg(ICON_ROUND), "<!--@WORDMARK@-->": inline_svg(brand_svg("valesta-wordmark.svg"), True), "@VERSION@": VERSION + ".0"}
    for lang in ("en", "it"):
        for theme in ("", ".dark"):
            name = f"privacy.{lang}{theme}.svg"
            shutil.copyfile(os.path.join(ROOT, "docs", "images", name), os.path.join(dest, name))
        parts[f"@ALT_{lang.upper()}@"] = re.search(r"<desc[^>]*>(.*?)</desc>", read(f"docs/images/privacy.{lang}.svg"), flags=re.S).group(1).replace('"', "&quot;")
    html = fill("src/privacy/page.html", parts)
    html = add_policy(html, ["default-src 'none'", "script-src " + " ".join(script_hashes(html)), "style-src 'unsafe-inline'", "img-src 'self' data:", "font-src 'self'", "base-uri 'none'", "form-action 'none'"])
    write(os.path.join(dest, "index.html"), html)
    return len(html.encode("utf-8"))


def mcp():
    dest = os.path.join(OUT, "mcp")
    lib = os.path.join(dest, "lib")
    os.makedirs(lib, exist_ok=True)
    for f in MCP_LIB:
        shutil.copyfile(os.path.join(ROOT, "src", "js", f), os.path.join(lib, f))
    os.makedirs(os.path.join(lib, "lang"), exist_ok=True)
    for f in part_files("src/js/lang"):
        shutil.copyfile(f, os.path.join(lib, "lang", os.path.basename(f)))
    for f in ["fonts.css", "fonts-cjk.css", "report.css"]:
        shutil.copyfile(os.path.join(ROOT, "src", "css", f), os.path.join(lib, f))
    for f in ["valesta-mcp.js", "headless.js", "README.md"]:
        shutil.copyfile(os.path.join(ROOT, "mcp", f), os.path.join(dest, f))
    os.makedirs(os.path.join(dest, "brand"), exist_ok=True)   # Valesta logo for the neutral profile (brand files, see brand/README.md)
    for f in ["valesta-logo.svg", "valesta-logo-reverse.svg", "README.md"]:
        shutil.copyfile(os.path.join(BRAND, f), os.path.join(dest, "brand", f))
    pkg = {"name": "valesta-mcp", "version": VERSION + ".0", "description": "Valesta property valuation — MCP server (stdio + local HTTP with live web app)",
           "license": "AGPL-3.0-or-later", "private": True, "bin": {"valesta-mcp": "valesta-mcp.js"}, "main": "valesta-mcp.js", "engines": {"node": ">=20"},
           "scripts": {"start": "node valesta-mcp.js --http", "stdio": "node valesta-mcp.js"}}
    write(os.path.join(dest, "package.json"), json.dumps(pkg, indent=1))
    return dest


def licences(dest):
    """Each package that we distribute carries the licence of Valesta (LICENSE), the notices (NOTICE) and the licence
    texts of the third-party components (LICENSES/): fonts, base maps and the libraries of the native apps."""
    texts = os.path.join(dest, "LICENSES")
    shutil.rmtree(texts, ignore_errors=True)
    os.makedirs(texts)
    for f in ["LICENSE", "NOTICE"]:
        shutil.copyfile(os.path.join(ROOT, f), os.path.join(dest, f))
    for f in sorted(os.listdir(os.path.join(ROOT, "LICENSES"))):
        if f.endswith(".txt"):
            shutil.copyfile(os.path.join(ROOT, "LICENSES", f), os.path.join(texts, f))


def check(paths):
    try:
        for p in paths:
            subprocess.run(["node", "--check", p], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        return "syntax ok"
    except FileNotFoundError:
        return "node not found: syntax not checked"
    except subprocess.CalledProcessError as e:
        sys.exit("syntax error: " + e.stderr.decode("utf-8", "replace"))


def main():
    js = [f for k, rel in PARTS.items() if k.endswith("_JS") for f in part_files(rel)] + [os.path.join(ROOT, *f.split("/")) for f in ("mcp/valesta-mcp.js", "mcp/headless.js", "src/install/device.js", "src/install/texts.js", "src/install/page.js")]
    status = check(js)
    html = assemble()
    write(os.path.join(OUT, "Valesta.html"), html)
    for old in [os.path.join(OUT, "Valorem.html"), os.path.join(OUT, "mcp", "valorem-mcp.js")]:   # outputs of Valorem 1.1, the app before Valesta
        if os.path.exists(old):
            os.remove(old)
    web = os.path.join(OUT, "Web")
    cache = pwa(web, html)
    page = install_page(web)
    policy = privacy_page(web)
    ic = icons(web)
    licences(web)
    dest = mcp()
    licences(dest)
    print(f"Valesta {VERSION}: Valesta.html {len(html) // 1024} KB · Web/ ({cache}, {ic}) · Web/install/ {page // 1024} KB · Web/privacy/ {policy // 1024} KB · {os.path.relpath(dest, OUT)}/ · {status}")


if __name__ == "__main__":
    main()

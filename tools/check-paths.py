#!/usr/bin/env python3
"""Check that every local asset reference in index.html and the
production bundle resolves to a real file in this repo.

References that point at the companion rw-bingo site (paths starting
with assets/shots/, assets/items/, assets/team-, assets/cc- or
assets/icon-<number>, which the bundle loads through its remote asset
base) and external URLs are not local files and are skipped.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
MEDIA = (".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".wav", ".mp3")
REMOTE_PREFIXES = ("assets/shots/", "assets/items/", "assets/team-",
                   "assets/cc-")
LOOSE_PREFIXES = ("cursor-", "sfx-", "npc-", "pet-", "icon-", "splat-",
                  "rev-", "map-dim", "map-mini", "meme-", "share-art",
                  "rw-osrs-")

checked = 0
problems = []


def resolve(ref, where):
    global checked
    ref = ref.split("?")[0].split("#")[0]
    if not ref or ref.startswith(("http://", "https://", "//", "data:")):
        return
    if ref.startswith(REMOTE_PREFIXES) or re.match(r"assets/icon-\d", ref):
        return  # loaded from the companion rw-bingo site at runtime
    checked += 1
    if not (ROOT / ref).is_file():
        problems.append(f"{where}: missing file for reference '{ref}'")


def scan(path):
    text = path.read_text(errors="ignore")
    where = str(path.relative_to(ROOT))
    # Literal relative paths: "./x/y.png"
    for ref in re.findall(r'"(\./[^"]+)"', text) + \
               re.findall(r"'(\./[^']+)'", text) + \
               re.findall(r'url\((\./[^)]+)\)', text):
        if ref.endswith(MEDIA):
            resolve(ref[2:], where)
    # Local-base constructions: nn("x/y.png") and sa+"x/y.png"
    for ref in re.findall(r'nn\("([^"]+)"\)', text) + \
               re.findall(r'sa\+"([^"]+)"', text):
        if ref.endswith(MEDIA):
            resolve(ref, where)
    # New-folder references written as plain strings
    for ref in re.findall(r'"(assets/(?:cursors|sounds|npcs|pets|icons|'
                          r'maps|branding|effects)/[^"]+)"', text):
        resolve(ref, where)
    # Stale loose references: a moved file named without its folder
    for name in re.findall(r'"([A-Za-z0-9_\-]+\.(?:png|jpg|webp|wav))"',
                           text):
        if name.startswith(LOOSE_PREFIXES):
            problems.append(f"{where}: stale loose reference '{name}' "
                            f"(file now lives in an assets/ subfolder)")


scan(ROOT / "index.html")
for bundle in sorted((ROOT / "assets").glob("*.js")) + \
              sorted((ROOT / "assets").glob("*.css")):
    scan(bundle)

# Orphan check: every file in the new subfolders must be referenced
bundle_text = ""
for bundle in sorted((ROOT / "assets").glob("*.js")):
    bundle_text += bundle.read_text(errors="ignore")
html_text = (ROOT / "index.html").read_text(errors="ignore")
for sub in ("cursors", "sounds", "npcs", "pets", "icons", "maps",
            "branding", "effects"):
    folder = ROOT / "assets" / sub
    if not folder.is_dir():
        problems.append(f"missing folder assets/{sub}/")
        continue
    for f in sorted(folder.iterdir()):
        if f.is_file() and f.name not in bundle_text and \
                f.name not in html_text:
            problems.append(f"unreferenced file: assets/{sub}/{f.name}")

if problems:
    print(f"Checked {checked} references - PROBLEMS:")
    for p in problems:
        print(" -", p)
    sys.exit(1)
print(f"Checked {checked} references - all resolve to real files")

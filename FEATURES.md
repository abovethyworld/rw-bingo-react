# Features

Map of this repository: a bingo event tracker for a Fall Bingo event,
published as a static site. This repo holds the production build
(the compiled app plus its media files) and, since 2026-12-23, the app
source as well (see App source). There is no `package.json` and no
build step at the repository root; the bundle in `assets/` is what
gets served. The build step lives in `react-app/`.

## Page

- `index.html` — the only page. It loads the compiled bundle and
  stylesheet from `assets/` and sets the page title, favicon, and
  social share image.
- `assets/index-*.js`, `assets/index-*.css` — the compiled app bundle
  and its styles. The app is a single-page tracker with board views,
  an interactive map, PvM and Skilling MVP sections, player profiles,
  and drop and proof views.
- Event data is read at runtime from the companion bingo site's data
  file, and some drop and proof images are loaded from that site too.
  Those paths (for example `assets/shots/…` inside the bundle) are
  remote by design and are not files in this repo.

## App source

- `react-app/` — the app source, on `main`. It lived only on the
  branch `rescue/box-rw-react-20261207` until 2026-12-23; `main` is
  its home now, because the next bingo runs on this repo. The rescue
  branch is kept as-is.
  - `react-app/src/` — the application code (React components, views,
    config, data loading).
  - `react-app/scripts/` — build and check scripts (`parity.mjs`,
    `icons-check.mjs`, `sealegs.py`). The copy of `sealegs.py` on
    `main` uses paths relative to `react-app/`; the rescue branch copy
    still carries the original machine paths.
  - `react-app/public/` — static files copied into the build output.
  - `react-app/package.json`, `package-lock.json`, `vite.config.js`,
    `index.html`, `README.md` — build setup and the source page.
- Not landed on `main`: `react-app/dist/` (build output; the served
  copy already sits at this repo's root), `react-app/style-match-shots/`
  (working screenshots), and the working papers `MOBILE-AUDIT.md`,
  `PARITY.md` and `STYLE-MATCH.md`. Those stay on
  `rescue/box-rw-react-20261207` only.

## Media folders

All media sits in a named folder. Nothing media-shaped lives at the
repository root.

| Folder | Contents |
|---|---|
| `assets/cursors/` | 7 weapon cursor images used by the fighting mini-game |
| `assets/sounds/` | 30 sound effects (weapon, NPC, and level-up sounds) |
| `assets/npcs/` | 4 NPC sprites (cow, goblin, man, Varrock guard) |
| `assets/pets/` | 3 pet follower images |
| `assets/icons/` | 4 skill icons (Attack, Strength, Defence, Hitpoints) |
| `assets/maps/` | 2 world map images (full dim map and mini map) |
| `assets/branding/` | 3 images: event banner, meme collage background, social share art |
| `assets/effects/` | 2 hit splat images |
| `cities/` | 12 city markers for the map |
| `items/` | 26 item icons shown in the item showcase |
| `mapboss/` | 53 map images: 45 boss sprites and 8 tool icons |

## Checks

- `tools/check-structure.sh` — structure guard. Fails if FEATURES.md
  is missing, if a media file sits loose at the repository root, or
  if a local asset reference does not resolve.
- `tools/check-paths.py` — the reference check used by the guard:
  every local asset path named in `index.html` or the bundle must
  point at a real file, and every file in the `assets/` media
  subfolders must be referenced.

## Box

- Branch `archive/scrapped-2026-12` — storage box for removed pieces,
  kept, never deleted. It holds the five random-event visitor sprites
  (`rev-*.png`, from the random-events feature that was removed from
  the tracker) and one unreferenced pet sound (`sfx-getting-pet.wav`),
  each at the root exactly as it was on `main`, with an `ARCHIVE.md`
  explaining the contents.

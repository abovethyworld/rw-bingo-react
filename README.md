# Fall Bingo Tracker

A static web tracker for a Fall Bingo event: team boards, an
interactive world map, PvM and Skilling MVP standings, player
profiles, and drop and proof galleries, all in one page.

**Live site:** https://abovethyworld.github.io/rw-bingo-react/

## Running it

This repository is the production build. There is nothing to install
and no build step: serve the folder with any static file server and
open `index.html`.

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Event data is loaded at runtime from the companion bingo site, so the
tracker needs an internet connection to show live standings.

## Layout

- `index.html` — the page shell
- `assets/` — the compiled app bundle, styles, and the media
  subfolders (cursors, sounds, NPCs, pets, icons, maps, branding,
  effects)
- `cities/`, `items/`, `mapboss/` — map markers, item icons, and boss
  sprites
- `tools/` — repository checks

See [FEATURES.md](FEATURES.md) for the full map of the app and its
files, and run `tools/check-structure.sh` to verify the layout and
that every asset reference resolves.

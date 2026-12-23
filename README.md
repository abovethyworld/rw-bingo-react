# Fall Bingo 2026 Tracker

The tracker site for a Fall Bingo event held in November 2026, now concluded: team boards, an interactive world map, PvM and Skilling MVP standings, player profiles, and drop and proof galleries, all in one page.

**Live site:** https://abovethyworld.github.io/rw-bingo-react/

This repository is the production build of the tracker — the compiled page and its assets, with no build step. The earlier HTML version lives in the `rw-bingo` repo and redirects here. Event data loads at runtime from the companion bingo site, so the tracker needs an internet connection to show standings.

## What's inside

- `index.html` — The page shell.
- `assets/` — The compiled app bundle, styles, and the media subfolders (cursors, sounds, NPCs, pets, icons, maps, branding, effects).
- `cities/`, `items/`, `mapboss/` — Map markers, item icons, and boss sprites.
- `tools/` — Repository checks.

[FEATURES.md](FEATURES.md) indexes the app and its files in full.

## Viewing it

Open the live site above, or serve this folder with any static file server and open `index.html`. The event is finished, so the standings shown are final.

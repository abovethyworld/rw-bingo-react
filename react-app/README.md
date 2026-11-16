# Fall Bingo tracker — React mirror

A React rebuild of the Fall Bingo tracker. The HTML tracker stays live and
untouched; this is a separate mirror site.

## How it gets its data

- At runtime the app fetches the **live** data file from the HTML tracker's
  site: `https://abovethyworld.github.io/rw-bingo/data.json`
  (cross-origin is fine — that host serves `Access-Control-Allow-Origin: *`).
  It re-polls every 2 minutes and only re-renders when the data's `UPDATED`
  stamp changes.
- Photos, item icons, tile icons, team art and the map image are also loaded
  from the live site's root (`https://abovethyworld.github.io/rw-bingo/`),
  because the paths inside data.json (`assets/shots/...` etc.) are relative
  to that root.
- `src/data-snapshot.json` is a frozen copy of data.json used only as a
  fallback if the live fetch fails, so the page never renders blank.
- Wise Old Man competition data (EHB/EHP, MVP tabs) is fetched client-side
  from the Wise Old Man API, same as the HTML version.
- Overrides for local testing: set `window.__RW_DATA_URL__` and
  `window.__RW_ASSET_BASE__` before the app script loads, or build with
  `VITE_DATA_URL` set.

## Rebuild

```
npm install
npm run build      # output in dist/ (base './', ready for any static host)
node scripts/parity.mjs   # data parity check against the snapshot + live HTML
```

Publishing: copy the contents of `dist/` to the mirror repo root and enable
GitHub Pages. No build step is needed on the host.

## Layout

- `src/config.js` — static event config (teams/rosters, 49 tiles, map pins,
  drop goals), extracted from the live tracker's inline config.
- `src/lib.js` — scoring, progress, replay math.
- `src/data.js` — data loading + Wise Old Man hooks.
- `src/components.jsx` — board, team cards, tile modal, lightbox.
- `src/views1.jsx` — Overview, Team View, EHB/EHP, MVP, Captain's Table, Most Chased.
- `src/views2.jsx` — Progress (momentum + heat map), Map, Proof, My Tracker.
- `src/extras.jsx` — Live Feed, Head-to-Head, Players, Race.
- `src/App.jsx` — shell, tabs, Timeline replay bar, rules modal.

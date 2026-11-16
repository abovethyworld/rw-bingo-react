# React mirror — parity report and handover notes

Built Nov 16, 2026. The HTML tracker stays live and untouched. This React
version is a mirror: same data, same numbers, plus extras.

## Where things live

- Source: `react-app/src/` in the `rw-react-build` clone, branch `react-rebuild`.
- Built site: `react-app/dist/` (committed). Publishing = put the contents of
  `dist/` at the root of the new repo and enable Pages. Base path is `./`.
- The mirror fetches the **live** data file
  `https://abovethyworld.github.io/rw-bingo/data.json` every 2 minutes, and
  loads all photos/icons/the map picture from the live site too. So the
  15-minute sync keeps both sites up to date; nothing about the sync changed.
- A frozen snapshot of data.json is bundled as a fallback: if the live fetch
  ever fails, the page shows the snapshot with a note instead of going blank.

## Parity check (run: `node scripts/parity.mjs`)

Every number below was checked by script against data.json and against the
values baked into the live HTML page. **All 20 checks pass.**

- Scores [7, 8, 6] ✓ · Skips [0, 0, 0] ✓
- Marks — Buying GF [13, 25, 28, 31, 35, 41, 46] ✓ · Unpossible
  [11, 14, 25, 26, 28, 36, 39, 44] ✓ · 2B [12, 13, 24, 26, 31, 39] ✓
  (Tile 24 for Unpossible is not in the data file, so it is not shown as
  done — same as the HTML tracker.)
- Drop claims: 39 ✓ · Screenshots: 91, all 91 with a photo ✓
- Timeline stamps: 21 ✓ · People on the map: 55 ✓
- Tile stats tiles: 38 ✓ · Board: 49 tiles, 208 points total ✓
- History samples: 158 ✓ · Heat-map players: 55 ✓
- Points the React version works out on its own (marks + line bonuses):
  Buying GF 27, Unpossible 29, 2B 22 — matches the HTML boards.

## Browser smoke test

Served the built site on a test machine and clicked through all 14 tabs in
headless Chrome: Overview, Team View, EHB/EHP, MVP, Captain's Table, Most
Chased, Progress, Map, Proof, My Tracker, Live Feed, Head-to-Head, Players,
Race. Every page rendered, the map showed 49 pins and the people tokens,
the tile popup opened, the Timeline replay started, and there were **zero
JavaScript errors**.

## Bugs I ran into during the build

- The live page's config (teams, tiles) is written as loose script, not clean
  data — my first two tries to pull it out failed on helper functions inside
  it. Fixed by running it through Node with those helpers stubbed, so the
  extracted config is exact, not retyped.
- One line in the new code had two variables declared in a way JavaScript
  rejects. The build caught it before anything shipped; fixed in one edit.
- My first headless test came back empty because of a locked Chrome profile
  on the test machine. Switched to the debug-Chrome route and got a real
  render with a full click-through.
- Two "failed" tab checks in testing turned out to be my test script looking
  for the wrong button label (the tabs have emoji in them). The pages
  themselves were fine — retested and both render fully.
- The resting-spot for inactive players: the task note said one set of
  coordinates, the HTML code itself uses [3222, 3218]. I followed the code,
  since the job was to mirror how it actually works.

## Ideas in the React version that differ from the HTML one

- Everything is on one page with tabs, instead of three separate pages
  (main, proof, my tracker). Proof and My Tracker are tabs here.
- The map has its own tab. In the HTML version it sits inside the Progress
  tab.
- Captain's Table picks are worked out from the same numbers the HTML uses
  (tile stats + logged drops, ranked by how close each tile is), but the
  HTML's hand-tuned picking code wasn't copied line for line — the picks can
  differ slightly from the HTML page on a given day.
- XP/KC tile completion is judged from the baked tile-stat totals instead of
  a live Wise Old Man call (the EHB/EHP and MVP tabs still use Wise Old Man
  live, same as HTML). On today's data both ways agree exactly.
- During Timeline replay, drop-tile progress is counted exactly from the
  drops logged by that moment; the HTML scales some of it by team pace
  instead. End numbers are the same.

## Improvements over the HTML version

- One shared set of building blocks instead of three pages each carrying
  their own copy of everything — the drift problem (proof buttons not
  matching the main page) can't happen here.
- If one section breaks, only that section shows a "retry" note. The rest of
  the tracker keeps working. The HTML version can blank a whole page.
- If the data file can't be reached, you get a plain note and the last
  snapshot — never a blank page.
- The EHB/EHP note is fixed: it now says EHB is bossing and EHP is skilling,
  as two separate buckets. The HTML note says it wrong.
- Every button is at least 40px tall for phones, modals close with Escape,
  and the screenshot lightbox is the same everywhere.

## Effects I added

- A tile flashes gold when it newly completes.
- Team points count up when they change.
- Cards and board tiles lift slightly on hover; tabs fade/slide in.
- Map tokens glide to their new tile (about 3 seconds) and idle-drift in
  place, like the HTML version's loop.
- All of it turns off if the phone/browser is set to reduced motion.

## New pages (extras, all running on the same data)

- **Live Feed** — finishes, drops and screenshots in one time-ordered stream.
- **Head-to-Head** — pick any two teams: points, tiles only they have, and
  the closest open contests between them.
- **Players** — click any player: their drops, their screenshots, their top
  grinds, their XP week, and their map tour for the day.
- **Race** — for every open tile with a goal, each team's pace so far
  projected forward: who's on track to finish it first, and roughly when.

## Known leftovers

- Phone look is checked by layout rules and the headless pass, but not on a
  real phone — the real-phone check is still the proof, same as always.
- Speech bubbles on the map show for the players the data flags with a
  bubble line, cycling five at a time, same rule as HTML.

## Icon fix (Nov 16, 2026 — Gavin's phone report)

**Root cause:** the live tracker defines its tiles, then applies a separate
`ICONS` array over them (`TILES.forEach(... t.img = ICONS[i])`, with the wiki
images base `W`). The React extraction took the tiles without that override,
so ~19 tiles kept `img: null` (letter monograms) and the 7 XP tiles kept
skill icons where the HTML uses skill **cape** icons.

**What changed:**
- `src/config.js` now carries the exact `ICONS` array copied from the live
  page and applies it the same way, right after the `TILES` definition.
- `TileIcon` (components.jsx) uses that one resolved icon everywhere
  (through `asset()`, so local `assets/icon-N.png` paths resolve to the live
  site and wiki URLs pass through). The old partial hard-coded local-icon
  list is gone. The monogram remains only as the on-error fallback.
- Map pins (views2.jsx) use the same resolved icon instead of the raw value.

**Verification:**
- `node scripts/icons-check.mjs` (new): all 49 tiles end up with a non-null
  icon and **all 49 final URLs return HTTP 200** (30 wiki URLs, 19 live-site
  asset URLs).
- Headless DOM comparison against the live HTML (below): all 3 Overview
  boards × 49 tiles render an `<img>` with the same icon — **zero monograms**
  in either page.
- Parity still all-pass (20/20).

## Other extraction gaps checked (Nov 16, 2026)

Same audit, hunting for other "second layer" tables/passes in the live HTML
that the extraction could have missed. Method: evaluated the HTML's own
config blocks and diffed them field-by-field against the React config;
grepped the HTML for post-definition overrides; compared rendered DOM
(headless Chrome on muse-vm, both pages on identical data) for the Overview
boards and all three Team Views — team names, header stats (tiles / lines /
% / points / EHB), board feet, every tile's done state, points, name, icon,
roster names + RSNs + captains, and every Team View progress label.

**Found and fixed:**
- **TILE_DESC / TILE_BLURB / WIKI tables missing.** The live page carries a
  written description for every tile (tiles 0–10 and 11–48) plus a per-tile
  wiki page name. Both tile popups show the description and a
  "📖 Open the wiki page" button; the React tile modal had neither. All
  three tables are now in `src/config.js` verbatim, and the modal renders
  the description + wiki link (tile 44 has no wiki entry, same as HTML).
  Verified in the rendered modal: tile 8 shows its exact description and
  the Abyssal whip wiki link.
- **Rules modal was abridged.** Rules 4, 5, 6, 8 and 9 were shortened, the
  whole **Event preparation** section (OK / Not OK to prep lists) was
  missing, and the **Tile information** section was missing. All restored
  verbatim from the live page, including the per-tile information list
  (name — points + description, built the same way). Verified rendered.
- **canonName name layer missing.** The live page canonicalizes drop-log
  player names to roster display names in who-got-what lines (claims say
  "EvilFarore", the page shows "Eric"; "BoilShadows" → "BoilShad0w5";
  "Idne" → "Kelsen"). React showed the raw log spellings. `canonName` is
  now ported into `lib.js` (aliases built from TEAMS members + the baked
  PEOPLE list, same as HTML) and applied in `whoGot`. Verified in code and
  in the rendered tile modal.
- **Team View roster rendered blank names.** The roster used the HTML's
  member field name (`m.d`) after the extraction had renamed it (`m.n`), so
  display names rendered empty and roster clicks passed an empty name.
  Fixed; the rendered roster now shows every display name + RSN + captain
  star, matching the HTML side panel name-for-name.

**Checked and clean (no gap):**
- Config tables diffed field-by-field, all identical: TILES (name, points,
  monogram, prog label, metric, target, KC flag), TEAMS (names, colours,
  initials, team images, full rosters with RSNs and captains), MAP_POS
  (all 49 pin positions), DROP_GOALS, START/END.
- Team card images (`assets/team-*.webp`), CC rank icons and the map image
  all resolve and return HTTP 200 on the live site.
- Post-definition passes in the HTML: the only config-level override is the
  ICONS one (fixed above). The rest are runtime logic the React data layer
  already mirrors and parity covers (sheet marks + drop-goal/XP/KC
  completion pushed into team done sets, `DROPS.prog` defaulting).
- Rendered DOM comparison: after the fixes, the only value that differed
  anywhere was one XP progress total (Unpossible Crafting) — the two pages
  fetch Wise Old Man live at load, and that team's Crafting sum moved
  between the two page loads; the React value matched the baked tile-stat
  total exactly. Timing, not a gap.
- Header: both pages read "Day 3 of 9"; total completed tiles 21 on both.

**Checked, noted, not changed:**
- The live page reads `?team=` / `?view=` URL parameters and remembers the
  team in localStorage (TEAM_SLUGS). The React app keeps its view/team in
  tab state and doesn't parse those parameters — a deep link like
  `?team=buying` lands on the React Overview instead of that team's view.
  Behaviour difference, not a data gap; left as-is with the other
  documented one-page-app deviations.

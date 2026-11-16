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


## Custom cursor + tile attacks (Nov 16, 2026)

Used with permission (a friend of the clan built the original toy and said
we could use it). Our own implementation in `src/weapons.js`; weapon icons
and sounds are OSRS Wiki files, bundled locally.

**Cursor.** On desktop fine pointers the mouse pointer is a weapon icon,
site-wide (off for touch and for prefers-reduced-motion). The cursor
always shows the NEXT weapon you will attack with: after every board-tile
attack a new weapon is picked by weighted random and becomes the cursor.
All five icons are preloaded at startup so swaps never flicker. Weapons
(weighted pick; accuracy roll first, then uniform 1..max; a failed roll
is a 0):

| Weapon | Weight | Max | Acc | Hotspot | Behaviour |
|---|---|---|---|---|---|
| Abyssal whip | 60 | 42 | 0.78 | 3 3 | one hit |
| Dragon dagger | 10 | 36 | 0.81 | 12 1 | two hits at once, rolled separately |
| Armadyl godsword | 10 | 73 | 0.89 | 28 2 | one hit; if it lands, 1/3 of the time it is exactly 73, else 1..72 |
| Granite maul | 10 | 41 | 0.78 | 6 6 | two hits at once, rolled separately |
| Dragon claws | 10 | 36 | 0.78 | 18 2 | four hits: 2 now, 2 more 600ms later, real claws pattern (below) |

Claws pattern: up to 4 accuracy rolls; the first that lands sets the
pattern — slot 1: base a in [max/2, max-1], hits a, a/2, a/4, a/4+1;
slot 2: base 3/8..7/8 of max, hits 0, a, a/2, a/2+1; slot 3: base
1/4..3/4 of max, hits 0, 0, a, a+1; slot 4 alone: one normal roll. All
four miss: 2 in 3 it still deals two 1s in a scattered pattern
([1,1,0,0], [0,0,1,1], [1,0,1,0] or [0,1,0,1]); 1 in 3 all zeros.

**Attacks land on board tiles only** (Overview's three boards and the
Team View board — both render through the one `Board` component). No
attacks from buttons, tabs, tables, the map, or anywhere else, and the
tile popup still opens on the same click: every effect is
pointer-events:none and cleans itself up.

**Hitsplats.** Each tile has 4 splat slots (centre, above, lower-left,
lower-right, as % of the tile). A splat takes the first free slot; when
all four are busy the oldest is replaced. Multi-hit weapons fill slots in
order; claws' second pair takes the next slots 600ms later. Live splats
are capped at 16. Splat classes: a roll of 0 = blue miss splat (the
in-game zero sprite); a normal hit = the in-game damage sprite; damage
>= the weapon's max = max-hit splat (drawn in code, orange burst),
slightly bigger; exactly 73 = the m73 class — bigger scale animation,
lives 1600ms instead of 1100ms. Numbers are white, heavy weight, black
outline, over the splat. Splat size scales with tile size.

**Effects layer (desktop pointers only).**
- Particle bursts on every landed hit at the splat's position: count
  6 + floor(dmg/4), speed 260 + dmg*6, gold/white squares with gravity
  and fade on one shared canvas per board (removed when the last
  particle dies; capped at 260 live particles). A 73 bursts double
  count at 1.35x speed.
- Screen flash: gold overlay at 18% opacity fading over 450ms on a 73;
  8% over 300ms on a weapon-max hit.
- Screen shake: magnitude 2 + dmg*0.1 px, ~300ms decaying WAAPI
  transform on `<main>` (the modal layer lives outside `<main>`, so an
  open popup never shakes). Uses the attack's biggest hit; never stacks.
- Tile hurt flash: the clicked tile flashes white for ~70ms (a CSS
  overlay class, removed after 95ms).
- Touch taps on tiles get splats only — no bursts, flash or shake.
- prefers-reduced-motion turns all of it off, cursor included.

**Sounds.** Real OSRS sounds from the OSRS Wiki, bundled in `public/`:
whip = `Abyssal_whip_special_attack.wav` (the wiki has no plain whip
attack file; this is the whip's own crack), AGS = `Godsword_special_attack.wav`,
gmaul = `Granite_maul_attack.wav`, claws = `Dragon_claws_special_attack_1/2/3.wav`
played at 0 / 410 / 670ms, DDS = `Godsword_attack_with_stab.wav` (the
DDS puncture sound is not on the wiki; a stab attack sound is the closest
substitute). Volumes: hit .5, specs .7-.8, times a 0.5 master. A weapon's
sound only plays with that weapon's attack. Sound is OFF by default:
the "🔇 Sound off / 🔊 Sound on" pill in the header toggles it, persisted
in localStorage (`rw-sound`). Sounds only ever play inside the tile
click handler; playback failures are caught and swallowed. Sounds are
not gated by reduced-motion, only by the toggle.

**Verification (headless Chrome on muse-vm, chrome-debug rig).** Parity
20/20 and icons 49/49 still pass. With Math.random stubbed to a known
whip hit: tile flashes hurt, exactly one `dmg` splat showing 22 in the
centre slot, burst canvas present, shake animation running on `<main>`,
tile popup opens and closes on Escape. Hammering one tile never shows
more than 4 splats in it; splats are all gone after their lifetime; a
tab click spawns none. Ten real-random clicks showed 4 different cursor
weapons. With the random queue rigged to an AGS 73: cursor showed the
godsword at hotspot 28 2, the splat was class `m73` with text 73, the
gold flash peaked at 0.18 opacity, and the splat was still alive at
1350ms and gone by 2050ms. Sound toggled on + tile click: zero console
errors (all 12 cursor/sound files serve HTTP 200). Phone width 390px:
no overflow, 147 board cells. Reduced-motion emulation: no cursor
variable, no splats, no canvas, no flash. One honest gap: this headless
Chrome reports no hover/pointer at all, so the computed body cursor
reads `auto` there even though the `--weapon-cursor` variable is set and
swapping; the cursor rule itself is in the built CSS behind
`(hover:hover) and (pointer:fine)`, which a real desktop satisfies.

## Training dummy (Nov 16, 2026)

The last queued toy (Gavin: "Find a object to put somewhere on the
screen. But after everything else"). `src/dummy.jsx`, rendered by App on
every tab; the attack plumbing is shared with the tiles — `weapons.js`
gained a `performAttack` core under `spawnAttack`, a `spawnDummyAttack`
wrapper, and a `koEffects` export (36-particle burst + light flash +
shake, the source design's KO call sites).

**Art.** The OSRS Wiki's `Training dummy.png` — the Combat Training
Camp dummy: a sandbag dummy hanging from a wooden gallows stand, full
transparent render, nothing cropped. Bundled locally as
`public/training-dummy.png`, resized to 161×372 (display is 124px tall
on desktop, 84px on phones, so ~3x headroom).

**Placement.** Fixed bottom-right corner (safe-area aware), z-index 900
— above page content, below the modal layer (2000) and lightbox (3000).
The root and wrap are pointer-events:none; only the dummy's own box
(and its ✕) takes clicks, everything around it passes through. It sits
outside `<main>`, so the attack screen shake never moves it. On a 390px
phone the replay bar is at the top of the screen (sticky) and the dummy
at the bottom — the headless check asserts their boxes never intersect
and that the replay play button is the topmost element at its centre,
so no raised offset was needed on small screens.

**Behaviour** (the NHFC treatment, mapped to a dummy on a stand):
- 99 HP. HP bar above the dummy in the source style (red track #c00000,
  green fill #00c800, 1px black border), appears on the first hit,
  hides 4s after the last one.
- Clicking (or tapping) the dummy attacks with the current cursor
  weapon — same table, rolls and sounds as tile attacks — and rolls the
  next weapon, swapping the cursor. Multi-hit weapons behave as on
  tiles (DDS/gmaul pairs together, claws 2 + 2 after 600ms). Damage
  lands per batch through an `onBatch` hook; a dummy knocked to 0
  mid-spec still takes the rest of the spec and only dies on the last
  batch, like in game.
- Hitsplats in the same 4 slots on the dummy (centre, above,
  lower-left, lower-right), same classes (miss blue 0, normal, max,
  m73 at 1600ms). Bursts, gold flash and shake follow the tile rules.
- Hurt flash: the dummy image flashes bright for the same ~95ms the
  tiles flash (a brightness filter instead of the tiles' white overlay,
  since the dummy is a picture, not a flat cell).
- Knockback wobble: a spring (k=140, damping 7) on the dummy's
  rotation, transform-origin at the base of the stand. Impulse grows
  with the batch's damage and points away from the side clicked, so it
  rocks on its stand and settles in about a second. No dragging.
- Death: at 0 HP the dummy bursts (36 particles), flashes, tips over
  (rotates to lying while fading) and respawns 1.5s later, dropping back
  in at full 99 HP. A "KO'd: N" counter sits under it and persists in
  localStorage (`rw-dummy-kos`); HP itself is per-visit.
- A small ✕ hides the dummy; hidden persists (`rw-dummy-hidden`) and a
  "Dummy" pill in the HTML header-pill styling appears in the same
  corner to bring it back.
- Touch taps attack too (splats + HP, no shake). Reduced motion: the
  dummy is a static picture — clicks do nothing at all, no damage, no
  sound, no cursor swap.
- Dummy state never touches any data view; it reads nothing from the
  tracker data.

**Verification (headless Chrome on muse-vm).** Parity 20/20 and icons
49/49 still pass; 29 dummy-specific checks pass, zero console errors
anywhere. Desktop: dummy fully on screen bottom-right at 124px, click
produces a splat + HP drop + visible HP bar, no modal opens, cursor
variable set. With Math.random stubbed (every hit a 22-damage whip
hit): HP reads 77/55/33/11 across four clicks, the fifth kills —
KO'd: 1, dead class on, respawn at 99 HP ~1.5s later; ✕ swaps to the
pill, the hidden state survives a reload, the pill restores the dummy
with the KO count kept. Phone 390px: dummy at 84px, no replay-bar
overlap, play button topmost at its centre, bottom-left of the screen
not covered, tap attacks and drops HP, no horizontal overflow.
Screenshots: `style-match-shots/dummy-desktop.png` and
`style-match-shots/dummy-phone.png`.

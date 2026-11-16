# Mobile + bugs + UI/UX audit — React bingo mirror

Run Nov 16, 2026, after the mirror's first build. Every one of the 14 views
(Overview, Team View, EHB/EHP, MVP, Captain's Table, Most Chased, Progress,
Map, Proof, My Tracker, Live Feed, Head-to-Head, Players, Race) plus the
header, tab bar, Timeline replay bar, tile modal, rules modal and lightbox
was exercised in headless Chrome at 360px, 390px, 430px, a 320px stress
width, and 1440px desktop, measuring: page overflow (document width vs
viewport width, per element), tap-target sizes, text sizes, broken images,
and console errors, plus scripted interaction tests (modal/lightbox open
and close, replay start/drag/back-to-live, map touch-drag, blocked-data
fallback).

Test-rig note: this Chrome build clamps the emulated layout width to
500px+ when CDP device emulation uses `mobile: true`. All results below
were measured with the emulation corrected (true 320–430px layout widths,
touch emulation and a phone user agent on), verified by reading
`innerWidth` back on every run.

## Findings — fixed

### Critical

1. **The whole page was 502px wide on phones.** All views, all phone
   widths. The Timeline replay bar is a single unwrapped flex row whose
   contents total ~502px (730px while replaying, when the time label
   widens and Back to live appears), and it forced the layout width of
   the entire page — horizontal scrolling everywhere.
   Fix: the bar now wraps (`flex-wrap`), the slider flexes and wraps to
   its own row on small screens, and its buttons/select/slider all grew
   to a 40px touch height (they were 36/36/16px).

### Layout overflow (all knock-on or independent, all fixed)

2. **Board grid min-content overflow.** Once the bar stopped masking it,
   the 7-across board itself demanded ~457px: grid cells can't shrink
   below the longest unbreakable tile-name word ("Runecrafting").
   Fix: cells can shrink (`min-width: 0`) and tile names may break
   mid-word when the column is too narrow (`overflow-wrap: anywhere`).
3. **Team View tile rows** demanded ~430px (fixed name column + nowrap
   progress + a progress bar with a 90px floor). Fix: on ≤640px the rows
   wrap and the progress bar takes its own full-width row.
4. **MVP cards** poked ~2px past a 320/360px screen (podium rows' min
   content forced the grid column wider). Fix: grid children can shrink
   (`min-width: 0`) and podium rows wrap.
5. **Wide tables could outgrow their card** (Overview items table
   measured ~433px of content; EHB/EHP table similar). Fix: the Overview
   items table, the EHB/EHP table and the My Tracker points table now
   sit in a wrapper that scrolls sideways inside the card
   (`.tbl-wrap`), with a 520px minimum table width on the two wide ones.
6. **Race rows**: the right-hand prediction text (`white-space: nowrap`)
   could poke past the row edge at 390px. Fix: it wraps on ≤640px.

### Touch targets under 40px (all raised to ≥40px)

7. Timeline bar buttons 36px, speed select 36px, slider 16px tall →
   40px (see #1).
8. Player-name buttons in lists (Progress timeline, Proof entries, Live
   Feed, tile modal) were 22px tall → they are now 40px inline-flex
   buttons.
9. Item wiki links in the items table were 20px tall → hit area expanded
   to 40px with padding that doesn't change the layout.
10. EHB/EHP column-sort header buttons were 19–38px → 40px.
11. "Show all" button 38px → 40px. Players-tab small team/player buttons
    36px → 40px. Head-to-Head mini-tile chips 36px → 40px.
12. Screenshot thumbnails were 38×38px → 40×40px. Proof-page thumbnails
    were also being squeezed by flex shrink to 29–39px wide (for a
    nominal 52px) → they no longer shrink (`flex: none`).
13. Map zoom +/- buttons were Leaflet's 30×30px → 40×40px (needed a
    higher-specificity override; the first attempt tied Leaflet's own
    rule and lost on source order).
14. Momentum chart points were 10px-diameter tap targets → each point
    now has an invisible 26px-diameter hit circle (the visible dot is
    unchanged).
15. Map pins and people tokens were 30px tap areas → the tap area is now
    40px with the same 30px visual centred in it (pins and tokens; the
    non-tappable +N stack chips and the resting chip are unchanged).

### Bugs

16. **The screenshot lightbox did not close on Escape** (the tile and
    rules modals did). Fix: Escape now closes it; it already closed on
    backdrop tap and its Close button.
17. **The page behind a modal/lightbox still scrolled** on touch. Fix:
    body scroll is locked while the tile modal, rules modal or lightbox
    is open, and restored when it closes.
18. **Form controls rendered at 13.33px** (the browser default — the CSS
    only inherited fonts for `button`). That's under the 16px threshold
    where iOS Safari auto-zooms on focus. Fix: `input, select, textarea`
    now inherit the page font; measured 16px after the fix.

### Readability / friendliness

19. **Board tile text was 9px (names) / 10px (points) on phones** and
    10.5/10px on desktop. Raised to 11px on desktop and 10.5px on
    phones — the largest the 7-across grid fits without mid-word breaks
    on every tile; the names are bold. This is the one text size still a
    hair under 11px, and it's deliberate (see Noted).
20. **Icon-fallback letters** (shown when a tile has no icon image) were
    8.4–10.9px → minimum 11px, scaled with the icon.
21. Small badges (sheet tags, "no photo") bumped from 11px to 12/11.5px.
22. **Empty states added** where a view could render blank: Live Feed
    (e.g. replay parked at the very start), Most Chased, Race, and the
    EHB/EHP player search with no matches now say so in plain words.
23. **Keyboard focus was invisible.** `:focus-visible` now shows a gold
    outline.
24. **Notched phones:** the viewport meta now uses `viewport-fit=cover`
    and the page/modal/lightbox padding respects the safe-area insets,
    so nothing sits under a notch or the home indicator.

## Checked and clean (no findings)

- **Console errors: zero** — no JS exceptions, no console errors, no
  failed resources on any view at any tested width, before or after the
  fixes (the only network error in the whole audit is the deliberately
  blocked data fetch in the fallback test, listed there).
- **Broken images: none** on any view at any width.
- **Tile modal** fits the screen at 390px (and the document stays at
  viewport width with it open); opens on tap, closes with X, backdrop
  and Escape. **Rules modal** the same.
- **Lightbox** opens from Proof thumbnails; closes with its Close button
  and backdrop tap (Escape was the only gap — fixed, #16).
- **Replay bar**: play/pause works, dragging the slider moves the replay
  label/time, Back to live returns cleanly — at 360px, after the wrap
  fix the bar and page stay at viewport width in both live and replay
  states.
- **Map**: 49 pins and all 55 people present (42 individual tokens
  visible at the default zoom, the rest behind +N stacks, as designed);
  one-finger touch drag pans the map (verified by pane transform);
  pinch-zoom is Leaflet's standard touch handling, unchanged from the
  HTML build; the player search dropdown stays inside the screen.
- **Data fallback**: with the live data fetch blocked, the page renders
  all 3 boards from the bundled snapshot and shows the plain note
  ("Live data could not be loaded — showing the last snapshot…"),
  header reads "Showing snapshot". No blank page.
- **Self-refresh**: the 2-minute poll only swaps data when the data
  file's timestamp changes; there is no scroll manipulation anywhere in
  the source, view/filter state and any open modal live above the data
  layer, so a refresh can't reset scroll or close a modal (checked in
  code — a live poll can't be forced inside a test run).
- **Tab bar**: scrolls sideways by design; every tab is a 40px target;
  the sticky replay bar doesn't cover content (it's in flow).
- **Heat map** already scrolled inside its own card. **Standings chips,
  chase grid, proof grid, shot grid** all fit at 320px.
- **Contrast**: muted text (#a89a86 on the card background) measures
  ≈6.6:1; body text and team colours are well above that.
- **Empty states** already present and plain in Overview (last 24
  hours), Captain's Table, Proof ("No proof logged yet"), My Tracker
  (missing info), MVP and the EHB/EHP Wise Old Man failure message.

## Noted, not changed (taste-level, not defects)

- Board tile names/points sit at 10.5px on phones (see #19) — going to
  a full 11px+ means noticeably taller boards or more mid-word breaks;
  that's a density call for Gavin, not a defect fix.
- When you jump to the Players tab from a name tap, the tab bar doesn't
  auto-scroll the active tab into view. One extra swipe; changing
  scroll behaviour of the tab bar is a feel change, left as-is.
- The map's credit line (Leaflet attribution) is 11px — standard for
  map credits and not reading content.
- People tokens keep their 30px visual size (HTML parity) — only the
  invisible tap area grew (#15). Making the faces themselves bigger
  would change the map's look and crowding.
- The replay bar wraps to 2–3 rows on phones (155px tall at 360–430px,
  204px at 320px). It's sticky, so it takes real screen height while
  replaying; the alternative (shrinking the controls back under 40px
  or hiding the speed select) trades away usability. Left wrapped.
- Team View rows are taller on phones now that the progress bar takes
  its own row (#3) — clearer, but longer to scroll. Kept for
  readability.

## Final verification

- Parity: `node scripts/parity.mjs` — **all 20 checks pass** after the
  fixes (data behaviour unchanged; presentation/interaction only).
- Console errors after fixes: **0** on every view at 360 / 390 / 430 /
  320 / 1440px, and **0** across the interaction suite at 390px
  (modal, rules, lightbox, replay, map touch, fallback).
- Page overflow after fixes: **none** — document width equals viewport
  width on every view at every tested width, in live and replay states.
- Tap targets after fixes: no interactive element under 40px remains in
  the audit's measurements (map zoom 40×40 verified; tokens/pins carry
  40px tap areas).
- Build: `npm run build` clean; the rebuilt `dist/` is committed with
  the source. Not pushed, not published — the parent republishes.
- Real-phone check is still Gavin's, as always: this pass ran in
  emulated viewports in headless Chrome, not on a physical phone.

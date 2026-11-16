# Style-match pass — React mirror vs the HTML tracker

Run Nov 16, 2026, at Gavin's ruling: "Make the React look match the HTML
one." Method: the actual `<style>` blocks were extracted from
`rw-bingo-site/index.html`, `proof.html` and `mine.html` and the values
below were taken from that CSS — nothing was eyeballed from screenshots.
Before this pass the React app wore the brown mine.html palette
(#14100d / #1e1915) across every view; the HTML tracker's own identity
is the navy palette in the table.

## Extracted values — HTML → where applied in React

| Piece | HTML value (source) | Applied to |
|---|---|---|
| Page background | `#070a12` (--bg) | body / .page |
| Panel / card background | `#0d1526` (--card) | .tcard, .stand-chip, .tl-bar |
| Raised panel background | `#101b31` (--card2) | .modal, .trow, chips |
| Border | `#22335a` (--line) | card/modal/tab borders |
| Hairline | `#1a2745` (--hair) | table rows, tab bar rule, roster rows |
| Body text | `#f4f7ff` (--ink) | body |
| Muted text | `#8fa3c8` (--mut), `#64769c` (--mut2) | .mut, table headers, sub-lines |
| Accent orange | `#ff9e1b` (--acc) | replay play button, who-links, wiki button |
| Accent light | `#ffb84d` (--acc2) | links, dateline, roster RSNs, card hovers |
| Gold | `#f5c542` (--gold) | points values, place-1 pill, completion flash |
| Green | `#2fbf71` (--grn), fill `#0c3826` (--grnfill) | done tiles, done states, EHB stat |
| Tile background / border | `#1b2a4a` / `#2e4a7d` (--tile/--tileline) | .cell |
| Bronze | `#e08a3c` (--bronze) | place-3 pill colour |
| Font (main) | `"Nunito","Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif` | body |
| Page frame | max-width 1460px, padding 0 18px 34px | .page |
| Banner | border 1px --line, radius 14px, image full width | .hero-banner |
| Title | 40px / weight 900 (28px on phones) | .hero-txt h1 |
| Dateline | `#ffb84d`, 800, 16.5px | .hero-sub |
| Header pills (Proof/Rules) | transparent, 1px --line, radius 999px, 8px 18px, 800, 14.5px; hover border --acc + text --acc2 | .pill, .btn |
| View tabs | text tabs: --mut, 900, 16.5px, gap 26px, rule --hair; active = white text + 2.5px white underline | .tabs / .tab |
| Pill tab rows | card bg, 1px --line, radius 999px, 8px 18px, 900, 15px, --mut; active = white, border --acc, bg --card2 | .tabbtn |
| Replay panel | card bg, 1px --line, radius 14px, padding 14px 16px | .tl-bar |
| Replay play button | bg --acc, text #14100a, radius 20px, 900, 13.5px | .tl-btn:first-child |
| Replay chips / speed | bg #0d1730 / --card2, 1px --line, radius 999px, --mut, 800 | .tl-btn, .tl-speed |
| Replay clock | white, 900, 15px | .tl-label |
| Board card | card bg, 1px --line, radius 16px, padding 16px, shadow 0 10px 28px rgba(0,0,0,.35) | .boards-col .tcard |
| Placement pill | bg #263550, text #c7d4ef, radius 999px, 12.5px 900 (1st: --gold/#231a00, 3rd: --bronze/#261300) | .stand-chip .place |
| Team name / head stats | 18.5px 900; stat values 16.5px 900, labels 10.5px --mut uppercase | .tcard-head, .tcard-pts |
| Board tile | radius 10px, 1.5px --tileline, bg --tile, square; done = --grnfill bg + --grn border; check = --grn 12px 900 top-right; hover = lift 1px + border --acc | .cell |
| Tile label / progress (labelled tile) | label 10.5px 800 #e7eeff; progress 10px 800 --mut, green when done; icon 44% | .cell-name, .cell-pts, .cell .ticon |
| Tables | 14.5px; th --mut 12px uppercase ls .6px, padding 10px 8px; td padding 9px 8px, weight 600; row rule --hair | .tbl |
| Item icons / thumbs | item icon 20px; shot thumb radius 6px, border #2c3d5f | .item-ico, .shot-thumb |
| Who-got-what links | --acc, 700, dotted underline | .linklike |
| Wiki links | --acc2, no underline | .wl, a |
| Roster rows | padding 7px 0, rule --hair, 14.5px; RSN right-aligned --acc2 700 13px | .roster-p |
| Modal | backdrop rgba(3,5,10,.7) + blur 4px; panel --card2, 1px --line, radius 18px, padding 22px, max-width 520px; title 21px 900; points --gold 900; body text --mut 600 lh 1.55, bold = white; section heads white 900 16.5px | .backdrop, .modal, .m-*, .rsec |
| Lightbox | backdrop rgba(4,8,16,.93); buttons bg #2c4a7c, border #4a74b8, radius 20px, white | .lightbox, .lb-bar |
| Progress bars | track #1b2745, height 8px, radius 4px (proof.html .pbar) | .pbar |
| Most Chased / Captain cards | bg #0d1730, border #22335a, radius 12px, padding 12px; hover border --acc2; split bar track #131f3a, height 10px, radius 5px | .chase-card, .pick-row, .mini-tile, .chase-bar |
| Momentum / heat map | grid lines --hair; legend --mut 800 13.5px; heat cells border-separate 2px, heads --mut 12px 800 | .mom, .legend, .heat |
| Map frame | height 520px (340px ≤700px), bg #0a1120, radius 12px, 1px --line | .map-el |
| Map pins | badge bg #0d1830, 2px border #93a7cc, icon 24px | .node-badge |
| People tokens | 30px, 2.5px white border, bg #1a2438, ring shadow rgba(5,8,16,.92); bubble white bg, #14213d text, 11px 800, radius 10px; stack chip bg #0d1830, white border | .pfp, .pfp-bubble, .chip-n |
| Map search / dropdown | input bg #0d1830, 1.5px #2c3d63, radius 9px, #e8eefc, 700 13px, focus border #f2b134; dropdown bg #0d1830, border #22345e, radius 12px, hover #16264a | .map-search, .map-drop |
| Map popups | wrapper bg #0d1526, text #e8ecf2, radius 10px | .leaflet-popup-* |
| Footer | --mut, 800, centred | footer |

## Proof view — proof.html values (scoped under .proof-view)

Page font system-ui; team cards bg `#131c33`, border `#243354`, radius
10px, padding 12px 14px; tile cards bg `#0f1730`, border `#22335c`,
radius 8px; tile name `#dbe5fa` 15px; muted/status `#93a3c4`; filter
buttons bg `#16223d`, text `#cdd8f2`, border `#2c3d5f`, radius 20px,
active bg `#2c4a7c`, white, border `#4a74b8`; search bg `#101a2e`,
border `#2c3d5f`, radius 20px; progress track `#1b2745` 8px radius 4px;
"no photo" bg `#0a0f22`, text `#8494b8`.

## My Tracker view — mine.html values (scoped under .mine-view)

Page font system-ui; cards bg `#1e1915`, border `#33291f`, radius 10px,
padding 12px 14px; headings `#d8c9ae` 15px; muted `#a89a86`; table
14px, cells 6px 4px, rule `#2b2119`; log rows rule `#2b2119`; thumbs
border `#4a3a28`; tags — not-in-sheets `#5a2d1d`/`#ffb08a`, in-sheets
`#274a27`/`#a5e3a5`; gains `#7dd87d`. (These brown values were the old
React-wide palette; they now live only on this view, where they belong.)

## Extra pages (Live Feed, Head-to-Head, Players, Race)

No HTML counterpart — they now use the extracted main-tracker values
throughout (card/pill/table/chip classes above), so they sit inside the
same site identity instead of the old brown one.

## Deviations (function or structure wins, noted per the brief)

1. **Tap targets stay ≥40px** (MOBILE-AUDIT.md) where HTML is smaller:
   header pills and pill tab rows (HTML padding ≈37px), replay chips,
   shot thumbs 40px vs HTML 38px, Leaflet zoom 40px vs 30px. Colours,
   shapes and typography are HTML's; only the hit height differs.
2. **Timeline bar stays sticky** (HTML's panel is in-flow) and keeps the
   mobile wrap. Its speed control is a native select styled as HTML's
   `.tl-chip`, and the slider is a native range input with a gold
   accent — HTML's is a custom div slider (fill gradient
   #c8890a→#f5c542, white knob with orange ring).
3. **Board tiles keep their name + points text** (React markup) styled
   with HTML's labelled-tile values. HTML's Overview tiles are
   icon-only with gold points in the bottom-right corner; the tile
   colours, border, done fill/check and hover match exactly.
4. **Header chrome:** React has no separate top nav bar (HTML `.nav`)
   and no header progress/underbar row — those elements don't exist in
   the React structure. Banner, title row, dateline and pills match.
5. **Modal anchoring:** React modals stay top-anchored with the mobile
   audit's scroll behaviour; HTML centres them. Panel values match,
   including the 520px width (the old React "wide" variant is gone).
6. **Proof entries** are rows inside the tile card in React; proof.html
   uses image cards (110px cover image). All proof colours, filter bar,
   status text and bars use proof.html values; only the entry layout
   differs.
7. **Effects:** the completion flash now burns in HTML gold #f5c542;
   count-up, tab fade-in and progress-bar width transitions remain
   (they override no HTML colour or treatment). The old card/tile hover
   lift was removed where HTML defines hover (tiles and chase/pick
   cards now do exactly what HTML does on hover).
8. **Shared progress bar** takes proof.html's .pbar values; the HTML
   main page's thin 5px header progress bar has no React element.
9. **Fonts:** neither site loads a webfont — both declare the same
   stacks, so both fall back identically on machines without Nunito.

## Verification

- `node scripts/parity.mjs` — ALL PARITY CHECKS PASS (20/20).
- `node scripts/icons-check.mjs` — ALL ICON CHECKS PASS (49/49 URLs 200).
- Build clean. New dist assets: `index-Doo2Bdd_.js` / `index-rL5DSAQ7.css`.
- Screenshots (style-match-shots/): before + after at 1440px and 390px
  for Overview, Team View and EHB/EHP — 12 files. Both builds were
  served locally with the live data.json fetch intercepted and fulfilled
  from the same bundled snapshot, so the data on screen is identical;
  the only difference is the styling. After-build spot check at 390px:
  document width = viewport width (no page overflow), **zero console
  errors**, all 147 board cells rendered. Desktop after-build: same,
  zero errors.
- Real-phone check is still Gavin's, as always.

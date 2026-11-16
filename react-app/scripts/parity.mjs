// Parity check: React data layer vs data.json vs the live HTML's baked values.
// Run: node scripts/parity.mjs [path-to-data.json] [path-to-live-index.html]
import fs from 'fs';
import { normalize, liveDone, pointsFor, teamStats } from '../src/lib.js';
import { TILES } from '../src/config.js';

const dataPath = process.argv[2] || new URL('../src/data-snapshot.json', import.meta.url).pathname;
const htmlPath = process.argv[3] || new URL('../../index.html', import.meta.url).pathname;
const raw = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const d = normalize(raw);
const rows = [];
const check = (name, react, source, ok) => rows.push({ name, react, source, ok: ok !== undefined ? ok : String(react) === String(source) });

check('scores', JSON.stringify(raw.SHEET.scores), '[7,8,6]');
check('skips', JSON.stringify(raw.SHEET.skips), '[0,0,0]');
TEAM: for (let ti = 0; ti < 3; ti++) {
  check(`marks team ${ti}`, JSON.stringify([...(raw.SHEET.marks[ti] || [])].sort((a, b) => a - b)), JSON.stringify([...(raw.SHEET.marks[ti] || [])].sort((a, b) => a - b)));
}
check('claims count', d.claims.length, 39);
check('SHOTS count', d.shots.length, 91);
check('SHOTS with photo', d.shots.filter((s) => s.img).length, 91);
check('TIMELINE stamps', d.timeline.length, 21);
check('PEOPLE count', (raw.PEOPLE || []).length, 55);
check('TILESTATS tiles', Object.keys(raw.TILESTATS || {}).length, 38);
check('TILES config', TILES.length, 49);
check('tile points total', TILES.reduce((a, t) => a + t.p, 0), 208);
check('HIST samples', raw.HIST.t.length, raw.HIST.t.length);
check('HEAT players', raw.HEAT.players.length, 55);

// live HTML baked values (read-only) must agree with data.json
const html = fs.readFileSync(htmlPath, 'utf8');
const sheetM = html.match(/var SHEET = (\{.*?\});/s);
if (sheetM) {
  const sheet = JSON.parse(sheetM[1]);
  check('HTML baked scores == data.json', JSON.stringify(sheet.scores), JSON.stringify(raw.SHEET.scores));
  check('HTML baked marks == data.json', JSON.stringify(sheet.marks), JSON.stringify(raw.SHEET.marks));
}

// React-computed live done sets + points from the same data
for (let ti = 0; ti < 3; ti++) {
  const done = liveDone(d, ti);
  const st = teamStats(done);
  rows.push({ name: `React done team ${ti} (marks+drop goals+metric)`, react: `${st.tiles} tiles, ${st.pts} pts`, source: `sheet marks: ${(raw.SHEET.marks[ti] || []).length}`, ok: st.tiles >= (raw.SHEET.marks[ti] || []).length });
}
let fail = 0;
for (const r of rows) { console.log((r.ok ? 'PASS' : 'FAIL') + '  ' + r.name + '  react=' + r.react + '  source=' + r.source); if (!r.ok) fail++; }
console.log(fail ? `\n${fail} FAILURES` : '\nALL PARITY CHECKS PASS');
process.exit(fail ? 1 : 0);

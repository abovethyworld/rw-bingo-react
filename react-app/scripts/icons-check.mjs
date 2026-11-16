// Icon check: every tile must end up with an icon after config's ICONS
// override, and every final icon URL must answer HTTP 200.
// Run: node scripts/icons-check.mjs
import { TILES } from '../src/config.js';
import { asset } from '../src/lib.js';

let fail = 0;
if (TILES.length !== 49) { console.log(`FAIL  tile count ${TILES.length} != 49`); fail++; }

const rows = [];
for (let i = 0; i < TILES.length; i++) {
  const t = TILES[i];
  if (!t.img) { console.log(`FAIL  tile ${i} (${t.t}) has img:null after ICONS override`); fail++; continue; }
  rows.push({ i, name: t.t, url: asset(t.img) });
}
console.log(`tiles with non-null img: ${rows.length}/49`);

for (const r of rows) {
  let status = 0, err = '';
  try {
    const res = await fetch(encodeURI(r.url), { method: 'GET', headers: { 'User-Agent': 'rw-bingo-icons-check' } });
    status = res.status;
    await res.arrayBuffer(); // drain
  } catch (e) { err = String(e && e.message || e); }
  const ok = status === 200;
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  tile ${String(r.i).padStart(2)}  ${status || 'ERR'}  ${r.name}  ${r.url}${err ? '  ' + err : ''}`);
}

console.log(fail === 0 ? `\nALL ICON CHECKS PASS (${rows.length}/49 URLs 200)` : `\n${fail} ICON CHECK(S) FAILED`);
process.exit(fail === 0 ? 0 : 1);

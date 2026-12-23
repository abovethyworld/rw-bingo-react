import { TILES, TEAMS, DROP_GOALS, START, END, teamIdx } from './config.js';

export { START, END };
/* The mirror is its own site; photos, icons and the map image live on the
   live tracker's site, so asset paths resolve against that root. */
export const LIVE_ROOT = 'https://abovethyworld.github.io/rw-bingo/';
export const ASSET_BASE = (typeof window !== 'undefined' && window.__RW_ASSET_BASE__) || LIVE_ROOT;
export const asset = (p) => (!p ? '' : /^https?:/.test(p) ? p : ASSET_BASE + p.replace(/^\.\//, ''));

export const fmt = (n) => Math.round(n || 0).toLocaleString('en-US');
export const compact = (n) => {
  n = n || 0;
  if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'm';
  if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k';
  return String(Math.round(n));
};
const ET = 'America/New_York';
export const fmtTime = (t, withDay) =>
  new Date(t).toLocaleString('en-US', { timeZone: ET, ...(withDay ? { weekday: 'short' } : {}), month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export const fmtDay = (t) => new Date(t).toLocaleString('en-US', { timeZone: ET, weekday: 'short', month: 'short', day: 'numeric' });

export function pointsFor(doneSet) {
  let pts = 0;
  doneSet.forEach((i) => { if (TILES[i]) pts += TILES[i].p; });
  const has = (i) => doneSet.has(i);
  for (let r = 0; r < 7; r++) { let ok = true; for (let c = 0; c < 7; c++) if (!has(r * 7 + c)) ok = false; if (ok) pts += 3; }
  for (let c = 0; c < 7; c++) { let ok = true; for (let r = 0; r < 7; r++) if (!has(r * 7 + c)) ok = false; if (ok) pts += 3; }
  let ok = true; for (let r = 0; r < 7; r++) if (!has(r * 7 + r)) ok = false; if (ok) pts += 10;
  ok = true; for (let r = 0; r < 7; r++) if (!has(r * 7 + (6 - r))) ok = false; if (ok) pts += 10;
  return pts;
}
export function lineCount(doneSet) {
  const has = (i) => doneSet.has(i); let lines = 0;
  for (let r = 0; r < 7; r++) { let ok = true; for (let c = 0; c < 7; c++) if (!has(r * 7 + c)) ok = false; if (ok) lines++; }
  for (let c = 0; c < 7; c++) { let ok = true; for (let r = 0; r < 7; r++) if (!has(r * 7 + c)) ok = false; if (ok) lines++; }
  let ok = true; for (let r = 0; r < 7; r++) if (!has(r * 7 + r)) ok = false; if (ok) lines++;
  ok = true; for (let r = 0; r < 7; r++) if (!has(r * 7 + (6 - r))) ok = false; if (ok) lines++;
  return lines;
}

/* Normalise raw data.json into the shapes the views use. */
export function normalize(raw) {
  const d = { ...raw };
  d.claims = ((raw.DROPS && raw.DROPS.claims) || []).map((c) => ({ ...c, ti: teamIdx(c.team) }));
  d.prog = (raw.DROPS && raw.DROPS.prog) || {};
  d.shots = (raw.SHOTS || []).slice().sort((a, b) => a.t - b.t);
  d.timeline = (raw.TIMELINE || []).slice().sort((a, b) => a.t - b.t);
  return d;
}

/* Drop-goal completions from DROPS.prog, mirroring the HTML applyDropGoals(). */
export function dropDone(d, ti) {
  const out = new Set();
  Object.keys(d.prog || {}).forEach((k) => {
    const idx = +k, cnt = d.prog[k][ti];
    if (cnt != null && DROP_GOALS[idx] && cnt >= DROP_GOALS[idx]) out.add(idx);
  });
  return out;
}
/* Metric (XP/KC) completions estimated from baked TILESTATS totals, mirroring
   the HTML behaviour of marking a metric tile done when the team total
   reaches the tile target (the HTML reads the same totals from WOM live). */
export function metricDone(d, ti) {
  const out = new Set();
  TILES.forEach((tile, idx) => {
    if (!tile.metric || !tile.target) return;
    const ts = d.TILESTATS && d.TILESTATS[idx];
    if (ts && ts.tot && ts.tot[ti] >= tile.target) out.add(idx);
  });
  return out;
}
export function liveDone(d, ti) {
  const s = new Set((d.SHEET.marks[ti] || []));
  dropDone(d, ti).forEach((i) => s.add(i));
  metricDone(d, ti).forEach((i) => s.add(i));
  return s;
}

/* Replay: done sets at a cutoff, from TIMELINE stamps (exact, like the HTML). */
export function doneAt(d, cutoff) {
  const sets = TEAMS.map(() => new Set());
  (d.timeline || []).forEach((e) => { if (e.t <= cutoff && sets[e.team]) sets[e.team].add(e.tile); });
  return sets;
}
/* Team-pace factor from baked HIST, mirroring the HTML tlFac(). */
export function tlFac(d, key, ti, cutoff) {
  const H = d.HIST; if (!H || !H.t || !H[key]) return 1;
  const arr = H[key][ti]; if (!arr || !arr.length) return 1;
  const total = arr[arr.length - 1]; if (!total) return 1;
  let v = 0;
  for (let i = 0; i < H.t.length; i++) { if (H.t[i] <= cutoff) v = arr[i] || 0; else break; }
  return Math.max(0, Math.min(1, v / total));
}

export function teamStats(doneSet) {
  return { tiles: doneSet.size, pts: pointsFor(doneSet), lines: lineCount(doneSet), pct: Math.round((doneSet.size / 49) * 100) };
}
export function standings(doneSets) {
  return TEAMS.map((tm, i) => ({ i, s: teamStats(doneSets[i]) }))
    .sort((a, b) => b.s.pts - a.s.pts || b.s.tiles - a.s.tiles);
}
export function placeLabel(rankIdx, s, all) {
  const first = all.findIndex((x) => x.s.pts === s.pts && x.s.tiles === s.tiles);
  const tied = all.filter((x) => x.s.pts === s.pts && x.s.tiles === s.tiles).length > 1;
  return (tied ? 'T-' : '') + ['1st', '2nd', '3rd'][first];
}

/* Progress value for one team on one tile: {v, goal, label} */
export function tileProgress(d, ti, idx, cutoff, fac) {
  const tile = TILES[idx];
  const goal = DROP_GOALS[idx];
  if (tile.metric && tile.target) {
    const ts = d.TILESTATS && d.TILESTATS[idx];
    let v = ts && ts.tot ? ts.tot[ti] : 0;
    if (cutoff != null && fac != null) v = Math.round(v * fac);
    return { v, goal: tile.target, label: fmt(v) + ' / ' + (tile.prog.split('/ ')[1] || compact(tile.target)) };
  }
  if (goal) {
    let v = (d.prog[idx] && d.prog[idx][ti]) || 0;
    if (cutoff != null) {
      // exact at replay time: count claims + screenshot drops up to the cutoff
      v = 0;
      d.claims.forEach((c) => { if (c.tile === idx && c.ti === ti && c.t && c.t <= cutoff) v += c.count || 1; });
      d.shots.forEach((s) => { if (s.tile === idx && s.team === ti && !s.inSheets && s.t <= cutoff) v += s.n || 1; });
      const baked = (d.prog[idx] && d.prog[idx][ti]) || 0;
      v = Math.min(v, Math.max(baked, v));
    }
    return { v, goal, label: fmt(v) + ' / ' + fmt(goal) };
  }
  return { v: 0, goal: 0, label: tile.prog || '' };
}

/* Display-name canon, same as the live tracker's canonName: roster display
   names win over RSNs and drop-log spellings. Aliases come from TEAMS
   members (display name + each RSN part) plus the baked PEOPLE list.
   Returns "" when nothing matches. */
export function canonName(d, any) {
  if (!any) return "";
  if (!d._canon) {
    const CANON = {};
    const add = (alias, disp) => { if (alias) CANON[String(alias).toLowerCase()] = disp; };
    TEAMS.forEach((tm) => tm.members.forEach((m) => {
      add(m.n, m.n);
      if (m.r) String(m.r).split(/[|\/]/).forEach((part) => add(part.trim(), m.n));
    }));
    (d.PEOPLE || []).forEach((p) => { add(p.n, p.n); add(p.r, p.n); if (p.un) add(p.un, p.n); });
    d._canon = CANON;
  }
  return d._canon[String(any).toLowerCase()] || "";
}

/* Who got what for a tile: claims + screenshot drops, newest last. */
export function whoGot(d, idx, cutoff) {
  const rows = [];
  d.claims.forEach((c) => { if (c.tile === idx && (cutoff == null || !c.t || c.t <= cutoff)) rows.push({ name: canonName(d, c.player) || c.player, ti: c.ti, item: c.item, n: c.count || 1, t: c.t, img: c.img, ic: c.ic }); });
  d.shots.forEach((s) => {
    if (s.tile !== idx || (cutoff != null && s.t > cutoff)) return;
    const dup = rows.some((r) => r.img && s.img && r.img === s.img);
    if (!dup) rows.push({ name: canonName(d, s.p) || s.p, ti: s.team, item: s.item, n: s.n || 1, t: s.t, img: s.img, shot: true });
  });
  return rows.sort((a, b) => (a.t || 0) - (b.t || 0));
}

export function dayOf9(now) {
  const startDay = new Date(new Date(START).toLocaleString('en-US', { timeZone: ET })).setHours(0, 0, 0, 0);
  const today = new Date(new Date(now).toLocaleString('en-US', { timeZone: ET })).setHours(0, 0, 0, 0);
  return Math.max(1, Math.min(9, Math.round((today - startDay) / 86400000) + 1));
}
import { EHP7_RATES } from './ehp7.js';
export const WOM_URL = 'https://api.wiseoldman.net/v2/competitions/165771';
const EHP7_SKILLS = ['slayer', 'sailing', 'crafting', 'fishing', 'runecrafting', 'firemaking', 'hunter'];
function bracketHours(methods, start, gained) {
  if (!methods || !gained) return 0;
  const end = start + gained;
  let h = 0;
  for (let i = 0; i < methods.length; i++) {
    const lo = Math.max(start, methods[i][0]);
    const hi = Math.min(end, i + 1 < methods.length ? methods[i + 1][0] : Infinity);
    if (hi > lo) h += (hi - lo) / methods[i][1];
  }
  return h;
}
export function womPlayers(json) {
  const parts = (json && json.participations) || [];
  const draw = (p, m) => { const ds = p.deltas || []; for (const x of ds) if (x.metric === m) return x.values || {}; return {}; };
  const delta = (p, m) => draw(p, m).gained || 0;
  return parts.map((p) => {
    const type = (p.player && p.player.type) || '';
    const cfg = type === 'regular' ? 'main' : type === 'ultimate' ? 'ultimate' : 'ironman';
    const rates = EHP7_RATES[cfg];
    const ehpParts = {};
    let ehp = 0;
    EHP7_SKILLS.forEach((m) => { const v = draw(p, m); const h = bracketHours(rates[m], v.start || 0, v.gained || 0); ehpParts[m] = h; ehp += h; });
    return {
      name: (p.player && (p.player.displayName || p.player.username)) || '?',
      team: p.teamName || '',
      ti: teamIdx(p.teamName),
      xp: delta(p, 'overall'), ehb: delta(p, 'ehb'), ehp, ehpParts,
      metric: (m) => delta(p, m),
    };
  });
}

// Small webp twin of a shot image: the sync writes shots/thumb/<name>.webp
// beside every shot. List thumbnails point at the twin (a full camera
// image costs ~7 MB decoded even drawn at 50px); the lightbox keeps the
// full file. thumbFallback swaps back to the full image when no twin
// exists yet.
export const thumbOf = (p) => {
  if (!p) return '';
  const t = String(p);
  if (!t.includes('/shots/') || t.includes('/shots/thumb/')) return asset(t);
  return asset(t.replace('/shots/', '/shots/thumb/').replace(/\.(jpe?g|png)$/i, '.webp'));
};
export const thumbFallback = (e) => {
  const el = e.currentTarget;
  const f = el.getAttribute('data-full');
  if (f && el.src !== f) el.src = f;
};

// Combat training: attacking things earns XP in Attack, Strength and
// Defence (rotating style, like switching combat styles mid-fight)
// plus Hitpoints on every hit. Levels use the real RuneScape XP
// table. Progress is the visitor's own, kept in localStorage.
const KEY = 'rw-stats';
export const STAT_DEFS = [
  { id: 'attack', name: 'Attack', icon: '⚔️', img: 'icon-attack.png' },
  { id: 'strength', name: 'Strength', icon: '💪', img: 'icon-strength.png' },
  { id: 'defence', name: 'Defence', icon: '🛡️', img: 'icon-defence.png' },
  { id: 'hitpoints', name: 'Hitpoints', icon: '❤️', img: 'icon-hitpoints.png' },
];

const TABLE = [0];
for (let l = 2; l <= 99; l++) {
  let pts = 0;
  for (let i = 1; i < l; i++) pts += Math.floor(i + 300 * Math.pow(2, i / 7));
  TABLE[l] = Math.floor(pts / 4);
}
export function levelForXp(xp) {
  let lvl = 1;
  for (let l = 2; l <= 99; l++) { if (xp >= TABLE[l]) lvl = l; else break; }
  return lvl;
}

let state = { xp: { attack: 0, strength: 0, defence: 0, hitpoints: 0 }, style: 0 };
try {
  const raw = localStorage.getItem(KEY);
  if (raw) { const p = JSON.parse(raw); if (p && p.xp) state = { xp: { ...state.xp, ...p.xp }, style: p.style || 0 }; }
} catch { /* private mode: train session-only */ }

function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } }
function emit() { window.dispatchEvent(new CustomEvent('rw-stats', { detail: statsInfo() })); }

export function statsInfo() {
  return STAT_DEFS.map((s) => {
    const xp = state.xp[s.id] || 0;
    const lvl = levelForXp(xp);
    const cur = xp - TABLE[lvl];
    const next = lvl >= 99 ? 0 : TABLE[lvl + 1] - TABLE[lvl];
    return { ...s, xp, lvl, pct: lvl >= 99 ? 100 : Math.min(100, Math.floor((cur / next) * 100)) };
  });
}

function addXp(id, amount) {
  if (amount <= 0) return;
  const before = levelForXp(state.xp[id] || 0);
  state.xp[id] = (state.xp[id] || 0) + amount;
  const after = levelForXp(state.xp[id]);
  if (after > before) {
    const def = STAT_DEFS.find((s) => s.id === id);
    window.dispatchEvent(new CustomEvent('rw-levelup', { detail: { skill: id, name: def.name, lvl: after } }));
  }
}

export function gainCombatXp(dmg) {
  if (!dmg || dmg <= 0) return;
  const style = STAT_DEFS[state.style % 3];
  state.style += 1;
  addXp(style.id, dmg);
  addXp('hitpoints', Math.max(1, Math.round(dmg / 3)));
  save();
  emit();
}

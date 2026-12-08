// Rotating weapon cursor + board-tile attacks and effects (used with
// permission). The mouse pointer shows the NEXT weapon you will attack
// with. Clicking a board tile attacks with the weapon shown — hitsplats in
// per-tile slots, particle bursts, a hurt flash on the tile, screen flash
// and shake on big hits, and the weapon's sound if sound is toggled on —
// then a new weapon is picked by weighted random and becomes the cursor.
// Damage follows the weapon table: an accuracy roll, then a uniform
// 1..max hit; a failed roll is a 0 (miss).
import { unlock } from './funlog.js';
import { gainCombatXp } from './stats.js';
import dmgSplatUrl from './assets/hitsplat-damage.png';
import zeroSplatUrl from './assets/hitsplat-zero.png';
import maxSplatUrl from './assets/hitsplat-max.png';

const BASE = import.meta.env.BASE_URL;

export const WEAPONS = [
  { id: 'whip',  name: 'Abyssal whip',      file: 'cursor-abyssal-whip.png',    weight: 60, max: 42, acc: 0.78, hotspot: [3, 3],   hits: 'single' },
  { id: 'dds',   name: 'Dragon dagger',     file: 'cursor-dragon-dagger.png',   weight: 10, max: 36, acc: 0.81, hotspot: [12, 1],  hits: 'double' },
  { id: 'ags',   name: 'Armadyl godsword',  file: 'cursor-armadyl-godsword.png', weight: 10, max: 73, acc: 0.89, hotspot: [28, 2],  hits: 'ags' },
  { id: 'gmaul', name: 'Granite maul',      file: 'cursor-granite-maul.png',    weight: 10, max: 41, acc: 0.78, hotspot: [6, 6],   hits: 'double' },
  { id: 'claws', name: 'Dragon claws',      file: 'cursor-dragon-claws.png',    weight: 10, max: 36, acc: 0.78, hotspot: [18, 2],  hits: 'claws' },
  { id: 'staff', name: 'Ancient staff',     file: 'cursor-ancient-staff.png',   weight: 8,  max: 30, acc: 0.85, hotspot: [4, 4],   hits: 'single' },
  { id: 'voidwaker', name: 'Voidwaker',     file: 'cursor-voidwaker.png',       weight: 8,  max: 50, acc: 0.9,  hotspot: [4, 4],   hits: 'single' },
];

const TOTAL_WEIGHT = WEAPONS.reduce((s, w) => s + w.weight, 0);
let current = null;

export function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function coarsePointer() {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
}

function rollWeapon() {
  let r = Math.random() * TOTAL_WEIGHT;
  for (const w of WEAPONS) { r -= w.weight; if (r <= 0) return w; }
  return WEAPONS[WEAPONS.length - 1];
}

function applyWeapon(w) {
  current = w;
  // Respect the mouse toggle: attacks re-apply the weapon after every
  // click, and without this check that stomped the toggle's 'auto' and
  // the weapon cursor came straight back on the next click.
  document.documentElement.style.setProperty('--weapon-cursor', cursorEnabled() ? `url("${new URL(BASE + w.file, document.baseURI).href}") ${w.hotspot[0]} ${w.hotspot[1]}, auto` : 'auto');
  window.dispatchEvent(new CustomEvent('rw-weapon', { detail: w.id }));
}

// The CSS weapon cursor only applies where the browser reports a fine
// pointer, hover, and no reduced motion. Everywhere else with a real
// mouse, a follower icon carries the weapon instead (see App).
export function weaponCursorCssActive() {
  return typeof window !== 'undefined' && window.matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion: no-preference)').matches;
}
export function ensureWeapon() {
  if (!current) applyWeapon(rollWeapon());
  return current;
}

export function currentWeapon() { return current; }

export function initWeaponCursor() {
  if (reducedMotion() || !cursorEnabled()) return;
  // Preload every icon: a browser shows the fallback cursor until a cursor
  // image has loaded, so the first swap would otherwise flicker.
  for (const w of WEAPONS) { const img = new Image(); img.src = BASE + w.file; }
  applyWeapon(rollWeapon());
}

// --- Sound ------------------------------------------------------------------
// Off by default; the header toggle persists in localStorage. Volumes are
// the source design's per-sound levels (hit .5, specs .7-.8) times a 0.5
// master. A weapon's sound only ever plays with that weapon's attack.
// Missing files can never error: playback failures are swallowed.
// Normal and special-attack sounds are separate files, taken from each
// weapon's own wiki page sound table. The DDS plays its puncture file
// for both: the wiki lists no separate normal-hit file for it.
const SFX = {
  whip:  { normal: { files: ['sfx-whip.wav'], vol: 0.25 }, spec: { files: ['sfx-whip-spec.wav'], vol: 0.32 } },
  staff: { normal: { files: ['sfx-barrage.wav'], vol: 0.35 }, spec: { files: ['sfx-barrage.wav'], vol: 0.35 } },
  dds:   { normal: { files: ['sfx-dds.wav'], vol: 0.34 }, spec: { files: ['sfx-dds.wav'], vol: 0.375 } },
  ags:   { normal: { files: ['sfx-ags-normal.wav'], vol: 0.3 }, spec: { files: ['sfx-ags.wav'], vol: 0.4 } },
  gmaul: { normal: { files: ['sfx-gmaul-normal.wav'], vol: 0.3 }, spec: { files: ['sfx-gmaul.wav'], vol: 0.375 } },
  claws: { normal: { files: ['sfx-claws-normal.wav'], vol: 0.3 }, spec: { files: ['sfx-claws-1.wav', 'sfx-claws-2.wav', 'sfx-claws-3.wav'], vol: 0.375 } },
  voidwaker: { normal: { files: ['sfx-hacksword-slash.wav', 'sfx-hacksword-stab.wav'], vol: 0.3 }, spec: null },
};
const LEVELUP_SFX = { attack: 'sfx-levelup-attack.wav', strength: 'sfx-levelup-strength.wav', defence: 'sfx-levelup-defence.wav', hitpoints: 'sfx-levelup-hitpoints.wav' };
const audioCache = {};
function loadAudio(file) {
  if (!audioCache[file]) { const a = new Audio(BASE + file); a.preload = 'auto'; audioCache[file] = a; }
  return audioCache[file];
}
export function soundEnabled() {
  try { return localStorage.getItem('rw-sound') === '1'; } catch { return false; }
}
export function setSoundEnabled(on) {
  try { localStorage.setItem('rw-sound', on ? '1' : '0'); } catch {}
  if (on) for (const k in SFX) for (const kind of ['normal', 'spec']) { const s = SFX[k][kind]; if (s) for (const f of s.files) loadAudio(f); } // warm the cache inside the toggle click
}
// Master volume from the sound dock slider (0..1), on top of each
// sound's own level.
export function masterVolume() {
  try { const v = parseFloat(localStorage.getItem('rw-vol')); return isNaN(v) ? 0.9 : Math.max(0, Math.min(1, v)); } catch { return 0.9; }
}
export function setMasterVolume(v) {
  try { localStorage.setItem('rw-vol', String(v)); } catch {}
  window.dispatchEvent(new CustomEvent('rw-vol'));
}
export function playSfx(file, vol, delay = 0) {
  if (!soundEnabled()) return;
  if (document.body && document.body.classList.contains('perf')) return;
  const go = () => {
    try {
      const a = loadAudio(file).cloneNode();
      a.volume = Math.max(0, Math.min(1, vol * masterVolume()));
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    } catch {}
  };
  if (delay > 0) setTimeout(go, delay); else go();
}
export function playNamedSfx(file, vol = 0.4) { playSfx(file, vol); }
export function playLevelUpSound(skill) { const f = LEVELUP_SFX[skill]; if (f) playSfx(f, 0.55); }
let hackAlt = 0;
function weaponSounds(w, wasSpec) {
  const entry = SFX[w.id];
  if (!entry) return;
  const s = wasSpec ? entry.spec : entry.normal;
  if (!s) return; // the Voidwaker spec plays its own layered combo
  if (w.id === 'claws' && wasSpec) { playSfx(s.files[0], s.vol, 0); playSfx(s.files[1], s.vol, 410); playSfx(s.files[2], s.vol, 670); }
  else if (w.id === 'voidwaker') { playSfx(s.files[hackAlt % s.files.length], s.vol, 0); hackAlt += 1; }
  else playSfx(s.files[0], s.vol, 0);
}

// --- Damage rolls -----------------------------------------------------------

function normalRoll(w) {
  return Math.random() < w.acc ? 1 + Math.floor(Math.random() * w.max) : 0;
}

// AGS normal swings roll like any other weapon, up to the godsword's
// normal max of 55. The 73 belongs to the special attack alone (see
// attackRolls): it used to leak into normal swings 1 time in 3, which
// made the "73" event fire on ~38% of AGS attacks.
function agsRoll(w) {
  return Math.random() < w.acc ? 1 + Math.floor(Math.random() * 55) : 0;
}

// Dragon claws: up to 4 accuracy rolls; the first that lands sets the
// pattern. First roll: base a in [max/2, max-1], then a, a/2, a/4, a/4+1.
// Second roll: base 3/8..7/8 of max, starting at slot 2. Third: base
// 1/4..3/4 of max, starting at slot 3. Fourth alone: one normal roll.
// All four miss: 2 in 3 it still deals two 1s in a scattered pattern,
// 1 in 3 it is all zeros.
function clawsRolls(w) {
  const max = w.max;
  const between = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
  for (let p = 0; p < 4; p++) {
    if (Math.random() >= w.acc) continue;
    if (p === 0) { const a = between(Math.ceil(max / 2), max - 1); return [a, a >> 1, a >> 2, (a >> 2) + 1]; }
    if (p === 1) { const a = between(Math.ceil(max * 3 / 8), Math.floor(max * 7 / 8)); return [0, a, a >> 1, (a >> 1) + 1]; }
    if (p === 2) { const a = between(Math.ceil(max / 4), Math.floor(max * 3 / 4)); return [0, 0, a, a + 1]; }
    return [0, 0, 0, between(1, max)];
  }
  if (Math.random() < 2 / 3) {
    const pats = [[1, 1, 0, 0], [0, 0, 1, 1], [1, 0, 1, 0], [0, 1, 0, 1]];
    return pats[Math.floor(Math.random() * pats.length)];
  }
  return [0, 0, 0, 0];
}

// --- Specials ----------------------------------------------------------------
// No bar to charge (Gavin cut it): a special just happens sometimes,
// like a lucky spec out of nowhere — the max-hit pattern fires and
// the target's onBatch hears wasSpec.
let specUsedFlag = false;
function consumeSpecUsed() { const u = specUsedFlag; specUsedFlag = false; return u; }

export function attackRolls() {
  const w = current || WEAPONS[0];
  if (Math.random() < 0.12) {
    specUsedFlag = true;
    switch (w.hits) {
      case 'double': return { weapon: w, hits: [w.max, w.max] };
      case 'ags': return { weapon: w, hits: [73] };
      case 'claws': return { weapon: w, hits: [w.max, w.max >> 1, w.max >> 2, (w.max >> 2) + 1] };
      default: return { weapon: w, hits: [w.max] };
    }
  }
  switch (w.hits) {
    case 'double': return { weapon: w, hits: [normalRoll(w), normalRoll(w)] };
    case 'ags': return { weapon: w, hits: [agsRoll(w)] };
    case 'claws': return { weapon: w, hits: clawsRolls(w) };
    default: return { weapon: w, hits: [normalRoll(w)] };
  }
}

// --- Hitsplats --------------------------------------------------------------

// All three splats are the genuine in-game sprites bundled in
// src/assets: damage (red), zero (blue), and the max-hit variant.

// Per-tile splat slots, as % of the tile: centre, above, lower-left,
// lower-right. A new splat takes the first free slot; when all four are
// busy the oldest is replaced.
const SLOTS = [[50, 50], [50, 16], [27, 76], [73, 76]];
const tileSlots = new WeakMap();
const liveSplats = new Set();
const MAX_LIVE_SPLATS = 16;

function splatKind(weapon, dmg) {
  if (dmg === 0) return 'miss';
  if (weapon.id === 'ags' && dmg === 73) return 'm73';
  if (dmg >= weapon.max) return 'max';
  return 'dmg';
}

function spawnSplat(cellEl, boardEl, weapon, dmg) {
  if (liveSplats.size >= MAX_LIVE_SPLATS) return null;
  let slots = tileSlots.get(cellEl);
  if (!slots) { slots = [null, null, null, null]; tileSlots.set(cellEl, slots); }
  let idx = slots.findIndex((s) => s === null);
  if (idx === -1) {
    idx = 0;
    for (let i = 1; i < 4; i++) if ((slots[i]._born || 0) < (slots[idx]._born || 0)) idx = i;
    const old = slots[idx];
    if (old) { old.remove(); liveSplats.delete(old); }
    slots[idx] = null;
  }
  const kind = splatKind(weapon, dmg);
  const cellW = cellEl.getBoundingClientRect().width || 44;
  // One size for every splat on a target, whatever the weapon or the
  // hit: a max hit is marked by its gold art, not by being bigger.
  const size = Math.max(28, Math.min(44, cellW * 0.58));
  const el = document.createElement('span');
  el.className = 'hitsplat ' + kind;
  if (reducedMotion()) el.style.animation = 'none';
  el.style.left = SLOTS[idx][0] + '%';
  el.style.top = SLOTS[idx][1] + '%';
  el.style.width = size + 'px';
  el.style.backgroundImage = `url("${kind === 'miss' ? zeroSplatUrl : kind === 'dmg' ? dmgSplatUrl : maxSplatUrl}")`;
  el.setAttribute('aria-hidden', 'true');
  const b = document.createElement('b');
  b.textContent = dmg;
  el.appendChild(b);
  el._born = performance.now();
  cellEl.appendChild(el);
  slots[idx] = el;
  liveSplats.add(el);
  setTimeout(() => {
    if (liveSplats.delete(el)) el.remove();
    const s = tileSlots.get(cellEl);
    if (s && s[idx] === el) s[idx] = null;
  }, 1150);
  // Splat centre in board coordinates, for the particle burst.
  const br = boardEl.getBoundingClientRect(), cr = cellEl.getBoundingClientRect();
  return { x: cr.left - br.left + (SLOTS[idx][0] / 100) * cr.width, y: cr.top - br.top + (SLOTS[idx][1] / 100) * cr.height, kind };
}

// --- Particles --------------------------------------------------------------
// One canvas per board, created on demand and removed when the last
// particle dies. Burst size and speed follow the hit: count
// 6 + floor(dmg/4), speed 260 + dmg*6; a 73 bursts bigger.
let fx = null;
const MAX_PARTS = 260;

function ensureCanvas(boardEl) {
  if (fx && fx.board === boardEl && fx.canvas.isConnected) return fx;
  if (fx) { cancelAnimationFrame(fx.raf); fx.canvas.remove(); }
  const canvas = document.createElement('canvas');
  canvas.className = 'fx-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  boardEl.appendChild(canvas);
  fx = { board: boardEl, canvas, ctx: canvas.getContext('2d'), parts: [], raf: 0, last: 0 };
  return fx;
}
function burstParts(boardEl, x, y, count, speed) {
  const f = ensureCanvas(boardEl);
  const r = boardEl.getBoundingClientRect();
  if (f.canvas.width !== Math.round(r.width) || f.canvas.height !== Math.round(r.height)) {
    f.canvas.width = Math.max(1, Math.round(r.width));
    f.canvas.height = Math.max(1, Math.round(r.height));
  }
  for (let i = 0; i < count && f.parts.length < MAX_PARTS; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = speed * (0.25 + Math.random() * 0.75);
    f.parts.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - speed * 0.35, life: 0, ttl: 450 + Math.random() * 350, size: 1.5 + Math.random() * 2.2, gold: Math.random() < 0.65 });
  }
  if (!f.raf) { f.last = performance.now(); f.raf = requestAnimationFrame(stepFx); }
}
function burst(boardEl, x, y, dmg, big) {
  let count = 6 + Math.floor(dmg / 4);
  if (big) count *= 2;
  burstParts(boardEl, x, y, count, (260 + dmg * 6) * (big ? 1.35 : 1));
}
function stepFx(now) {
  const f = fx;
  if (!f) return;
  const dt = Math.min(50, now - (f.last || now));
  f.last = now;
  const ctx = f.ctx;
  ctx.clearRect(0, 0, f.canvas.width, f.canvas.height);
  f.parts = f.parts.filter((p) => (p.life += dt) < p.ttl);
  for (const p of f.parts) {
    p.vy += 900 * (dt / 1000);
    p.x += p.vx * (dt / 1000);
    p.y += p.vy * (dt / 1000);
    ctx.globalAlpha = 1 - p.life / p.ttl;
    ctx.fillStyle = p.gold ? '#f5c542' : '#ffffff';
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  if (f.parts.length) { f.raf = requestAnimationFrame(stepFx); }
  else { f.raf = 0; f.canvas.remove(); if (fx === f) fx = null; }
}

// --- Screen flash and shake -------------------------------------------------

let flashEl = null, flashTimer = 0, lastFlashAt = 0;
function screenFlash(opacity, ms) {
  const now = performance.now();
  if (now - lastFlashAt < 350) return;
  lastFlashAt = now;
  if (!flashEl || !flashEl.isConnected) {
    flashEl = document.createElement('div');
    flashEl.className = 'fx-flash';
    flashEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(flashEl);
  }
  clearTimeout(flashTimer);
  flashEl.style.transition = 'none';
  flashEl.style.opacity = String(opacity);
  requestAnimationFrame(() => {
    flashEl.style.transition = `opacity ${ms}ms ease-out`;
    flashEl.style.opacity = '0';
  });
  flashTimer = setTimeout(() => { if (flashEl) flashEl.style.opacity = '0'; }, ms + 80);
}

// Brief decaying shake on the main content (the modal layer lives outside
// <main>, so an open popup never shakes). Magnitude 2 + dmg*0.1 px.
function shakeMag(mag) {
  const main = document.querySelector('main');
  if (!main || main.getAnimations().length) return;
  const frames = [];
  const steps = 6;
  for (let i = 0; i <= steps; i++) {
    const k = 1 - i / steps;
    frames.push({ transform: `translate(${(Math.random() * 2 - 1) * mag * k}px, ${(Math.random() * 2 - 1) * mag * k}px)`, offset: i / steps });
  }
  try { main.animate(frames, { duration: 300, easing: 'ease-out' }); } catch {}
}
function screenShake(dmg) { shakeMag(2 + dmg * 0.1); }

// The training dummy's death effects, mirroring the source design's KO
// call sites: a 36-particle burst at the dummy, a light gold flash, and a
// shake. Desktop fine pointers only, like the rest of the effects layer;
// the dummy itself sits outside <main>, so it never shakes with the page.
export function koEffects(containerEl) {
  if (!containerEl || reducedMotion() || coarsePointer()) return;
  burstParts(containerEl, (containerEl.clientWidth || 60) / 2, (containerEl.clientHeight || 130) * 0.45, 36, 650);
  screenFlash(0.08, 300);
  shakeMag(5);
}

// --- Knockback ------------------------------------------------------------------
// Nick's letters get physically knocked back by a hit and spring home
// (his spring runs k=120, c=17). Same here: a hit shoves the target
// away from the click and it springs back. State is kept per element.
const kbState = new WeakMap();
export function applyKnockback(el, power, dirX) {
  if (!el || reducedMotion()) return;
  let s = kbState.get(el);
  if (!s) { s = { x: 0, y: 0, vx: 0, vy: 0, raf: 0 }; kbState.set(el, s); }
  const p = Math.max(0.25, Math.min(1.5, power));
  s.vx += dirX * 300 * p;
  s.vy -= 170 * p;
  if (s.raf) return;
  let last = performance.now();
  const step = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    s.vx += (-120 * s.x - 17 * s.vx) * dt;
    s.vy += (-120 * s.y - 17 * s.vy) * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.x = Math.max(-30, Math.min(30, s.x)); s.y = Math.max(-18, Math.min(18, s.y));
    el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`;
    if (Math.abs(s.x) > 0.2 || Math.abs(s.y) > 0.2 || Math.abs(s.vx) > 4 || Math.abs(s.vy) > 4) s.raf = requestAnimationFrame(step);
    else { s.raf = 0; s.x = 0; s.y = 0; s.vx = 0; s.vy = 0; el.style.transform = ''; }
  };
  s.raf = requestAnimationFrame(step);
}
export function cancelKnockback(el) {
  const s = el && kbState.get(el);
  if (!s) return;
  if (s.raf) cancelAnimationFrame(s.raf);
  s.raf = 0; s.x = 0; s.y = 0; s.vx = 0; s.vy = 0;
  el.style.transform = '';
}

// --- Mouse effect toggle ----------------------------------------------------------
// The dock's mouse button turns the weapon cursor (CSS cursor and its
// follower) off and back on. Off means the plain system cursor.
export function cursorEnabled() {
  try { return localStorage.getItem('rw-cursor') !== '0'; } catch { return true; }
}
export function setCursorEnabled(on) {
  try { localStorage.setItem('rw-cursor', on ? '1' : '0'); } catch {}
  if (!on) {
    document.documentElement.classList.remove('wf-on');
    document.documentElement.style.setProperty('--weapon-cursor', 'auto');
  } else if (current) {
    applyWeapon(current);
  }
  window.dispatchEvent(new CustomEvent('rw-cursor'));
}

// --- The attack ---------------------------------------------------------------
// One attack on a target element inside a board/container element.
// Effects never block the target's own click: splats and particles are
// pointer-events:none and clean themselves up. Desktop pointers get the
// full set; touch taps get splats only (no bursts, flash or shake);
// reduced motion calms the effects but the hit, splats and damage
// always land. Sounds are not motion:
// they play whenever the toggle is on. The optional hooks.onBatch(hits,
// weapon, isLast) fires as each batch of hits lands — synchronously for
// the first batch, 600ms later for the claws second pair — so a target
// with HP (the training dummy) can take the damage; isLast marks the
// final batch of the attack, and only then may the target die.
const lastHitAt = new WeakMap();
let recentHits = [];
function performAttack(boardEl, targetEl, hooks) {
  if (!boardEl || !targetEl) return;
  // Spam guard: mashing attacks used to pile up splats, bursts, shakes
  // and sounds until the page crawled. One swing per target per 120ms,
  // and a global ceiling, keeps the toys cheap no matter how hard
  // anyone mashes.
  const now = performance.now();
  if (now - (lastHitAt.get(targetEl) || 0) < 120) return;
  lastHitAt.set(targetEl, now);
  recentHits = recentHits.filter((t) => now - t < 500);
  if (recentHits.length >= 16) return;
  recentHits.push(now);
  const rm = reducedMotion();
  const fullFx = !rm && !coarsePointer();
  const { weapon, hits } = attackRolls();
  const wasSpec = consumeSpecUsed();
  const totalDmg = hits.reduce((a, b) => a + b, 0);
  gainCombatXp(totalDmg);
  weaponSounds(weapon, wasSpec);
  if (!rm) {
    targetEl.classList.add('hurt');
    setTimeout(() => targetEl.classList.remove('hurt'), 95);
  }
  if (wasSpec && weapon.id === 'voidwaker') {
    // Disrupt: the Voidwaker spec lands as a lightning strike on the
    // target, with its thunder crack. The SOUND is not motion, so it
    // plays even when reduced motion calms the visuals (it used to sit
    // inside the !rm gate, which is why it could never be heard on a
    // reduce-motion machine). The bolt animation removes itself; the
    // timeout only clears the class.
    playSfx('sfx-voidwaker.wav', 0.45);
    playSfx('sfx-thunder.wav', 0.4, 70);
    if (!rm) {
      targetEl.classList.remove('zapped'); void targetEl.offsetWidth;
      targetEl.classList.add('zapped');
      setTimeout(() => targetEl.classList.remove('zapped'), 560);
    }
  }
  if (weapon.id === 'staff' && !rm && totalDmg > 0) {
    // Ice barrage: the only thing that freezes a target, and only ever
    // from the Ancient staff. The banner never freezes: a tint over a
    // photograph reads as a pale box, not ice.
    if (!targetEl.classList.contains('tgt-fig-title')) {
      targetEl.classList.remove('frozen'); void targetEl.offsetWidth;
      targetEl.classList.add('frozen');
      setTimeout(() => targetEl.classList.remove('frozen'), 1650);
    }
    unlock('freeze');
  }
  const showHits = (pair, last) => {
      let sawMax = false, saw73 = false, top = 0;
      for (const dmg of pair) {
        const placed = spawnSplat(targetEl, boardEl, weapon, dmg);
        if (!placed) continue;
        if (placed.kind === 'm73') saw73 = true;
        else if (placed.kind === 'max') sawMax = true;
        if (dmg > top) top = dmg;
        if (fullFx && dmg > 0) burst(boardEl, placed.x, placed.y, dmg, placed.kind === 'm73');
      }
      if (fullFx) {
        if (saw73) screenFlash(0.18, 450);
        else if (sawMax) screenFlash(0.08, 300);
        if (top > 0) screenShake(top);
      }
      if (top > 0 && targetEl.classList && targetEl.classList.contains('cell')) {
        applyKnockback(targetEl, Math.min(0.7, top / 60), Math.random() < 0.5 ? -1 : 1);
      }
      if (hooks && hooks.onBatch) hooks.onBatch(pair, weapon, last, wasSpec);
    };
    if (weapon.hits === 'claws') {
      showHits(hits.slice(0, 2), false);
      const rest = hits.slice(2);
      setTimeout(() => showHits(rest, true), 250);
    } else {
      showHits(hits, true);
    }
  applyWeapon(rollWeapon());
}

// One attack on a board tile.
export function spawnAttack(boardEl, cellEl) {
  performAttack(boardEl, cellEl, null);
}

// One attack on an NPC or the title. Hits always land: reduced motion
// only calms the effects layer (no bursts, flash, shake or wobble), it
// never swallows the attack itself.
export function spawnDummyAttack(containerEl, figEl, hooks) {
  performAttack(containerEl, figEl, hooks);
}

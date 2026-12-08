import React, { useEffect, useRef, useState } from 'react';
import { spawnDummyAttack, koEffects, reducedMotion, applyKnockback, cancelKnockback, playSfx } from './weapons.js';
import { unlock } from './funlog.js';

let petRolled = false;

// Attackable NPCs and the clickable title, replacing the old training
// dummy at Gavin's direction (Nov 16): a Varrock guard (the wiki Guard
// page's Varrock variant), the Lumbridge man, a cow and a goblin. The
// cow idles and the guard does the crab dance. On wide screens they stand in
// fixed rails down the left and right edges; on anything narrower they
// move into a strip under the header so phones keep them too. The bingo
// title at the top is a target as well. Every target runs the same
// treatment as the dummy did: rotating weapon cursor, 99 HP, HP bar,
// 4-slot hitsplats, hurt flash, knockback wobble, death + respawn, and
// overhead lines from the classic PK memes. KO counts persist per
// target in localStorage; the man's count inherits the old dummy total.
const BASE = import.meta.env.BASE_URL;
const MAX_HP = 99;

// Real in-game pets the drop roll can give: actual pet sprites, not
// emoji. The collection log popup and the follower both use these.
export const PETS = [
  { img: 'pet-beaver.png', name: 'Beaver' },
  { img: 'pet-heron.png', name: 'Heron' },
  { img: 'pet-rocky.png', name: 'Rocky' },
];

const LINES_HURT = ['Owchie', 'It make me upset', 'this is not fair', 'But wehy', 'Wtf',
  'Am i beign detained', 'Explain yourself', 'Y safe bro', 'Abuse of power',
  'You dont wanna mess with my mate'];
const LINES_BIG = ['I tick eat those'];
const LINES_LOW = ['Call it a draw?', 'Dsafespot here', "I'm ready to die haha", "It's level 500"];
const LINES_KO = ['I got pet', 'Coal for u'];
const LINE_BACK = 'I came to tank u';
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Per-target overhead lines. The cow only ever moos: "Moo" is the actual
// overhead text cows show in the game, so every cow line is a moo. The
// goblin gets short goblin speech (the village goblins in game shout
// about green vs red armour).
const COW_LINES = ['Moo', 'Moo!', 'Moo.', 'Mooo', 'Moo?'];
const GOBLIN_LINES = ['Oi!', 'Gerroff me!', 'That hurt!', 'No fair!', 'Stop it!', 'Owww!', 'Green is best!', 'Meanie!'];
const CHOCO_LINES = ['Still dry', 'Next one for sure', 'It owes me', 'Been here for days', 'Pleae drop', 'Just one unique'];
const MK_LINES = ['Skree!', 'Hisss', '*chittering*', 'Reee!'];
const LINES_BY_ID = { cow: COW_LINES, goblin: GOBLIN_LINES, choco: CHOCO_LINES, maggotking: MK_LINES };

// Real game sounds per target. The cow's come from the OSRS wiki's
// sound files (hit / death / moo). The goblin and human sounds were
// rendered from the game cache's own synth data (Jagex sound IDs 472
// goblin_hit, 471 goblin_death, 513 human_hit, 512 human_death — the
// guard uses the exact same human sounds as the man, in game too).
const NPC_SFX = {
  cow: { hit: 'sfx-cow-hit.wav', die: 'sfx-cow-death.wav', back: 'sfx-cow-moo.wav' },
  goblin: { hit: 'sfx-goblin-hit.wav', die: 'sfx-goblin-death.wav' },
  man: { hit: 'sfx-man-hit.wav', die: 'sfx-man-death.wav' },
  varrock: { hit: 'sfx-guard-hit.wav', die: 'sfx-guard-death.wav' },
  choco: { hit: 'sfx-man-hit.wav', die: 'sfx-man-death.wav' },
};

function lsGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch {} }

export function AttackTarget({ id, name, className = '', figClassName = '', showKo = true, maxHp = MAX_HP, onKo = null, noRespawn = false, hpAlways = false, children }) {
  const myLines = LINES_BY_ID[id] || null;
  const sfx = NPC_SFX[id] || null;
  const sfxAt = useRef(0);
  const [hp, setHp] = useState(maxHp);
  const [kos, setKos] = useState(() => {
    const own = lsGet('rw-ko-' + id);
    const seed = own != null ? own : (id === 'man' ? lsGet('rw-dummy-kos') : null);
    return parseInt(seed || '0', 10) || 0;
  });
  const [dead, setDead] = useState(false);
  const [spawning, setSpawning] = useState(false);
  const [hpOn, setHpOn] = useState(false);
  const [oh, setOh] = useState(null);
  const wrapRef = useRef(null);
  const figRef = useRef(null);
  const wobRef = useRef(null);
  const hpRef = useRef(maxHp);
  const deadRef = useRef(false);
  const hideTimer = useRef(0);
  const respawnTimer = useRef(0);
  const ohTimer = useRef(0);
  const ohAt = useRef(0);
  const ohKey = useRef(0);
  const wob = useRef({ a: 0, v: 0, raf: 0 });
  const clickDir = useRef(1);

  useEffect(() => () => {
    clearTimeout(hideTimer.current);
    clearTimeout(respawnTimer.current);
    clearTimeout(ohTimer.current);
    if (wob.current.raf) cancelAnimationFrame(wob.current.raf);
  }, []);

  const showOh = (text, cls, force) => {
    const now = performance.now();
    if (!force && now - ohAt.current < 500) return;
    ohAt.current = now;
    ohKey.current += 1;
    setOh({ text, cls: cls || '', k: ohKey.current });
    clearTimeout(ohTimer.current);
    ohTimer.current = setTimeout(() => setOh(null), 2000);
  };

  const wobble = (impulse) => {
    const w = wob.current;
    w.v = Math.max(-230, Math.min(230, w.v + impulse));
    if (w.raf) return;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      w.v += (-140 * w.a - 7 * w.v) * dt;
      w.a += w.v * dt;
      const el = wobRef.current;
      if (el) el.style.transform = `rotate(${w.a.toFixed(2)}deg) translateX(${(w.a * 0.35).toFixed(1)}px)`;
      if (Math.abs(w.a) > 0.05 || Math.abs(w.v) > 1) { w.raf = requestAnimationFrame(step); }
      else { w.raf = 0; w.a = 0; w.v = 0; if (el) el.style.transform = ''; }
    };
    w.raf = requestAnimationFrame(step);
  };

  const die = () => {
    deadRef.current = true;
    setDead(true);
    setHpOn(false);
    clearTimeout(hideTimer.current);
    const w = wob.current;
    if (w.raf) { cancelAnimationFrame(w.raf); w.raf = 0; }
    w.a = 0; w.v = 0;
    if (wobRef.current) wobRef.current.style.transform = '';
    cancelKnockback(figRef.current);
    if (sfx) playSfx(sfx.die, 0.55);
    koEffects(wrapRef.current);
    if (onKo) onKo();
    showOh(pick(myLines || LINES_KO), 'ko', true);
    const n = (parseInt(lsGet('rw-ko-' + id) || '0', 10) || 0) + 1;
    lsSet('rw-ko-' + id, String(n));
    setKos(n);
    unlock('ko-' + id);
    if (['varrock', 'man', 'cow', 'goblin', 'title'].every((x) => (x === id ? n : parseInt(lsGet('rw-ko-' + x) || '0', 10) || 0) >= 1)) unlock('ko-all');
    if (noRespawn) return;
    respawnTimer.current = setTimeout(() => {
      hpRef.current = maxHp;
      setHp(maxHp);
      deadRef.current = false;
      setDead(false);
      setSpawning(true);
      if (sfx && sfx.back && Math.random() < 0.5) playSfx(sfx.back, 0.4);
      if (Math.random() < 0.5) showOh(myLines ? pick(myLines) : LINE_BACK, '', true);
      setTimeout(() => setSpawning(false), 500);
    }, 1500);
  };

  const applyBatch = (hits, weapon, last, wasSpec) => {
    if (deadRef.current) return;
    if (wasSpec) { showOh('Special attack!', 'big', true); unlock('spec'); }
    if (hits.some((d) => d >= 73)) unlock('first73');
    const total = hits.reduce((s, d) => s + d, 0);
    if (sfx && total > 0) {
      const now = performance.now();
      if (now - sfxAt.current > 150) { sfxAt.current = now; playSfx(sfx.hit, 0.5); }
    }
    const next = Math.max(0, hpRef.current - total);
    hpRef.current = next;
    setHp(next);
    setHpOn(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setHpOn(false), 4000);
    if (total > 0 && !reducedMotion()) wobble(clickDir.current * (26 + total * 4.2));
    if (total > 0) applyKnockback(figRef.current, Math.min(1.4, 0.35 + total / 50), clickDir.current);
    if (next <= 0 && last) { die(); return; }
    if (total > 0) {
      if (hits.some((d) => d >= 73) || total >= 45) showOh(pick(myLines || LINES_BIG), 'big', true);
      else if (next <= 25 && Math.random() < 0.7) showOh(pick(myLines || LINES_LOW), '');
      else if (Math.random() < 0.55) showOh(pick(myLines || LINES_HURT), '');
    }
  };

  const attack = (clientX) => {
    if (deadRef.current) return;
    const fig = figRef.current, wrap = wrapRef.current;
    if (!fig || !wrap) return;
    const r = fig.getBoundingClientRect();
    clickDir.current = clientX < r.left + r.width / 2 ? 1 : -1;
    spawnDummyAttack(wrap, fig, { onBatch: applyBatch });
    if (!petRolled && Math.random() < 1 / 300) {
      petRolled = true;
      window.dispatchEvent(new CustomEvent('rw-pet', { detail: pick(PETS) }));
      unlock('pet');
    }
  };

  return (
    <div ref={wrapRef} className={'tgt-wrap ' + className}>
      {oh && <div key={oh.k} className={'tgt-oh ' + oh.cls} aria-hidden="true">{oh.text}</div>}
      <div className={'tgt-hp' + ((hpOn || hpAlways) && !dead ? ' on' : '')} aria-hidden="true">
        <i style={{ width: (hp / maxHp) * 100 + '%' }} />
      </div>
      <div ref={figRef} role="button" tabIndex={0}
        className={'tgt-fig ' + figClassName + (dead ? ' dead' : '') + (spawning ? ' spawn' : '')}
        aria-label={`Attack the ${name}, ${hp} of ${maxHp} HP`}
        onPointerDown={(e) => attack(e.clientX)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); attack(null); } }}>
        <span className="tgt-wob" ref={wobRef}>{children}</span>
      </div>
      {showKo && <div className="tgt-ko" aria-live="polite">KO'd: {kos}</div>}
    </div>
  );
}

// The bingo title: bold yellow OSRS-style lettering, and a target.
export function TitleTarget() {
  return (
    <AttackTarget id="title" name="bingo title" className="tgt-title" figClassName="tgt-fig-title" showKo={false}>
      <h1 className="logo-title"><span className="sr-only">Raven's Watch · Fall Bingo 2026</span><img className="hero-banner" src={import.meta.env.BASE_URL + 'rw-osrs-banner.webp'} alt="RW Fall Bingo 2026" /></h1>
    </AttackTarget>
  );
}

const NPCS = [
  { id: 'varrock', name: 'Varrock guard', src: 'npc-varrock.png', side: 'left', anim: 'anim-guard' },
  { id: 'man', name: 'Lumbridge man', src: 'npc-man.png', side: 'left', anim: 'anim-man' },
  { id: 'cow', name: 'cow', src: 'npc-cow.png', side: 'right', anim: 'anim-cow', figCls: 'tgt-fig-cow' },
  { id: 'goblin', name: 'goblin', src: 'npc-goblin.png', side: 'right', anim: 'anim-goblin' },
];

// Choco (Ross) stands next to the Maggot King, forever attacking it:
// his character card lunges at the boss on a loop and the boss flinches.
// BOTH of them are attackable. Killing Choco is just griefing (his own
// KO count, like every other target), but killing the boss is your
// Maggot King KC: tracked under the pair (persisted by AttackTarget as
// rw-ko-maggotking), and each boss KO rolls 1/12 for a Maggot King
// unique. A drop fires the collection log popup (App's ClogDrop) with
// the KC and the luck percentile. Choco's picture is his Discord
// avatar (a clown photo card was tried Nov 17; Gavin sent it back).
const CHOCO_RATE = 1 / 12;
const CHOCO_DROPS = ['Elder venator fang', 'Crimson kisten'];

export function ChocoScene({ av, rossKc }) {
  const [kc, setKc] = useState(() => parseInt(lsGet('rw-ko-maggotking') || '0', 10) || 0);
  if (!av) return null;
  const onBossKo = () => {
    const n = (parseInt(lsGet('rw-ko-maggotking') || '0', 10) || 0) + 1;
    setKc(n);
    if (Math.random() < CHOCO_RATE) {
      const byNow = Math.round((1 - Math.pow(1 - CHOCO_RATE, n)) * 100);
      window.dispatchEvent(new CustomEvent('rw-clog', { detail: { name: pick(CHOCO_DROPS), kc: n, luckier: 100 - byNow } }));
    }
  };
  return (
    <div className="choco-scene">
      <div className="choco-pair">
        <AttackTarget id="choco" name="Choco" className="tgt-choco" figClassName="tgt-fig-choco">
          <img className="tgt-img choco-av anim-choco" src={av} alt="" draggable="false" />
          <span className="choco-name">Choco</span>
        </AttackTarget>
        <AttackTarget id="maggotking" name="Maggot King" className="tgt-mk" figClassName="tgt-fig-mk" showKo={false} onKo={onBossKo}>
          <img className="tgt-img mk-img" src={BASE + 'mapboss/boss-39.png'} alt="" draggable="false" />
          <span className="tgt-fx" style={{ '--sp': `url(${new URL(BASE + 'mapboss/boss-39.png', document.baseURI).href})` }} aria-hidden="true" />
          <span className="choco-name">Maggot King</span>
        </AttackTarget>
      </div>
      <div className="choco-kc">Your Maggot King KC: <b>{kc}</b>{rossKc ? <span> · Ross is at {rossKc}</span> : null}</div>
    </div>
  );
}

export function NpcLayer({ chocoAv, rossKc } = {}) {
  const [wide, setWide] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1600px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1600px)');
    const f = () => setWide(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  const render = (n) => (
    <AttackTarget key={n.id} id={n.id} name={n.name} className="tgt-npc"
      figClassName={'tgt-fig-npc' + (n.figCls ? ' ' + n.figCls : '')}>
      <img className={'tgt-img' + (n.anim ? ' ' + n.anim : '')} src={BASE + n.src} alt="" draggable="false" />
      <span className="tgt-fx" style={{ '--sp': `url(${new URL(BASE + n.src, document.baseURI).href})` }} aria-hidden="true" />
    </AttackTarget>
  );
  if (wide) {
    return (
      <>
        <div className="npc-rail left">{NPCS.filter((n) => n.side === 'left').map(render)}</div>
        <div className="npc-rail right">{NPCS.filter((n) => n.side === 'right').map(render)}<ChocoScene av={chocoAv} rossKc={rossKc} /></div>
      </>
    );
  }
  return <div className="npc-strip">{NPCS.map(render)}<ChocoScene av={chocoAv} rossKc={rossKc} /></div>;
}

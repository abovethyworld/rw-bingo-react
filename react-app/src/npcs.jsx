import React, { useEffect, useRef, useState } from 'react';
import { spawnDummyAttack, koEffects, reducedMotion } from './weapons.js';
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

const LINES_HURT = ['Owchie', 'It make me upset', 'this is not fair', 'But wehy', 'Wtf',
  'Am i beign detained', 'Explain yourself', 'Y safe bro', 'Abuse of power',
  'You dont wanna mess with my mate'];
const LINES_BIG = ['I tick eat those'];
const LINES_LOW = ['Call it a draw?', 'Dsafespot here', "I'm ready to die haha", "It's level 500"];
const LINES_KO = ['I got pet', 'Coal for u'];
const LINE_BACK = 'I came to tank u';
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function lsGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch {} }

export function AttackTarget({ id, name, className = '', figClassName = '', showKo = true, children }) {
  const [hp, setHp] = useState(MAX_HP);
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
  const hpRef = useRef(MAX_HP);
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
    koEffects(wrapRef.current);
    showOh(pick(LINES_KO), 'ko', true);
    const n = (parseInt(lsGet('rw-ko-' + id) || '0', 10) || 0) + 1;
    lsSet('rw-ko-' + id, String(n));
    setKos(n);
    unlock('ko-' + id);
    if (['varrock', 'man', 'cow', 'goblin', 'title'].every((x) => (x === id ? n : parseInt(lsGet('rw-ko-' + x) || '0', 10) || 0) >= 1)) unlock('ko-all');
    respawnTimer.current = setTimeout(() => {
      hpRef.current = MAX_HP;
      setHp(MAX_HP);
      deadRef.current = false;
      setDead(false);
      setSpawning(true);
      if (Math.random() < 0.5) showOh(LINE_BACK, '', true);
      setTimeout(() => setSpawning(false), 500);
    }, 1500);
  };

  const applyBatch = (hits, weapon, last, wasSpec) => {
    if (deadRef.current) return;
    if (wasSpec) { showOh('Special attack!', 'big', true); unlock('spec'); }
    if (hits.some((d) => d >= 73)) unlock('first73');
    const total = hits.reduce((s, d) => s + d, 0);
    const next = Math.max(0, hpRef.current - total);
    hpRef.current = next;
    setHp(next);
    setHpOn(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setHpOn(false), 4000);
    if (total > 0 && !reducedMotion()) wobble(clickDir.current * (26 + total * 4.2));
    if (next <= 0 && last) { die(); return; }
    if (total > 0) {
      if (hits.some((d) => d >= 73) || total >= 45) showOh(pick(LINES_BIG), 'big', true);
      else if (next <= 25 && Math.random() < 0.7) showOh(pick(LINES_LOW), '');
      else if (Math.random() < 0.55) showOh(pick(LINES_HURT), '');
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
      window.dispatchEvent(new CustomEvent('rw-pet', { detail: pick(['🐱', '🐶', '🐮', '🦎', '🐤']) }));
      unlock('pet');
    }
  };

  return (
    <div ref={wrapRef} className={'tgt-wrap ' + className}>
      {oh && <div key={oh.k} className={'tgt-oh ' + oh.cls} aria-hidden="true">{oh.text}</div>}
      <div className={'tgt-hp' + (hpOn && !dead ? ' on' : '')} aria-hidden="true">
        <i style={{ width: (hp / MAX_HP) * 100 + '%' }} />
      </div>
      <div ref={figRef} role="button" tabIndex={0}
        className={'tgt-fig ' + figClassName + (dead ? ' dead' : '') + (spawning ? ' spawn' : '')}
        aria-label={`Attack the ${name}, ${hp} of ${MAX_HP} HP`}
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
  { id: 'varrock', name: 'Varrock guard', src: 'npc-varrock.png', side: 'left', anim: 'anim-crab' },
  { id: 'man', name: 'Lumbridge man', src: 'npc-man.png', side: 'left' },
  { id: 'cow', name: 'cow', src: 'npc-cow.png', side: 'right', anim: 'anim-cow', figCls: 'tgt-fig-cow' },
  { id: 'goblin', name: 'goblin', src: 'npc-goblin.png', side: 'right' },
];

export function NpcLayer() {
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
    </AttackTarget>
  );
  if (wide) {
    return (
      <>
        <div className="npc-rail left">{NPCS.filter((n) => n.side === 'left').map(render)}</div>
        <div className="npc-rail right">{NPCS.filter((n) => n.side === 'right').map(render)}</div>
      </>
    );
  }
  return <div className="npc-strip">{NPCS.map(render)}</div>;
}

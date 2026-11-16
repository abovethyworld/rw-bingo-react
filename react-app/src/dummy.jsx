import React, { useEffect, useRef, useState } from 'react';
import { spawnDummyAttack, koEffects, reducedMotion } from './weapons.js';

// The training dummy: a screen toy in the bottom-right corner, on every
// tab. It takes attacks from the rotating weapon cursor with the full
// treatment — 99 HP, a red/green HP bar, hitsplats in the 4 slots, a
// hurt flash, a knockback wobble on its stand, and death + respawn.
// HP is per-visit; the KO count and the hidden state persist in
// localStorage. Art: the OSRS Wiki's "Training dummy.png" render (the
// Combat Training Camp dummy), bundled in public/.
const BASE = import.meta.env.BASE_URL;
const MAX_HP = 99;

// Overhead lines, straight from the classic PK meme screenshots Gavin
// sent over (spellings kept exactly as the memes have them). The dummy
// is the one getting hit, so it gets the victim's lines.
const LINES_HURT = ['Owchie', 'It make me upset', 'this is not fair', 'But wehy', 'Wtf',
  'Am i beign detained', 'Explain yourself', 'Y safe bro', 'Abuse of power'];
const LINES_BIG = ['I tick eat those'];
const LINES_LOW = ['Call it a draw?', 'Dsafespot here', "I'm ready to die haha"];
const LINES_KO = ['I got pet', 'Coal for u'];
const LINE_BACK = 'I came to tank u';
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function lsGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch {} }

export function TrainingDummy() {
  const [hidden, setHidden] = useState(() => lsGet('rw-dummy-hidden') === '1');
  const [hp, setHp] = useState(MAX_HP);
  const [kos, setKos] = useState(() => parseInt(lsGet('rw-dummy-kos') || '0', 10) || 0);
  const [dead, setDead] = useState(false);
  const [spawning, setSpawning] = useState(false);
  const [hpOn, setHpOn] = useState(false);
  const [oh, setOh] = useState(null);
  const ohTimer = useRef(0);
  const ohAt = useRef(0);
  const ohKey = useRef(0);
  const wrapRef = useRef(null);
  const figRef = useRef(null);
  const wobRef = useRef(null);
  const hpRef = useRef(MAX_HP);
  const deadRef = useRef(false);
  const hideTimer = useRef(0);
  const respawnTimer = useRef(0);
  const wob = useRef({ a: 0, v: 0, raf: 0 });
  const clickDir = useRef(1);

  useEffect(() => () => {
    clearTimeout(hideTimer.current);
    clearTimeout(respawnTimer.current);
    clearTimeout(ohTimer.current);
    if (wob.current.raf) cancelAnimationFrame(wob.current.raf);
  }, []);

  // Show an overhead line for about two seconds, like in game. A fresh
  // line does not stomp one that just appeared unless it is a big hit
  // or the KO line.
  const showOh = (text, cls, force) => {
    const now = performance.now();
    if (!force && now - ohAt.current < 500) return;
    ohAt.current = now;
    ohKey.current += 1;
    setOh({ text, cls: cls || '', k: ohKey.current });
    clearTimeout(ohTimer.current);
    ohTimer.current = setTimeout(() => setOh(null), 2000);
  };

  // Knockback wobble: a spring on the dummy's rotation, anchored at the
  // base of the stand. Impulse grows with the batch's total damage; the
  // spring (k=140, damping 7) rocks it back to rest in about a second.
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
    const n = (parseInt(lsGet('rw-dummy-kos') || '0', 10) || 0) + 1;
    lsSet('rw-dummy-kos', String(n));
    setKos(n);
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

  // Damage lands per batch. A dummy knocked to 0 mid-spec still takes
  // the rest of the spec: death is only processed on the last batch.
  const applyBatch = (hits, weapon, last) => {
    if (deadRef.current) return;
    const total = hits.reduce((s, d) => s + d, 0);
    const next = Math.max(0, hpRef.current - total);
    hpRef.current = next;
    setHp(next);
    setHpOn(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setHpOn(false), 4000);
    if (total > 0) wobble(clickDir.current * (26 + total * 4.2));
    if (next <= 0 && last) { die(); return; }
    if (total > 0) {
      if (hits.some((d) => d >= 73) || total >= 45) showOh(pick(LINES_BIG), 'big', true);
      else if (next <= 25 && Math.random() < 0.7) showOh(pick(LINES_LOW), '');
      else if (Math.random() < 0.55) showOh(pick(LINES_HURT), '');
    }
  };

  const onAttack = (e) => {
    if (deadRef.current || reducedMotion()) return;
    const fig = figRef.current, wrap = wrapRef.current;
    if (!fig || !wrap) return;
    const r = fig.getBoundingClientRect();
    // Clicking the left half knocks it right, and vice versa.
    clickDir.current = e.clientX < r.left + r.width / 2 ? 1 : -1;
    spawnDummyAttack(wrap, fig, { onBatch: applyBatch });
  };

  if (hidden) {
    return (
      <button type="button" className="pill dummy-pill" aria-label="Show the training dummy"
        onClick={() => { lsSet('rw-dummy-hidden', '0'); setHidden(false); }}>Dummy</button>
    );
  }

  return (
    <div className="dummy-root">
      <div className="dummy-wrap" ref={wrapRef}>
        {oh && <div key={oh.k} className={'dummy-oh ' + oh.cls} aria-hidden="true">{oh.text}</div>}
        <div className={'dummy-hp' + (hpOn && !dead ? ' on' : '')} aria-hidden="true">
          <i style={{ width: (hp / MAX_HP) * 100 + '%' }} />
        </div>
        <button type="button" ref={figRef}
          className={'dummy-fig' + (dead ? ' dead' : '') + (spawning ? ' spawn' : '')}
          aria-label={`Training dummy, ${hp} of ${MAX_HP} HP — click to attack`}
          onClick={onAttack}>
          <span className="dummy-wob" ref={wobRef}>
            <img className="dummy-img" src={BASE + 'training-dummy.png'} alt="" draggable="false" />
          </span>
        </button>
        <button type="button" className="dummy-x" aria-label="Hide the training dummy"
          onClick={() => { lsSet('rw-dummy-hidden', '1'); setHidden(true); }}>✕</button>
        <div className="dummy-ko" aria-live="polite">KO'd: {kos}</div>
      </div>
    </div>
  );
}

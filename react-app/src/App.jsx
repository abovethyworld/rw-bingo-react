import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TEAMS, TILES, START, END, tileDesc } from './config.js';
import { useTrackerData, useWom } from './data.js';
import { asset, dayOf9, doneAt, fmtTime, liveDone, tlFac } from './lib.js';
import { ErrorBoundary, Lightbox, TileModal, useScrollLock } from './components.jsx';
import { soundEnabled, setSoundEnabled, playLevelUpSound, playNamedSfx, masterVolume, setMasterVolume, cursorEnabled, setCursorEnabled, reducedMotion } from './weapons.js';
import { NpcLayer, TitleTarget, AttackTarget } from './npcs.jsx';
import { Overview, TeamView, EhbView, PvmView, SkillMvpView, CaptainView, ChaseView } from './views1.jsx';
import { ProgressView, MapView, ProofView, MineView } from './views2.jsx';
import { FeedView, CompareView, PlayerView, RaceView, GazetteView } from './extras.jsx';
import { useMe, setMe } from './me.js';
import { FEATS, gotFeats, unlock } from './funlog.js';
import BgSpam from './bgspam.jsx';
import { weaponCursorCssActive, ensureWeapon, currentWeapon, WEAPONS } from './weapons.js';
import { statsInfo } from './stats.js';

function WeaponFollower() {
  const [w, setW] = useState(null);
  const [curOn, setCurOn] = useState(cursorEnabled());
  const ref = useRef(null);
  const shownRef = useRef(false);
  useEffect(() => { const h = () => setCurOn(cursorEnabled()); window.addEventListener('rw-cursor', h); return () => window.removeEventListener('rw-cursor', h); }, []);
  // Toggling the mouse effect back on remounts the follower img; reset the
  // shown flag so the next pointer move re-reveals it and re-hides the
  // system cursor. (With a stale flag the new img stayed invisible.)
  useEffect(() => {
    shownRef.current = false;
    const el = ref.current; if (el) el.style.opacity = '0';
  }, [curOn]);
  useEffect(() => {
    // The follower IS the cursor now: browsers (Safari especially) apply
    // custom CSS cursors unreliably, so once a real mouse moves we hide
    // the system cursor (html.wf-on) and the weapon rides the pointer.
    setW(ensureWeapon());
    const onW = (e) => setW(WEAPONS.find((x) => x.id === e.detail) || currentWeapon());
    window.addEventListener('rw-weapon', onW);
    const move = (e) => {
      if (e.pointerType !== 'mouse' || !cursorEnabled()) return;
      const el = ref.current; if (!el) return;
      if (!shownRef.current) { el.style.opacity = '1'; shownRef.current = true; document.documentElement.classList.add('wf-on'); }
      const cur = currentWeapon();
      const hs = cur ? cur.hotspot : [3, 3];
      el.style.transform = `translate(${e.clientX - hs[0]}px, ${e.clientY - hs[1]}px)`;
    };
    const leave = () => { const el = ref.current; if (el) el.style.opacity = '0'; shownRef.current = false; };
    window.addEventListener('pointermove', move);
    document.documentElement.addEventListener('pointerleave', leave);
    return () => { window.removeEventListener('rw-weapon', onW); window.removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave); document.documentElement.classList.remove('wf-on'); };
  }, []);
  if (!w || !curOn) return null;
  return <img ref={ref} className="weapon-follower" src={import.meta.env.BASE_URL + w.file} alt="" aria-hidden="true" />;
}

// Full-screen fireworks for a level-up: rockets launch from the
// bottom across the whole screen and burst, like the in-game
// celebration. Canvas, pointer-events none, self-cleaning.
function LevelFireworks() {
  const ref = useRef(null);
  useEffect(() => {
    if (reducedMotion()) return;
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d');
    cv.width = window.innerWidth; cv.height = window.innerHeight;
    const colors = ['#ffd75e', '#f5c542', '#ff9e1b', '#7fd4ff', '#ff6b81', '#b6ff7f'];
    const rockets = [], sparks = [];
    let launches = 0;
    const launch = () => { rockets.push({ x: cv.width * (0.1 + Math.random() * 0.8), y: cv.height + 6, vy: -(9.5 + Math.random() * 4), vx: (Math.random() - 0.5) * 1.6, target: cv.height * (0.16 + Math.random() * 0.3), color: colors[launches % colors.length] }); launches += 1; };
    launch();
    const iv = setInterval(() => { if (launches < 7) launch(); else clearInterval(iv); }, 260);
    let raf; const t0 = performance.now();
    const step = (now) => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (let i = rockets.length - 1; i >= 0; i--) { const r = rockets[i]; r.x += r.vx; r.y += r.vy; r.vy += 0.12; ctx.fillStyle = '#fff2b0'; ctx.fillRect(r.x - 1.5, r.y - 1.5, 3, 3); if (r.y <= r.target || r.vy >= -1) { for (let j = 0; j < 42; j++) { const a = (j / 42) * Math.PI * 2, sp = 1.5 + Math.random() * 3.4; sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color: r.color }); } rockets.splice(i, 1); } }
      for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.x += s.vx; s.y += s.vy; s.vy += 0.045; s.vx *= 0.985; s.vy *= 0.985; s.life -= 0.011; if (s.life <= 0) { sparks.splice(i, 1); continue; } ctx.globalAlpha = Math.max(0, s.life); ctx.fillStyle = s.color; ctx.fillRect(s.x - 1.6, s.y - 1.6, 3.2, 3.2); }
      ctx.globalAlpha = 1;
      if (now - t0 < 2600 || rockets.length || sparks.length) raf = requestAnimationFrame(step); else ctx.clearRect(0, 0, cv.width, cv.height);
    };
    raf = requestAnimationFrame(step);
    return () => { clearInterval(iv); cancelAnimationFrame(raf); };
  }, []);
  return <canvas ref={ref} className="lvl-fireworks" aria-hidden="true" />;
}

function StatsBar() {
  const [stats, setStats] = useState(statsInfo);
  const [lvl, setLvl] = useState(null);
  useEffect(() => { const h = (e) => setStats(e.detail); window.addEventListener('rw-stats', h); return () => window.removeEventListener('rw-stats', h); }, []);
  useEffect(() => {
    let t;
    const h = (e) => { setLvl((prev) => ({ ...e.detail, k: prev ? prev.k : Date.now() })); playLevelUpSound(e.detail.skill); clearTimeout(t); t = setTimeout(() => setLvl(null), 3800); };
    window.addEventListener('rw-levelup', h);
    return () => { window.removeEventListener('rw-levelup', h); clearTimeout(t); };
  }, []);
  const def = lvl ? stats.find((s) => s.id === lvl.skill) : null;
  return (
    <div className="statsbar-wrap">
      {lvl && <LevelFireworks key={lvl.k} />}
      {lvl && def && (
        <div className="lvl-box" key={'b' + lvl.k} role="status" onClick={() => setLvl(null)} title="Click to dismiss">
          <img className="lvl-box-ic" src={import.meta.env.BASE_URL + def.img} alt="" />
          <div><b>Congratulations, you just advanced {lvl.name === 'Attack' ? 'an' : 'a'} {lvl.name} level.</b><span>Your {lvl.name} level is now {lvl.lvl}.</span><span className="lvl-cont">Click here to continue</span></div>
        </div>
      )}
      <div className="statsbar" title="Attack things to train — styles rotate like combat styles">
        <div className="os-cells">
          {stats.map((s) => (
            <span key={s.id} className="stat-chip" title={s.name}>
              <img className="stat-ic" src={import.meta.env.BASE_URL + s.img} alt="" />
              <span className="os-nums"><b className="os-cur">{s.lvl}</b><i className="os-slash" /><b className="os-tot">{s.lvl}</b></span>
              <span className="spec-track"><i style={{ width: s.pct + '%' }} /></span>
              {lvl && lvl.skill === s.id && <span className="lvl-plus" key={lvl.k}>+1</span>}
            </span>
          ))}
        </div>
        <div className="os-total">Total level: {stats.reduce((a, s) => a + s.lvl, 0)}</div>
      </div>
    </div>
  );
}

function Toasts() {
  const [toast, setToast] = useState(null);
  useEffect(() => {
    let timer;
    const h = (e) => { setToast({ ...e.detail, k: Date.now() }); clearTimeout(timer); timer = setTimeout(() => setToast(null), 3800); };
    window.addEventListener('rw-toast', h);
    return () => { window.removeEventListener('rw-toast', h); clearTimeout(timer); };
  }, []);
  if (!toast) return null;
  return <div key={toast.k} className="toast" role="status"><b>{toast.title}</b>{toast.sub ? <span>{toast.sub}</span> : null}</div>;
}

// The collection log popup for a Choco drop (see ChocoScene in
// npcs.jsx): same box as the pet popup, plus the KC it dropped at and
// the luck percentile for getting it by that KC.
function ClogDrop() {
  const [drop, setDrop] = useState(null);
  useEffect(() => {
    let t;
    const h = (e) => { setDrop(e.detail); playNamedSfx('sfx-clog.wav', 0.5); clearTimeout(t); t = setTimeout(() => setDrop(null), 5600); };
    window.addEventListener('rw-clog', h);
    return () => { window.removeEventListener('rw-clog', h); clearTimeout(t); };
  }, []);
  if (!drop) return null;
  return (
    <div className="clog-pop" role="status">
      <div className="clog-head">Collection log</div>
      <div className="clog-body"><b>New item:</b><span>{drop.name}</span></div>
      <div className="clog-sub">Maggot King KC: {drop.kc} · Luckier than {drop.luckier}% of grinders</div>
    </div>
  );
}

function PetFollower() {
  const [pet, setPet] = useState(null);
  const [card, setCard] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    let t;
    const h = (e) => { setPet(e.detail); setCard(true); playNamedSfx('sfx-clog.wav', 0.5); unlock('pet'); clearTimeout(t); t = setTimeout(() => setCard(false), 5600); };
    window.addEventListener('rw-pet', h);
    return () => { window.removeEventListener('rw-pet', h); clearTimeout(t); };
  }, []);
  useEffect(() => {
    if (!pet) return;
    let x = window.innerWidth - 70, y = window.innerHeight - 90, tx = x, ty = y, raf;
    const move = (e) => { tx = e.clientX + 18; ty = e.clientY + 16; };
    const step = () => { x += (tx - x) * 0.06; y += (ty - y) * 0.06; if (ref.current) ref.current.style.transform = `translate(${x}px, ${y}px)`; raf = requestAnimationFrame(step); };
    window.addEventListener('pointermove', move);
    raf = requestAnimationFrame(step);
    return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, [pet]);
  if (!pet) return null;
  return (
    <>
      <div ref={ref} className="pet-follower" aria-hidden="true"><img src={import.meta.env.BASE_URL + pet.img} alt="" /></div>
      {card && (
        <div className="clog-pop" role="status">
          <div className="clog-head">Collection log</div>
          <div className="clog-body"><b>New item:</b><span>{pet.name}</span></div>
        </div>
      )}
    </>
  );
}

// Nick-style sound controls, bottom right: sound on/off, a volume
// slider, and the mouse effect (weapon cursor) on/off.
function SoundDock() {
  const [on, setOn] = useState(soundEnabled());
  const [vol, setVol] = useState(Math.round(masterVolume() * 100));
  const [cur, setCur] = useState(cursorEnabled());
  return (
    <div className="sound-dock">
      <button className="dock-btn" onClick={() => { const n = !on; setOn(n); setSoundEnabled(n); }} aria-label={on ? 'Turn sound off' : 'Turn sound on'} title={on ? 'Sound on' : 'Sound off'}>{on ? '🔊' : '🔇'}</button>
      {on && <input className="dock-vol" type="range" min="0" max="100" value={vol} onChange={(e) => { const v2 = parseInt(e.target.value, 10); setVol(v2); setMasterVolume(v2 / 100); }} aria-label="Volume" />}
      <button className={'dock-btn dock-wide' + (cur ? '' : ' off')} onClick={() => { const n = !cur; setCur(n); setCursorEnabled(n); }} aria-label="Turn the weapon mouse cursor on or off" title={cur ? 'Mouse effect on' : 'Mouse effect off'}>🖱️ Mouse {cur ? 'on' : 'off'}</button>
    </div>
  );
}

function FunLogModal({ onClose }) {
  useScrollLock();
  useEffect(() => { const h = (e) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
  const got = gotFeats();
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Fun collection log" onClick={(e) => e.stopPropagation()}>
        <div className="m-head"><h2>📖 Fun collection log — {got.length} of {FEATS.length}</h2><button className="x" onClick={onClose} aria-label="Close">✕</button></div>
        <ul className="feat-list">
          {FEATS.map((f) => <li key={f.id} className={got.includes(f.id) ? 'got' : ''}>{got.includes(f.id) ? '✓' : '·'} {f.name}</li>)}
        </ul>
        <p className="mut small">Feats live on this device. Attack the guards, the cow, the goblin and the title to fill it in.</p>
      </div>
    </div>
  );
}

// Six top-level entries; the old 15 tabs live under three dropdowns.
const NAV = [
  { k: 'overview', label: 'Overview' },
  { label: 'Boards', items: [['team', 'Team View'], ['captain', "Captain's Table"], ['chase', 'Most Chased']] },
  { label: 'Players', items: [['ehb', 'EHB/EHP'], ['pvm', 'PvM MVP'], ['skillmvp', 'Skilling MVP'], ['player', 'Players'], ['h2h', 'Head-to-Head']] },
  { label: 'Event', items: [['map', 'Map'], ['progress', 'Progress'], ['race', 'Race'], ['feed', 'Live Feed'], ['gazette', 'Gazette']] },
  { k: 'proof', label: '📸 Proof' },
  { k: 'mine', label: 'My Tracker' },
];
const SPEEDS = { slow: 1000, normal: 4000, fast: 16000 };

function RulesModal({ onClose }) {
  useScrollLock();
  useEffect(() => { const h = (e) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal wide" role="dialog" aria-modal="true" aria-label="Fall Bingo Rules" onClick={(e) => e.stopPropagation()}>
        <div className="m-head"><h2>Fall Bingo Rules</h2><button className="x" onClick={onClose} aria-label="Close">✕</button></div>
        <p><b>Scoring.</b> Every tile is worth the points printed on it. The board holds 208 tile points in total.</p>
        <p><b>Line bonuses.</b> A full row is worth <b>3 bonus points</b>, a full column <b>3 bonus points</b>, and a full diagonal <b>10 bonus points</b>.</p>
        <p><b>Skips.</b> Each team has <b>3 skips</b> for the week.</p>
        <p><b>When.</b> Nov 14, 1:00 PM to Nov 22, 1:00 PM ET.</p>
        <p className="rsec">Bonus tiles</p>
        <p><b>TFA Purple.</b> Obtain any purple or pet from The Fractured Archive for 1 tile skip.</p>
        <p><b>Any Pet.</b> Any pet is worth 1 tile skip. Excludes Chaos Elemental, Chompy Chick, Skotos, and Beef.</p>
        <p><b>Any Megarare.</b> Any megarare is worth 1 tile skip: Twisted Bow, Tumeken's Shadow, Scythe of Vitur, or an Obligator.</p>
        <p className="rsec">General rules</p>
        <p><b>1.</b> No leaking tile or event information prior to the start date, including captains to members.</p>
        <p><b>2.</b> Each participant must have the codeword and the current date in each screenshot for it to be counted.</p>
        <p><b>3.</b> Alts may not be used to complete tiles. You must use the iron account you signed up with.</p>
        <p><b>4. Ironman integrity.</b> All players must play as if they are standard Ironman accounts. Players may only group for content that would be considered groupable for regular Ironman accounts (bossing, raids, minigames that allow grouping, etc.). Group Ironman accounts are allowed, but all gameplay must still follow the restrictions of a regular Ironman. Using any grouping features unique to Group Ironman mode for an advantage is strictly prohibited.</p>
        <p><b>5. Stacking.</b> Stacking rewards from minigames or bosses is highly frowned upon. Let's try to keep it on even footing for all participants. If you cannot process your banked points or items beforehand, you can take a before and after screenshot of the points or banked items and include that in your submission. If the after screenshot has at least as much as the before screenshot, the submission will be accepted. It is also not allowed to exchange banked minigame rewards for points.</p>
        <p><b>6.</b> Each team member is expected to participate as best they can. If you need to be away or something IRL occurs, let your captain and team know ASAP.</p>
        <p><b>7.</b> All clan rules and the ToS of both Jagex and Discord apply to this event.</p>
        <p><b>8.</b> Group content within your team is encouraged, and this year you are allowed to do content outside your team, but please put in a good faith effort to find people on your team first. This event is about making friends with new clan members you haven't had the chance to get to know yet.</p>
        <p><b>9.</b> Communicate with your team. If you are working on a tile, let your team know. If you won't be able to play for part of the competition, let your captain know.</p>
        <p className="rsec">Event preparation</p>
        <p><b>OK to prep:</b></p>
        <ul>
          <li>Gauntlet / CG Chest</li>
          <li>Moons of Peril Chest</li>
          <li>Barrows Chest</li>
          <li>Ecumenical Keys / Key Shards</li>
          <li>Clue Scroll Boxes (max. 5 per tier)</li>
        </ul>
        <p><b>Not OK to prep:</b></p>
        <ul>
          <li>Raid Chests</li>
          <li>Minigame Rolls (GotR, Wintertodt, Tempoross, etc.)</li>
          <li>Unrefined Sailing Salvage</li>
        </ul>
        <p className="rsec">Tile information</p>
        {TILES.map((t, i) => (
          <p key={i}><b>{t.t} — {t.p} {t.p === 1 ? 'point.' : 'points.'}</b>{tileDesc(i) ? ' ' + tileDesc(i) : ''}</p>
        ))}
      </div>
    </div>
  );
}

function TimelineBar({ tl, setTl }) {
  const max = Math.max(0, Math.min(END, Date.now()) - START);
  const label = tl.active ? fmtTime(START + tl.pos, true) : 'Live';
  return (
    <div className="tl-bar" role="region" aria-label="Timeline replay">
      <button className="tl-btn" onClick={() => setTl((s) => ({ ...s, active: true, playing: !s.playing, pos: s.active ? s.pos : 0 }))}>{tl.playing ? '⏸ Pause' : '▶ Replay'}</button>
      <button className="tl-btn" onClick={() => setTl((s) => ({ ...s, active: true, playing: true, pos: 0 }))}>⏮ From the start</button>
      <input className="tl-range" type="range" min="0" max={max} step="60000" value={tl.active ? tl.pos : max}
        onChange={(e) => setTl((s) => ({ ...s, active: true, playing: false, pos: +e.target.value }))} aria-label="Replay position" />
      <span className="tl-label">{label}</span>
      <select className="tl-speed" value={tl.speed} onChange={(e) => setTl((s) => ({ ...s, speed: e.target.value }))} aria-label="Replay speed">
        <option value="slow">Slow</option><option value="normal">Normal</option><option value="fast">Fast</option>
      </select>
      {tl.active && <button className="tl-btn live" onClick={() => setTl((s) => ({ ...s, active: false, playing: false }))}>Back to live</button>}
    </div>
  );
}

function SinceBanner({ d, live }) {
  const [note, setNote] = useState(null);
  useEffect(() => {
    if (!live || !d || !d.SHEET) return;
    try {
      const marks = d.SHEET.marks.reduce((a, m) => a + (m ? m.length : 0), 0);
      const claims = (d.claims || []).length;
      const prev = JSON.parse(localStorage.getItem('rw-seen') || 'null');
      if (prev && (marks > prev.marks || claims > prev.claims)) {
        const parts = [];
        if (marks > prev.marks) parts.push(`${marks - prev.marks} tile${marks - prev.marks > 1 ? 's' : ''} marked`);
        if (claims > prev.claims) parts.push(`${claims - prev.claims} drop${claims - prev.claims > 1 ? 's' : ''} logged`);
        setNote({ txt: parts.join(' · '), when: prev.at });
      }
      localStorage.setItem('rw-seen', JSON.stringify({ marks, claims, at: Date.now() }));
    } catch { /* private mode etc. */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live]);
  if (!note) return null;
  return <div className="note-bar since">👋 Since you last looked ({fmtTime(note.when)}): {note.txt}. <button className="linklike" onClick={() => setNote(null)}>Dismiss</button></div>;
}


// The countdown pill owns its own 1-second tick, so the rest of the app
// no longer re-renders every second just for a clock (perf audit).
function ClockPill({ live, updated }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const fd = (ms) => {
    if (ms <= 0) return null;
    const s = Math.floor(ms / 1000), dd = Math.floor(s / 86400), hh = Math.floor((s % 86400) / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
    return dd > 0 ? `${dd}d ${hh}h` : hh > 0 ? `${hh}h ${mm}m` : `${mm}:${String(ss).padStart(2, '0')}`;
  };
  const next = live && updated ? fd(updated + 15 * 60000 - now) : null;
  const left = fd(END - now);
  if (!next && !left) return null;
  return <span className="hero-pill">{next && <>⏳ Next update in {next}</>}{next && left && ' · '}{left && <>🏁 Event ends in {left}</>}</span>;
}

export default function App() {
  const { data: d, live, error } = useTrackerData();
  const { players: wom, failed: womFailed } = useWom();
  const rossAv = d ? ((d.PEOPLE || []).find((p) => p.n === 'Ross') || {}).av : null;
  const rossKc = d ? ((((d.BOSSKC || {})['ItsAChocobo'] || []).find((r) => r[0] === 'Maggot King') || [])[1] || null) : null;
  const [view, setView] = useState('overview');
  const [openMenu, setOpenMenu] = useState(null);
  useEffect(() => {
    if (!openMenu) return;
    const close = (e) => { if (!e.target.closest('.nav-group')) setOpenMenu(null); };
    const esc = (e) => { if (e.key === 'Escape') setOpenMenu(null); };
    document.addEventListener('click', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', esc); };
  }, [openMenu]);
  const [tile, setTile] = useState(null);
  const [rules, setRules] = useState(false);
  const [playerName, setPlayerName] = useState(null);
  const [tl, setTl] = useState({ active: false, playing: false, pos: 0, speed: 'normal' });
  const [flash, setFlash] = useState(() => TEAMS.map(() => new Set()));
  const prevDone = useRef(null);

  const cutoff = tl.active ? START + tl.pos : null;
  const liveSets = useMemo(() => TEAMS.map((_, ti) => liveDone(d, ti)), [d]);
  const doneSets = useMemo(() => (cutoff != null ? doneAt(d, cutoff) : liveSets), [d, cutoff, liveSets]);
  const facs = useMemo(() => (cutoff != null ? TEAMS.map((_, ti) => tlFac(d, 'txp', ti, cutoff)) : null), [d, cutoff]);
  const viewData = useMemo(() => {
    if (cutoff == null) return d;
    return { ...d, claims: d.claims.filter((c) => !c.t || c.t <= cutoff), shots: d.shots.filter((s) => s.t <= cutoff) };
  }, [d, cutoff]);

  // completion flash when a tile newly completes in live data.
  // The first live data load only primes the comparison, so a page
  // refresh never flashes tiles that were already done.
  useEffect(() => {
    if (!prevDone.current) { prevDone.current = liveSets; return; }
    const fresh = TEAMS.map((_, ti) => new Set([...liveSets[ti]].filter((i) => !prevDone.current[ti].has(i))));
    prevDone.current = liveSets;
    if (fresh.some((x) => x.size)) { setFlash(fresh); const id = setTimeout(() => setFlash(TEAMS.map(() => new Set())), 2600); return () => clearTimeout(id); }
  }, [liveSets]);

  // replay playback
  useEffect(() => {
    if (!tl.playing) return;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const dt = (now - last) * (SPEEDS[tl.speed] || 4000); last = now;
      setTl((s) => {
        const max = Math.max(0, Math.min(END, Date.now()) - START);
        const pos = s.pos + dt;
        if (pos >= max) return { ...s, pos: 0 }; // loop, like the HTML bar
        return { ...s, pos };
      });
    }, 100);
    return () => clearInterval(id);
  }, [tl.playing, tl.speed]);

  const onPlayer = (name) => {
    const p = (d.PEOPLE || []).find((x) => x.n === name || x.r === name);
    setPlayerName(p ? p.n : name);
    setView('player');
  };
  const day = dayOf9(Date.now());
  const me = useMe();
  const [funLog, setFunLog] = useState(false);
  const [featCount, setFeatCount] = useState(() => gotFeats().length);
  useEffect(() => { if (window.location.hash === '#blue') document.body.classList.add('blue-theme'); }, []);
  // Performance mode: saved per device; on by default when the system
  // asks for reduced motion. body.perf does the visual work in CSS;
  // playSfx checks the class, and the follower/pet unmount below.
  const [perf, setPerf] = useState(() => {
    try { const v = localStorage.getItem('rw-perf'); if (v != null) return v === '1'; } catch {}
    return reducedMotion();
  });
  useEffect(() => {
    document.body.classList.toggle('perf', perf);
    try { localStorage.setItem('rw-perf', perf ? '1' : '0'); } catch {}
  }, [perf]);
  useEffect(() => { const h = () => setFeatCount(gotFeats().length); window.addEventListener('rw-feats', h); return () => window.removeEventListener('rw-feats', h); }, []);
  const prevMarks = useRef(null);
  useEffect(() => {
    if (!live || !d.SHEET) return;
    const cur = d.SHEET.marks.map((m) => new Set(m || []));
    if (prevMarks.current) {
      cur.forEach((set, ti) => {
        const fresh = [...set].filter((t) => !prevMarks.current[ti].has(t));
        if (fresh.length) window.dispatchEvent(new CustomEvent('rw-toast', { detail: { title: `🎉 ${TEAMS[ti].name} finished a tile!`, sub: TILES[fresh[0]].t + (fresh.length > 1 ? ` (+${fresh.length - 1} more)` : '') } }));
      });
    }
    prevMarks.current = cur;
  }, [d, live]);

  return (
    <div className="page">
      <div className="bg-collage" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}meme-collage.webp)` }} aria-hidden="true" />
      <BgSpam />
      <header className="hero">
        <div className="hero-txt">
          <div className="banner-box">
            <TitleTarget />
            <div className="hero-overlay">
              <span className="hero-pill">Day {day} of 9 · Nov 14 – Nov 22 · {live ? 'Updated ' + fmtTime(d.UPDATED) : 'Showing snapshot'}</span>
              <ClockPill live={live} updated={d.UPDATED} />
            </div>
          </div>
        </div>
      </header>
      <NpcLayer chocoAv={rossAv} rossKc={rossKc} />
      <StatsBar />
      <SinceBanner d={d} live={live} />
      {error && !live && <div className="note-bar">{error}</div>}
      {cutoff != null && <div className="note-bar replay">🕘 Replaying {fmtTime(cutoff, true)} — every view is showing the board as it was then. Drops and counts are exact; XP/EHB/EHP are team-pace scaled.</div>}
      <nav className="tabs" aria-label="Tracker sections">
        {NAV.map((entry) => entry.k
          ? <button key={entry.k} className={'tab' + (view === entry.k ? ' on' : '')} onClick={() => { setView(entry.k); setOpenMenu(null); }}>{entry.label}</button>
          : (
            <span key={entry.label} className="nav-group">
              <button className={'tab' + (entry.items.some(([k]) => k === view) ? ' on' : '')} aria-expanded={openMenu === entry.label} onClick={() => setOpenMenu(openMenu === entry.label ? null : entry.label)}>{entry.label} ▾</button>
              {openMenu === entry.label && (
                <span className="nav-menu">
                  {entry.items.map(([k, label]) => <button key={k} className={'tab nav-item' + (view === k ? ' on' : '')} onClick={() => { setView(k); setOpenMenu(null); }}>{label}</button>)}
                </span>
              )}
            </span>
          ))}
        <div className="hero-btns">
          <button className="pill" onClick={() => setRules(true)}>📖 Rules</button>
          {view === 'map' && (
            <select className="pill me-pick" value={me} onChange={(e) => setMe(e.target.value)} aria-label="This is me — pick your name">
              <option value="">🙋 This is me…</option>
              {(d.PEOPLE || []).map((p) => <option key={p.n} value={p.n}>{p.n}</option>)}
            </select>
          )}
          <button className="pill" onClick={() => setFunLog(true)}>🏆 Fun log {featCount}/{FEATS.length}</button>
          <button className={"pill" + (perf ? " on" : "")} onClick={() => setPerf(!perf)} aria-pressed={perf}>❄ Performance mode</button>
        </div>
      </nav>
      <TimelineBar tl={tl} setTl={setTl} />
      <main>
        <ErrorBoundary label="This view">
          {view === 'overview' && <Overview d={viewData} doneSets={doneSets} onTile={setTile} wom={wom} flash={flash} />}
          {view === 'team' && <TeamView d={viewData} doneSets={doneSets} onTile={setTile} onPlayer={onPlayer} />}
          {view === 'ehb' && <EhbView d={viewData} wom={wom} womFailed={womFailed} facs={facs} />}
          {view === 'pvm' && <PvmView d={viewData} wom={wom} facs={facs} />}
          {view === 'skillmvp' && <SkillMvpView wom={wom} facs={facs} />}
          {view === 'captain' && <CaptainView d={viewData} doneSets={doneSets} onTile={setTile} />}
          {view === 'chase' && <ChaseView d={viewData} onTile={setTile} />}
          {view === 'progress' && <ProgressView d={viewData} onTile={setTile} />}
          {view === 'map' && <MapView d={viewData} onTile={setTile} cutoff={cutoff} onPerson={onPlayer} />}
          {view === 'proof' && <ProofView d={d} doneSets={liveSets} onPlayer={onPlayer} />}
          {view === 'mine' && <MineView d={d} />}
          {view === 'feed' && <FeedView d={viewData} onTile={setTile} />}
          {view === 'h2h' && <CompareView d={viewData} doneSets={doneSets} onTile={setTile} />}
          {view === 'player' && <PlayerView d={viewData} wom={wom} name={playerName} setName={setPlayerName} onTile={setTile} />}
          {view === 'race' && <RaceView d={viewData} doneSets={doneSets} onTile={setTile} />}
          {view === 'gazette' && <GazetteView d={viewData} onTile={setTile} />}
        </ErrorBoundary>
      </main>
      <footer>
        <div>Raven's Watch · Fall Bingo 2026</div>
        <div className="mut small">XP, KC, EHP and EHB progress comes from the event's Wise Old Man competition. Drop tiles and the items table come from the clan's drop log sheet. React mirror — the HTML tracker stays the live original.</div>
      </footer>
      {tile != null && <TileModal d={viewData} idx={tile} doneSets={doneSets} cutoff={cutoff} facs={facs} onClose={() => setTile(null)} onPlayer={onPlayer} />}
      {rules && <RulesModal onClose={() => setRules(false)} />}
      {funLog && <FunLogModal onClose={() => setFunLog(false)} />}
      <Toasts />
      {!perf && <PetFollower />}
      <ClogDrop />
      <SoundDock />
      {!perf && <WeaponFollower />}
      <Lightbox />
    </div>
  );
}

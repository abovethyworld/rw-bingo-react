import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TEAMS, TILES, START, END, tileDesc } from './config.js';
import { useTrackerData, useWom } from './data.js';
import { asset, dayOf9, doneAt, fmtTime, liveDone, tlFac } from './lib.js';
import { ErrorBoundary, Lightbox, TileModal, useScrollLock } from './components.jsx';
import { soundEnabled, setSoundEnabled } from './weapons.js';
import { NpcLayer, TitleTarget } from './npcs.jsx';
import { Overview, TeamView, EhbView, MvpView, CaptainView, ChaseView } from './views1.jsx';
import { ProgressView, MapView, ProofView, MineView } from './views2.jsx';
import { FeedView, CompareView, PlayerView, RaceView, GazetteView } from './extras.jsx';
import { useMe, setMe } from './me.js';

const TABS = [
  ['overview', 'Overview'], ['team', 'Team View'], ['ehb', 'EHB/EHP'], ['mvp', 'MVP'],
  ['captain', "Captain's Table"], ['chase', 'Most Chased'], ['progress', 'Progress'], ['map', 'Map'],
  ['proof', '📸 Proof'], ['mine', 'My Tracker'], ['feed', 'Live Feed'], ['h2h', 'Head-to-Head'],
  ['player', 'Players'], ['race', '🏁 Race'], ['gazette', '📰 Gazette'],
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

export default function App() {
  const { data: d, live, error } = useTrackerData();
  const { players: wom, failed: womFailed } = useWom();
  const [view, setView] = useState('overview');
  const [tile, setTile] = useState(null);
  const [rules, setRules] = useState(false);
  const [sound, setSound] = useState(soundEnabled());
  const [playerName, setPlayerName] = useState(null);
  const [tl, setTl] = useState({ active: false, playing: false, pos: 0, speed: 'normal' });
  const [flash, setFlash] = useState(new Set());
  const [nowTick, setNowTick] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNowTick(Date.now()), 1000); return () => clearInterval(id); }, []);
  const prevDone = useRef(null);

  const cutoff = tl.active ? START + tl.pos : null;
  const liveSets = useMemo(() => TEAMS.map((_, ti) => liveDone(d, ti)), [d]);
  const doneSets = useMemo(() => (cutoff != null ? doneAt(d, cutoff) : liveSets), [d, cutoff, liveSets]);
  const facs = useMemo(() => (cutoff != null ? TEAMS.map((_, ti) => tlFac(d, 'txp', ti, cutoff)) : null), [d, cutoff]);
  const viewData = useMemo(() => {
    if (cutoff == null) return d;
    return { ...d, claims: d.claims.filter((c) => !c.t || c.t <= cutoff), shots: d.shots.filter((s) => s.t <= cutoff) };
  }, [d, cutoff]);

  // completion flash when a tile newly completes in live data
  useEffect(() => {
    if (prevDone.current) {
      const fresh = new Set();
      liveSets.forEach((s, ti) => s.forEach((i) => { if (!prevDone.current[ti].has(i)) fresh.add(i); }));
      if (fresh.size) { setFlash(fresh); const id = setTimeout(() => setFlash(new Set()), 2600); return () => clearTimeout(id); }
    }
    prevDone.current = liveSets;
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

  const clocks = (() => {
    const next = live && d.UPDATED ? d.UPDATED + 15 * 60000 : null;
    const left = END - Date.now();
    const fd = (ms) => {
      if (ms <= 0) return null;
      const s = Math.floor(ms / 1000), dd = Math.floor(s / 86400), hh = Math.floor((s % 86400) / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
      return dd > 0 ? `${dd}d ${hh}h` : hh > 0 ? `${hh}h ${mm}m` : `${mm}:${String(ss).padStart(2, '0')}`;
    };
    return { next: next ? fd(next - nowTick) : null, left: fd(left) };
  })();

  const onPlayer = (name) => {
    const p = (d.PEOPLE || []).find((x) => x.n === name || x.r === name);
    setPlayerName(p ? p.n : name);
    setView('player');
  };
  const day = dayOf9(Date.now());
  const me = useMe();

  return (
    <div className="page">
      <div className="bg-collage" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}meme-collage.webp)` }} aria-hidden="true" />
      <header className="hero">
        <img className="hero-banner" src={asset('assets/rw-banner.jpg')} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        <div className="hero-txt">
          <TitleTarget />
          <div className="hero-sub">Day {day} of 9 · Nov 14 – Nov 22 · {live ? 'Updated ' + fmtTime(d.UPDATED) : 'Showing snapshot'}</div>
          <div className="hero-clocks">{clocks.next && <span>⏳ Next update in {clocks.next}</span>}{clocks.left && <span>🏁 Event ends in {clocks.left}</span>}</div>
        </div>
        <div className="hero-btns">
          <button className="pill" onClick={() => setView('proof')}>📸 Proof</button>
          <button className="pill" onClick={() => setRules(true)}>📖 Rules</button>
          <button className="pill" onClick={() => { const on = !sound; setSound(on); setSoundEnabled(on); }}>{sound ? '🔊 Sound on' : '🔇 Sound off'}</button>
          <select className="pill me-pick" value={me} onChange={(e) => setMe(e.target.value)} aria-label="This is me — pick your name">
            <option value="">🙋 This is me…</option>
            {(d.PEOPLE || []).map((p) => <option key={p.n} value={p.n}>{p.n}</option>)}
          </select>
        </div>
      </header>
      <NpcLayer />
      <SinceBanner d={d} live={live} />
      {error && !live && <div className="note-bar">{error}</div>}
      {cutoff != null && <div className="note-bar replay">🕘 Replaying {fmtTime(cutoff, true)} — every view is showing the board as it was then. Drops and counts are exact; XP/EHB/EHP are team-pace scaled.</div>}
      <nav className="tabs" aria-label="Tracker sections">
        {TABS.map(([k, label]) => <button key={k} className={'tab' + (view === k ? ' on' : '')} onClick={() => setView(k)}>{label}</button>)}
      </nav>
      <TimelineBar tl={tl} setTl={setTl} />
      <main>
        <ErrorBoundary label="This view">
          {view === 'overview' && <Overview d={viewData} doneSets={doneSets} onTile={setTile} wom={wom} flashTiles={flash} />}
          {view === 'team' && <TeamView d={viewData} doneSets={doneSets} onTile={setTile} onPlayer={onPlayer} />}
          {view === 'ehb' && <EhbView wom={wom} womFailed={womFailed} facs={facs} />}
          {view === 'mvp' && <MvpView d={viewData} wom={wom} facs={facs} />}
          {view === 'captain' && <CaptainView d={viewData} doneSets={doneSets} onTile={setTile} />}
          {view === 'chase' && <ChaseView d={viewData} onTile={setTile} />}
          {view === 'progress' && <ProgressView d={viewData} onTile={setTile} />}
          {view === 'map' && <MapView d={viewData} onTile={setTile} cutoff={cutoff} onPerson={onPlayer} />}
          {view === 'proof' && <ProofView d={d} doneSets={liveSets} onPlayer={onPlayer} />}
          {view === 'mine' && <MineView d={d} />}
          {view === 'feed' && <FeedView d={viewData} onTile={setTile} />}
          {view === 'h2h' && <CompareView d={viewData} doneSets={doneSets} onTile={setTile} />}
          {view === 'player' && <PlayerView d={viewData} name={playerName} setName={setPlayerName} onTile={setTile} />}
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
      <Lightbox />
    </div>
  );
}

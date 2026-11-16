import React, { useMemo, useState } from 'react';
import { TILES, TEAMS, DROP_GOALS, START, END } from './config.js';
import { asset, compact, fmt, fmtTime, pointsFor, tileProgress } from './lib.js';
import { TileIcon, ShotImg } from './components.jsx';

/* ---------- Live Feed (extra) ---------- */
export function FeedView({ d, onTile }) {
  const [team, setTeam] = useState('all');
  const stream = useMemo(() => {
    const rows = [];
    d.timeline.forEach((e) => rows.push({ t: e.t, ti: e.team, kind: '🏁 Tile finished', txt: TILES[e.tile].t, tile: e.tile }));
    d.claims.forEach((c) => rows.push({ t: c.t || 0, ti: c.ti, kind: '🎁 Drop logged', txt: `${c.player} — ${c.item}`, tile: c.tile, img: c.img }));
    d.shots.forEach((s) => { if (!d.claims.some((c) => c.img && s.img && c.img === s.img)) rows.push({ t: s.t, ti: s.team, kind: s.kind === 'prog' ? '📈 Progress' : '📸 Screenshot', txt: `${s.p} — ${s.item}`, tile: s.tile, img: s.img, shot: s }); });
    return rows.filter((r) => r.t > 0).sort((a, b) => b.t - a.t);
  }, [d]);
  const shown = stream.filter((r) => team === 'all' || r.ti === +team);
  return (
    <div className="view-enter">
      <p className="mut">Everything as it happened — finishes, drops and screenshots in one stream.</p>
      <div className="tabs-row">
        <button className={'tabbtn' + (team === 'all' ? ' on' : '')} onClick={() => setTeam('all')}>All teams</button>
        {TEAMS.map((tm, ti) => <button key={ti} className={'tabbtn' + (team === String(ti) ? ' on' : '')} style={{ '--tc': tm.color }} onClick={() => setTeam(String(ti))}>{tm.name}</button>)}
      </div>
      <section className="tcard">
        {shown.length === 0 && <p className="mut">Nothing logged yet — drops and screenshots will show up here as they happen.</p>}
        <ul className="strip-list">
          {shown.slice(0, 120).map((r, i) => (
            <li key={i}><span className="mut">{fmtTime(r.t, true)}</span> <span>{r.kind}</span> <button className="linklike" style={{ color: TEAMS[r.ti] ? TEAMS[r.ti].color : undefined }} onClick={() => r.tile != null && onTile(r.tile)}>{r.txt}</button>{r.img && <img className="shot-thumb" src={asset(r.img)} alt="screenshot" loading="lazy" onClick={() => window.dispatchEvent(new CustomEvent('rw-shot', { detail: asset(r.img) }))} />}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* ---------- Head-to-Head (extra) ---------- */
export function CompareView({ d, doneSets, onTile }) {
  const [a, setA] = useState(0);
  const [b, setB] = useState(1);
  const stat = (ti) => ({ pts: pointsFor(doneSets[ti]), tiles: doneSets[ti].size });
  const sa = stat(a); const sb = stat(b);
  const onlyA = [...doneSets[a]].filter((i) => !doneSets[b].has(i));
  const onlyB = [...doneSets[b]].filter((i) => !doneSets[a].has(i));
  const both = [...doneSets[a]].filter((i) => doneSets[b].has(i));
  const contests = TILES.map((t, idx) => ({ idx, pa: tileProgress(d, a, idx, null, null), pb: tileProgress(d, b, idx, null, null) }))
    .filter((r) => (r.pa.goal || r.pb.goal) && !doneSets[a].has(r.idx) && !doneSets[b].has(r.idx) && (r.pa.v > 0 || r.pb.v > 0))
    .sort((x, y) => (y.pa.v / (y.pa.goal || 1) + y.pb.v / (y.pb.goal || 1)) - (x.pa.v / (x.pa.goal || 1) + x.pb.v / (x.pb.goal || 1))).slice(0, 6);
  const Sel = ({ v, set }) => (
    <span className="tabs-row">{TEAMS.map((tm, ti) => <button key={ti} className={'tabbtn' + (v === ti ? ' on' : '')} style={{ '--tc': tm.color }} onClick={() => set(ti)}>{tm.name}</button>)}</span>
  );
  return (
    <div className="view-enter">
      <section className="tcard">
        <h2>⚔️ Head-to-Head</h2>
        <div className="h2h-head">
          <div><Sel v={a} set={(v) => { setA(v); if (v === b) setB(a); }} /><div className="h2h-big" style={{ color: TEAMS[a].color }}>{sa.pts} pts · {sa.tiles} tiles</div></div>
          <div className="h2h-vs">vs</div>
          <div><Sel v={b} set={(v) => { setB(v); if (v === a) setA(b); }} /><div className="h2h-big" style={{ color: TEAMS[b].color }}>{sb.pts} pts · {sb.tiles} tiles</div></div>
        </div>
        <div className="grid3">
          <div><h4 style={{ color: TEAMS[a].color }}>Only {TEAMS[a].name} ({onlyA.length})</h4>{onlyA.map((i) => <button key={i} className="mini-tile" onClick={() => onTile(i)}><TileIcon idx={i} size={20} />{TILES[i].t}</button>)}</div>
          <div><h4>Both ({both.length})</h4>{both.map((i) => <button key={i} className="mini-tile" onClick={() => onTile(i)}><TileIcon idx={i} size={20} />{TILES[i].t}</button>)}</div>
          <div><h4 style={{ color: TEAMS[b].color }}>Only {TEAMS[b].name} ({onlyB.length})</h4>{onlyB.map((i) => <button key={i} className="mini-tile" onClick={() => onTile(i)}><TileIcon idx={i} size={20} />{TILES[i].t}</button>)}</div>
        </div>
      </section>
      <section className="tcard">
        <h2>Closest open contests</h2>
        {contests.map((r) => (
          <button key={r.idx} className="pick-row" onClick={() => onTile(r.idx)}>
            <TileIcon idx={r.idx} size={24} />
            <span className="pick-main"><span>{TILES[r.idx].t}</span><span className="mut small">{TEAMS[a].name}: {r.pa.label} · {TEAMS[b].name}: {r.pb.label}</span></span>
          </button>
        ))}
      </section>
    </div>
  );
}

/* ---------- Player Spotlight (extra) ---------- */
export function PlayerView({ d, name, setName, onTile }) {
  const people = d.PEOPLE || [];
  const person = people.find((p) => p.n === name) || people[0];
  const shots = person ? d.shots.filter((s) => s.p === person.n || s.p === person.r) : [];
  const claims = person ? d.claims.filter((c) => c.player === person.n || c.player === person.r) : [];
  const heat = person ? (d.HEAT.players || []).find((p) => p.n.toLowerCase() === person.n.toLowerCase() || p.n.toLowerCase() === (person.r || '').toLowerCase()) : null;
  const grind = useMemo(() => {
    if (!person) return [];
    const rows = [];
    Object.keys(d.TILESTATS || {}).forEach((k) => {
      (d.TILESTATS[k].top || []).forEach(([n, ti, v]) => { if (n === person.n || n === person.r) rows.push({ tile: +k, v, u: d.TILESTATS[k].u }); });
    });
    return rows.sort((x, y) => y.v - x.v);
  }, [d, person]);
  if (!person) return <section className="tcard"><p className="mut">No player data.</p></section>;
  return (
    <div className="view-enter">
      <div className="tabs-row wrap">
        {people.map((p, i) => <button key={i} className={'tabbtn small' + (p.n === person.n ? ' on' : '')} style={{ '--tc': TEAMS[p.tm].color }} onClick={() => setName(p.n)}>{p.n}</button>)}
      </div>
      <section className="tcard" style={{ '--tc': TEAMS[person.tm].color }}>
        <div className="spot-head">
          <img className="spot-av" src={person.av} alt="" />
          <div>
            <h2 style={{ color: TEAMS[person.tm].color }}>{person.n}</h2>
            <div className="mut">{person.r && person.r !== person.n ? person.r + ' · ' : ''}{TEAMS[person.tm].name}</div>
            <div>{person.w}</div>
            {person.t >= 0 && <div className="mut">Currently on: <button className="linklike" onClick={() => onTile(person.t)}>{TILES[person.t].t}</button></div>}
            {person.t === -1 && <div className="mut">Resting at Lumbridge</div>}
          </div>
        </div>
        {heat && <p>XP this week: <b>{fmt(heat.g.reduce((x, y) => x + y, 0))}</b> — best day {(d.HEAT.days || [])[heat.g.indexOf(Math.max(...heat.g))] || ''} ({compact(Math.max(...heat.g))})</p>}
        {grind.length > 0 && <><h4>Top grinds</h4><div className="chips">{grind.slice(0, 6).map((g, i) => <button key={i} className="mini-tile" onClick={() => onTile(g.tile)}><TileIcon idx={g.tile} size={20} />{TILES[g.tile].t}: {fmt(g.v)} {g.u}</button>)}</div></>}
        {person.rt && person.rt.length > 1 && <><h4>Today's tour</h4><p className="mut">{[...new Set(person.rt)].map((t) => TILES[t].t).join(' → ')}</p></>}
      </section>
      <div className="grid2">
        <section className="tcard"><h2>🎁 Drops ({claims.length})</h2>
          {claims.length === 0 && <p className="mut">No sheet-logged drops yet.</p>}
          {claims.map((c, i) => <div key={i} className="logrow"><b>{c.item}</b> — {TILES[c.tile].t}<span className="mut small"> · {c.t ? fmtTime(c.t, true) : ''}</span>{c.img && <ShotImg s={c} cls="sthumb" />}</div>)}
        </section>
        <section className="tcard"><h2>📸 Screenshots ({shots.length})</h2>
          {shots.length === 0 && <p className="mut">No screenshots yet.</p>}
          <div className="shot-grid">{shots.map((s, i) => <figure key={i}><img src={asset(s.img)} alt={s.item} loading="lazy" onClick={() => window.dispatchEvent(new CustomEvent('rw-shot', { detail: asset(s.img) }))} /><figcaption>{s.item}<br /><span className="mut small">{s.tile != null ? TILES[s.tile].t : ''} · {fmtTime(s.t, true)}</span></figcaption></figure>)}</div>
        </section>
      </div>
    </div>
  );
}

/* ---------- Race / Predictions (extra) ---------- */
export function RaceView({ d, doneSets, onTile }) {
  const now = Date.now();
  const elapsedDays = Math.max(0.1, (Math.min(now, END) - START) / 86400000);
  const rows = useMemo(() => {
    const out = [];
    TILES.forEach((t, idx) => {
      const goal = DROP_GOALS[idx] || t.target;
      if (!goal) return;
      const per = TEAMS.map((tm, ti) => {
        if (doneSets[ti].has(idx)) return { ti, done: true };
        const pr = tileProgress(d, ti, idx, null, null);
        if (!pr.goal || pr.v <= 0) return { ti, v: 0 };
        const perDay = pr.v / elapsedDays;
        const eta = now + ((pr.goal - pr.v) / perDay) * 86400000;
        return { ti, v: pr.v, goal: pr.goal, eta };
      });
      const racers = per.filter((r) => !r.done && r.eta);
      if (!racers.length && !per.some((r) => r.done)) return;
      racers.sort((x, y) => x.eta - y.eta);
      out.push({ idx, per, leader: racers[0] || null });
    });
    return out.sort((x, y) => (x.leader ? x.leader.eta : Infinity) - (y.leader ? y.leader.eta : Infinity));
  }, [d, doneSets, elapsedDays, now]);
  return (
    <div className="view-enter">
      <p className="mut">Predictions from pace so far: each team's progress per day, projected forward. A straight-line guess — grinds are never straight lines.</p>
      <section className="tcard">
        <h2>🏁 Who finishes first?</h2>
        {rows.length === 0 && <p className="mut">No predictions yet — no open tile has enough pace data.</p>}
        {rows.map((r) => (
          <button key={r.idx} className="pick-row" onClick={() => onTile(r.idx)}>
            <TileIcon idx={r.idx} size={24} />
            <span className="pick-main"><span>{TILES[r.idx].t}</span>
              <span className="mut small">{r.per.map((p) => p.done ? `${TEAMS[p.ti].name}: done ✓` : p.v ? `${TEAMS[p.ti].name}: ${fmt(p.v)} / ${fmt(p.goal)}` : null).filter(Boolean).join(' · ')}</span></span>
            {r.leader && <span className="pick-prog" style={{ color: TEAMS[r.leader.ti].color }}>{TEAMS[r.leader.ti].name} — {r.leader.eta <= END ? fmtTime(r.leader.eta, true) : 'after the event'}</span>}
          </button>
        ))}
      </section>
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import { TILES, TEAMS, DROP_GOALS, START, END } from './config.js';
import { asset, compact, fmt, fmtTime, pointsFor, thumbFallback, thumbOf, tileProgress } from './lib.js';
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
            <li key={i}><span className="mut">{fmtTime(r.t, true)}</span> <span>{r.kind}</span> <button className="linklike" style={{ color: TEAMS[r.ti] ? TEAMS[r.ti].color : undefined }} onClick={() => r.tile != null && onTile(r.tile)}>{r.txt}</button>{r.img && <img className="shot-thumb" src={thumbOf(r.img)} data-full={asset(r.img)} onError={thumbFallback} alt="screenshot" loading="lazy" onClick={() => window.dispatchEvent(new CustomEvent('rw-shot', { detail: asset(r.img) }))} />}</li>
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
export function PlayerView({ d, wom, name, setName, onTile }) {
  const people = d.PEOPLE || [];
  const person = people.find((p) => p.n === name) || people[0];
  const [pq, setPq] = useState('');
  const [pTeam, setPTeam] = useState(null);
  const touchX = React.useRef(null);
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
      <input className="search" placeholder="Search a player…" value={pq} onChange={(e) => setPq(e.target.value)} aria-label="Search players" />
      <div className="tabs-row wrap">
        <button className={'tabbtn small' + (pTeam === null ? ' on' : '')} onClick={() => setPTeam(null)}>All teams</button>
        {TEAMS.map((t, ti) => <button key={ti} className={'tabbtn small' + (pTeam === ti ? ' on' : '')} style={{ '--tc': t.color }} onClick={() => setPTeam(pTeam === ti ? null : ti)}>{ti === 2 ? '2B' : t.name}</button>)}
      </div>
      {TEAMS.map((t, ti) => {
        if (pTeam !== null && pTeam !== ti) return null;
        const mates = people.filter((p) => p.tm === ti && (!pq || p.n.toLowerCase().includes(pq.toLowerCase()) || (p.r || '').toLowerCase().includes(pq.toLowerCase())));
        if (!mates.length) return null;
        return (
          <div key={ti} className="pick-group">
            <div className="pick-team" style={{ color: t.color }}>{t.name}</div>
            <div className="pick-grid">
              {mates.map((p, i) => (
                <button key={i} className={'pick-face' + (p.n === person.n ? ' on' : '')} onClick={() => { setName(p.n); document.getElementById('profile-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} title={p.n}>
                  <img src={p.av} alt="" loading="lazy" style={{ borderColor: t.color }} />
                  <span>{p.n}</span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
      <section className="tcard" id="profile-card" style={{ '--tc': TEAMS[person.tm].color }}
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => { if (touchX.current == null) return; const dx = e.changedTouches[0].clientX - touchX.current; touchX.current = null; if (Math.abs(dx) < 60) return; const idx = people.findIndex((p) => p.n === person.n); const nxt = people[(idx + (dx < 0 ? 1 : people.length - 1)) % people.length]; if (nxt) setName(nxt.n); }}>
        <div className="prof-nav">
          <button className="prof-arrow" aria-label="Previous player" onClick={() => { const idx = people.findIndex((p) => p.n === person.n); const prv = people[(idx + people.length - 1) % people.length]; if (prv) setName(prv.n); }}>‹</button>
          <span className="mut small">{people.findIndex((p) => p.n === person.n) + 1} / {people.length}</span>
          <button className="prof-arrow" aria-label="Next player" onClick={() => { const idx = people.findIndex((p) => p.n === person.n); const nxt = people[(idx + 1) % people.length]; if (nxt) setName(nxt.n); }}>›</button>
        </div>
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
        {(() => { const wr = (wom || []).find((p) => p.name === person.n) || (wom || []).find((p) => p.name === person.r) || (wom || []).find((p) => p.name.toLowerCase() === person.n.toLowerCase() || p.name.toLowerCase() === (person.r || '').toLowerCase()); if (!wr) return null; return <p>EHB: <b>{wr.ehb.toFixed(2)}</b> · EHP: <b>{wr.ehp.toFixed(2)}</b> · XP gained: <b>{fmt(wr.xp)}</b></p>; })()}
        {heat && <p>XP this week: <b>{fmt(heat.g.reduce((x, y) => x + y, 0))}</b> — best day {(d.HEAT.days || [])[heat.g.indexOf(Math.max(...heat.g))] || ''} ({compact(Math.max(...heat.g))})</p>}
        {grind.length > 0 && <><h4>Top grinds</h4><div className="chips">{grind.slice(0, 6).map((g, i) => <button key={i} className="mini-tile" onClick={() => onTile(g.tile)}><TileIcon idx={g.tile} size={20} />{TILES[g.tile].t}: {fmt(g.v)} {g.u}</button>)}</div></>}
        {(() => { const bk = d.BOSSKC || {}; const brows = bk[person.n] || bk[person.r] || bk[Object.keys(bk).find((k) => k.toLowerCase() === person.n.toLowerCase() || k.toLowerCase() === (person.r || '').toLowerCase())] || []; if (!brows.length) return null; const totE = brows.reduce((a, r) => a + (r[2] || 0), 0); const totK = brows.reduce((a, r) => a + r[1], 0); return (<><h4>Bossing this bingo</h4><table className="tbl boss-tbl"><thead><tr><th>Boss</th><th>KC</th><th>EHB</th></tr></thead><tbody>{brows.map((r, i) => <tr key={i}><td>{r[0]}</td><td>{fmt(r[1])}</td><td>{r[2] != null ? r[2].toFixed(2) : '—'}</td></tr>)}<tr className="boss-total"><td>Total</td><td>{fmt(totK)}</td><td>{totE.toFixed(2)}</td></tr></tbody></table><p className="mut small">EHB uses Wise Old Man's rates for the account type. A dash means Wise Old Man gives that boss no EHB rate.</p></>); })()}
        {(() => { const wr = (wom || []).find((p) => p.name === person.n) || (wom || []).find((p) => p.name === person.r) || (wom || []).find((p) => p.name.toLowerCase() === person.n.toLowerCase() || p.name.toLowerCase() === (person.r || '').toLowerCase()); if (!wr) return null; const SN = [['slayer', 'Slayer'], ['sailing', 'Sailing'], ['crafting', 'Crafting'], ['fishing', 'Fishing'], ['runecrafting', 'Runecrafting'], ['firemaking', 'Firemaking'], ['hunter', 'Hunter']]; const srows = SN.map(([m, n]) => ({ n, xp: wr.metric(m), ehp: (wr.ehpParts || {})[m] || 0 })).filter((r) => r.xp > 0).sort((a, b) => b.xp - a.xp); if (!srows.length) return null; const totXp = srows.reduce((a, r) => a + r.xp, 0); return (<><h4>Skilling this bingo</h4><table className="tbl boss-tbl"><thead><tr><th>Skill</th><th>XP</th><th>EHP</th></tr></thead><tbody>{srows.map((r, i) => <tr key={i}><td>{r.n}</td><td>{fmt(r.xp)}</td><td>{r.ehp.toFixed(2)}</td></tr>)}<tr className="boss-total"><td>Total (7 bingo skills)</td><td>{fmt(totXp)}</td><td>{wr.ehp.toFixed(2)}</td></tr></tbody></table><p className="mut small">EHP counts only the 7 bingo skills, at Wise Old Man's rates for the account type.</p></>); })()}
        {person.rt && person.rt.length > 1 && <><h4>Today's tour</h4><p className="mut">{[...new Set(person.rt)].map((t) => TILES[t].t).join(' → ')}</p><p className="mut">Stops travelled today: <b>{person.rt.length}</b></p></>}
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

/* ---------- Daily Gazette ---------- */
export function GazetteView({ d, onTile }) {
  const now = new Date();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const shotsToday = (d.shots || []).filter((s) => s.t >= dayStart).slice().sort((a, b) => b.t - a.t);
  const headline = shotsToday[0] || (d.shots || []).slice().sort((a, b) => b.t - a.t)[0];
  const photo = shotsToday.find((s) => s.img) || (d.shots || []).filter((s) => s.img).slice().sort((a, b) => b.t - a.t)[0];
  const heat = d.HEAT || { days: [], players: [] };
  const dayIdx = heat.days.findIndex((x) => x.endsWith(' ' + now.getDate()));
  let topXp = null;
  if (dayIdx >= 0) heat.players.forEach((p) => { const v = p.g[dayIdx] || 0; if (!topXp || v > topXp.v) topXp = { n: p.n, tm: p.tm, v }; });
  let longest = null;
  (d.PEOPLE || []).forEach((p) => { if (p.rt && (!longest || p.rt.length > longest.rt.length)) longest = p; });
  let chased = null;
  Object.keys(d.TILESTATS || {}).forEach((k) => { const tot = (d.TILESTATS[k].tot || []).reduce((a, b) => a + b, 0); if (!chased || tot > chased.tot) chased = { tile: +k, tot, u: d.TILESTATS[k].u }; });
  const marksToday = (d.timeline || []).filter((e) => e.t >= dayStart);
  const race = TEAMS.map((tm, ti) => ({ tm, ti, pts: pointsFor(new Set((d.SHEET && d.SHEET.marks[ti]) || [])), tiles: ((d.SHEET && d.SHEET.marks[ti]) || []).length })).sort((a, b) => b.pts - a.pts);
  const wire = (d.shots || []).slice().sort((a, b) => b.t - a.t).slice(0, 6);
  const leadTeam = headline && headline.team != null && TEAMS[headline.team] ? TEAMS[headline.team] : null;
  const leadPlace = headline && headline.team != null ? race.findIndex((r) => r.ti === headline.team) : -1;
  const placeWord = ['first', 'second', 'third'][leadPlace] || '';
  return (
    <div className="view-enter">
      <section className="tcard gazette">
        <div className="gaz-mast">
          <div className="gaz-name">The Daily Gazette</div>
          <div className="gaz-sub"><span>{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span><span>Raven's Watch Fall Bingo</span><span>All the drops fit to print</span></div>
        </div>
        <div className="gaz-lead">
          <div>
            <div className="gaz-k">{headline ? 'Latest drop' : 'Front page'}</div>
            {headline ? (
              <h3 className="gaz-headline">{headline.p} lands {headline.item}{headline.tile != null && TILES[headline.tile] ? <> on <button className="linklike" onClick={() => onTile(headline.tile)}>{TILES[headline.tile].t}</button></> : ''}</h3>
            ) : <h3 className="gaz-headline">A quiet day on the board</h3>}
            {headline && leadTeam && (
              <p className="gaz-story">{headline.p} came through for <span style={{ color: leadTeam.color }}>{leadTeam.name}</span> at {fmtTime(headline.t, true)}, landing the {headline.item}{headline.tile != null && TILES[headline.tile] ? <> toward <b>{TILES[headline.tile].t}</b></> : ''}.{leadPlace >= 0 && <> The scoreboard has {leadTeam.name} sitting {placeWord} on {race[leadPlace].pts} points with {race[leadPlace].tiles} tiles banked.</>}</p>
            )}
            {!headline && <p className="gaz-story">No drops on the wire yet today. The board is quiet, the teams are out there somewhere, and the Gazette waits.</p>}
          </div>
          {photo && (
            <figure className="gaz-photo">
              <img src={asset(photo.img)} alt={photo.item} loading="lazy" onClick={() => window.dispatchEvent(new CustomEvent('rw-shot', { detail: asset(photo.img) }))} />
              <figcaption>{photo.p} — {photo.item} · {fmtTime(photo.t, true)}</figcaption>
            </figure>
          )}
        </div>
        <div className="gaz-cols">
          <div className="gaz-col">
            <h4 className="gaz-h">Tiles finished today</h4>
            {marksToday.length ? marksToday.map((e, i) => <div key={i} className="gaz-line"><span style={{ color: TEAMS[e.team].color }}>{TEAMS[e.team].name}</span> — {TILES[e.tile].t}</div>) : <div className="gaz-line">None yet today.</div>}
            {topXp && <><h4 className="gaz-h" style={{ marginTop: 12 }}>Biggest XP day</h4><div className="gaz-line"><span style={{ color: TEAMS[topXp.tm].color }}>{topXp.n}</span> — {compact(topXp.v)} XP</div></>}
          </div>
          <div className="gaz-col">
            <h4 className="gaz-h">Around the board</h4>
            {longest && longest.rt && <div className="gaz-line"><b>Longest journey:</b> <span style={{ color: TEAMS[longest.tm].color }}>{longest.n}</span> — {longest.rt.length} stops across Gielinor</div>}
            {chased && <div className="gaz-line"><b>Most worked tile:</b> <button className="linklike" onClick={() => onTile(chased.tile)}>{TILES[chased.tile].t}</button> — {fmt(chased.tot)} {chased.u} between the teams</div>}
            <h4 className="gaz-h" style={{ marginTop: 12 }}>The race</h4>
            {race.map((r, i) => <div key={r.ti} className="gaz-race-row"><span>{i + 1}. <span style={{ color: r.tm.color }}>{r.tm.name}</span></span><b>{r.pts} pts · {r.tiles} tiles</b></div>)}
          </div>
          <div className="gaz-col">
            <h4 className="gaz-h">On the wire</h4>
            {wire.length ? wire.map((s, i) => <div key={i} className="gaz-line"><span className="mut">{fmtTime(s.t)}</span> <b>{s.p}</b> — {s.item}</div>) : <div className="gaz-line">Nothing on the wire yet.</div>}
          </div>
        </div>
        <p className="mut small" style={{ marginTop: 14 }}>Fresh edition every morning, written by the data itself.</p>
      </section>
    </div>
  );
}

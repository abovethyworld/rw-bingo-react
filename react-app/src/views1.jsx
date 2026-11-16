import React, { useMemo, useState } from 'react';
import { TILES, TEAMS, DROP_GOALS } from './config.js';
import { asset, compact, fmt, fmtTime, placeLabel, standings, tileProgress, whoGot } from './lib.js';
import { TeamBoardCard, TileIcon, ShotImg } from './components.jsx';
import { useMe } from './me.js';

/* ---------- Overview ---------- */
export function Overview({ d, doneSets, onTile, wom, flashTiles }) {
  const [showAll, setShowAll] = useState(false);
  const st = standings(doneSets);
  const ehbTotals = useMemo(() => {
    if (!wom) return null;
    return TEAMS.map((tm, ti) => wom.filter((p) => p.ti === ti).reduce((a, p) => a + p.ehb, 0));
  }, [wom]);
  const since = Date.now() - 24 * 3600 * 1000;
  const last24 = useMemo(() => {
    const rows = [];
    d.timeline.filter((e) => e.t >= since).forEach((e) => rows.push({ t: e.t, txt: `${TEAMS[e.team].name} finished ${TILES[e.tile].t}`, ti: e.team }));
    d.shots.filter((s) => s.t >= since).forEach((s) => rows.push({ t: s.t, txt: `${s.p} — ${s.item}`, ti: s.team, shot: s }));
    return rows.sort((a, b) => b.t - a.t).slice(0, 14);
  }, [d]);
  const claims = showAll ? d.claims : d.claims.slice(0, 15);
  return (
    <div className="view-enter">
      <section className="tcard strip24">
        <h2>⏱ Last 24 hours</h2>
        {last24.length === 0 && <p className="mut">Quiet day — nothing logged in the last 24 hours.</p>}
        <ul className="strip-list">
          {last24.map((r, i) => (
            <li key={i}><span className="mut">{fmtTime(r.t)}</span> <span style={{ color: TEAMS[r.ti] ? TEAMS[r.ti].color : undefined }}>{r.txt}</span>{r.shot && <ShotImg s={r.shot} />}</li>
          ))}
        </ul>
      </section>
      <div className="standings-row">
        {st.map((x) => (
          <div key={x.i} className="stand-chip" style={{ '--tc': TEAMS[x.i].color }}>
            <span className="place">{placeLabel(0, x.s, st.map((y) => ({ s: y.s })))}</span>
            <span className="sname" style={{ color: TEAMS[x.i].color }}>{TEAMS[x.i].name}</span>
            <span className="spts">{x.s.pts} pts · {x.s.tiles} tiles</span>
          </div>
        ))}
      </div>
      <div className="boards-col">
        {TEAMS.map((tm, ti) => (
          <TeamBoardCard key={ti} d={d} ti={ti} doneSet={doneSets[ti]} onTile={onTile} ehbTotal={ehbTotals ? ehbTotals[ti] : null} flashTiles={flashTiles} />
        ))}
      </div>
      <section className="tcard">
        <h2>🎁 Items logged</h2>
        <div className="tbl-wrap wide">
        <table className="tbl">
          <thead><tr><th>Item</th><th>Player</th><th>Team</th><th>From</th><th>When</th><th></th></tr></thead>
          <tbody>
            {claims.map((c, i) => (
              <tr key={i}>
                <td>{c.ic && <img className="item-ico" src={asset(c.ic)} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}<a className="wl" href={'https://oldschool.runescape.wiki/w/' + (c.w || encodeURIComponent(c.item))} target="_blank" rel="noopener">{c.item}</a>{c.count > 1 ? ' ×' + c.count : ''}</td>
                <td>{c.player}</td>
                <td style={{ color: TEAMS[c.ti] ? TEAMS[c.ti].color : undefined }}>{c.team}</td>
                <td className="mut">{c.source}</td>
                <td className="mut">{c.t ? fmtTime(c.t, true) : ''}</td>
                <td>{c.img && <img className="shot-thumb" src={asset(c.img)} alt="screenshot" loading="lazy" onClick={() => window.dispatchEvent(new CustomEvent('rw-shot', { detail: asset(c.img) }))} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        {d.claims.length > 15 && <button className="btn" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer' : `Show all ${d.claims.length}`}</button>}
      </section>
    </div>
  );
}

/* ---------- Team View ---------- */
export function TeamView({ d, doneSets, onTile, onPlayer }) {
  const [ti, setTi] = useState(0);
  const tm = TEAMS[ti];
  return (
    <div className="view-enter">
      <div className="tabs-row">
        {TEAMS.map((t, i) => <button key={i} className={'tabbtn' + (i === ti ? ' on' : '')} style={{ '--tc': t.color }} onClick={() => setTi(i)}>{t.name}</button>)}
      </div>
      <section className="tcard" style={{ '--tc': tm.color }}>
        <h2 style={{ color: tm.color }}>{tm.name}</h2>
        <div className="roster">
          {tm.members.map((m, i) => (
            <button key={i} className="roster-p" onClick={() => onPlayer(m.n)}>
              <span>{m.n}{m.cap ? ' ⭐' : ''}</span><span className="mut small">{m.r && m.r !== m.n ? m.r : ''}</span>
            </button>
          ))}
        </div>
      </section>
      <div className="tile-rows">
        {TILES.map((t, idx) => {
          const done = doneSets[ti].has(idx);
          const pr = tileProgress(d, ti, idx, null, null);
          const pct = pr.goal ? Math.min(100, (pr.v / pr.goal) * 100) : (done ? 100 : 0);
          return (
            <button key={idx} className={'trow' + (done ? ' done' : '')} onClick={() => onTile(idx)}>
              <TileIcon idx={idx} size={26} />
              <span className="trow-name">{t.t}</span>
              <span className="trow-prog">{done ? '✓ Done' : pr.label}</span>
              <span className="pbar grow"><span style={{ width: pct + '%', background: done ? '#e6cc80' : tm.color }} /></span>
              <span className="mut">{t.p} pts</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- EHB / EHP ---------- */
export function EhbView({ wom, womFailed, facs }) {
  const me = useMe();
  const [q, setQ] = useState('');
  const [sortKey, setSortKey] = useState('ehb');
  const rows = useMemo(() => {
    if (!wom) return [];
    let r = wom.map((p) => ({ ...p, ehb: facs && p.ti != null ? p.ehb * facs[p.ti] : p.ehb, ehp: facs && p.ti != null ? p.ehp * facs[p.ti] : p.ehp, xp: facs && p.ti != null ? p.xp * facs[p.ti] : p.xp }));
    if (q) r = r.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
    return r.sort((a, b) => b[sortKey] - a[sortKey]);
  }, [wom, q, sortKey, facs]);
  const totals = useMemo(() => {
    if (!wom) return null;
    return TEAMS.map((tm, ti) => {
      const ps = wom.filter((p) => p.ti === ti);
      return { ehb: ps.reduce((a, p) => a + p.ehb, 0), ehp: ps.reduce((a, p) => a + p.ehp, 0), xp: ps.reduce((a, p) => a + p.xp, 0) };
    });
  }, [wom]);
  if (!wom) return <section className="tcard"><h2>EHB / EHP</h2><p className="mut">{womFailed ? 'Could not reach Wise Old Man just now, so EHB/EHP is not shown. The rest of the tracker still works.' : 'Loading from Wise Old Man…'}</p></section>;
  return (
    <div className="view-enter">
      {totals && <div className="standings-row">{totals.map((t, ti) => <div key={ti} className="stand-chip" style={{ '--tc': TEAMS[ti].color }}><span className="sname" style={{ color: TEAMS[ti].color }}>{TEAMS[ti].name}</span><span className="spts">{t.ehb.toFixed(1)} EHB · {t.ehp.toFixed(1)} EHP · {compact(t.xp)} XP</span></div>)}</div>}
      <section className="tcard">
        <h2>EHB / EHP — every player</h2>
        <p className="mut small">EHB and EHP are separate buckets on Wise Old Man: EHB tracks bossing efficiency, EHP tracks skilling efficiency.</p>
        <input className="search" placeholder="Search a player…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search players" />
        <div className="tbl-wrap wide">
        <table className="tbl">
          <thead><tr><th>#</th><th>Player</th><th>Team</th><th><button className="thbtn" onClick={() => setSortKey('ehb')}>EHB</button></th><th><button className="thbtn" onClick={() => setSortKey('ehp')}>EHP</button></th><th><button className="thbtn" onClick={() => setSortKey('xp')}>XP gained</button></th></tr></thead>
          <tbody>
            {rows.map((p, i) => (
              <tr key={p.name + i} className={p.name === me ? 'me-row' : undefined}><td className="mut">{i + 1}</td><td>{p.name}{p.name === me ? ' 🙋' : ''}</td><td style={{ color: TEAMS[p.ti] ? TEAMS[p.ti].color : undefined }}>{p.team}</td><td>{p.ehb.toFixed(2)}</td><td>{p.ehp.toFixed(2)}</td><td>{fmt(p.xp)}</td></tr>
            ))}
            {rows.length === 0 && <tr><td colSpan="6" className="mut">No players match that search.</td></tr>}
          </tbody>
        </table>
        </div>
      </section>
    </div>
  );
}

/* ---------- MVP ---------- */
function Podium({ rows, unit, fmtFn }) {
  if (!rows.length) return <p className="mut">No data yet.</p>;
  return (
    <ol className="podium">
      {rows.map((r, i) => (
        <li key={i} className={i === 0 ? 'first' : ''}>
          <span className="rank">{['🥇', '🥈', '🥉'][i] || (i + 1) + '.'}</span>
          <span className="pname">{r.name}</span>
          <span className="mut small">{r.team}</span>
          <span className="pval">{fmtFn(r.v)} {unit}</span>
        </li>
      ))}
    </ol>
  );
}
export function MvpView({ d, wom, facs }) {
  const heatXp = useMemo(() => {
    const m = {};
    (d.HEAT.players || []).forEach((p) => { m[p.n.toLowerCase()] = p.g.reduce((a, b) => a + b, 0); });
    return m;
  }, [d]);
  if (!wom) return <section className="tcard"><h2>MVP</h2><p className="mut">Loading from Wise Old Man…</p></section>;
  const scale = (p, v) => (facs && p.ti != null ? v * facs[p.ti] : v);
  const pvm = wom.map((p) => ({ name: p.name, team: p.team, v: scale(p, p.ehb) })).filter((r) => r.v > 0).sort((a, b) => b.v - a.v).slice(0, 10);
  const skill = wom.map((p) => ({ name: p.name, team: p.team, v: scale(p, heatXp[p.name.toLowerCase()] || p.xp), ehp: scale(p, p.ehp) })).filter((r) => r.v > 0).sort((a, b) => b.v - a.v).slice(0, 10);
  return (
    <div className="view-enter grid2">
      <section className="tcard"><h2>⚔️ PvM MVP — by EHB</h2><Podium rows={pvm} unit="EHB" fmtFn={(v) => v.toFixed(2)} /></section>
      <section className="tcard"><h2>🌲 Skilling MVP — by XP gained</h2>
        <ol className="podium">{skill.map((r, i) => <li key={i} className={i === 0 ? 'first' : ''}><span className="rank">{['🥇', '🥈', '🥉'][i] || (i + 1) + '.'}</span><span className="pname">{r.name}</span><span className="mut small">{r.team}</span><span className="pval">{fmt(r.v)} XP <span className="mut small">({r.ehp.toFixed(1)} EHP)</span></span></li>)}</ol>
      </section>
    </div>
  );
}

/* ---------- Captain's Table ---------- */
export function CaptainView({ d, doneSets, onTile }) {
  const picks = useMemo(() => {
    return TEAMS.map((tm, ti) => {
      const rows = [];
      TILES.forEach((t, idx) => {
        if (doneSets[ti].has(idx)) return;
        const pr = tileProgress(d, ti, idx, null, null);
        if (!pr.goal || pr.v <= 0) return;
        const ratio = pr.v / pr.goal;
        const ts = d.TILESTATS && d.TILESTATS[idx];
        const top = ts && ts.top ? ts.top.filter((x) => x[1] === ti).slice(0, 2).map((x) => x[0]) : [];
        const who = whoGot(d, idx, null).filter((r) => r.ti === ti).map((r) => r.name);
        const names = [...new Set([...top, ...who])].slice(0, 3);
        if (names.length) rows.push({ idx, ratio, label: pr.label, names });
      });
      return rows.sort((a, b) => b.ratio - a.ratio).slice(0, 6);
    });
  }, [d, doneSets]);
  return (
    <div className="view-enter">
      <p className="mut">Own-team picks only: the tiles each team is closest to finishing, and the people already putting work into them.</p>
      <div className="grid3">
        {TEAMS.map((tm, ti) => (
          <section key={ti} className="tcard" style={{ '--tc': tm.color }}>
            <h2 style={{ color: tm.color }}>{tm.name}</h2>
            {picks[ti].length === 0 && <p className="mut">No tile has logged work yet.</p>}
            {picks[ti].map((r) => (
              <button key={r.idx} className="pick-row" onClick={() => onTile(r.idx)}>
                <TileIcon idx={r.idx} size={24} />
                <span className="pick-main"><span>{TILES[r.idx].t}</span><span className="mut small">{r.names.join(', ')}</span></span>
                <span className="pick-prog">{r.label}</span>
                <span className="pbar pick-bar"><span style={{ width: Math.round(r.ratio * 100) + '%', background: tm.color }} /></span>
              </button>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}

/* ---------- Most Chased ---------- */
export function ChaseView({ d, onTile }) {
  const cards = useMemo(() => {
    return TILES.map((t, idx) => {
      const ts = d.TILESTATS && d.TILESTATS[idx];
      const goal = DROP_GOALS[idx] || t.target || 0;
      const tot = ts ? ts.tot : [0, 0, 0];
      const score = goal ? tot.reduce((a, v) => a + v / goal, 0) : tot.reduce((a, v) => a + v, 0);
      return { idx, ts, tot, score };
    }).filter((c) => c.score > 0).sort((a, b) => b.score - a.score);
  }, [d]);
  return (
    <div className="view-enter">
      <p className="mut">The tiles everyone is grinding, ranked by total work across all three teams. Tap a tile for the full picture.</p>
      {cards.length === 0 && <p className="mut">No grind data yet — nothing has been logged on any tile.</p>}
      <div className="chase-grid">
        {cards.map((c) => {
          const max = Math.max(...c.tot, 1);
          return (
            <button key={c.idx} className="chase-card" onClick={() => onTile(c.idx)}>
              <span className="chase-head"><TileIcon idx={c.idx} size={28} /><span>{TILES[c.idx].t}</span></span>
              {TEAMS.map((tm, ti) => (
                <span key={ti} className="chase-row"><span className="chase-bar"><span style={{ width: (c.tot[ti] / max) * 100 + '%', background: tm.color }} /></span><span className="mut small">{fmt(c.tot[ti])} {c.ts ? c.ts.u : ''}</span></span>
              ))}
              {c.ts && c.ts.top && c.ts.top[0] && <span className="mut small">Top: {c.ts.top[0][0]} ({fmt(c.ts.top[0][2])})</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import { TILES, TEAMS, DROP_GOALS } from './config.js';
import { asset, compact, fmt, fmtTime, placeLabel, standings, thumbFallback, thumbOf, tileProgress, whoGot } from './lib.js';
import { TeamBoardCard, TileIcon, ShotImg } from './components.jsx';
import { useMe } from './me.js';

/* ---------- Overview ---------- */
export function Overview({ d, doneSets, onTile, wom, flash }) {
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
      <div className="boards-col">
        {TEAMS.map((tm, ti) => (
          <TeamBoardCard key={ti} d={d} ti={ti} doneSet={doneSets[ti]} onTile={onTile} ehbTotal={ehbTotals ? ehbTotals[ti] : null} flashTiles={flash ? flash[ti] : null} place={placeLabel(0, st.find((x) => x.i === ti).s, st)} />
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
                <td>{c.img && <img className="shot-thumb" src={thumbOf(c.img)} data-full={asset(c.img)} onError={thumbFallback} alt="screenshot" loading="lazy" onClick={() => window.dispatchEvent(new CustomEvent('rw-shot', { detail: asset(c.img) }))} />}</td>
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
export function EhbView({ d, wom, womFailed, facs }) {
  const me = useMe();
  const [q, setQ] = useState('');
  const [bTeam, setBTeam] = useState(0);
  const [sortKey, setSortKey] = useState('ehb');
  const rows = useMemo(() => {
    if (!wom) return [];
    let r = wom.map((p) => ({ ...p, ehb: facs && p.ti != null ? p.ehb * facs[p.ti] : p.ehb, ehp: facs && p.ti != null ? p.ehp * facs[p.ti] : p.ehp, xp: facs && p.ti != null ? p.xp * facs[p.ti] : p.xp }));
    if (q) r = r.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
    return r.sort((a, b) => b[sortKey] - a[sortKey]);
  }, [wom, q, sortKey, facs]);
  const breakdown = useMemo(() => {
    if (!wom || !d) return null;
    const scale = (p, v) => (facs && p.ti != null ? v * facs[p.ti] : v);
    const ps = wom.filter((p) => p.ti === bTeam);
    const topEhb = ps.map((p) => ({ name: p.name, v: scale(p, p.ehb) })).filter((r) => r.v > 0).sort((a, b) => b.v - a.v).slice(0, 5);
    const topEhp = ps.map((p) => ({ name: p.name, v: scale(p, p.ehp) })).filter((r) => r.v > 0).sort((a, b) => b.v - a.v).slice(0, 5);
    const skillXp = SKILL7.map((m, si) => ({ name: SKILL7N[si], v: ps.reduce((a, p) => a + scale(p, p.metric(m)), 0) })).filter((r) => r.v > 0).sort((a, b) => b.v - a.v);
    const lookup = {};
    (d.PEOPLE || []).forEach((p) => { [p.n, p.r].filter(Boolean).forEach((c) => String(c).split(/[|/]/).forEach((part) => { const k = part.trim().toLowerCase().replace(/_/g, ' '); if (k) lookup[k] = p.tm; })); });
    const bossMap = {};
    Object.entries(d.BOSSKC || {}).forEach(([name, lst]) => {
      if (lookup[name.toLowerCase().replace(/_/g, ' ')] !== bTeam) return;
      (lst || []).forEach((x) => { if (x[2] != null && x[2] > 0) bossMap[x[0]] = (bossMap[x[0]] || 0) + x[2]; });
    });
    const topBoss = Object.entries(bossMap).map(([name, v]) => ({ name, v })).sort((a, b) => b.v - a.v).slice(0, 5);
    return { topEhb, topEhp, skillXp, topBoss };
  }, [wom, d, facs, bTeam]);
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
        <p className="mut small">EHB is bossing efficiency, from Wise Old Man. EHP here counts only the 7 bingo skills, worked out from XP at Wise Old Man's rates, so off-tile training does not count.</p>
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
      <section className="tcard skcard">
        <h2>Team breakdown</h2>
        <div className="tabs-row wrap">
          {TEAMS.map((t, ti) => <button key={ti} className={'tabbtn small' + (bTeam === ti ? ' on' : '')} style={{ '--tc': t.color }} onClick={() => setBTeam(ti)}>{ti === 2 ? '2B' : t.name}</button>)}
        </div>
        {breakdown && <div className="grid2">
          <div>
            <h4>EHB — top bossers</h4>
            {breakdown.topEhb.length === 0 && <p className="mut">No bossing yet.</p>}
            {breakdown.topEhb.map((r, i) => <div className="skrow" key={i}><span className="skname">{r.name}</span><span className="skval">{r.v.toFixed(1)} EHB</span></div>)}
            <h4>Top bosses</h4>
            {breakdown.topBoss.length === 0 && <p className="mut">No tracked kills yet.</p>}
            {breakdown.topBoss.map((r, i) => <div className="skrow" key={i}><span className="skname">{r.name}</span><span className="skval">{r.v.toFixed(1)} EHB</span></div>)}
            <p className="mut small">Boss split comes from kill tracking, so it runs lower than the team's official EHB.</p>
          </div>
          <div>
            <h4>EHP — top skillers</h4>
            {breakdown.topEhp.length === 0 && <p className="mut">No skilling yet.</p>}
            {breakdown.topEhp.map((r, i) => <div className="skrow" key={i}><span className="skname">{r.name}</span><span className="skval">{r.v.toFixed(1)} EHP</span></div>)}
            <h4>XP by skill (the 7 bingo skills)</h4>
            {breakdown.skillXp.length === 0 && <p className="mut">No XP yet.</p>}
            {breakdown.skillXp.map((r, i) => <div className="skrow" key={i}><span className="skname">{r.name}</span><span className="skval">{fmt(Math.round(r.v))} XP</span></div>)}
          </div>
        </div>}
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
const SKILL7 = ['slayer', 'sailing', 'crafting', 'fishing', 'runecrafting', 'firemaking', 'hunter'];
const SKILL7N = ['Slayer', 'Sailing', 'Crafting', 'Fishing', 'Runecrafting', 'Firemaking', 'Hunter'];
const SKILL7C = ['#e74c3c', '#3d9bd6', '#f0b429', '#2ec4b6', '#a678e0', '#f0762b', '#58b368'];
export function PvmView({ d, wom, facs }) {
  if (!wom) return <section className="tcard"><h2>PvM MVP</h2><p className="mut">Loading from Wise Old Man…</p></section>;
  const scale = (p, v) => (facs && p.ti != null ? v * facs[p.ti] : v);
  const pvm = wom.map((p) => ({ name: p.name, team: p.team, v: scale(p, p.ehb) })).filter((r) => r.v > 0).sort((a, b) => b.v - a.v).slice(0, 10);
  const tcol = (ti) => (TEAMS[ti] ? TEAMS[ti].color : undefined);
  const BOSSC = ['#e74c3c', '#3d9bd6', '#f0b429', '#2ec4b6', '#a678e0', '#f0762b', '#58b368', '#e56399', '#7fb069', '#4cc9f0', '#ffd166', '#b8b8ff'];
  const bossData = (() => {
    const bk = d.BOSSKC || {};
    const lookup = {};
    (d.PEOPLE || []).forEach((p) => { [p.n, p.r].filter(Boolean).forEach((c) => String(c).split(/[|/]/).forEach((part) => { const k = part.trim().toLowerCase().replace(/_/g, ' '); if (k) lookup[k] = p.tm; })); });
    return Object.entries(bk).map(([name, lst]) => {
      const es = (lst || []).filter((x) => x[2] != null && x[2] > 0).map((x) => ({ boss: x[0], kc: x[1], ehb: x[2] }));
      const ti = lookup[name.toLowerCase().replace(/_/g, ' ')];
      return { name, ti: ti != null ? ti : null, es, tot: es.reduce((a, x) => a + x.ehb, 0) };
    }).filter((r) => r.tot > 0);
  })();
  const bTop5 = [...bossData].sort((a, b) => b.tot - a.tot).slice(0, 5);
  const bMax = bTop5.length ? bTop5[0].tot : 1;
  const bossTotals = {};
  bossData.forEach((r) => r.es.forEach((x) => { bossTotals[x.boss] = (bossTotals[x.boss] || 0) + x.ehb; }));
  const topBosses = Object.keys(bossTotals).sort((a, b) => bossTotals[b] - bossTotals[a]).slice(0, 6);
  const bossCol = {};
  { const used = []; bTop5.forEach((r) => [...r.es].sort((a, b) => b.ehb - a.ehb).slice(0, 4).forEach((x) => { if (!used.includes(x.boss)) used.push(x.boss); })); used.forEach((b, i) => { bossCol[b] = BOSSC[i % BOSSC.length]; }); topBosses.forEach((b) => { if (!(b in bossCol)) bossCol[b] = BOSSC[Object.keys(bossCol).length % BOSSC.length]; }); }
  const bossTeam = topBosses.map((b) => TEAMS.map((t, ti) => bossData.filter((r) => r.ti === ti).reduce((a, r) => { const x = r.es.find((e) => e.boss === b); return a + (x ? x.ehb : 0); }, 0)));
  const bossChamps = topBosses.map((b) => { let best = null; bossData.forEach((r) => { const x = r.es.find((e) => e.boss === b); if (x && (!best || x.ehb > best.ehb)) best = { name: r.name, ti: r.ti, kc: x.kc, ehb: x.ehb }; }); return best; });
  const bname = (ti) => (ti === 2 ? '2B' : (TEAMS[ti] ? TEAMS[ti].name : ''));
  return (
    <div className="view-enter">
        <section className="tcard"><h2>⚔️ PvM MVP — by EHB</h2><Podium rows={pvm} unit="EHB" fmtFn={(v) => v.toFixed(2)} /></section>
      <section className="tcard skcard"><h2>📊 Where the EHB came from</h2>
        <p className="mut small">Top 5 bossers, each bar split by boss. Boss splits come from kill tracking, so a few totals run lower than the official EHB above.</p>
        {bTop5.map((r) => { const srt = [...r.es].sort((a, b) => b.ehb - a.ehb); const rest = srt.slice(4).reduce((a, x) => a + x.ehb, 0); return (
          <div className="skrow" key={r.name}>
            <span className="skname">{r.name} <span className="small" style={{ color: tcol(r.ti) }}>{r.ti != null ? bname(r.ti) : ''}</span></span>
            <span className="skstack">{srt.slice(0, 4).map((x, si) => <span key={si} style={{ width: (x.ehb / bMax * 100) + '%', background: bossCol[x.boss] }} title={x.boss + ' ' + x.ehb.toFixed(1) + ' EHB'} />)}{rest > 0 ? <span style={{ width: (rest / bMax * 100) + '%', background: '#5a6b8c' }} title={'Other ' + rest.toFixed(1) + ' EHB'} /> : null}</span>
            <span className="skval">{r.tot.toFixed(1)} EHB</span>
          </div> ); })}
        <p className="sklegend">{Object.keys(bossCol).map((b) => <span key={b}><i style={{ background: bossCol[b] }} />{b}</span>)}<span><i style={{ background: '#5a6b8c' }} />Other bosses</span></p>
      </section>
      <section className="tcard skcard"><h2>🏁 Team race per boss</h2>
        <p className="mut small">Team EHB at the 6 biggest bosses.</p>
        {topBosses.map((b, bi) => { const mx = Math.max(...bossTeam[bi], 1); return (
          <div className="skblock" key={b}>
            <div className="skskill"><i style={{ background: bossCol[b] }} />{b}</div>
            {TEAMS.map((t, ti) => (
              <div className="skteam" key={ti}><span className="sktname" style={{ color: t.color }}>{ti === 2 ? '2B' : t.name}</span><span className="skbar"><span style={{ width: (bossTeam[bi][ti] / mx * 100) + '%', background: t.color }} /></span><span className="sktval">{bossTeam[bi][ti].toFixed(1)} EHB</span></div>
            ))}
          </div> ); })}
      </section>
      <section className="tcard skcard"><h2>👑 Boss champions</h2>
        <p className="mut small">The #1 player at each of those bosses.</p>
        {bossChamps.map((r, bi) => (r ? (
          <div className="skchamp" key={bi}><i style={{ background: bossCol[topBosses[bi]] }} /><span className="skcboss">{topBosses[bi]}</span><span className="skcname">{r.name}</span><span className="small" style={{ color: tcol(r.ti) }}>{r.ti != null ? bname(r.ti) : ''}</span><span className="skcval">{fmt(r.kc)} KC · {r.ehb.toFixed(1)} EHB</span></div>
        ) : null))}
      </section>
    </div>
  );
}
export function SkillMvpView({ wom, facs }) {
  if (!wom) return <section className="tcard"><h2>Skilling MVP</h2><p className="mut">Loading from Wise Old Man…</p></section>;
  const scale = (p, v) => (facs && p.ti != null ? v * facs[p.ti] : v);
  const skill = wom.map((p) => ({ name: p.name, team: p.team, v: scale(p, SKILL7.reduce((a, m) => a + p.metric(m), 0)), ehp: scale(p, p.ehp) })).filter((r) => r.v > 0).sort((a, b) => b.v - a.v).slice(0, 10);
  const per = wom.map((p) => { const vals = SKILL7.map((m) => scale(p, p.metric(m))); return { name: p.name, team: p.team, ti: p.ti, vals, tot: vals.reduce((a, b) => a + b, 0) }; }).filter((r) => r.tot > 0);
  const top5 = [...per].sort((a, b) => b.tot - a.tot).slice(0, 5);
  const maxTop = top5.length ? top5[0].tot : 1;
  const teamTotals = SKILL7.map((m, si) => TEAMS.map((t, ti) => per.filter((r) => r.ti === ti).reduce((a, r) => a + r.vals[si], 0)));
  const champs = SKILL7.map((m, si) => [...per].sort((a, b) => b.vals[si] - a.vals[si])[0]);
  const tname = (r) => (r.ti === 2 ? '2B' : r.team);
  const tcol = (ti) => (TEAMS[ti] ? TEAMS[ti].color : undefined);
  return (
    <div className="view-enter">
        <section className="tcard"><h2>🌲 Skilling MVP — by XP gained</h2>
          <p className="mut small">Only XP in the 7 bingo skill tiles counts: Slayer, Sailing, Crafting, Fishing, Runecrafting, Firemaking, Hunter.</p>
          <ol className="podium">{skill.map((r, i) => <li key={i} className={i === 0 ? 'first' : ''}><span className="rank">{['🥇', '🥈', '🥉'][i] || (i + 1) + '.'}</span><span className="pname">{r.name}</span><span className="mut small">{r.team}</span><span className="pval">{fmt(r.v)} XP <span className="mut small">({r.ehp.toFixed(1)} EHP)</span></span></li>)}</ol>
        </section>
      <section className="tcard skcard"><h2>📊 Where the XP came from</h2>
        <p className="mut small">Top 5 skillers, each bar split by skill.</p>
        {top5.map((r) => (
          <div className="skrow" key={r.name}>
            <span className="skname">{r.name} <span className="small" style={{ color: tcol(r.ti) }}>{tname(r)}</span></span>
            <span className="skstack">{r.vals.map((v, si) => (v > 0 ? <span key={si} style={{ width: (v / maxTop * 100) + '%', background: SKILL7C[si] }} title={SKILL7N[si] + ' ' + fmt(Math.round(v))} /> : null))}</span>
            <span className="skval">{fmt(Math.round(r.tot))} XP</span>
          </div>
        ))}
        <p className="sklegend">{SKILL7N.map((n, si) => <span key={si}><i style={{ background: SKILL7C[si] }} />{n}</span>)}</p>
      </section>
      <section className="tcard skcard"><h2>🏁 Team race per skill</h2>
        <p className="mut small">Team totals in each of the 7 skills.</p>
        {SKILL7.map((m, si) => { const mx = Math.max(...teamTotals[si], 1); return (
          <div className="skblock" key={m}>
            <div className="skskill"><i style={{ background: SKILL7C[si] }} />{SKILL7N[si]}</div>
            {TEAMS.map((t, ti) => (
              <div className="skteam" key={ti}><span className="sktname" style={{ color: t.color }}>{ti === 2 ? '2B' : t.name}</span><span className="skbar"><span style={{ width: (teamTotals[si][ti] / mx * 100) + '%', background: t.color }} /></span><span className="sktval">{fmt(Math.round(teamTotals[si][ti]))}</span></div>
            ))}
          </div> ); })}
      </section>
      <section className="tcard skcard"><h2>👑 Skill champions</h2>
        <p className="mut small">The #1 player in each skill.</p>
        {champs.map((r, si) => (r ? (
          <div className="skchamp" key={si}><i style={{ background: SKILL7C[si] }} /><span className="skcskill">{SKILL7N[si]}</span><span className="skcname">{r.name}</span><span className="small" style={{ color: tcol(r.ti) }}>{tname(r)}</span><span className="skcval">{fmt(Math.round(r.vals[si]))} XP</span></div>
        ) : null))}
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
  const { cards, withData, kcTotal, topName } = useMemo(() => {
    const claims = (d.DROPS && d.DROPS.claims) || [];
    const entries = TILES.map((t, idx) => {
      const ts = d.TILESTATS && d.TILESTATS[idx];
      let tot = null, unit = 'KC', top = null;
      if (ts) { tot = ts.tot; unit = ts.u; top = ts.top; }
      else {
        const fb = [0, 0, 0];
        claims.forEach((cl) => { if (cl.tile === idx) { const ti = TEAMS.findIndex((tm) => tm.name === cl.team); if (ti >= 0) fb[ti]++; } });
        if (fb[0] || fb[1] || fb[2]) { tot = fb; unit = 'drops'; }
      }
      const total = tot ? tot.reduce((a, b) => a + b, 0) : 0;
      return { idx, tot, unit, top, total };
    }).sort((a, b) => b.total - a.total);
    return {
      cards: entries,
      withData: entries.filter((e) => e.total > 0).length,
      kcTotal: entries.reduce((a, e) => a + (e.unit === 'KC' ? e.total : 0), 0),
      topName: entries[0] && entries[0].total > 0 ? TILES[entries[0].idx].t : null,
    };
  }, [d]);
  const doneMark = (ti, idx) => !!(d.SHEET && d.SHEET.marks && d.SHEET.marks[ti] && d.SHEET.marks[ti].includes(idx));
  return (
    <div className="view-enter">
      <p className="mut">The tiles everyone is grinding, ranked by total work across all three teams. Tap a tile for the full picture.</p>
      <div className="kpi-row">
        <span className="kpi-chip">Tiles with work logged <b>{withData} / 49</b></span>
        <span className="kpi-chip">Boss KC tracked <b>{fmt(kcTotal)}</b></span>
        {topName && <span className="kpi-chip">Most chased <b>{topName}</b></span>}
      </div>
      {withData === 0 && <p className="mut">No grind data yet — nothing has been logged on any tile.</p>}
      <div className="chase-grid">
        {cards.map((c) => (
          <button key={c.idx} className={'chase-card' + (c.total ? '' : ' zero')} onClick={() => onTile(c.idx)}>
            <span className="chase-head"><TileIcon idx={c.idx} size={28} /><span>{TILES[c.idx].t}</span></span>
            <span className="tc-big">{fmt(c.total)} <span className="tc-unit">{c.unit} total</span></span>
            <span className="chase-bar">{c.tot && c.tot.map((v, ti) => v > 0 ? <i key={ti} style={{ width: (v / c.total * 100) + '%', background: TEAMS[ti].color }} /> : null)}</span>
            <span className="tc-teams">{TEAMS.map((tm, ti) => <span key={ti} style={{ color: tm.color }}>{doneMark(ti, c.idx) ? '✓ ' : ''}{fmt(c.tot ? c.tot[ti] : 0)}</span>)}</span>
            {c.top && c.top[0] && <span className="mut small">Top: {c.top[0][0]} ({fmt(c.top[0][2])} {c.unit})</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

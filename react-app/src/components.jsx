import React, { useEffect, useRef, useState } from 'react';
import { TILES, SHORT, TEAMS, WIKI, DROP_GOALS, tileDesc } from './config.js';
import { asset, fmt, fmtTime, teamStats, thumbFallback, thumbOf, tileProgress, whoGot } from './lib.js';
import { spawnAttack } from './weapons.js';

export function useCountUp(value, ms = 900) {
  const [v, setV] = useState(value);
  const prev = useRef(value);
  useEffect(() => {
    const from = prev.current, to = value; prev.current = value;
    if (from === to || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(to); return; }
    let raf; const t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / ms); setV(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return v;
}

export function TileIcon({ idx, size = 26 }) {
  const t = TILES[idx];
  const [err, setErr] = useState(false);
  // Every tile's icon comes from config's ICONS override (same as the live
  // tracker): wiki URLs pass through, local asset paths resolve to the live site.
  const src = asset(t.img);
  if (!src || err) return <span className="mono" style={{ width: size, height: size, fontSize: Math.max(11, size * 0.5) }}>{t.mono || t.t.slice(0, 2).toUpperCase()}</span>;
  return <img className="ticon" style={{ width: size, height: size }} src={src} alt="" loading="lazy" onError={() => setErr(true)} />;
}

export function Board({ doneSet, onTile, flashTiles }) {
  return (
    <div className="board" role="grid" aria-label="Bingo board">
      {TILES.map((t, i) => {
        const done = doneSet.has(i);
        return (
          <button key={i} type="button" role="gridcell" aria-label={`${t.t}${done ? ' — done' : ''}`}
            className={'cell' + (done ? ' done' : '') + (flashTiles && flashTiles.has(i) ? ' flash' : '')}
            onClick={(e) => { spawnAttack(e.currentTarget.parentElement, e.currentTarget); onTile(i); }}>
            <TileIcon idx={i} size={24} />
            <span className="cell-name">{SHORT[i] || t.t}</span>
            {done && <span className="cell-check" aria-hidden="true">✓</span>}

          </button>
        );
      })}
    </div>
  );
}

const LINES = (() => {
  const L = [];
  for (let r = 0; r < 7; r++) L.push({ name: 'Row ' + (r + 1), tiles: [0, 1, 2, 3, 4, 5, 6].map((c) => r * 7 + c) });
  for (let c = 0; c < 7; c++) L.push({ name: 'Column ' + (c + 1), tiles: [0, 1, 2, 3, 4, 5, 6].map((r) => r * 7 + c) });
  L.push({ name: 'Diagonal', tiles: [0, 8, 16, 24, 32, 40, 48] });
  L.push({ name: 'Diagonal', tiles: [6, 12, 18, 24, 30, 36, 42] });
  return L;
})();

export function TeamBoardCard({ d, ti, doneSet, onTile, ehbTotal, flashTiles, place }) {
  const tm = TEAMS[ti];
  const s = teamStats(doneSet);
  const pts = useCountUp(s.pts);
  const near = LINES.map((L) => ({ name: L.name, missing: L.tiles.filter((t) => !doneSet.has(t)) }))
    .filter((L) => L.missing.length >= 1 && L.missing.length <= 2)
    .sort((a, b) => a.missing.length - b.missing.length);
  return (
    <section className="tcard" style={{ '--tc': tm.color }}>
      <header className="tcard-head">
        {place && <span className="place-badge" style={{ borderColor: tm.color, color: tm.color }}>{place}</span>}
        <img className="tcard-img" src={asset(tm.img)} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        <div>
          <h3 style={{ color: tm.color }}>{tm.name}</h3>
          <div className="tcard-sub">{s.tiles} tiles · {s.lines} lines · {s.pct}% of the board · ⏭️ {3 - (d.SHEET.skips[ti] || 0)} skips left</div>
        </div>
        <div className="tcard-pts"><span className="big">{pts}</span><span className="mut"> pts</span>
          {ehbTotal != null && <div className="ehb-line">{ehbTotal.toFixed(1)} EHB</div>}
        </div>
      </header>
      {near.length > 0 && <div className="linewatch">🎯 Close to a line: {near.slice(0, 3).map((L) => `${L.name} (${L.missing.length} away)`).join(' · ')}</div>}
      <Board doneSet={doneSet} onTile={onTile} flashTiles={flashTiles} />
    </section>
  );
}

export function useScrollLock(active = true) {
  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [active]);
}

export function TileModal({ d, idx, doneSets, cutoff, facs, onClose, onPlayer }) {
  useScrollLock(idx != null);
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  if (idx == null) return null;
  const t = TILES[idx];
  const who = whoGot(d, idx, cutoff);
  const ts = d.TILESTATS && d.TILESTATS[idx];
  const kcOf = {};
  if (ts && ts.top) ts.top.forEach((g) => { kcOf[g[0]] = g[2]; });
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={t.t} onClick={(e) => e.stopPropagation()}>
        <div className="m-head">
          <TileIcon idx={idx} size={34} />
          <h2>{t.t}</h2>
          <span className="m-pts">{t.p} pts</span>
          <button className="x" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {tileDesc(idx) && <p className="tile-desc">{tileDesc(idx)}</p>}
        {WIKI[idx] && <a className="wiki-btn" href={"https://oldschool.runescape.wiki/w/" + WIKI[idx]} target="_blank" rel="noopener">📖 Open the wiki page</a>}
        {TEAMS.map((tm, ti) => {
          const done = doneSets[ti].has(idx);
          const pr = tileProgress(d, ti, idx, cutoff, facs ? facs[ti] : null);
          const pct = pr.goal ? Math.min(100, (pr.v / pr.goal) * 100) : (done ? 100 : 0);
          return (
            <div key={ti} className="m-row">
              <span className="m-team" style={{ color: tm.color }}>{tm.name}</span>
              <span className={'m-state' + (done ? ' done' : '')}>{done ? '✓ Done' : pr.label}</span>
              <span className="pbar"><span style={{ width: pct + '%', background: done ? '#e6cc80' : tm.color }} /></span>
            </div>
          );
        })}
        <h4 className="m-sub">Who got what</h4>
        {who.length === 0 && <p className="mut">Nothing logged yet.</p>}
        <ul className="who-list">
          {who.map((r, i) => (
            <li key={i}>
              {r.ic && <img className="item-ico" src={asset(r.ic)} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
              <button className="linklike" onClick={() => onPlayer && onPlayer(r.name)} style={{ color: TEAMS[r.ti] ? TEAMS[r.ti].color : undefined }}>{r.name}</button>
              <span> — {r.item}{r.n > 1 ? ' ×' + r.n : ''}</span>
              {r.t ? <span className="mut"> · {fmtTime(r.t, true)}</span> : null}
              {kcOf[r.name] != null && ts ? <span className="mut"> · {fmt(kcOf[r.name])} {ts.u}</span> : null}
              {r.img && <img className="shot-thumb" src={thumbOf(r.img)} data-full={asset(r.img)} onError={thumbFallback} alt="screenshot" loading="lazy" onClick={() => window.dispatchEvent(new CustomEvent('rw-shot', { detail: asset(r.img) }))} />}
            </li>
          ))}
        </ul>
        {ts && ts.top && ts.top.length > 0 && (
          <>
            <h4 className="m-sub">Top grinders</h4>
            <ul className="who-list">
              {ts.top.map((g, i) => {
                const p = (d.PEOPLE || []).find((x) => x.n === g[0]);
                return (
                  <li key={i}>
                    {p && p.av && <img className="item-ico" src={asset(p.av)} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                    <button className="linklike" onClick={() => onPlayer && onPlayer(g[0])} style={{ color: TEAMS[g[1]] ? TEAMS[g[1]].color : undefined }}>{g[0]}</button>
                    <span> — {fmt(g[2])} {ts.u}</span>
                  </li>
                );
              })}
            </ul>
            <p className="mut small">Source: {ts.u === 'drops' ? 'clan drop logs (no Wise Old Man metric for this tile)' : 'Wise Old Man, gains since the bingo started'}</p>
          </>
        )}
      </div>
    </div>
  );
}

export function Lightbox() {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    const h = (e) => setSrc(e.detail);
    window.addEventListener('rw-shot', h);
    return () => window.removeEventListener('rw-shot', h);
  }, []);
  useEffect(() => {
    if (!src) return;
    const h = (e) => { if (e.key === 'Escape') setSrc(null); };
    window.addEventListener('keydown', h);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = prev; };
  }, [src]);
  if (!src) return null;
  return (
    <div className="lightbox" onClick={() => setSrc(null)}>
      <img src={src} alt="Drop screenshot" />
      <div className="lb-bar" onClick={(e) => e.stopPropagation()}>
        <a href={src} target="_blank" rel="noopener">Open full size</a>
        <button onClick={() => setSrc(null)}>Close</button>
      </div>
    </div>
  );
}

export function ShotImg({ s, cls = 'shot-thumb' }) {
  if (!s.img) return null;
  return <img className={cls} src={thumbOf(s.img)} data-full={asset(s.img)} onError={thumbFallback} alt="screenshot" loading="lazy" onClick={() => window.dispatchEvent(new CustomEvent('rw-shot', { detail: asset(s.img) }))} />;
}

export function ErrorBoundary({ children, label }) {
  const [err, setErr] = useState(null);
  if (err) return <div className="tcard"><h2>{label || 'This section'}</h2><p className="mut">Something broke in this section — the rest of the tracker still works. <button onClick={() => setErr(null)}>Retry</button></p></div>;
  return <BoundaryInner onErr={setErr}>{children}</BoundaryInner>;
}
class BoundaryInner extends React.Component {
  componentDidCatch(e) { this.props.onErr(e); }
  render() { return this.props.children; }
}

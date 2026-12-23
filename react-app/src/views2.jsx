import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { TILES, TEAMS, MAP_POS, DROP_GOALS } from './config.js';
import { asset, compact, fmt, fmtDay, fmtTime, pointsFor, thumbFallback, thumbOf, tileProgress } from './lib.js';
import { TileIcon, ShotImg } from './components.jsx';
import { useMe } from './me.js';
import { SEA_LEGS } from './sealegs.js';

/* ---------- Progress: momentum + timeline feed + heat map ---------- */
export function ProgressView({ d, onTile }) {
  const steps = useMemo(() => {
    const sets = TEAMS.map(() => new Set());
    const series = TEAMS.map(() => [{ t: d.timeline.length ? Math.min(...d.timeline.map((e) => e.t)) : 0, pts: 0 }]);
    const sorted = d.timeline.slice().sort((a, b) => a.t - b.t);
    sorted.forEach((e) => {
      sets[e.team].add(e.tile);
      series[e.team].push({ t: e.t, pts: pointsFor(sets[e.team]), tile: e.tile });
    });
    return series;
  }, [d]);
  const heat = d.HEAT || { days: [], players: [] };
  const [heatTeam, setHeatTeam] = useState(null);
  const heatMax = useMemo(() => Math.max(1, ...heat.players.flatMap((p) => p.g)), [heat]);
  const tMin = steps[0] && steps[0][0] ? steps[0][0].t : 0;
  const tMax = Math.max(...steps.flatMap((s) => s.map((x) => x.t)), tMin + 1);
  const pMax = Math.max(10, ...steps.flatMap((s) => s.map((x) => x.pts)));
  const W = 860, H = 260, PL = 34, PB = 22;
  const X = (t) => PL + ((t - tMin) / (tMax - tMin)) * (W - PL - 8);
  const Y = (v) => 8 + (1 - v / pMax) * (H - PB - 8);
  const pathFor = (s) => s.map((p, i) => (i === 0 ? 'M' : 'L') + X(p.t).toFixed(1) + ',' + Y(p.pts).toFixed(1)).join(' ');
  return (
    <div className="view-enter">
      <section className="tcard">
        <h2>📈 Momentum — points over the week</h2>
        <svg className="mom" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Momentum chart">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => <g key={f}><line x1={PL} x2={W - 8} y1={Y(pMax * f)} y2={Y(pMax * f)} className="grid" /><text x={4} y={Y(pMax * f) + 4} className="axl">{Math.round(pMax * f)}</text></g>)}
          {steps.map((s, ti) => <path key={ti} d={pathFor(s)} fill="none" stroke={TEAMS[ti].color} strokeWidth="2.5" />)}
          {steps.map((s, ti) => s.slice(1).map((p, i) => <circle key={ti + '-' + i} cx={X(p.t)} cy={Y(p.pts)} r="5" fill={TEAMS[ti].color} className="mom-hit" onClick={() => onTile(p.tile)}><title>{TEAMS[ti].name} — {TILES[p.tile].t}: {p.pts} pts, {fmtTime(p.t, true)}</title></circle>))}
          {steps.map((s, ti) => s.slice(1).map((p, i) => <circle key={'hit-' + ti + '-' + i} cx={X(p.t)} cy={Y(p.pts)} r="13" fill="transparent" className="mom-hit" onClick={() => onTile(p.tile)}><title>{TEAMS[ti].name} — {TILES[p.tile].t}: {p.pts} pts, {fmtTime(p.t, true)}</title></circle>))}
        </svg>
        <div className="legend">{TEAMS.map((tm, ti) => <span key={ti}><i className="dot" style={{ background: tm.color }} />{tm.name}</span>)}</div>
      </section>
      <section className="tcard">
        <h2>🕘 Timeline</h2>
        <ul className="strip-list">
          {d.timeline.slice().sort((a, b) => b.t - a.t).map((e, i) => (
            <li key={i}><span className="mut">{fmtTime(e.t, true)}</span> <button className="linklike" style={{ color: TEAMS[e.team].color }} onClick={() => onTile(e.tile)}>{TEAMS[e.team].name} — {TILES[e.tile].t}</button></li>
          ))}
        </ul>
      </section>
      <section className="tcard">
        <h2>🔥 Who's Grinding — XP per day</h2>
        <div className="tabs-row">
          <button className={'tabbtn' + (heatTeam === null ? ' on' : '')} onClick={() => setHeatTeam(null)}>All teams</button>
          {TEAMS.map((tm, ti) => <button key={ti} className={'tabbtn' + (heatTeam === ti ? ' on' : '')} style={{ '--tc': tm.color }} onClick={() => setHeatTeam(ti)}>{tm.name}</button>)}
        </div>
        <div className="heat-wrap">
          <table className="heat">
            <thead><tr><th>Player</th>{heat.days.map((dy) => <th key={dy}>{dy}</th>)}</tr></thead>
            <tbody>
              {heat.players.filter((p) => heatTeam === null || p.tm === heatTeam).map((p, i) => (
                <tr key={i}><td style={{ color: TEAMS[p.tm].color }}>{p.n}</td>{p.g.map((v, di) => <td key={di} style={{ background: v ? `rgba(230,204,128,${0.12 + 0.85 * (v / heatMax)})` : undefined, color: v / heatMax > 0.55 ? '#14100d' : undefined }}>{v ? compact(v) : '·'}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* ---------- Map ---------- */
const REST = [3222, 3218]; // Lumbridge resting spot, as in the HTML build
const latLng = (x, y) => [12800 - y, x];
function slotPx(k) {
  const rings = [[38, 8], [62, 12], [88, 16], [116, 20]];
  let n = k;
  for (const [r, cnt] of rings) {
    if (n < cnt) { const a = (n / cnt) * Math.PI * 2 - Math.PI / 2; return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)]; }
    n -= cnt;
  }
  const a = ((n % 24) / 24) * Math.PI * 2;
  return [Math.round(Math.cos(a) * 145), Math.round(Math.sin(a) * 145)];
}
/* Alive map: every boss tile carries its real boss sprite (public/
   mapboss/, remapped to true board tiles), shown when zoomed in.
   People standing on a tile act on it: fight = whip swings + the boss
   flinches with hitsplats; tool = the right tool swings; work = a
   busy bob. Tile 16 (Zenyte) and 22 (Moons) have no sprite: the
   dragonstone sits on 20 where it belongs, and no Moons sprite was
   fetched, so 22 fights a boss you can't see rather than a wrong one. */
const PUB = (p) => import.meta.env.BASE_URL + p;
const CITIES = [['lumbridge', 3222, 3218], ['varrock', 3210, 3422], ['falador', 2964, 3378], ['al-kharid', 3293, 3163], ['draynor', 3092, 3243], ['port-sarim', 3030, 3216], ['catherby', 2820, 3435], ['seers', 2705, 3395], ['ardougne', 2662, 3307], ['yanille', 2606, 3093], ['canifis', 3496, 3488], ['gnome-stronghold', 2435, 3410]];
const BOSS_TILES = [0, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48];
const BOSS_SET = new Set(BOSS_TILES);
const FIGHT_IMG = 'cursor-abyssal-whip.png';
const TILE_ACT = {
  0: 'fight', 7: 'fight', 8: 'fight', 9: 'fight', 14: 'fight', 15: 'fight', 21: 'fight', 22: 'fight', 23: 'fight', 24: 'fight', 25: 'fight', 26: 'fight', 28: 'fight', 29: 'fight', 30: 'fight', 31: 'fight', 33: 'fight', 34: 'fight', 35: 'fight', 36: 'fight', 37: 'fight', 38: 'fight', 39: 'fight', 40: 'fight', 41: 'fight', 42: 'fight', 43: 'fight', 44: 'fight', 45: 'fight', 46: 'fight', 47: 'fight', 48: 'fight',
  10: 'tool-pickaxe', 16: 'fight', 12: 'tool-harpoon', 3: 'tool-rod', 11: 'tool-rod', 6: 'tool-net', 17: 'tool-net', 2: 'tool-chisel', 20: 'tool-chisel',
  1: 'work', 4: 'tool-lantern', 5: 'work', 13: 'work', 18: 'work', 19: 'work', 27: 'work', 32: 'tool-lantern',
};

export function MapView({ d, onTile, cutoff, onPerson }) {
  const ref = useRef(null);
  const mapRef = useRef(null);
  const peopleRef = useRef(null);
  const stackRef = useRef(null);
  const trailRef = useRef(null);
  const beamRef = useRef(null);
  const bossRef = useRef(null);
  const cityRef = useRef(null);
  const bossMk = useRef({});
  const [follow, setFollow] = useState(null);
  const [spectate, setSpectate] = useState(false);
  const me = useMe();
  const [tick, setTick] = useState(0);
  const [bubbleStart, setBubbleStart] = useState(0);
  const [zoom, setZoom] = useState(0);
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState(null);
  const [cheers, setCheers] = useState({});
  const seenLvl = useRef(null);

  // person's tile: live spot, or (during replay) the tile of their latest
  // screenshot/claim at or before the cutoff — drops move tokens, like the HTML.
  const personTile = (p) => {
    if (cutoff == null) return p.t;
    let best = null;
    d.shots.forEach((s) => { if (s.p === p.n && s.t <= cutoff && s.tile != null && (!best || s.t > best.t)) best = s; });
    return best ? best.tile : p.t;
  };

  useEffect(() => {
    if (mapRef.current || !ref.current) return;
    const WikiCRS = L.extend({}, L.CRS.Simple, {
      transformation: L.transformation(1, 0, 1, 0), infinite: false,
      projection: L.extend({}, L.Projection.LonLat, { bounds: L.bounds([0, 0], [12800, 12800]) }),
    });
    const map = L.map(ref.current, { crs: WikiCRS, minZoom: -2, maxZoom: 5, zoomSnap: 0.25, maxBounds: [[0, 0], [12800, 12800]], maxBoundsViscosity: 0.5 });
    L.imageOverlay(PUB('map-dim.jpg'), [[8640, 1024], [10688, 3968]], { attribution: 'Map © OSRS Wiki contributors' }).addTo(map);
    map.setView([9664, 2496], -1);
    TILES.forEach((t, i) => {
      const p = MAP_POS[i]; if (!p) return;
      const icon = L.divIcon({ className: 'map-node', iconSize: [34, 42], iconAnchor: [17, 42], html: `<div class="node-pin"><div class="node-pin-body">${t.img ? `<img src="${asset(t.img)}" alt="">` : ''}</div></div>` });
      const mk = L.marker(latLng(p[0], p[1]), { icon, title: t.t }).addTo(map);
      mk.on('click', () => onTile(i));
    });
    bossRef.current = L.layerGroup();
    bossMk.current = {};
    BOSS_TILES.forEach((i) => {
      const p = MAP_POS[i]; if (!p) return;
      const inner = i === 22
        ? `<span class="moons"><img class="m1" src="${PUB('mapboss/boss-22a.png')}" alt=""><img class="m2" src="${PUB('mapboss/boss-22b.png')}" alt=""><img class="m3" src="${PUB('mapboss/boss-22c.png')}" alt=""></span>`
        : `<img src="${PUB('mapboss/boss-' + i + '.png')}" alt="">`;
      const icon = L.divIcon({ className: 'map-boss-wrap', iconSize: [64, 64], iconAnchor: [32, 32], html: `<div class="map-boss"><div class="boss-in">${inner}<img class="boss-splat s1" src="${PUB('splat-dmg.png')}" alt=""><img class="boss-splat s2" src="${PUB('splat-max.png')}" alt=""></div></div>` });
      const mk = L.marker(latLng(p[0], p[1]), { icon, interactive: false, zIndexOffset: 500 });
      bossMk.current[i] = mk;
      mk.addTo(bossRef.current);
    });
    cityRef.current = L.layerGroup();
    CITIES.forEach(([slug, cx, cy]) => {
      const icon = L.divIcon({ className: 'map-city-wrap', iconSize: [110, 80], iconAnchor: [55, 74], html: `<div class="map-city"><img src="${PUB('cities/' + slug + '.png')}" alt=""></div>` });
      L.marker(latLng(cx, cy), { icon, interactive: false, zIndexOffset: 250 }).addTo(cityRef.current);
    });
    beamRef.current = L.layerGroup().addTo(map);
    trailRef.current = L.layerGroup().addTo(map);
    peopleRef.current = L.layerGroup().addTo(map);
    stackRef.current = L.layerGroup().addTo(map);
    map.on('zoomend', () => {
      setZoom(map.getZoom());
      if (bossRef.current) {
        if (map.getZoom() >= 0.25 && !map.hasLayer(bossRef.current)) bossRef.current.addTo(map);
        if (map.getZoom() < 0.25 && map.hasLayer(bossRef.current)) map.removeLayer(bossRef.current);
      }
      if (cityRef.current) {
        if (map.getZoom() >= -0.5 && !map.hasLayer(cityRef.current)) cityRef.current.addTo(map);
        if (map.getZoom() < -0.5 && map.hasLayer(cityRef.current)) map.removeLayer(cityRef.current);
      }
    });
    setZoom(map.getZoom());
    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // day tours: everyone with a route travels it stop by stop, staggered
  // by person, resting at their current tile for 2 beats between loops;
  // one beat every 4s and the markers glide (CSS transition), so the map
  // is always travelling. Bubbles cycle 4.5s.
  useEffect(() => { const id = setInterval(() => setTick((t) => t + 1), 4000); return () => clearInterval(id); }, []);
  useEffect(() => { const id = setInterval(() => setBubbleStart((b) => b + 5), 4500); return () => clearInterval(id); }, []);

  useEffect(() => {
    const map = mapRef.current, layer = peopleRef.current, stacks = stackRef.current;
    if (!map || !layer) return;
    if (stacks) stacks.clearLayers();
    const byTile = {};
    const placed = d.PEOPLE.map((p, i) => {
      let tile = personTile(p);
      if (cutoff == null && p.rt && p.rt.length >= 2) {
        // Stretched day: one new stop every 12 beats (48s), phases spread
        // by person, 2 rest beats at the current tile before looping. A
        // full route plays out over several minutes, not seconds.
        const step = Math.floor((tick + i * 3) / 12);
        const idx = step % (p.rt.length + 2);
        if (idx < p.rt.length) tile = p.rt[idx];
      }
      const key = tile == null ? -1 : tile;
      const k = byTile[key] || 0; byTile[key] = k + 1;
      return { p, i, tile, k };
    });
    // A speech bubble talks about the drop that put the person on their
    // home tile, so it only shows while they are actually standing there
    // — never mid-tour somewhere else.
    const curTile = {}; placed.forEach((x) => { curTile[x.i] = x.tile; });
    const bubblePeople = d.PEOPLE.map((p, i) => ({ p, i })).filter(({ p, i }) => p.b && curTile[i] === personTile(p));
    const showBubble = new Set();
    if (bubblePeople.length) for (let k = 0; k < Math.min(5, bubblePeople.length); k++) showBubble.add(bubblePeople[(bubbleStart + k) % bubblePeople.length].i);
    const stacked = zoom < 0;
    const counts = {}; placed.forEach((x) => { counts[x.tile] = (counts[x.tile] || 0) + 1; });
    // Persistent markers: a person's marker is created once and then
    // glides with setLatLng (the .pfp-wrap CSS transition does the
    // walking); the icon is only rebuilt when its bubble/focus changes.
    // A short hop walks (bobbing); a long jump teleports (no glide, a
    // sparkle-in). Tile changes leave a fading dotted trail behind.
    const trails = trailRef.current;
    if (cutoff != null && trails) trails.clearLayers();
    const mks = layer._mk || (layer._mk = new Map());
    const seen = new Set();
    const movers = [];
    if (bossMk.current) {
      const occ = new Set(placed.filter((x) => BOSS_SET.has(x.tile)).map((x) => x.tile));
      Object.entries(bossMk.current).forEach(([ti, mk]) => {
        const el = mk.getElement();
        if (el) { const b = el.querySelector('.map-boss'); if (b) b.classList.toggle('fighting', occ.has(+ti)); }
      });
    }
    placed.forEach(({ p, i, tile, k }) => {
      if (stacked && counts[tile] >= 4 && k >= 3) return;
      seen.add(i);
      const base = tile >= 0 && MAP_POS[tile] ? MAP_POS[tile] : REST;
      const off = slotPx(k);
      const pt = map.project(latLng(base[0], base[1]), map.getZoom());
      const ll = map.unproject([pt.x + off[0], pt.y + off[1]], map.getZoom());
      const cheer = cheers[i] && cheers[i].until > Date.now() ? cheers[i] : null;
      const act = TILE_ACT[tile] || '';
      const actImg = act === 'fight' ? FIGHT_IMG : act.startsWith('tool-') ? 'mapboss/' + act + '.png' : '';
      const actHtml = actImg ? `<span class="pfp-act act-${act === 'fight' ? 'fight' : 'tool'}"><img src="${PUB(actImg)}" alt=""></span>` : '';
      const iconKey = (showBubble.has(i) ? 'b' : '') + '|' + (focus === i ? 'f' : '') + '|' + (p.n === me ? 'me' : '') + '|' + (cheer ? 'lvl' + cheer.skill : '') + '|' + p.av + '|' + p.tm + '|' + act;
      const makeIcon = () => L.divIcon({
        className: 'pfp-wrap' + (focus === i ? ' focus' : '') + (p.n === me ? ' me' : '') + (cheer ? ' lvl' : '') + (act === 'fight' ? ' fighting' : act ? ' working' : ''), iconSize: [40, 40], iconAnchor: [20, 20],
        html: `<div class="pfp" style="border-color:${TEAMS[p.tm].color}"><img src="${p.av}" alt="">${actHtml}${cheer ? `<span class="pfp-bubble show lvl">🎆 Advanced a ${cheer.skill} level!</span>` : showBubble.has(i) && p.b ? `<span class="pfp-bubble show">${p.b}</span>` : ''}</div>`,
      });
      const boatIcon = L.divIcon({ className: 'boat-wrap', iconSize: [34, 34], iconAnchor: [17, 17], html: '<div class="boat">⛵</div>' });
      const rec = mks.get(i);
      if (!rec) {
        const mk = L.marker(ll, { icon: makeIcon(), title: p.n, zIndexOffset: 1000 });
        mk.on('click', () => onPerson && onPerson(p.n));
        mk.addTo(layer);
        mks.set(i, { mk, iconKey, tile, pts: [] });
      } else {
        const moved = rec.tile !== tile;
        if (moved && cutoff == null) {
          const a = map.project(rec.mk.getLatLng(), map.getZoom());
          const b = map.project(ll, map.getZoom());
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          const el = rec.mk.getElement();
          const isSea = rec.tile >= 0 && tile >= 0 && SEA_LEGS.has(Math.min(rec.tile, tile) + '-' + Math.max(rec.tile, tile));
          if (el && dist > 520 && !isSea) {
            el.style.transition = 'none';
            rec.mk.setLatLng(ll);
            void el.offsetWidth;
            el.style.transition = '';
            el.classList.remove('tp-in'); void el.offsetWidth; el.classList.add('tp-in');
            setTimeout(() => el.classList.remove('tp-in'), 800);
          } else {
            // Glide speed is distance-based (~42 px/s): a hop across the
            // map takes its time instead of the old flat 3.4s for any
            // distance, which read as teleport-fast.
            const dur = Math.min(22000, Math.max(3400, dist * 24));
            if (el) {
              el.style.transitionDuration = dur + 'ms';
              if (rec.durT) clearTimeout(rec.durT);
              rec.durT = setTimeout(() => { el.style.transitionDuration = ''; }, dur + 200);
            }
            rec.mk.setLatLng(ll);
            if (isSea) { rec.boatUntil = Date.now() + dur; rec.mk.setIcon(boatIcon); }
            else if (el) { el.classList.add('walking'); setTimeout(() => el.classList.remove('walking'), dur); }
          }
          movers.push(ll);
          rec.tile = tile;
          if (trails) {
            const now = Date.now();
            rec.pts = rec.pts.filter((q) => now - q.at < 150000).slice(-7);
            rec.pts.push({ ll, at: now });
            if (rec.trail) { trails.removeLayer(rec.trail); rec.trail = null; }
            if (rec.pts.length >= 2) {
              rec.trail = L.polyline(rec.pts.map((q) => q.ll), { color: TEAMS[p.tm].color, weight: 2, opacity: 0.4, dashArray: '2 7', lineCap: 'round' }).addTo(trails);
            }
          }
        } else {
          rec.mk.setLatLng(ll);
        }
        if (rec.boatUntil && Date.now() < rec.boatUntil) {
          rec.iconKey = iconKey; // still sailing; the face returns on landfall
        } else if (rec.boatUntil) {
          rec.boatUntil = 0;
          rec.mk.setIcon(makeIcon());
          rec.iconKey = iconKey;
        } else if (rec.iconKey !== iconKey) { rec.mk.setIcon(makeIcon()); rec.iconKey = iconKey; }
      }
    });
    for (const [i, rec] of mks) if (!seen.has(i)) { layer.removeLayer(rec.mk); if (rec.trail && trails) trails.removeLayer(rec.trail); mks.delete(i); }
    if (stacks) movers.forEach((ll) => {
      L.marker(ll, { icon: L.divIcon({ className: 'dest-x', iconSize: [22, 22], iconAnchor: [11, 11], html: '<span>✕</span>' }), interactive: false }).addTo(stacks);
    });
    if (stacks && stacked) {
      Object.keys(counts).forEach((tk) => {
        if (counts[tk] < 4 || +tk < 0 || !MAP_POS[tk]) return;
        const base = MAP_POS[tk];
        const off = slotPx(3);
        const pt = map.project(latLng(base[0], base[1]), map.getZoom());
        const ll = map.unproject([pt.x + off[0], pt.y + off[1]], map.getZoom());
        L.marker(ll, { icon: L.divIcon({ className: 'stack-chip', iconSize: [26, 26], iconAnchor: [13, 13], html: `<div class="chip-n">+${counts[tk] - 3}</div>` }), zIndexOffset: 900 }).addTo(stacks);
      });
    }
    const rest = d.PEOPLE.filter((p) => p.t === -1);
    if (rest.length && !stacked && stacks) {
      const pt = map.project(latLng(REST[0], REST[1]), map.getZoom());
      const ll = map.unproject([pt.x + 60, pt.y], map.getZoom());
      L.marker(ll, { icon: L.divIcon({ className: 'stack-chip', iconSize: [30, 30], iconAnchor: [15, 15], html: `<div class="chip-n" title="${rest.map((p) => p.n).join(', ')}">💤 ${rest.length}</div>` }), zIndexOffset: 900 }).addTo(stacks);
    }
    if (follow != null) {
      const rec = mks.get(follow);
      if (rec) map.panTo(rec.mk.getLatLng(), { animate: true, duration: 1.2 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, tick, bubbleStart, zoom, cutoff, focus, follow, me, cheers]);

  // loot beams: a beam rises on a tile's pin for ~25 min after a drop
  useEffect(() => {
    const beams = beamRef.current; if (!beams) return;
    beams.clearLayers();
    if (cutoff != null) return;
    const fresh = {};
    d.shots.forEach((s) => { if (s.tile != null && s.team != null && Date.now() - s.t < 25 * 60000 && (!fresh[s.tile] || s.t > fresh[s.tile].t)) fresh[s.tile] = s; });
    Object.values(fresh).forEach((s) => {
      const p = MAP_POS[s.tile]; if (!p) return;
      L.marker(latLng(p[0], p[1]), { icon: L.divIcon({ className: 'beam-wrap', iconSize: [12, 96], iconAnchor: [6, 96], html: `<div class="beam" style="--bc:${TEAMS[s.team].color}"></div>` }), interactive: false }).addTo(beams);
    });
  }, [d, cutoff]);

  // level-up fireworks: new LEVELUPS entries (baked by the sync from
  // Wise Old Man XP crossings) get a gold bubble + pulse on the token,
  // plus a toast. First load seeds the seen set so history stays quiet.
  useEffect(() => {
    const entries = d.LEVELUPS || [];
    if (seenLvl.current === null) {
      seenLvl.current = new Set(entries.filter((e) => Date.now() - e.t > 10 * 60000).map((e) => e.p + '|' + e.skill + '|' + e.lvl));
    }
    entries.forEach((e) => {
      const key = e.p + '|' + e.skill + '|' + e.lvl;
      if (seenLvl.current.has(key)) return;
      seenLvl.current.add(key);
      if (Date.now() - e.t > 30 * 60000 || cutoff != null) return;
      const i = d.PEOPLE.findIndex((p) => p.n === e.p || p.r === e.p || (p.n || '').toLowerCase() === (e.p || '').toLowerCase());
      if (i < 0) return;
      const skillName = (e.skill || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      setCheers((c) => ({ ...c, [i]: { skill: skillName, lvl: e.lvl, until: Date.now() + 9000 } }));
      setTimeout(() => setCheers((c) => { const n = { ...c }; delete n[i]; return n; }), 9500);
      window.dispatchEvent(new CustomEvent('rw-toast', { detail: { title: `🎆 ${e.p} levelled up!`, sub: `${skillName} ${e.lvl}` } }));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d]);

  // spectate: hop to a random active player every 30s
  useEffect(() => {
    if (!spectate) return;
    const hop = () => {
      const act = d.PEOPLE.map((p, i) => ({ p, i })).filter(({ p }) => (p.rt && p.rt.length >= 2) || p.t >= 0);
      if (act.length) { const pick = act[Math.floor(Math.random() * act.length)]; setFollow(pick.i); setFocus(pick.i); }
    };
    hop();
    const id = setInterval(hop, 30000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spectate]);

  const hits = q ? d.PEOPLE.map((p, i) => ({ p, i })).filter(({ p }) => p.n.toLowerCase().includes(q.toLowerCase()) || (p.r || '').toLowerCase().includes(q.toLowerCase())).slice(0, 8) : [];
  const goPerson = (i) => {
    const p = d.PEOPLE[i]; setFocus(i); setQ('');
    const map = mapRef.current; if (!map) return;
    const tile = personTile(p);
    const base = tile >= 0 && MAP_POS[tile] ? MAP_POS[tile] : REST;
    map.flyTo(latLng(base[0], base[1]), Math.max(map.getZoom(), 1), { duration: 1.2 });
  };
  const fp = focus != null ? d.PEOPLE[focus] : null;
  const fShots = fp ? d.shots.filter((s) => s.p === fp.n).slice().sort((a, b) => a.t - b.t) : [];
  return (
    <div className="view-enter">
      <section className="tcard">
        <h2>🗺️ The map — where everyone is</h2>
        <div className="map-tools">
          <div className="map-search">
            <input placeholder="Find a player…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a player on the map" />
            {hits.length > 0 && <div className="map-drop">{hits.map(({ p, i }) => <button key={i} onClick={() => goPerson(i)}><img src={p.av} alt="" />{p.n}<span className="mut">{p.r}</span></button>)}</div>}
          </div>
          <span className="legend">{TEAMS.map((tm, ti) => <span key={ti}><img className="cc-ico" src={asset(['assets/cc-buying.png', 'assets/cc-unpossible.png', 'assets/cc-2b.png'][ti])} alt="" />{tm.name}</span>)}</span>
          <button className={'btn' + (spectate ? ' on' : '')} onClick={() => { const on = !spectate; setSpectate(on); if (!on) setFollow(null); }}>🎲 Spectate</button>
        </div>
        <div className="map-wrap"><div ref={ref} className="map-el" /><div className={'tod ' + (() => { const h = new Date().getHours(); return h >= 17 && h < 20 ? 'golden' : (h >= 20 || h < 6) ? 'night' : ''; })()} aria-hidden="true" />
          <div className="minimap" role="button" aria-label="Minimap — tap to jump the map there" onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const gx = 1024 + ((e.clientX - r.left) / r.width) * 2944;
            const gy = 4160 - ((e.clientY - r.top) / r.height) * 2048;
            const map = mapRef.current; if (map) map.flyTo(latLng(gx, gy), Math.max(map.getZoom(), 0), { duration: 1 });
          }}>
            <img src={PUB('map-mini.jpg')} alt="" />
            {TILES.map((t, i) => MAP_POS[i] ? <span key={'mt' + i} className="mm-tile" style={{ left: ((MAP_POS[i][0] - 1024) / 2944 * 100) + '%', top: ((4160 - MAP_POS[i][1]) / 2048 * 100) + '%' }} /> : null)}
            {d.PEOPLE.map((p, i) => {
              let t = personTile(p);
              if (cutoff == null && p.rt && p.rt.length >= 2) { const idx = Math.floor((tick + i * 3) / 8) % (p.rt.length + 2); if (idx < p.rt.length) t = p.rt[idx]; }
              if (t == null || t < 0 || !MAP_POS[t]) return null;
              return <span key={'mp' + i} className="mm-dot" style={{ left: ((MAP_POS[t][0] - 1024) / 2944 * 100) + '%', top: ((4160 - MAP_POS[t][1]) / 2048 * 100) + '%', background: TEAMS[p.tm].color }} title={p.n} />;
            })}
          </div>
        </div>
        {follow != null && d.PEOPLE[follow] && <div className="follow-bar">📍 Following <b style={{ color: TEAMS[d.PEOPLE[follow].tm].color }}>{d.PEOPLE[follow].n}</b><span className="mut">{(() => { const t = personTile(d.PEOPLE[follow]); return t >= 0 && TILES[t] ? ' — at ' + TILES[t].t : ' — resting at Lumbridge'; })()}</span><button className="btn" onClick={() => { setFollow(null); setSpectate(false); }}>Stop</button></div>}
        <p className="mut small">Pins are tiles, round tokens are people. Tokens sit on the tile each player is working, and everyone travels their day's route stop by stop, gliding across the map, then rests on their current tile before setting off again. A beam of light marks a tile where a drop just landed.</p>
      </section>
      {fp && (
        <section className="tcard">
          <h2>🧭 {fp.n}'s day</h2>
          <div className="tabs-row">
            {follow === focus
              ? <button className="btn" onClick={() => { setFollow(null); setSpectate(false); }}>⏹ Stop following</button>
              : <button className="btn" onClick={() => setFollow(focus)}>📍 Follow them</button>}
            {onPerson && <button className="btn" onClick={() => onPerson(fp.n)}>Player card →</button>}
            <button className="btn" onClick={() => { setFocus(null); setFollow(null); }}>Close</button>
          </div>
          {fp.rt && fp.rt.length >= 2
            ? <ol className="journey">{fp.rt.map((t, k) => <li key={k}><button className="linklike" onClick={() => onTile(t)}>{TILES[t] ? TILES[t].t : 'Tile ' + t}</button></li>)}</ol>
            : <p className="mut">No route recorded today. They are {fp.t >= 0 && TILES[fp.t] ? 'working ' + TILES[fp.t].t : 'resting at Lumbridge'}.</p>}
          {fShots.length > 0 && <ul className="strip-list">{fShots.map((s, k) => <li key={k}><span className="mut">{fmtTime(s.t)}</span> {s.item}{s.tile != null && TILES[s.tile] ? <span className="mut"> — {TILES[s.tile].t}</span> : ''}</li>)}</ul>}
        </section>
      )}
    </div>
  );
}

/* ---------- Proof ---------- */
export function shotAdjustedProg(d) {
  const prog = {};
  Object.keys(d.prog || {}).forEach((t) => { prog[t] = { ...(d.prog[t] || {}) }; });
  const claimImgs = {};
  d.claims.forEach((c) => { if (c.img) claimImgs[c.img] = 1; });
  d.shots.forEach((s) => {
    if (s.inSheets || s.team == null || s.tile == null) return;
    if (s.img && claimImgs[s.img]) return;
    if (!prog[s.tile]) prog[s.tile] = {};
    prog[s.tile][s.team] = (prog[s.tile][s.team] || 0) + (s.n || 1);
  });
  return prog;
}
export function ProofView({ d, doneSets, onPlayer }) {
  const [team, setTeam] = useState('0');
  const [status, setStatus] = useState('all');
  const [missingOnly, setMissingOnly] = useState(false);
  const [q, setQ] = useState('');
  const [showIdx, setShowIdx] = useState(-1);
  const adj = useMemo(() => shotAdjustedProg(d), [d]);
  const teamsToShow = [+team];
  const showPhotos = useMemo(() => d.shots.filter((s) => s.img).slice().sort((a, b) => b.t - a.t), [d]);
  useEffect(() => {
    if (showIdx < 0) return;
    const id = setInterval(() => setShowIdx((i) => (i + 1) % Math.max(1, showPhotos.length)), 3500);
    return () => clearInterval(id);
  }, [showIdx >= 0, showPhotos.length]);
  return (
    <div className="view-enter proof-view">
      <div className="tabs-row wrap">
        {TEAMS.map((tm, ti) => <button key={ti} className={'tabbtn' + (team === String(ti) ? ' on' : '')} style={{ '--tc': tm.color }} onClick={() => setTeam(String(ti))}>{tm.name}</button>)}
        <span className="sep" />
        {[['all', 'All tiles'], ['done', '✅ Done'], ['open', '⬜ Not done']].map(([k, label]) => <button key={k} className={'tabbtn' + (status === k ? ' on' : '')} onClick={() => setStatus(k)}>{label}</button>)}
        <button className={'tabbtn' + (missingOnly ? ' on' : '')} onClick={() => setMissingOnly(!missingOnly)}>❌ Missing proof</button>
        <button className="tabbtn" onClick={() => setShowIdx(0)}>▶ Slideshow</button>
        <input className="search inline" placeholder="Search player / item / tile…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search proof" />
      </div>
      {teamsToShow.map((ti) => (
        <section key={ti} className="tcard" style={{ '--tc': TEAMS[ti].color }}>
          <h2 style={{ color: TEAMS[ti].color }}>{TEAMS[ti].name} — proof</h2>
          <div className="proof-grid">
            {TILES.map((t, idx) => {
              const done = doneSets[ti].has(idx);
              if (status === 'done' && !done) return null;
              if (status === 'open' && done) return null;
              const goal = DROP_GOALS[idx] || t.target || 0;
              const v = adj[idx] ? (adj[idx][ti] || 0) : 0;
              const entries = [
                ...d.claims.filter((c) => c.tile === idx && c.ti === ti).map((c) => ({ name: c.player, item: c.item, n: c.count || 1, t: c.t, img: c.img })),
                ...d.shots.filter((s) => s.tile === idx && s.team === ti && !d.claims.some((c) => c.img && s.img && c.img === s.img)).map((s) => ({ name: s.p, item: s.item, n: s.n || 1, t: s.t, img: s.img, ts: s.ts })),
              ].sort((a, b) => (a.t || 0) - (b.t || 0));
              if (missingOnly && entries.some((e) => e.img)) return null;
              if (q) {
                const hay = (t.t + ' ' + entries.map((e) => e.name + ' ' + e.item).join(' ')).toLowerCase();
                if (!hay.includes(q.toLowerCase())) return null;
              }
              const pct = goal ? Math.min(100, (v / goal) * 100) : (done ? 100 : 0);
              return (
                <div key={idx} className={'proof-card' + (done ? ' done' : '')}>
                  <div className="proof-head"><TileIcon idx={idx} size={24} /><b>{t.t}</b><span className="mut">{t.p} pts</span></div>
                  <div className="mut small">{done ? `✓ Complete · ${goal ? fmt(v) + ' / ' + fmt(goal) : ''}` : goal ? `Progress ${fmt(v)} of ${fmt(goal)} (incl. screenshots)` : 'No set goal — marked by the sheet'}</div>
                  {goal > 0 && <span className="pbar"><span style={{ width: pct + '%', background: done ? '#e6cc80' : TEAMS[ti].color }} /></span>}
                  {entries.length === 0 && <p className="noshot">No proof logged yet.</p>}
                  {entries.map((e, i) => (
                    <div key={i} className="proof-entry">
                      {e.img ? <img className="shot-thumb lg" src={thumbOf(e.img)} data-full={asset(e.img)} onError={thumbFallback} alt="screenshot" loading="lazy" onClick={() => window.dispatchEvent(new CustomEvent('rw-shot', { detail: asset(e.img) }))} /> : <span className="noshot-badge">no photo</span>}
                      <span><button className="linklike" onClick={() => onPlayer(e.name)}>{e.name}</button> — {e.item}{e.n > 1 ? ' ×' + e.n : ''}<br /><span className="mut small">{e.t ? fmtTime(e.t, true) : ''}</span></span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </section>
      ))}
      {showIdx >= 0 && showPhotos[showIdx] && (
        <div className="slideshow" onClick={() => setShowIdx((showIdx + 1) % showPhotos.length)}>
          <button className="x ss-x" aria-label="Close slideshow" onClick={(e) => { e.stopPropagation(); setShowIdx(-1); }}>✕</button>
          <img src={asset(showPhotos[showIdx].img)} alt={showPhotos[showIdx].item} />
          <div className="ss-cap"><b>{showPhotos[showIdx].p}</b> — {showPhotos[showIdx].item}<span className="mut"> · {showPhotos[showIdx].tile != null && TILES[showPhotos[showIdx].tile] ? TILES[showPhotos[showIdx].tile].t + ' · ' : ''}{fmtTime(showPhotos[showIdx].t, true)} · {showIdx + 1} of {showPhotos.length} · tap for next</span></div>
        </div>
      )}
    </div>
  );
}

/* ---------- Mine (personal tracker) ---------- */
export function MineView({ d }) {
  const adj = useMemo(() => shotAdjustedProg(d), [d]);
  const rows = TEAMS.map((tm, ti) => {
    const sheet = new Set(d.SHEET.marks[ti] || []);
    const full = new Set(sheet);
    const gained = [];
    Object.keys(adj).forEach((k) => {
      const goal = DROP_GOALS[k];
      if (goal && (adj[k][ti] || 0) >= goal && !full.has(+k)) { full.add(+k); gained.push(TILES[k].t); }
    });
    return { tm, sp: pointsFor(sheet), ap: pointsFor(full), gained };
  });
  const groups = useMemo(() => {
    const g = {}, order = [];
    d.shots.slice().sort((a, b) => b.t - a.t).forEach((s) => {
      if (s.tile == null || !TILES[s.tile]) return;
      const k = [s.p, s.item, s.tile, s.team, s.inSheets, s.tag ? 't' : ''].join('|');
      if (!g[k]) { g[k] = { s, n: 0 }; order.push(k); }
      g[k].n += s.n || 1;
    });
    return order.map((k) => g[k]);
  }, [d]);
  const gaps = d.GAPS || [];
  return (
    <div className="view-enter mine-view">
      <p className="mut">The main tracker plus every screenshot sent in. Drops count here the moment there's a screenshot, even before anyone updates a sheet. The main tracker stays the official scoreboard.</p>
      <section className="tcard">
        <h2>Points — sheet vs screenshots</h2>
        <div className="tbl-wrap">
        <table className="tbl"><thead><tr><th>Team</th><th>Sheet points</th><th>With screenshots</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}><td style={{ color: r.tm.color }}>{r.tm.name}</td><td className="pts">{r.sp}</td><td className="pts">{r.ap}{r.ap > r.sp ? <span className="gain"> (+{r.ap - r.sp} from screenshots)</span> : ''}{r.gained.length ? <div className="gain small">Screenshot-complete: {r.gained.join(', ')}</div> : null}</td></tr>)}</tbody>
        </table>
        </div>
      </section>
      <section className="tcard">
        <h2>📸 Screenshot log</h2>
        <div className="loggrid">
          {groups.map((g, i) => (
            <div key={i} className="logcard">
              {g.s.img && <ShotImg s={g.s} cls="logthumb" />}
              <div className="logcard-txt">
                <b>{g.s.p}</b> <span style={{ color: TEAMS[g.s.team] ? TEAMS[g.s.team].color : undefined }}>{TEAMS[g.s.team] ? TEAMS[g.s.team].name : ''}</span> — {g.s.item}{g.n > 1 ? ' ×' + g.n : ''}
                <span className={'tag ' + (g.s.inSheets ? 'yes' : 'no')}>{g.s.inSheets ? 'in the sheets' : 'not in sheets yet'}</span>
                <div className="mut small">{TILES[g.s.tile].t} · {fmtDay(g.s.t)}, {fmtTime(g.s.t)}{g.s.tag ? ' · ' + g.s.tag : ''}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="tcard">
        <h2>❓ Missing info</h2>
        {gaps.length === 0 && <p className="mut">Nothing missing right now — every logged drop has what it needs.</p>}
        {[0, 1, 2].map((ti) => {
          const list = gaps.filter((g) => g.team === ti || g.team === TEAMS[ti].name);
          if (!list.length) return null;
          return <div key={ti}><h4 style={{ color: TEAMS[ti].color }}>{TEAMS[ti].name}</h4><ul>{list.map((g, i) => <li key={i}>{g.text || g.item || JSON.stringify(g)}</li>)}</ul></div>;
        })}
      </section>
    </div>
  );
}

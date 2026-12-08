import { useEffect, useRef, useState } from 'react';
import snapshot from './data-snapshot.json';
import { normalize, WOM_URL, womPlayers } from './lib.js';

/* Data source: the LIVE tracker's data.json (absolute URL — the mirror is a
   separate site, and the live site serves CORS *). The 15-minute sync keeps
   it fresh with zero changes to the sync. Configurable via
   window.__RW_DATA_URL__ or the VITE_DATA_URL env var; falls back to the
   bundled snapshot so the page never renders blank. Polls every 2 minutes
   like the HTML version. */
export const LIVE_DATA_URL = 'https://abovethyworld.github.io/rw-bingo/data.json';
const DATA_URL =
  (typeof window !== 'undefined' && window.__RW_DATA_URL__) ||
  import.meta.env.VITE_DATA_URL ||
  LIVE_DATA_URL;

export function useTrackerData() {
  const [data, setData] = useState(() => normalize(snapshot));
  const [live, setLive] = useState(false);
  const [error, setError] = useState(null);
  const updatedRef = useRef(snapshot.UPDATED);

  useEffect(() => {
    let dead = false;
    const load = async () => {
      try {
        const r = await fetch(DATA_URL, { cache: 'no-store' });
        if (!r.ok) throw new Error('data ' + r.status);
        const j = await r.json();
        if (dead) return;
        setLive(true); setError(null);
        if (j.UPDATED && j.UPDATED !== updatedRef.current) {
          updatedRef.current = j.UPDATED;
          setData(normalize(j));
        }
      } catch (e) {
        if (!dead) setError('Live data could not be loaded — showing the last snapshot. It retries on its own.');
      }
    };
    load();
    const id = setInterval(() => { if (!document.hidden) load(); }, 2 * 60 * 1000);
    return () => { dead = true; clearInterval(id); };
  }, []);

  return { data, live, error };
}

/* Wise Old Man competition feed (EHB/EHP tab), fetched client-side exactly
   like the HTML page. Failure is non-fatal: baked TILESTATS still render. */
export function useWom() {
  const [players, setPlayers] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let dead = false;
    fetch(WOM_URL)
      .then((r) => { if (!r.ok) throw new Error('wom ' + r.status); return r.json(); })
      .then((j) => { if (!dead) setPlayers(womPlayers(j)); })
      .catch(() => { if (!dead) setFailed(true); });
    return () => { dead = true; };
  }, []);
  return { players, failed };
}

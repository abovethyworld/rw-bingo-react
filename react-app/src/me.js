import { useEffect, useState } from 'react';

// "This is me": the visitor picks their own player once; stored on the
// device only (localStorage), announced with a window event so every
// view can react without prop drilling.
export function getMe() {
  try { return localStorage.getItem('rw-me') || ''; } catch { return ''; }
}
export function setMe(name) {
  try {
    if (name) localStorage.setItem('rw-me', name);
    else localStorage.removeItem('rw-me');
  } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent('rw-me', { detail: name }));
}
export function useMe() {
  const [me, setMeState] = useState(getMe);
  useEffect(() => {
    const h = (e) => setMeState(e.detail || getMe());
    window.addEventListener('rw-me', h);
    return () => window.removeEventListener('rw-me', h);
  }, []);
  return me;
}

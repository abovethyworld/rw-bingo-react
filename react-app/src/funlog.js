// The fun-layer collection log: little feats for playing with the
// site's toys. Stored on the device only; unlocking one pops a toast.
export const FEATS = [
  { id: 'first73', name: 'Hit a 73' },
  { id: 'spec', name: 'Use a special attack' },
  { id: 'ko-varrock', name: 'KO the Varrock guard' },
  { id: 'ko-man', name: 'KO the Lumbridge man' },
  { id: 'ko-cow', name: 'KO the cow' },
  { id: 'ko-goblin', name: 'KO the goblin' },
  { id: 'ko-title', name: 'KO the bingo title' },
  { id: 'ko-all', name: 'KO every target' },
  { id: 'pet', name: 'Get a pet drop' },
  { id: 'freeze', name: 'Freeze a target solid' },
];
export function gotFeats() {
  try { return JSON.parse(localStorage.getItem('rw-feats') || '[]').filter((id) => FEATS.some((f) => f.id === id)); } catch { return []; }
}
export function unlock(id) {
  if (!FEATS.some((f) => f.id === id)) return;
  const got = gotFeats();
  if (got.includes(id)) return;
  got.push(id);
  try { localStorage.setItem('rw-feats', JSON.stringify(got)); } catch { /* ignore */ }
  const f = FEATS.find((x) => x.id === id);
  window.dispatchEvent(new CustomEvent('rw-toast', { detail: { title: '📖 Collection log updated', sub: f ? f.name : id } }));
  window.dispatchEvent(new CustomEvent('rw-feats'));
}

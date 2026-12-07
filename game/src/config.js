// Lantern League: shared pitch geometry, kits and tuning.
export const W = 1280;
export const H = 720;
export const PITCH = { left: 92, right: 1188, top: 118, bottom: 652 };
export const GOAL = { top: 332, bottom: 438, depth: 34 };
export const MATCH_SECONDS = 120;
export const TEAMS = [
  {
    id: 'coral', name: 'Coral Comets', short: 'COR',
    shirt: '#ff5a4e', trim: '#fff3d6', shorts: '#40224f', socks: '#ffd166',
    attack: 1, goalX: PITCH.left,
  },
  {
    id: 'teal', name: 'Teal Tides', short: 'TEA',
    shirt: '#12b5a5', trim: '#e8fff9', shorts: '#12355b', socks: '#ffffff',
    attack: -1, goalX: PITCH.right,
  },
];
// Formation as fractions of pitch width/height, defending goal at x=0.
export const FORMATION = [
  { role: 'GK', x: 0.035, y: 0.50, number: 1 },
  { role: 'DF', x: 0.20, y: 0.24, number: 4 },
  { role: 'DF', x: 0.20, y: 0.76, number: 5 },
  { role: 'MF', x: 0.38, y: 0.36, number: 8 },
  { role: 'MF', x: 0.38, y: 0.64, number: 10 },
  { role: 'FW', x: 0.58, y: 0.30, number: 9 },
  { role: 'FW', x: 0.58, y: 0.70, number: 11 },
];
export const SKIN = ['#f2c79b', '#c98a5e', '#8a5a3b', '#f7d7b5', '#a66a42', '#6f4429', '#e8b088'];
export const HAIR = ['#241a16', '#4a2c17', '#111111', '#7a4a21', '#2b2b3a', '#5b3a29', '#191919'];
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const len = (x, y) => Math.hypot(x, y) || 1;
export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// fmt.js v1.0 - numbers people can read
import { AU, LY, C } from './data.js';
const n = (x, d) => x.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 });
export const num = (x, d = 0) => n(x, d);
export function dist(km) { const a = Math.abs(km); if (a < 1) return n(km * 1000, a < .01 ? 1 : 0) + ' m'; if (a < 100) return n(km, 1) + ' km'; if (a < 1e6) return n(km, 0) + ' km'; if (a < 1e8) return n(km / 1e6, 1) + ' million km'; if (a < .05 * LY) return n(km / AU, a < 1e10 ? 2 : 0) + ' AU'; const l = km / LY; return n(l, l < 100 ? 2 : 0) + ' light years'; }
export function speed(k) { const a = Math.abs(k); if (a < .0278) return [n(k * 1000, 1), 'm/s']; if (a < 1) return [n(k * 3600, 0), 'km/h']; if (a < C) return [n(k, a < 100 ? 1 : 0), 'km/s']; const c = k / C; return c < 3e7 ? [n(c, c < 100 ? 1 : 0), 'x light'] : [n(k / LY, 2), 'ly/s']; }
export function light(km) { const s = km / C; if (s < 1) return n(s * 1000, 0) + ' ms'; if (s < 90) return n(s, 1) + ' s'; if (s < 5400) return n(s / 60, 1) + ' min'; if (s < 172800) return n(s / 3600, 1) + ' h'; if (s < 3.2e7) return n(s / 86400, 0) + ' days'; return n(s / 31557600, 1) + ' years'; }
export function hours(h) { const a = Math.abs(h); return a < 72 ? `${Math.floor(a)} h ${Math.round(a % 1 * 60)} min` : n(a / 24, 1) + ' Earth days'; }
export function days(d) { return d < 2 ? n(d * 24, 1) + ' hours' : d < 800 ? n(d, 1) + ' days' : n(d / 365.25, 1) + ' years'; }
export const ll = (la, lo) => `${Math.abs(la).toFixed(2)}°${la < 0 ? 'S' : 'N'} ${Math.abs(lo).toFixed(2)}°${lo < 0 ? 'W' : 'E'}`;

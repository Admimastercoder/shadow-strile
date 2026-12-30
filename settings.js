// Saves your choices and best time on the phone
const KEY = 'shadowStrike.save.v1';
const DEFAULTS = { quality: 'medium', time: 'day', view: 'third', sens: 1, best: null };

export const save = { ...DEFAULTS };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* private mode: keep defaults */ }

export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* storage blocked: ignore */ }
}

export const QUALITY = {
  low:    { pixelRatio: 1,   shadows: false, shadowSize: 512,  lamps: 0 },
  medium: { pixelRatio: 1.5, shadows: true,  shadowSize: 1024, lamps: 3 },
  high:   { pixelRatio: 2,   shadows: true,  shadowSize: 2048, lamps: 6 }
};

export function formatTime(t) {
  const m = Math.floor(t / 60);
  return m + ':' + (t % 60).toFixed(1).padStart(4, '0');
}

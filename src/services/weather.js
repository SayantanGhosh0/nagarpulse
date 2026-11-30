// Weather service: live 48 h rain forecast for Indore from Open-Meteo (free, no API key), with offline fallback.
import { CITY } from '../data/geo.js';

const URL = `https://api.open-meteo.com/v1/forecast?latitude=${CITY.center[0]}&longitude=${CITY.center[1]}&hourly=precipitation,precipitation_probability&timezone=Asia%2FKolkata&forecast_days=3`;

export const MONSOON_WHATIF = { next24hMm: 38.5, next48hMm: 61.2, maxProb: 95, source: 'What-if: heavy monsoon day', simulated: true };

export async function fetchWeather(timeoutMs = 6000) {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(URL, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    const times = j.hourly.time.map((t) => new Date(t + ':00+05:30').getTime());
    const now = Date.now();
    let start = times.findIndex((t) => t >= now - 3.6e6);
    if (start < 0) start = 0;
    const p = j.hourly.precipitation;
    const prob = j.hourly.precipitation_probability || [];
    const sum = (a, b) => p.slice(a, b).reduce((x, y) => x + (y || 0), 0);
    return {
      next24hMm: +sum(start, start + 24).toFixed(1),
      next48hMm: +sum(start, start + 48).toFixed(1),
      maxProb: Math.max(0, ...prob.slice(start, start + 24).filter((x) => x != null)),
      source: 'Open-Meteo live forecast',
      simulated: false,
      fetchedAt: now,
    };
  } catch (e) {
    return { next24hMm: 0, next48hMm: 0, maxProb: 0, source: 'offline (no forecast)', simulated: false, error: String(e.message || e) };
  }
}

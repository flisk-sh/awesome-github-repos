// Stars gained for each kind of product and each day, and the products that grow fastest (docs/adr/0002). Only the hourly GitHub job
// works this out (scripts/ci-view.mjs), because it reads every snapshot of 90 days; the Worker hands out the finished text.
// buildLines is the same for each product alone (docs/adr/0004).
import { kindLabel, kindOf } from './kinds.js';
import { isAwesome } from './score.js';

export const TREND_DAYS = 365;
const LINE_DAYS = 30, WEEKS = 52, MOST = 60;
const dayBefore = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10);

const sum = (list) => list.reduce((a, b) => a + b, 0);

/** For every product: s, its stars; d, gained on each of the last 30 days; w, gained in each of the last 52 weeks. The last day and the
 *  last week end today. A product that we know for a shorter time has shorter lists, so nobody takes "not known" for "nothing". */
export function buildLines(products, snaps, today) {
  const by = new Map(), start = dayBefore(today, WEEKS * 7);
  for (const s of snaps) (by.get(s.slug) || by.set(s.slug, []).get(s.slug)).push(s);
  const lines = {};
  for (const p of products) {
    const list = (by.get(p.slug) || []).filter((s) => s.day <= today).sort((a, b) => (a.day < b.day ? -1 : 1));
    if (!list.length || !/^[\w.-]+\/[\w.-]+$/.test(p.repo) || p.repo.startsWith('site/')) continue;
    const first = Math.max(0, list.findLastIndex((s) => s.day <= start)), gains = [];
    let at = first, known = list[first].stars;
    const from = list[first].day > start ? list[first].day : start;
    for (let i = Math.round((Date.parse(today) - Date.parse(from)) / 864e5) - 1; i >= 0; i--) {
      const day = dayBefore(today, i), before = known;
      while (at < list.length && list[at].day <= day) known = list[at++].stars;
      gains.push(Math.max(0, known - before));
    }
    const weeks = Math.floor(gains.length / 7), whole = gains.slice(gains.length - weeks * 7);
    lines[p.repo] = { s: known, d: gains.slice(-LINE_DAYS), w: Array.from({ length: weeks }, (_, i) => sum(whole.slice(i * 7, i * 7 + 7))) };
  }
  return { day: today, products: lines };
}

export function buildTrends(products, snaps, today) {
  const days = Array.from({ length: TREND_DAYS + 1 }, (_, i) => dayBefore(today, TREND_DAYS - i));
  const by = new Map();
  for (const s of snaps) (by.get(s.slug) || by.set(s.slug, []).get(s.slug)).push(s);
  const kinds = {}, rows = [];
  for (const p of products) {
    const list = (by.get(p.slug) || []).sort((a, b) => (a.day < b.day ? -1 : 1));
    if (!list.length || isAwesome(p)) continue;
    // The stars at the end of each day. A day without a snapshot keeps the number before it; before the first one there is none.
    let at = 0, known = null;
    const stars = days.map((d) => { while (at < list.length && list[at].day <= d) known = list[at++].stars; return known; });
    const gain = (n) => { const base = stars.at(-1 - n) ?? list[0].stars; return Math.max(0, stars.at(-1) - base); };
    const kind = kindOf(p);
    if (kind) {
      const added = (kinds[kind] ??= { label: kindLabel(kind), gain: Array(TREND_DAYS).fill(0) }).gain;
      for (let i = 1; i < stars.length; i++) if (stars[i - 1] !== null) added[i - 1] += Math.max(0, stars[i] - stars[i - 1]);
    }
    rows.push({ repo: p.repo, name: p.name, ...(kind && { kind }), stars: stars.at(-1), day: gain(1), week: gain(7), month: gain(30), year: gain(TREND_DAYS), line: stars.slice(-LINE_DAYS).map((s) => s ?? list[0].stars) });
  }
  const top = new Set(['day', 'week', 'month', 'year'].flatMap((k) => rows.filter((r) => r[k] > 0).sort((a, b) => b[k] - a[k] || (a.repo < b.repo ? -1 : 1)).slice(0, MOST)));
  return { days: days.slice(1), kinds, products: [...top].sort((a, b) => b.week - a.week || (a.repo < b.repo ? -1 : 1)) };
}

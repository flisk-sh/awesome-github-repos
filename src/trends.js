// Stars gained for each kind of product and each day, and the products that grow fastest (docs/adr/0002). Only the hourly GitHub job
// works this out (scripts/ci-view.mjs), because it reads every snapshot of 90 days; the Worker hands out the finished text.
import { kindLabel, kindOf } from './kinds.js';
import { isAwesome } from './score.js';

export const TREND_DAYS = 90;
const LINE_DAYS = 30, MOST = 60;
const dayBefore = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10);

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
      const sum = (kinds[kind] ??= { label: kindLabel(kind), gain: Array(TREND_DAYS).fill(0) }).gain;
      for (let i = 1; i < stars.length; i++) if (stars[i - 1] !== null) sum[i - 1] += Math.max(0, stars[i] - stars[i - 1]);
    }
    rows.push({ repo: p.repo, name: p.name, ...(kind && { kind }), stars: stars.at(-1), day: gain(1), week: gain(7), month: gain(30), line: stars.slice(-LINE_DAYS).map((s) => s ?? list[0].stars) });
  }
  const top = new Set(['day', 'week', 'month'].flatMap((k) => rows.filter((r) => r[k] > 0).sort((a, b) => b[k] - a[k] || (a.repo < b.repo ? -1 : 1)).slice(0, MOST)));
  return { days: days.slice(1), kinds, products: [...top].sort((a, b) => b.week - a.week || (a.repo < b.repo ? -1 : 1)) };
}

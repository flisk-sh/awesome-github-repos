// The view: what pages need, worked out ahead of time by the hourly GitHub job (scripts/ci-view.mjs), so a request does not
// parse 400 days of snapshots or rank every product (the free plan allows 10 ms of CPU a request).
import { trending, earned, PERIODS, dayOf } from './score.js';
import { competitors } from './rivals.js';
import { buildLines, buildTrends } from './trends.js';

const row = (r) => [r.slug, r.stars, r.forks, r.gain, r.isNew ? 1 : 0];

// A repo that moved to a new owner answers under its old name too, so a product listed under both showed up twice with the same
// stars. `names` holds the name GitHub gives each product's repo today; the old entry goes only when the new one is listed as well.
export function withoutMoved(products, names = {}) {
  const low = (x) => String(x || '').toLowerCase(), listed = new Set(products.map((p) => low(p.repo)));
  return products.filter((p) => { const now = low(names[p.slug]); return !now || now === low(p.repo) || !listed.has(now); });
}

export function buildView({ products, snaps, mentions }, today) {
  const yesterday = dayOf(Date.parse(today + 'T00:00:00Z') - 864e5);
  const ranks = Object.fromEntries(Object.keys(PERIODS).map((k) => [k, trending(products, snaps, k, today).map(row)]));
  ranks.prev = trending(products, snaps.filter((s) => s.day <= yesterday), 'daily', yesterday).map(row);
  const by = new Map();
  for (const s of snaps) (by.get(s.slug) || by.set(s.slug, []).get(s.slug)).push(s);
  const spark = {};
  for (const [slug, list] of by) spark[slug] = list.sort((a, b) => (a.day < b.day ? -1 : 1)).slice(-30).map((s) => s.stars);
  const won = {};
  for (const p of products) {
    const w = earned(p, products, snaps, today);
    if (w.length) won[p.slug] = w;
  }
  const of = competitors(trending(products, snaps, 'daily', today)), rivals = {};
  for (const p of products) {
    const c = of(p.slug);
    if (c.length) rivals[p.slug] = c;
  }
  return { core: { products, ranks }, extra: { spark, mentions }, won, rivals, trends: buildTrends(products, snaps, today), lines: buildLines(products, snaps, today) };
}

// The ranked rows of one period, shaped as `trending` gives them. `added` holds products listed after the view was built.
export function rowsOf(view, period) {
  const bySlug = new Map(view.products.map((p) => [p.slug, p]));
  const rows = [];
  for (const [slug, stars, forks, gain, isNew] of view.ranks[period] || []) {
    const p = bySlug.get(slug);
    if (p) rows.push({ ...p, stars, forks, gain, isNew: !!isNew, rank: rows.length + 1 });
  }
  for (const r of view.added || []) rows.push({ ...r, rank: rows.length + 1 });
  return rows;
}

// The rank `rowsOf` would give one product, without building every row: a product page asks for it for each period.
const slugsOf = new WeakMap();
export function rankOf(view, period, slug) {
  let listed = slugsOf.get(view.products);
  if (!listed) slugsOf.set(view.products, (listed = new Set(view.products.map((p) => p.slug))));
  let rank = 0;
  for (const [s] of view.ranks[period] || []) {
    if (!listed.has(s)) continue;
    rank++;
    if (s === slug) return rank;
  }
  const i = (view.added || []).findIndex((r) => r.slug === slug);
  return i < 0 ? undefined : rank + i + 1;
}

// Snapshot-shaped points for the row sparklines.
export const sparkSnaps = (view, rows) => rows.flatMap((r) => (view.spark[r.slug] || []).map((stars, i) => ({ slug: r.slug, day: String(i).padStart(2, '0'), stars })));

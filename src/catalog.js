// catalog.json: the facts other Flisk sites read at build time, so their visitors never read Ranker's database (docs/adr/0007).
import { judge } from './gate.js';
import { kindOf } from './kinds.js';

/**
 * `view` is buildView's answer, `info` maps a slug to what GitHub says about the repo. `products` must still hold the
 * blocked ones: they are named, with nothing else, so that another site can take them off its own lists.
 */
export function buildCatalog(products, view, info, { now = Date.now(), gate } = {}) {
  const gains = (period) => new Map((view.core.ranks[period] || []).map(([slug, stars, forks, gain, isNew]) => [slug, { stars, forks, gain: isNew ? null : gain }]));
  const week = gains('weekly');
  const other = { gain_day: gains('daily'), gain_month: gains('monthly'), gain_year: gains('yearly') };
  const items = products.map((p) => {
    const n = week.get(p.slug) || { stars: 0, forks: 0, gain: null };
    const { state, reasons } = judge({ ...p, stars: n.stars, forks: n.forks }, info[p.slug], { now, gate });
    const key = String(p.repo).toLowerCase();
    if (state === 'blocked') return { repo: key, state };
    const kind = kindOf(p);
    return {
      repo: key, name: p.name, tagline: p.tagline, homepage: p.homepage, license: p.license, language: p.language, ...(kind && { kind }),
      stars: n.stars, forks: n.forks, gain_week: n.gain,
      ...Object.fromEntries(Object.entries(other).map(([field, by]) => [field, by.get(p.slug)?.gain ?? null])), verified: !!p.verified, page: `https://ranker.flisk.si/p/${p.slug}`, state, reasons,
    };
  });
  return { version: 1, updated: new Date(now).toISOString(), items };
}

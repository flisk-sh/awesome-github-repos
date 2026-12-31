// The awesome lists sort and filter like Ranker, so the catalog holds what Ranker's own page sorts and filters by.
import { expect, test } from 'bun:test';
import { buildCatalog } from '../src/catalog.js';
import { buildView } from '../src/view.js';

test('each item has the stars gained today, this week, this month and this year, and if it is verified', () => {
  const products = [{ slug: 'o-tool', repo: 'o/tool', name: 'Tool', tagline: 't', license: 'MIT', language: 'Go', verified: 1 }];
  const snaps = [['2025-12-30', 10], ['2026-11-28', 100], ['2026-12-21', 200], ['2026-12-27', 250], ['2026-12-28', 260]].map(([day, stars]) => ({ slug: 'o-tool', day, stars, forks: 1 }));
  const [item] = buildCatalog(products, buildView({ products, snaps, mentions: [] }, '2026-12-28'), {}).items;
  expect(item).toMatchObject({ gain_day: 10, gain_week: 60, gain_month: 160, gain_year: 250, verified: true, language: 'Go' });
});

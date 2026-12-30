// The Worker ran out of CPU on pages (Flisk Traces group 08c2d8d7dc807117): an unchanged view was parsed again every ten minutes,
// and a product page built every row of every period to find one number.
import { test, expect } from 'bun:test';
import { handle } from '../src/index.js';
import { rowsOf, rankOf } from '../src/view.js';
import { fakeD1 } from './fake-d1.js';

const NOW = Date.UTC(2026, 10, 16, 12), MIN = 60000;
const view = { core: { products: [{ slug: 'a', repo: 'o/a', name: 'a' }, { slug: 'b', repo: 'o/b', name: 'b' }], ranks: { daily: [['a', 5, 0, 2, 0], ['gone', 4, 0, 1, 0], ['b', 3, 0, 0, 0]] } }, extra: { spark: {}, mentions: [] } };

function saved(at, v = view) {
  const db = fakeD1();
  for (const name of ['core', 'extra']) db.raw.run('INSERT INTO views (name, part, at, data) VALUES (?,0,?,?)', [name, at, JSON.stringify(v[name])]);
  return db;
}

test('an unchanged view is read once, a new one is read again, and an old one is dropped', async () => {
  const db = saved(NOW);
  let reads = 0;
  const env = { DB: { ...db, prepare: (sql) => { if (/SELECT name, at, data FROM views/.test(sql)) reads++; return db.prepare(sql); } } };
  const at = async (now) => (await handle(new Request('https://ranker.flisk.si/api/repos'), env, { now: () => now })).json();
  await at(NOW);
  await at(NOW + 11 * MIN);
  await at(NOW + 22 * MIN);
  expect(reads).toBe(1);
  db.raw.run('UPDATE views SET at = ?', [NOW + 30 * MIN]);
  db.raw.run("UPDATE views SET data = ? WHERE name = 'core'", [JSON.stringify({ ...view.core, products: [view.core.products[0]] })]);
  expect((await at(NOW + 33 * MIN)).length).toBe(1);
  expect(reads).toBe(2);
  await at(NOW + 30 * MIN + 37 * 36e5);
  expect(reads).toBe(3);
});

test('rankOf gives the rank that rowsOf gives, also past a product that is no longer listed', () => {
  const d = { ...view.core, added: [{ slug: 'new' }] };
  for (const slug of ['a', 'b', 'new', 'gone']) expect(rankOf(d, 'daily', slug)).toBe(rowsOf(d, 'daily').find((r) => r.slug === slug)?.rank);
});

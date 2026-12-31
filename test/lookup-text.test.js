// /api/lookup ran out of CPU (Flisk Traces group 89af6c9f194b0ff7): it parsed the whole catalog to answer with three products.
import { test, expect } from 'bun:test';
import { handle } from '../src/index.js';
import { lookup, lookupIn, lookupLines, lookupRow, lookupText } from '../src/lookup.js';
import { fakeD1 } from './fake-d1.js';

const names = ['Kiro', 'agent "x"', 'back\\slash', 'Größe', 'ai', 'AI Tool', 'cli', '日本', 'fast', 'x,y'];
const rows = Array.from({ length: 400 }, (_, i) => ({ slug: `p-${i}`, repo: `Acme/${names[i % 10].replace(/\W/g, '')}-${i}`, name: i % 7 ? `${names[i % 10]} ${i}` : names[i % 10], tagline: i % 3 ? 'an AI agent for the terminal' : '', homepage: '', topics: i % 4 ? 'ai,cli' : '', stars: (i * 37) % 100, verified: i % 5 ? 0 : 1 }));
const passed = ['p-1', 'p-40'];

test('the text gives the same answer as the whole catalog', () => {
  const lines = lookupLines(lookupText(rows, passed));
  for (const q of ['', 'x', 'ai', 'AI', 'kiro amazon install', 'agent terminal', '"x"', 'back\\', 'größe', '日本', 'cli p-40', 'name', '0', '1,', 'x,y', 'nothing here', 'acme fast', '","', 'p-7'])
    expect([q, lookupIn(lines, q).map((r) => lookupRow(r, r.passed ? [r.slug] : []))]).toEqual([q, lookup(q, rows).map((r) => lookupRow(r, passed))]);
});

test('a product blocked after the text was made is left out, and the next one takes its place', () => {
  const lines = lookupLines(lookupText(rows)), [first, ...rest] = lookup('terminal', rows, 4);
  expect(lookupIn(lines, 'terminal', (r) => r.slug === first.slug).map((r) => r.slug)).toEqual(rest.map((r) => r.slug));
});

test('with the text, a lookup does not read the catalog or the big view', async () => {
  const db = fakeD1(), now = Date.UTC(2026, 11, 31, 12);
  db.raw.run('INSERT INTO views (name, part, at, data) VALUES (?,0,?,?)', ['lookup', now, lookupText(rows, passed)]);
  const seen = [], env = { DB: { ...db, prepare: (sql) => { seen.push(sql); return db.prepare(sql); } } };
  const get = async (q) => (await handle(new Request(`https://ranker.flisk.si/api/lookup?q=${q}`), env, { now: () => now })).json();
  expect((await get('kiro')).matches[0].name).toBe('Kiro');
  expect((await get('cli')).matches).toHaveLength(3);
  expect(seen.filter((s) => /FROM (views|catalog|products|snapshots)/.test(s))).toHaveLength(1);
});

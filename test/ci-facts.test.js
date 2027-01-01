import { test, expect } from 'bun:test';
import { main, part } from '../scripts/ci-facts.mjs';

const repos = (n) => Array.from({ length: n }, (_, i) => ({ slug: `s${i}`, repo: `o/r${i}` }));

test('a long list is read in parts, and two runs in a row read all of it', () => {
  const list = repos(3501);
  const a = part(list, 7), b = part(list, 8);
  expect(Math.max(a.length, b.length)).toBeLessThanOrEqual(2000);
  expect(new Set([...a, ...b].map((p) => p.slug)).size).toBe(3501);
  expect(part(repos(10), 3).length).toBe(10);
});

test('rows are saved while the run goes on, so a stopped run keeps them', async () => {
  const posts = [];
  let asked = 0;
  const fetch = async (u, o) => {
    if (u.endsWith('/api/repos')) return { json: async () => repos(200) };
    if (u.endsWith('/api/ingest-facts')) { posts.push(JSON.parse(o.body).rows.length); return { ok: true }; }
    if (++asked > 13) throw new Error('stopped'); // the job ran out of time
    return { json: async () => ({ data: Object.fromEntries(Array.from({ length: 8 }, (_, n) => [`r${n}`, { releases: { nodes: [] } }])) }) };
  };
  await expect(main({ env: { GH_TOKEN: 't', INGEST_KEY: 'k' }, fetch, pause: async () => {} })).rejects.toThrow('stopped');
  expect(posts).toEqual([96]);
});

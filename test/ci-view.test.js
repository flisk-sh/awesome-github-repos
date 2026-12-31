import { test, expect } from 'bun:test';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lookupIn, lookupLines } from '../src/lookup.js';

// One run of scripts/ci-view.mjs against a fake Ranker. The second run gets no answer from GitHub for one repo.
test('what GitHub said about a repo is kept when the next run gets no answer for it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ranker-')), day = new Date().toISOString().slice(0, 10);
  const products = ['a', 'b'].map((n) => ({ slug: `o-${n}`, repo: `o/${n}`, name: n, tagline: 't', license: 'MIT', topics: '', homepage: '', language: '', created: 1 }));
  let passed = null, text = '';
  const server = Bun.serve({ port: 0, async fetch(req) {
    const u = new URL(req.url), table = u.searchParams.get('table');
    if (u.searchParams.get('name') === 'extra') passed = (await req.json()).passed;
    if (u.searchParams.get('name') === 'lookup') text = await req.text();
    if (table === 'products') return Response.json(products);
    if (table === 'snapshots') return Response.json(u.searchParams.get('day') === day ? products.map((p) => ({ slug: p.slug, day, stars: 5, forks: 1 })) : []);
    return Response.json([]);
  } });
  const run = async (slugs) => {
    writeFileSync(join(dir, 'info.json'), JSON.stringify(Object.fromEntries(slugs.map((s) => [s, { fork: false, archived: false, created: '2025-01-01T00:00:00Z' }]))));
    const p = Bun.spawn(['bun', join(import.meta.dir, '../scripts/ci-view.mjs')], { cwd: dir, env: { ...process.env, NO_PROXY: 'localhost', RANKER: `http://localhost:${server.port}`, INGEST_KEY: 'k', INFO: join(dir, 'info.json') }, stdout: 'ignore' });
    expect(await p.exited).toBe(0);
    return JSON.parse(readFileSync(join(dir, 'catalog.json'), 'utf8')).items.map((x) => x.state);
  };
  expect(await run(['o-a', 'o-b'])).toEqual(['recommended', 'recommended']);
  expect(await run(['o-a'])).toEqual(['recommended', 'recommended']);
  expect(passed).toEqual(['o-a', 'o-b']);
  expect(lookupIn(lookupLines(text), 'o/b').map((r) => [r.repo, r.stars, r.passed])).toEqual([['o/b', 5, 1]]);
  server.stop();
});

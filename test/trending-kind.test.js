import { expect, test } from 'bun:test';
import { handle } from '../src/index.js';
import { fakeD1 } from './fake-d1.js';

test('kind narrows trending to one topic and adds the words', async () => {
  const env = { DB: fakeD1() };
  const ask = (path) => handle(new Request(`https://ranker.flisk.si${path}`), env, { fetch: async () => new Response('', { status: 404 }), now: () => Date.parse('2026-12-31T12:00:00Z') });
  const all = await (await ask('/api/trending?period=daily')).json();
  expect(all.every((r) => !('tagline' in r))).toBe(true);
  const none = await ask('/api/trending?period=daily&kind=no/such');
  expect(await none.json()).toEqual([]);
});

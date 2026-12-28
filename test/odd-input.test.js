import { test, expect } from 'bun:test';
import { handle } from '../src/index.js';
import { fakeD1 } from './fake-d1.js';

test('a submit with an odd body is a 400, not a crash', async () => {
  const env = { DB: fakeD1() };
  const deps = { fetch: async () => new Response('', { status: 404 }), now: () => Date.UTC(2026, 10, 24, 12) };
  for (const body of ['', '{', 'null', '1', '[]', '{"url":{"toString":1}}', '{"url":["https://github.com/a/b"]}']) {
    const res = await handle(new Request('https://ranker.flisk.si/api/submit', { method: 'POST', body }), env, deps);
    expect([body, res.status]).toEqual([body, 400]);
  }
});

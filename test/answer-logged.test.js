// Flisk Traces group 63fcb5016ed1de98: a request failed and nothing was logged about it, so nobody could tell what failed.
import { test, expect } from 'bun:test';
import { answerLogged } from '../src/index.js';

test('a request that throws is logged with its message and answered with a 500', async () => {
  const logged = [];
  const res = await answerLogged(() => { throw new TypeError('x is not a function'); }, (...a) => logged.push(a.join(' ')));
  expect(res.status).toBe(500);
  expect(logged.length).toBe(1);
  expect(logged[0]).toContain('x is not a function');
  expect(logged[0]).toContain('TypeError');
});

test('a request that answers is not touched', async () => {
  const res = await answerLogged(async () => new Response('ok', { status: 200 }), () => { throw new Error('should not log'); });
  expect(res.status).toBe(200);
});

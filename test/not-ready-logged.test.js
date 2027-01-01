// Flisk Traces group 63fcb5016ed1de98: a request under /api failed and nothing was logged about it.
import { test, expect, spyOn } from 'bun:test';
import { handle } from '../src/index.js';
import { fakeD1 } from './fake-d1.js';

test('an answer of "not ready yet" says in the log which route and why', async () => {
  for (const path of ['/api/v1/trends', '/api/v1/trends/products', '/api/v1/games', '/api/v1/videos', '/api/v1/websites']) {
    const said = spyOn(console, 'error').mockImplementation(() => {});
    const res = await handle(new Request('https://ranker.flisk.si' + path), { DB: fakeD1() }, { now: () => Date.UTC(2027, 0, 1) });
    expect([path, res.status]).toEqual([path, 503]);
    expect(said.mock.calls.flat().join(' ')).toContain(`${path} answered 503`);
    said.mockRestore();
  }
});

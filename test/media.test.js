import { expect, test } from 'bun:test';
import { handle } from '../src/index.js';
import { clean } from '../src/media.js';
import { previewed, coverPage } from '../scripts/previews.mjs';
import { discussed, framable, games, talks, videoOf, run, websites, madeWith, website } from '../scripts/media.mjs';
import { expectDescribed } from './described.js';
import { fakeD1 } from './fake-d1.js';

const NOW = Date.parse('2026-12-31T12:00:00Z');
const answer = (o) => Response.json(o);
const pause = async () => {};
const web = async (url) => {
  const u = String(url);
  if (new URL(u).hostname === 'pond.example') return new Response('<meta property="og:image" content="/og.png">');
  if (['cool.example', 'play.example'].includes(new URL(u).hostname)) return new Response('<title>x</title>');
  if (u.includes('search_by_date')) return answer({ hits: [
    { url: 'https://pond.example/', title: 'Show HN: Pond – fish in your tab', story_text: 'I built it with Claude Opus 5.6.', points: 6, objectID: '6', created_at: '2026-12-30T08:00:00Z' },
    { url: 'https://cool.example/', title: 'Show HN: A wall in 3D', points: 300, objectID: '7', created_at: '2026-12-29T08:00:00Z' },
    { url: 'https://gone.example/', title: 'Show HN: Made with GPT-6.3, then gone', points: 40, objectID: '8', created_at: '2026-12-29T08:00:00Z' },
    { url: 'https://play.example/', title: 'Show HN: Tiny Chess – one move a day', points: 9, objectID: '4', created_at: '2026-12-31T08:00:00Z' },
    { url: 'https://store.steampowered.com/app/1/', title: 'Show HN: My narrative game', points: 90, objectID: '9', created_at: '2026-12-31T08:00:00Z' },
    { url: 'https://term.example/', title: 'Show HN: A terminal idle game', points: 90, objectID: '10', created_at: '2026-12-31T08:00:00Z' },
    { url: 'https://www.play.example/again', title: 'Show HN: Tiny Chess is growing', points: 3, objectID: '11', created_at: '2026-12-20T08:00:00Z' },
    { url: 'https://github.com/a/engine', title: 'Show HN: My game engine', points: 50, objectID: '5', created_at: '2026-12-31T08:00:00Z' },
  ] });
  if (u.includes('algolia')) return answer({ hits: new URL(u).searchParams.get('query') === 'youtube.com' ? [
    { url: 'https://www.youtube.com/watch?v=abcdefghijk', title: 'Old and big', points: 300, num_comments: 4, objectID: '1', created_at: '2026-12-20T00:00:00Z' },
    { url: 'https://youtube.com/watch?v=lmnopqrstuv&t=3', title: 'New and rising', points: 200, objectID: '2', created_at: '2026-12-31T06:00:00Z' },
    { url: 'https://example.com/youtube.com', title: 'Not a video', points: 900, objectID: '3', created_at: '2026-12-31T06:00:00Z' },
  ] : [] });
  if (u.endsWith('catalog.json') || u.endsWith('sites.json')) return answer([]);
  if (u.includes('media.ccc.de')) return answer({ events: [
    { guid: 'a', title: 'Talk', frontend_link: 'https://media.ccc.de/v/a', view_count: 10, release_date: '2026-12-30' },
    { guid: 'b', title: 'Years old', frontend_link: 'https://media.ccc.de/v/b', view_count: 99999, release_date: '2020-01-01' },
  ] });
  return new Response('', { status: 404 });
};
const deps = { fetch: web, pause, now: () => NOW, least: 1, shoot: async () => new Uint8Array([0xff, 0xd8, ...Array(4000).fill(1)]) };

test('games: browser games only, one for each site, with no store and nothing to install', async () => {
  const { items, more } = await games(deps);
  expect(items).toMatchObject([{ title: 'Tiny Chess', about: 'one move a day', by: 'play.example' }]);
  expect(more).toEqual([]);
  await expect(games({ ...deps, least: undefined })).rejects.toThrow('browser games');
});

test('videos: only real video addresses, a rising one above an older bigger one', async () => {
  expect((await discussed(deps)).map((v) => v.title)).toEqual(['New and rising', 'Old and big']);
  expect((await talks(deps)).map((v) => v.title)).toEqual(['Talk']);
  expect(videoOf('https://youtu.be/abcdefghijk').url).toBe('https://www.youtube.com/watch?v=abcdefghijk');
  expect(videoOf('https://youtube.com/@someone')).toBeNull();
  expect(videoOf('https://notyoutube.com/watch?v=abcdefghijk')).toBeNull();
});

test('websites: the maker says which model made it, or it is very highly voted; a page that is gone is left out', async () => {
  const { items, more } = await websites(deps);
  expect(items).toMatchObject([{ title: 'Pond', made: 'Claude Opus 5.6', image: 'https://pond.example/og.png' }]);
  expect(more.map((s) => s.title)).toEqual(['A wall in 3D']);
  expect(madeWith('An editor for people who use Claude Code')).toBe('');
  expect(madeWith('Vibe-coded entirely with GPT-6.3 Astra last night')).toBe('GPT-6.3');
  expect(website('https://github.com/a/b')).toBe(false);
});

test('a list is cleaned before it is kept', () => {
  expect(clean({ items: [{ title: 'x', url: 'javascript:alert(1)' }, { title: 'Online casino', url: 'https://a.example/' }] })).toBeNull();
  expect(clean({ items: [{ title: 'x', url: 'https://a.example/', image: 'http://plain.example/i.png', points: 'many' }] }).items[0]).toMatchObject({ rank: 1, image: '', points: null });
});

test('posted lists are read back through the API, cleaned', async () => {
  const env = { DB: fakeD1(), INGEST_KEY: 'k' };
  const ask = (path, init) => handle(new Request(`https://ranker.flisk.si${path}`, init), env, { fetch: async () => new Response('', { status: 404 }), now: () => NOW });
  await expectDescribed(await ask('/api/v1/games'), '/api/v1/games', 503);
  const post = (url, init) => (String(url).startsWith('https://ranker.flisk.si/') ? ask(String(url).slice('https://ranker.flisk.si'.length), init) : web(url));
  await run({ env: { INGEST_KEY: 'k' }, deps: { ...deps, fetch: post } });
  const got = await expectDescribed(await ask('/api/v1/games'), '/api/v1/games', 200);
  expect(got.items[0].title).toBe('Tiny Chess');
  expect((await expectDescribed(await ask('/api/v1/videos'), '/api/v1/videos', 200)).more).toHaveLength(1);
  expect((await ask('/api/view?name=games', { method: 'POST', body: '{}' })).status).toBe(401);
});

test('a source that fails turns the run red and does not stop the other list', async () => {
  const posted = [];
  const fetch = async (url, init) => {
    if (init?.method === 'POST') { const name = new URL(url).searchParams.get('name'); if (name) posted.push(name); return answer({ saved: 1 }); }
    return String(url).includes('query=arcade') ? new Response('', { status: 500 }) : web(url);
  };
  await expect(run({ env: { INGEST_KEY: 'k' }, deps: { ...deps, fetch } })).rejects.toThrow('games:');
  expect(posted).toEqual(['videos', 'websites']);
});

test('a game is listed only when its site may be framed', () => {
  expect(framable(new Headers())).toBe(true);
  expect(framable(new Headers({ 'content-security-policy': 'frame-ancestors *' }))).toBe(true);
  expect(framable(new Headers({ 'x-frame-options': 'SAMEORIGIN' }))).toBe(false);
  expect(framable(new Headers({ 'content-security-policy': "default-src 'self'; frame-ancestors 'self'" }))).toBe(false);
});

test('no card without a picture: a screenshot stands in, and a row that cannot have one is left out', async () => {
  const env = { DB: fakeD1(), INGEST_KEY: 'k' };
  const ask = (url, init) => handle(new Request(url, init), env, { fetch: async () => new Response('', { status: 404 }), now: () => NOW });
  const ctx = { site: 'https://ranker.flisk.si', token: 'k', shoot: async (url) => (url.includes('dead') ? null : deps.shoot()), deps: { fetch: async (url, init) => (init?.method === 'POST' ? ask(url, init) : new Response('', { status: 404 })) } };
  const got = await previewed({ items: [{ url: 'https://a.example/', image: 'https://a.example/broken.png' }, { url: 'https://dead.example/', image: '' }], more: [] }, ctx);
  expect(got.items).toHaveLength(1);
  const shown = await ask(got.items[0].image);
  expect([shown.status, shown.headers.get('content-type'), (await shown.arrayBuffer()).byteLength]).toEqual([200, 'image/jpeg', 4002]);
  expect(coverPage('<b>', 'https://a.example/x')).toContain('&#60;b&#62;');
  expect((await ask('https://ranker.flisk.si/api/preview?key=x', { method: 'POST', body: 'x' })).status).toBe(401);
});

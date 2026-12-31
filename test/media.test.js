import { expect, test } from 'bun:test';
import { handle } from '../src/index.js';
import { clean } from '../src/media.js';
import { discussed, games, talks, videoOf, run, websites, madeWith, website } from '../scripts/media.mjs';
import { expectDescribed } from './described.js';
import { fakeD1 } from './fake-d1.js';

const NOW = Date.parse('2026-12-31T12:00:00Z');
const answer = (o) => Response.json(o);
const pause = async () => {};
const chart = Array.from({ length: 30 }, (_, i) => ({ rank: i + 1, appid: i + 1, last_week_rank: i + 1, peak_in_game: 1000 - i }));
chart[9].last_week_rank = 25;
chart[19].last_week_rank = -1;
const web = async (url) => {
  const u = String(url);
  if (u.includes('featuredcategories')) return answer({ new_releases: { items: [{ id: 99, name: 'Game 99' }, { id: 1, name: 'Game 1' }, { id: 98, name: '游戏' }] } });
  if (new URL(u).hostname === 'pond.example') return new Response('<meta property="og:image" content="/og.png">');
  if (new URL(u).hostname === 'cool.example') return new Response('<title>x</title>');
  if (u.includes('search_by_date')) return answer({ hits: [
    { url: 'https://pond.example/', title: 'Show HN: Pond – fish in your tab', story_text: 'I built it with Claude Opus 5.6.', points: 6, objectID: '6', created_at: '2026-12-30T08:00:00Z' },
    { url: 'https://cool.example/', title: 'Show HN: A wall in 3D', points: 300, objectID: '7', created_at: '2026-12-29T08:00:00Z' },
    { url: 'https://gone.example/', title: 'Show HN: Made with GPT-6.3, then gone', points: 40, objectID: '8', created_at: '2026-12-29T08:00:00Z' },
    { url: 'https://play.example/', title: 'Show HN: Tiny Chess – one move a day', points: 9, objectID: '4', created_at: '2026-12-31T08:00:00Z' },
    { url: 'https://github.com/a/engine', title: 'Show HN: My game engine', points: 50, objectID: '5', created_at: '2026-12-31T08:00:00Z' },
  ] });
  if (u.includes('GetMostPlayedGames')) return answer({ response: { ranks: chart } });
  if (u.includes('appdetails')) {
    const id = Number(/appids=(\d+)/.exec(u)[1]);
    return answer({ [id]: { success: id !== 2, data: { type: 'game', name: `Game ${id}`, short_description: 'Fast &amp; fun', header_image: `https://cdn.example/${id}.jpg`, developers: ['Maker'], content_descriptors: { ids: id === 3 ? [3] : [] } } } });
  }
  if (u.includes('algolia')) return answer({ hits: new URL(u).searchParams.get('query') === 'youtube.com' ? [
    { url: 'https://www.youtube.com/watch?v=abcdefghijk', title: 'Old and big', points: 300, num_comments: 4, objectID: '1', created_at: '2026-12-20T00:00:00Z' },
    { url: 'https://youtube.com/watch?v=lmnopqrstuv&t=3', title: 'New and rising', points: 200, objectID: '2', created_at: '2026-12-31T06:00:00Z' },
    { url: 'https://example.com/youtube.com', title: 'Not a video', points: 900, objectID: '3', created_at: '2026-12-31T06:00:00Z' },
  ] : [] });
  if (u.includes('media.ccc.de')) return answer({ events: [
    { guid: 'a', title: 'Talk', frontend_link: 'https://media.ccc.de/v/a', view_count: 10, release_date: '2026-12-30' },
    { guid: 'b', title: 'Years old', frontend_link: 'https://media.ccc.de/v/b', view_count: 99999, release_date: '2020-01-01' },
  ] });
  return new Response('', { status: 404 });
};
const deps = { fetch: web, pause, now: () => NOW };

test('games: new releases, then new on the chart, then climbers; adult and unreadable ones are left out', async () => {
  const { items } = await games(deps);
  expect(items.slice(0, 4).map((g) => g.title)).toEqual(['Game 99', 'Game 20', 'Game 10', 'Game 1']);
  expect(items[2].climbed).toBe(15);
  expect(items.map((g) => g.title)).not.toContain('Game 2');
  expect(items.map((g) => g.title)).not.toContain('Game 3');
  expect(items[0].about).toBe('Fast & fun');
  expect((await games(deps)).more).toMatchObject([{ title: 'Tiny Chess', about: 'one move a day', by: 'play.example' }]);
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
  expect(clean({ items: [{ title: 'x', url: 'https://a.example/', image: 'http://plain.example/i.png', players: 'many' }] }).items[0]).toMatchObject({ rank: 1, image: '', players: null });
});

test('posted lists are read back through the API, cleaned', async () => {
  const env = { DB: fakeD1(), INGEST_KEY: 'k' };
  const ask = (path, init) => handle(new Request(`https://ranker.flisk.si${path}`, init), env, { fetch: async () => new Response('', { status: 404 }), now: () => NOW });
  await expectDescribed(await ask('/api/v1/games'), '/api/v1/games', 503);
  const post = (url, init) => (String(url).startsWith('https://ranker.flisk.si/') ? ask(String(url).slice('https://ranker.flisk.si'.length), init) : web(url));
  await run({ env: { INGEST_KEY: 'k' }, deps: { ...deps, fetch: post } });
  const got = await expectDescribed(await ask('/api/v1/games'), '/api/v1/games', 200);
  expect([got.items[0].title, got.more[0].title]).toEqual(['Game 99', 'Tiny Chess']);
  expect((await expectDescribed(await ask('/api/v1/videos'), '/api/v1/videos', 200)).more).toHaveLength(1);
  expect((await ask('/api/view?name=games', { method: 'POST', body: '{}' })).status).toBe(401);
});

test('a source that fails turns the run red and does not stop the other list', async () => {
  const posted = [];
  const fetch = async (url, init) => {
    if (init?.method === 'POST') { posted.push(new URL(url).searchParams.get('name')); return answer({ saved: 1 }); }
    return String(url).includes('steampowered') ? new Response('', { status: 500 }) : web(url);
  };
  await expect(run({ env: { INGEST_KEY: 'k' }, deps: { ...deps, fetch } })).rejects.toThrow('games:');
  expect(posted).toEqual(['videos', 'websites']);
});

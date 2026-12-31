// The daily scanners for trending games and videos (docs/adr/0014). No key is needed for any source.
//   INGEST_KEY=... bun scripts/media.mjs            reads the sources and posts both lists to ranker.flisk.si
//   bun scripts/media.mjs --print                   reads the sources and prints what it would post
// A source that does not answer fails the run and leaves the list that is already there.
const UA = { 'user-agent': 'flisk-ranker (https://ranker.flisk.si)' };
const STEAM = 'https://api.steampowered.com/ISteamChartsService/GetMostPlayedGames/v1/';
const STORE = 'https://store.steampowered.com/api/appdetails?appids=';
const HN = 'https://hn.algolia.com/api/v1/search';
const CCC = 'https://media.ccc.de/public/events/';
const NEW = 'https://store.steampowered.com/api/featuredcategories?cc=us&l=english';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export async function getJson(url, { fetch: f = fetch, pause = wait } = {}) {
  for (let turn = 1; ; turn++) {
    const res = await f(url, { headers: UA, signal: AbortSignal.timeout(20000) }).catch((e) => ({ ok: false, status: e.message }));
    if (res.ok) return res.json();
    if (turn === 3) throw Object.assign(new Error(`${url} answered ${res.status}`), { status: res.status });
    await pause(turn * 5000);
  }
}

/** One game as the store tells it, or null when it is not a game, not for everybody, or gone. */
async function stored(appid, deps) {
  // A game the store does not know answers success: false. A store that refuses or is down fails the run,
  // so a list cut short is never posted over a whole one.
  const d = (await getJson(`${STORE}${appid}&l=english&cc=us`, deps))?.[appid];
  await (deps.pause || wait)(1500); // the store allows about 200 requests in five minutes
  if (!d?.success || d.data?.type !== 'game') return null;
  // Steam's own marks 3 and 4: adult only, and frequent nudity or sexual content.
  if (d.data.content_descriptors?.ids?.some((id) => id === 3 || id === 4)) return null;
  return {
    title: d.data.name, url: `https://store.steampowered.com/app/${appid}/`, image: d.data.header_image,
    about: decode(d.data.short_description), by: (d.data.developers || []).slice(0, 2).join(', '),
  };
}

/** What is new on Steam, then the games climbing its most played chart, then the rest of the chart. */
export async function played(deps = {}) {
  const ranks = (await getJson(STEAM, deps))?.response?.ranks || [];
  if (ranks.length < 20) throw new Error(`Steam's chart has only ${ranks.length} games`);
  const chart = [];
  for (const g of ranks.slice(0, 100)) {
    const x = await stored(g.appid, deps);
    if (!x) continue;
    const fresh = !(g.last_week_rank > 0);
    chart.push({ ...x, players: g.peak_in_game, climbed: fresh ? null : g.last_week_rank - g.rank, fresh, place: g.rank });
  }
  if (chart.length < 20) throw new Error(`only ${chart.length} games could be read from the Steam store`);
  const lift = (x) => (x.fresh ? 1000 : Math.max(0, x.climbed));
  chart.sort((a, b) => lift(b) - lift(a) || a.place - b.place);
  const releases = [];
  const ids = new Set(ranks.map((g) => g.appid));
  for (const r of (await getJson(NEW, deps))?.new_releases?.items || []) {
    // A name this page's readers can read, and not one already on the chart.
    if (ids.has(r.id) || /[\u3040-\u9fff\uac00-\ud7af]/.test(r.name)) continue;
    ids.add(r.id);
    const x = await stored(r.id, deps);
    if (x) releases.push({ ...x, released: true });
  }
  // Ranker keeps 100 rows: the new releases, then as much of the chart as fits.
  return [...releases, ...chart.map(({ place, ...x }) => x)].slice(0, 100);
}

const HOUR = 3600000;
const search = async (params, deps) => (await getJson(`${HN}${params.sort === 'date' ? '_by_date' : ''}?${new URLSearchParams(params.q)}`, deps))?.hits || [];

/** Games for the browser that their makers showed on Hacker News in the last 30 days, the newest first. */
export async function shown(deps = {}) {
  const since = Math.floor((deps.now || Date.now)() / 1000) - 30 * 86400;
  const hits = await search({ sort: 'date', q: { tags: 'show_hn', query: 'game', numericFilters: `created_at_i>${since},points>2`, hitsPerPage: '200' } }, deps);
  return hits.filter((h) => playable(h.title, h.url)).slice(0, 40).map((h) => {
    const [name, ...rest] = decode(h.title).replace(/^Show HN:\s*/i, '').split(/\s+[–—-]\s+|:\s+/);
    return { title: name, about: rest.join(', '), url: h.url, by: new URL(h.url).hostname.replace(/^www\./, ''), points: h.points, comments: h.num_comments || 0, discuss: `https://news.ycombinator.com/item?id=${h.objectID}`, published: h.created_at };
  });
}

/** Whether a title and address look like a game one can open and play, not a tool for making games. */
export function playable(title, url) {
  if (!/^https:\/\//.test(url || '') || /^https:\/\/(www\.)?(github\.com|youtube\.com|youtu\.be|apps\.apple\.com|play\.google\.com)\//.test(url)) return false;
  return /\b(game|games|puzzle|chess|arcade|roguelike|platformer|wordle|sudoku)\b/i.test(title) && !/\b(engine|editor|framework|library|template|sdk|assets?|server|course|tutorial|theory)\b/i.test(title);
}

export const games = async (deps = {}) => ({ items: await played(deps), more: await shown(deps) });

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" };
export const decode = (s) => String(s ?? '').replace(/&(amp|lt|gt|quot|apos|#39);/g, (_, e) => ENTITIES[e]);

/** The video an address points at, as one address and a picture, or null. */
export function videoOf(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  const host = u.hostname.replace(/^(www|m)\./, '');
  let id = '';
  if (host === 'youtu.be') id = u.pathname.slice(1);
  if (host === 'youtube.com') id = u.pathname === '/watch' ? u.searchParams.get('v') || '' : /^\/(?:shorts|live|embed)\/([^/]+)/.exec(u.pathname)?.[1] || '';
  if (/^[\w-]{11}$/.test(id)) return { url: `https://www.youtube.com/watch?v=${id}`, image: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, by: 'YouTube' };
  const vimeo = host === 'vimeo.com' && /^\/(\d+)\/?$/.exec(u.pathname);
  return vimeo ? { url: `https://vimeo.com/${vimeo[1]}`, image: '', by: 'Vimeo' } : null;
}

/** Videos that Hacker News voted up in the last 14 days, the most points for their age first. */
export async function discussed(deps = {}) {
  const now = (deps.now || Date.now)();
  const since = Math.floor(now / 1000) - 14 * 86400;
  const seen = new Map();
  for (const query of ['youtube.com', 'youtu.be', 'vimeo.com']) {
    const q = new URLSearchParams({ tags: 'story', query, restrictSearchableAttributes: 'url', numericFilters: `created_at_i>${since},points>4`, hitsPerPage: '200' });
    for (const h of (await getJson(`${HN}?${q}`, deps))?.hits || []) {
      const v = videoOf(h.url);
      if (!v || (seen.get(v.url)?.points ?? -1) >= h.points) continue;
      const age = Math.max(0, now - Date.parse(h.created_at)) / HOUR;
      seen.set(v.url, { ...v, title: decode(h.title), points: h.points, comments: h.num_comments || 0, discuss: `https://news.ycombinator.com/item?id=${h.objectID}`, published: h.created_at, heat: h.points / (age + 48) });
    }
  }
  if (!seen.size) throw new Error('Hacker News gave no video');
  return [...seen.values()].sort((a, b) => b.heat - a.heat).slice(0, 80).map(({ heat, ...x }) => x);
}

/** New conference talks, the most watched first. */
export async function talks(deps = {}) {
  const now = (deps.now || Date.now)();
  const all = (await Promise.all(['recent', `popular?year=${new Date(now).getUTCFullYear()}`].map((p) => getJson(CCC + p, deps)))).flatMap((r) => r?.events || []);
  const fresh = [...new Map(all.filter((e) => now - Date.parse(e.release_date || e.date) < 60 * 864e5).map((e) => [e.guid, e])).values()];
  return fresh.sort((a, b) => (b.view_count || 0) - (a.view_count || 0)).slice(0, 40).map((e) => ({
    title: e.title, url: e.frontend_link, image: e.thumb_url, about: e.subtitle || e.description, by: e.conference_title || 'media.ccc.de',
    views: e.view_count, published: e.release_date || e.date,
  }));
}

export async function run({ print = false, env = process.env, deps = {} } = {}) {
  const site = env.RANKER_URL || 'https://ranker.flisk.si';
  if (!print && !env.INGEST_KEY) throw new Error('INGEST_KEY is not set');
  const failed = [];
  // Each list on its own: games that cannot be read must not hold the videos back.
  for (const [name, read] of [['videos', async () => ({ items: await discussed(deps), more: await talks(deps) })], ['games', () => games(deps)]]) {
    try {
      const list = await read();
      if (print) { console.log(JSON.stringify(list, null, 1)); continue; }
      const res = await (deps.fetch || fetch)(`${site}/api/view?name=${name}`, { method: 'POST', headers: { authorization: `Bearer ${env.INGEST_KEY}`, ...UA }, body: JSON.stringify(list) });
      if (!res.ok) throw new Error(`ranker answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
      console.log(`${name}: ${list.items.length} items${list.more.length ? ` and ${list.more.length} more` : ''}`);
    } catch (e) { failed.push(`${name}: ${e.message}`); }
  }
  if (failed.length) throw new Error(failed.join('; '));
}

if (import.meta.main) run({ print: process.argv.includes('--print') }).catch((e) => { console.error(e.message); process.exit(1); });

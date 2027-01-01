// The daily scanners for trending games, videos and websites (docs/adr/0014, 0015). No key is needed for any source.
//   INGEST_KEY=... bun scripts/media.mjs            reads the sources and posts the lists to ranker.flisk.si
//   bun scripts/media.mjs --print                   reads the sources and prints what it would post
// A source that does not answer fails the run and leaves the list that is already there.
const UA = { 'user-agent': 'flisk-ranker (https://ranker.flisk.si)' };
import { catalogs, chrome, previewed } from './previews.mjs';

const HN = 'https://hn.algolia.com/api/v1/search';
const CCC = 'https://media.ccc.de/public/events/';

const BSKY = 'https://api.bsky.app/xrpc/app.bsky.feed.searchPosts';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export async function getJson(url, { fetch: f = fetch, pause = wait } = {}) {
  for (let turn = 1; ; turn++) {
    const res = await f(url, { headers: UA, signal: AbortSignal.timeout(20000) }).catch((e) => ({ ok: false, status: e.message }));
    if (res.ok) return res.json();
    if (turn === 3) throw Object.assign(new Error(`${url} answered ${res.status}`), { status: res.status });
    await pause(turn * 5000);
  }
}

const HOUR = 3600000;
const search = async (params, deps) => (await getJson(`${HN}${params.sort === 'date' ? '_by_date' : ''}?${new URLSearchParams(params.q)}`, deps))?.hits || [];

// Games are browser games only (docs/adr/0014): no store, no download, no code to build yourself.
const ELSEWHERE = /(^|\.)(github\.com|gitlab\.com|steampowered\.com|steamcommunity\.com|epicgames\.com|gog\.com|nintendo\.com|playstation\.com|xbox\.com|apple\.com|google\.com|microsoft\.com|youtube\.com|youtu\.be|reddit\.com|x\.com|twitter\.com|medium\.com|substack\.com|npmjs\.com|pypi\.org|crates\.io)$/;

/** Whether a title and address look like a game one can open and play in a browser, not a tool, a download or a console game. */
export function playable(title, url) {
  let u;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== 'https:' || ELSEWHERE.test(u.hostname)) return false;
  return /\b(game|games|puzzle|chess|arcade|roguelike|platformer|wordle|sudoku)\b/i.test(title)
    && !/\b(engine|editor|framework|library|template|sdk|assets?|server|course|tutorial|theory|bench|benchmark|harness|ui|streaming|launcher|terminal|tui|cli|console|nintendo|steam|android|ios|iphone|desktop|discord|maker|reader|coach|watch)\b/i.test(title);
}

/**
 * Browser games their makers showed on Hacker News in the last 60 days. `items` are the trending ones: the most
 * points and comments for their age. `more` are the newest of the rest. One row for each site.
 */
export async function games(deps = {}) {
  const now = (deps.now || Date.now)();
  const since = Math.floor(now / 1000) - 60 * 86400;
  const sites = new Map();
  for (const query of ['game', 'puzzle', 'arcade', 'chess']) {
    for (const h of await search({ sort: 'date', q: { tags: 'show_hn', query, numericFilters: `created_at_i>${since},points>2`, hitsPerPage: '200' } }, deps)) {
      const title = decode(h.title).replace(/^Show HN:\s*/i, '');
      if (!playable(title, h.url)) continue;
      const host = new URL(h.url).hostname.replace(/^www\./, '');
      const [name, ...rest] = title.split(/\s+[–—-]\s+|:\s+/);
      const comments = h.num_comments || 0;
      const heat = (h.points + comments) / (Math.max(0, now - Date.parse(h.created_at)) / (24 * HOUR) + 3);
      if (sites.get(host)?.heat >= heat) continue;
      sites.set(host, { title: name, about: rest.join(', '), url: h.url, by: host, points: h.points, comments, discuss: `https://news.ycombinator.com/item?id=${h.objectID}`, published: h.created_at, heat });
    }
  }
  // A game opens on a page of games.flisk.si, so only one that may be shown inside it is listed.
  const all = (await pictured([...sites.values()].sort((a, b) => b.heat - a.heat), deps, true)).map(({ heat, ...x }) => x);
  const newest = (a, b) => String(b.published).localeCompare(String(a.published));
  const out = { items: all.slice(0, 48), more: all.slice(48).sort(newest).slice(0, 48) };
  // A search that answers with next to nothing must not replace a full list.
  if (out.items.length < (deps.least ?? 20)) throw new Error(`only ${out.items.length} browser games were found`);
  return out;
}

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

// The maker's own words that a model made it (docs/adr/0015). Naming a model is not enough: the words must say it built the thing.
const MODEL = String.raw`(?:Claude(?: Code)?(?: (?:Opus|Sonnet|Fable|Haiku))?|Opus|Sonnet|Fable|GPT|Codex|Gemini)(?:[ -]?\d+(?:\.\d+)?)?`;
const MADE = new RegExp(String.raw`\b(?:built|made|coded|created|generated|designed|written|vibe[- ]?coded|one[- ]?shot(?:ted)?)\b[^.!?\n]{0,60}?\b(?:with|by|using)\s+(?:only |just |mostly |entirely )?(?:Anthropic's |OpenAI's |Google's )?(${MODEL})\b`, 'i');
export const madeWith = (words) => MADE.exec(String(words ?? ''))?.[1].replace(/\s+/g, ' ') || '';

/** An address that is a site one can open: not code, a video, a store or a post. */
export function website(url) {
  let u;
  try { u = new URL(url); } catch { return false; }
  return u.protocol === 'https:' && !/(^|\.)(github\.com|gitlab\.com|youtube\.com|youtu\.be|vimeo\.com|apple\.com|google\.com|x\.com|twitter\.com|reddit\.com|medium\.com|substack\.com|bsky\.app|arxiv\.org|huggingface\.co|npmjs\.com)$/.test(u.hostname);
}

const plain = (s) => decode(String(s ?? '').split("<").map((part, i) => (!i ? part : /^[\s\d=-]/.test(part) ? "<" + part : ' ' + part.slice(part.indexOf(">") + 1))).join("").replace(/&#x2F;/g, '/').replace(/&#x27;/g, "'"));
const COOL = 120;

/** "Show HN" sites: those whose maker says a model made them, and those voted very high. */
async function shownSites(deps) {
  const since = Math.floor((deps.now || Date.now)() / 1000) - 30 * 86400;
  const asks = [...['Claude', 'Opus', 'GPT', 'Codex', 'Gemini', 'Fable', 'vibe coded'].map((query) => ({ query, numericFilters: `created_at_i>${since},points>2` })), { numericFilters: `created_at_i>${since},points>=${COOL}` }];
  const found = new Map();
  for (const q of asks) {
    for (const h of await search({ sort: 'date', q: { tags: 'show_hn', hitsPerPage: '200', ...q } }, deps)) {
      if (!website(h.url)) continue;
      const [title, ...rest] = decode(h.title).replace(/^Show HN:\s*/i, '').split(/\s+[–—-]\s+|:\s+/);
      const made = madeWith(`${decode(h.title)}. ${plain(h.story_text)}`);
      if (!made && !(h.points >= COOL)) continue;
      found.set(h.url, { title, about: rest.join(', ') || plain(h.story_text).slice(0, 240), url: h.url, made, by: new URL(h.url).hostname.replace(/^www\./, ''), points: h.points, comments: h.num_comments || 0, discuss: `https://news.ycombinator.com/item?id=${h.objectID}`, published: h.created_at });
    }
  }
  return [...found.values()];
}

/** Sites linked from liked Bluesky posts that say a model made them. Bluesky may refuse a search without an account: then none. */
export async function skeeted(deps = {}) {
  const found = new Map();
  try {
    const since = new Date((deps.now || Date.now)() - 14 * 86400000).toISOString();
    for (const q of ['"built with Claude"', '"made with Claude"', 'Opus built', '"vibe coded"']) {
      for (const p of (await getJson(`${BSKY}?${new URLSearchParams({ q, sort: 'top', since, limit: '50' })}`, deps))?.posts || []) {
        const link = p.embed?.external;
        const made = madeWith(p.record?.text);
        const rkey = /\/app\.bsky\.feed\.post\/([a-z0-9]+)$/.exec(p.uri || '')?.[1];
        if (!made || !rkey || !(p.likeCount >= 10) || !website(link?.uri)) continue;
        found.set(link.uri, { title: link.title || new URL(link.uri).hostname, about: link.description, url: link.uri, image: link.thumb, made, by: new URL(link.uri).hostname.replace(/^www\./, ''), points: p.likeCount, comments: p.replyCount || 0, discuss: `https://bsky.app/profile/${p.author?.handle}/post/${rkey}`, published: p.record?.createdAt });
      }
    }
  } catch (e) { console.warn(`Bluesky was not read: ${e.message}`); }
  return [...found.values()];
}

/** Whether an answer lets games.flisk.si show the page inside its own. */
export function framable(headers) {
  if (headers.get('x-frame-options')) return false;
  const rules = /frame-ancestors([^;,]*)/i.exec(headers.get('content-security-policy') || '');
  return !rules || rules[1].trim().split(/\s+/).some((s) => s === '*' || s === 'https:');
}

/** The site's own share picture, or '' when it has none. Null when the page is gone, or cannot be framed and has to be. */
async function picture(url, { fetch: f = fetch } = {}, framed = false) {
  const res = await f(url, { headers: UA, signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (framed && !(res?.ok && framable(res.headers))) return null;
  if (!res) return '';
  if (res.status === 404 || res.status === 410) return null;
  const head = res.ok ? (await res.text().catch(() => '')).slice(0, 200000) : '';
  const tag = /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*>/i.exec(head)?.[0] || '';
  const src = decode(/content=["']([^"']+)["']/i.exec(tag)?.[1] || '');
  try { const at = new URL(src, url); return src && at.protocol === 'https:' ? at.href : ''; } catch { return ''; }
}

/** Each row with its site's share picture; a row whose page is gone is left out. */
async function pictured(list, deps, framed) {
  return (await Promise.all(list.map(async (s) => { const image = await picture(s.url, deps, framed); return image === null ? null : { ...s, image: image || s.image || '' }; }))).filter(Boolean);
}

/** Websites: `items` say a model made them (Claude Opus first), `more` are the very highly voted ones. Newest first. */
export async function websites(deps = {}) {
  const all = new Map([...await skeeted(deps), ...await shownSites(deps)].map((s) => [s.url, s]));
  if (!all.size) throw new Error('no website was found');
  const newest = (a, b) => String(b.published).localeCompare(String(a.published));
  const opus = (s) => (/opus/i.test(s.made) ? 0 : 1);
  const some = [...all.values()].sort(newest);
  const items = some.filter((s) => s.made).sort((a, b) => opus(a) - opus(b) || newest(a, b)).slice(0, 40);
  const more = some.filter((s) => !s.made).slice(0, 30);
  return { items: await pictured(items, deps), more: await pictured(more, deps) };
}

export async function run({ print = false, env = process.env, deps = {} } = {}) {
  const site = env.RANKER_URL || 'https://ranker.flisk.si';
  if (!print && !env.INGEST_KEY) throw new Error('INGEST_KEY is not set');
  const failed = [];
  // One browser for the run, started only when something is posted.
  const browser = print ? null : deps.shoot ? { shoot: deps.shoot, close() {} } : await chrome();
  const ctx = { site, token: env.INGEST_KEY, shoot: browser?.shoot, cover: browser?.cover, deps };
  // Each list on its own: games that cannot be read must not hold the videos back.
  for (const [name, read] of [['videos', async () => ({ items: await discussed(deps), more: await talks(deps) })], ['games', () => games(deps)], ['websites', () => websites(deps)]]) {
    try {
      const found = await read();
      if (print) { console.log(JSON.stringify(found, null, 1)); continue; }
      const list = await previewed(found, ctx);
      const res = await (deps.fetch || fetch)(`${site}/api/view?name=${name}`, { method: 'POST', headers: { authorization: `Bearer ${env.INGEST_KEY}`, ...UA }, body: JSON.stringify(list) });
      if (!res.ok) throw new Error(`ranker answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
      console.log(`${name}: ${list.items.length} items${list.more.length ? ` and ${list.more.length} more` : ''}`);
    } catch (e) { failed.push(`${name}: ${e.message}`); }
  }
  if (!print) {
    try {
      const { checked, none, bare } = await catalogs(ctx);
      if (ctx.cover && bare.length) failed.push(`no picture and no cover: ${bare.join(', ')}`);
      console.log(`previews: ${checked} entries checked${none.length ? `, a drawn cover for ${none.join(', ')}` : ''}`);
    } catch (e) { failed.push(`previews: ${e.message}`); }
    await browser.close();
  }
  if (failed.length) throw new Error(failed.join('; '));
}

if (import.meta.main) run({ print: process.argv.includes('--print') }).catch((e) => { console.error(e.message); process.exit(1); });

// Trending games, videos and websites (docs/adr/0014, 0015). The daily job (scripts/media.mjs) builds one list of each and
// posts it to /api/view?name=games|videos|websites. Here the lists are only cleaned again, because their words are other people's, and read back.
import { isBlocked, reviewWord } from './gate.js';

export const MEDIA = ['games', 'videos', 'websites'];
// The job runs daily; GitHub runs schedules late, and a list a few days old is still worth more than an empty page.
const KEPT = 8 * 864e5;

const text = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const address = (v) => (/^https:\/\/[^\s"'<>\\]+$/.test(String(v ?? '')) && String(v).length <= 500 ? String(v) : '');
const count = (v) => (Number.isFinite(v) && v >= 0 ? Math.round(v) : null);

function item(x) {
  const out = {
    title: text(x.title, 200), url: address(x.url), image: address(x.image), about: text(x.about, 240), by: text(x.by, 100), made: text(x.made, 60),
    discuss: address(x.discuss), published: /^\d{4}-\d{2}-\d{2}/.test(x.published ?? '') ? x.published.slice(0, 10) : '',
    points: count(x.points), comments: count(x.comments), views: count(x.views),
  };
  // The same rules as for products: a blocked address, or a word that needs a person to look, is left out.
  return out.title && out.url && !isBlocked({ repo: '', homepage: out.url }) && !reviewWord({ name: out.title, tagline: out.about }) ? out : null;
}

/** What the job sent, cleaned: {items, more} with a rank on each row. Null when nothing usable is left. */
export function clean(body) {
  const list = (v) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x === 'object').map(item).filter(Boolean).slice(0, 100).map((x, i) => ({ rank: i + 1, ...x }));
  const items = list(body?.items), more = list(body?.more);
  return items.length || more.length ? { items, more } : null;
}

/** The saved list, or null when the job has not run or stopped long ago. */
export async function readMedia(env, name, now) {
  const rows = (await env.DB.prepare('SELECT at, data FROM views WHERE name = ? ORDER BY part').bind(name).all().catch(() => ({}))).results || [];
  if (!rows.length || now - rows[0].at > KEPT) return null;
  try { return { at: rows[0].at, ...JSON.parse(rows.map((r) => r.data).join('')) }; } catch { return null; }
}

const PICTURE_KEPT = 30 * 864e5;
export const PICTURE = /^[\w-]{1,120}$/;

/** Keeps one screenshot (docs/adr/0014). False when what was sent is not a small JPEG. */
export async function savePicture(env, key, bytes, now) {
  if (!PICTURE.test(key) || bytes.length > 300_000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;
  const name = `preview:${key}`;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM views WHERE name = ? OR (name LIKE ? AND at < ?)').bind(name, 'preview:%', now - PICTURE_KEPT),
    env.DB.prepare('INSERT INTO views (name, part, at, data) VALUES (?,?,?,?)').bind(name, 0, now, btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))),
  ]);
  return true;
}

/** The saved screenshot's bytes, or null. */
export async function readPicture(env, key) {
  const row = PICTURE.test(key) ? await env.DB.prepare('SELECT data FROM views WHERE name = ?').bind(`preview:${key}`).first().catch(() => null) : null;
  return row ? Uint8Array.from(atob(row.data), (c) => c.charCodeAt(0)) : null;
}

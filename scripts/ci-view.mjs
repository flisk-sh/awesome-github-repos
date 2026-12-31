// Run by CI after the snapshot: read the tables through the Worker, build the view here (no CPU limit) and post it back.
// Past days are kept in a cached file, so an hourly run reads only the last three days. All days are read again weekly.
// Env: INGEST_KEY, RANKER (default https://ranker.flisk.si), VIEW_CACHE (default .view-cache.json)
import { readFileSync, writeFileSync } from 'node:fs';
import { lookupText } from '../src/lookup.js';
import { buildView, rowsOf, withoutMoved } from '../src/view.js';
import { buildCatalog } from '../src/catalog.js';
import { readRules, withoutBlocked } from '../src/gate.js';
import { dayOf, withoutAwesome } from '../src/score.js';

const base = process.env.RANKER || 'https://ranker.flisk.si', key = process.env.INGEST_KEY, file = process.env.VIEW_CACHE || '.view-cache.json';
if (!key) { console.error('INGEST_KEY is required'); process.exit(1); }
const call = async (path, init = {}) => {
  const r = await fetch(base + path, { ...init, headers: { authorization: `Bearer ${key}` } });
  if (!r.ok) throw new Error(`${path} answered ${r.status}`);
  return r.json();
};

const now = Date.now(), today = dayOf(now), ago = (n) => dayOf(now - n * 864e5);
let old = null;
try { old = JSON.parse(readFileSync(file, 'utf8')); } catch {}
const keep = !!old && old.base > ago(7);
const snaps = keep ? old.snaps.filter((s) => s.day >= ago(400) && s.day < ago(2)) : [];
for (let n = keep ? 2 : 400; n >= 0; n--) snaps.push(...await call(`/api/export?table=snapshots&day=${ago(n)}`));
writeFileSync(file, JSON.stringify({ base: keep ? old.base : today, snaps, info: old?.info }));

await readRules(fetch, null);
let names = {};
try { names = JSON.parse(readFileSync(process.env.NAMES || '.repo-names.json', 'utf8')); } catch {} // the snapshot step writes it
const all = await call('/api/export?table=products'), moved = withoutMoved(all, names), products = withoutBlocked(moved);
if (all.length > moved.length) console.log(`${all.length - moved.length} listed twice, under an old and a new name: the old one is left out`);
const mentions = await call('/api/export?table=mentions');
if (!products.length || !snaps.length) throw new Error('nothing to build from');
// GitHub often answers for only part of the list in one run, so an answer is kept until a newer one, for a week at most:
// a repo that went away or private must not stay recommended.
let fresh = {};
try { fresh = JSON.parse(readFileSync(process.env.INFO || '.repo-info.json', 'utf8')); } catch {}
const info = {};
for (const p of moved) {
  const e = fresh[p.slug] ? { ...fresh[p.slug], seen: today } : old?.info?.[p.slug];
  if (e && e.seen >= ago(7)) info[p.slug] = e;
}
writeFileSync(file, JSON.stringify({ base: keep ? old.base : today, snaps, info }));
const view = buildView({ products, snaps, mentions }, today);
const catalog = buildCatalog(moved, view, info, { now });
view.extra.passed = catalog.items.flatMap((x, i) => (x.state === 'recommended' ? [moved[i].slug] : [])); // for /api/lookup
// core goes last: pages switch to the view once it is there.
for (const name of ['won', 'extra', 'core']) await call(`/api/view?name=${name}`, { method: 'POST', body: JSON.stringify(view[name]) });
// After core, and allowed to fail: a Worker older than this script refuses the name, and the rest must still be saved.
await call('/api/view?name=rivals', { method: 'POST', body: JSON.stringify(view.rivals) }).catch((e) => console.log(`competitors not saved: ${e.message}`));
await call('/api/view?name=lookup', { method: 'POST', body: lookupText(withoutAwesome(rowsOf(view.core, 'daily')), view.extra.passed) }).catch((e) => console.log(`lookup not saved: ${e.message}`));
for (const name of ['trends', 'lines']) await call(`/api/view?name=${name}`, { method: 'POST', body: JSON.stringify(view[name]) }).catch((e) => console.log(`${name} not saved: ${e.message}`));
console.log('view saved');

// catalog.json, which the workflow puts on the branch "catalog". With GitHub's answer missing for half the repos, the last file stays.
// GitHub is never asked about a website-only product.
if (Object.keys(info).length * 2 < products.filter((p) => !String(p.repo).startsWith('site/')).length) console.log('catalog not written: GitHub answered for too few repos');
else {
  writeFileSync('catalog.json', JSON.stringify(catalog));
  const count = (state) => catalog.items.filter((x) => x.state === state).length;
  console.log(`catalog written: ${count('recommended')} recommended, ${count('listed')} listed, ${count('blocked')} blocked`);
}

// Submit the repos Flisk Tools lists that Ranker does not track yet, so their pages there can show a weekly number.
// bun scripts/tools.mjs     RANKER=http://localhost:8820 to test locally
import { listed } from './listed.mjs';

// Tools' catalog, from its public repository. Skills are left out: one repository holds many of them.
export const SOURCE = 'https://raw.githubusercontent.com/flisk-sh/awesome-claude-skills/main/services/app/web/src/catalog.generated.json';
// A run adds a few at a time: the Worker's GitHub limit can be 60 calls an hour, and the day's submit cap is shared.
export const PER_RUN = 40;

const REPO = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/;

export async function run({ fetchFn = fetch, base = process.env.RANKER || 'https://ranker.flisk.si', hour = Math.floor(Date.now() / 36e5), log = console.log } = {}) {
  const res = await fetchFn(SOURCE);
  if (!res.ok) throw new Error(`Flisk Tools' catalog answered ${res.status}`);
  const repos = new Map();
  for (const e of await res.json()) if (e.kind !== 'skill' && REPO.test(e.repo || '')) repos.set(e.repo.toLowerCase(), e.repo);
  if (!repos.size) throw new Error("Flisk Tools' catalog names no repository");
  const known = await listed(fetchFn, base);
  const missing = [...repos].filter(([key]) => !known.has(key)).map(([, repo]) => repo);
  // Each hour starts somewhere else, so repos that always fail (gone, blocked, renamed) do not hold up the rest.
  const start = missing.length ? (hour * PER_RUN) % missing.length : 0;
  const batch = [...missing.slice(start), ...missing.slice(0, start)].slice(0, PER_RUN);
  let added = 0, failed = 0;
  for (const repo of batch) {
    const r = await fetchFn(`${base}/api/submit`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: `https://github.com/${repo}` }) });
    if (r.ok) added++;
    else { failed++; log(`${repo}: ${r.status}`); if (r.status === 429) break; }
  }
  log(`${repos.size} repos on Flisk Tools, ${missing.length} not listed, ${added} submitted, ${failed} failed`);
  return { missing: missing.length, added, failed };
}

if (import.meta.main) await run();

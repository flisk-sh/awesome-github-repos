// Submit the repos that Flisk's catalogs list and Ranker does not track yet, so they can show a weekly number there
// (docs/adr/0008): skills and tools from one JSON file, apps, agents and MCP servers from one small file for each entry.
// bun scripts/tools.mjs [folder...]     RANKER=http://localhost:8820 to test locally
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listed } from './listed.mjs';

// The catalog of awesome-claude-skills, from its public repository.
export const SOURCE = 'https://raw.githubusercontent.com/flisk-sh/awesome-claude-skills/main/services/app/web/src/catalog.generated.json';
// A run adds a few at a time: the Worker's GitHub limit can be 60 calls an hour, and the day's submit cap is shared.
export const PER_RUN = 40;

const REPO = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/;
const ON_GITHUB = /^https:\/\/github\.com\/([^/?#]+\/[^/?#]+)/;

/** The repository of an entry. Some skills moved, so for them the address of the file wins. Another entry may have only a site. */
export const repoOf = (e) => (e.kind === 'skill' ? ON_GITHUB.exec(e.url || '')?.[1] ?? e.repo : e.repo ?? ON_GITHUB.exec(e.site || '')?.[1]);

/** The entries in a folder with one JSON file each. A file that cannot be read is skipped: its own repository checks it. */
export const readFolder = (dir) => readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => {
  try { return [JSON.parse(readFileSync(join(dir, f), 'utf8')) ?? {}]; } catch { return []; }
});

export async function run({ fetchFn = fetch, base = process.env.RANKER || 'https://ranker.flisk.si', hour = Math.floor(Date.now() / 36e5), more = [], log = console.log } = {}) {
  const res = await fetchFn(SOURCE);
  if (!res.ok) throw new Error(`Flisk Tools' catalog answered ${res.status}`);
  const repos = new Map();
  for (const e of [...await res.json(), ...more]) {
    const repo = repoOf(e);
    if (REPO.test(repo || '')) repos.set(repo.toLowerCase(), repo);
  }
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
  log(`${repos.size} repos in Flisk's catalogs, ${missing.length} not listed, ${added} submitted, ${failed} failed`);
  return { missing: missing.length, added, failed };
}

if (import.meta.main) await run({ more: process.argv.slice(2).flatMap(readFolder) });

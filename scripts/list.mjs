// The list in README.md (docs/adr/0009): one line for each repo, under a topic. People add a line with a pull request.
//   bun scripts/list.mjs --check            is every line right?
//   bun scripts/list.mjs --new <old file>   asks GitHub about the repos that are not in the old README
//   bun scripts/list.mjs --submit           submits the repos that Ranker does not track yet, like the Submit button does
import { readFileSync } from 'node:fs';
import { slugOf } from '../src/github.js';
import COPY from '../src/ethics-rules.json';
import { isBlocked } from '../src/gate.js';
import { listed } from './listed.mjs';

export const TOPICS = ['AI agents', 'AI models', 'Tools for programmers', 'Websites and design', 'Apps', 'Games and 3D', 'Security', 'Learning'];
const REPO = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/;
const ROW = /^\| \[([^\]]+)\]\(https:\/\/github\.com\/([^)\s]+)\) \| (.+) \| (\S+) \|$/;
const TEXT_MAX = 130;

/** The live badge: the rank of this week, which links to the repo's page on Ranker. */
export const badge = (repo) => `[![Rank](https://ranker.flisk.si/badge/${slugOf(repo)}.svg?period=weekly&size=small)](https://ranker.flisk.si/p/${slugOf(repo)})`;
export const row = (repo, text) => `| [${repo}](https://github.com/${repo}) | ${text} | ${badge(repo)} |`;

/** {entries: [{repo, text, topic, line}], bad: ['README.md line 12: ...']} */
export function readList(md) {
  const entries = [], bad = [], seen = new Map();
  let topic = '';
  md.split(/\r?\n/).forEach((line, i) => {
    if (line.startsWith('## ')) topic = TOPICS.includes(line.slice(3).trim()) ? line.slice(3).trim() : '';
    // A repo outside the topics would get no check and no rank. The example is the only one.
    if (!topic && /^\s*(\||[-*]) *\[[^\]]+\]\(https:\/\/github\.com\/[^/)]+\/[^/)]+\)/.test(line) && !line.startsWith('| [owner/name]') && !line.startsWith('- Lists for')) bad.push(`README.md line ${i + 1}: put your line under one of these headings: ${TOPICS.join(', ')}`);
    if (!topic || !line.trim() || line.startsWith('## ') || line === '| Repo | What it does | This week |' || line === '| --- | --- | --- |') return;
    const say = (words) => bad.push(`README.md line ${i + 1}: ${words}`);
    const m = ROW.exec(line);
    if (!m || !REPO.test(m[2])) return say(`write it like this: ${row('owner/name', 'What a person can do with it, in one sentence.')}`);
    const [, name, repo, text] = m, key = slugOf(repo); // Ranker's own key: a/b.c and a/b-c are one place there
    if (name !== repo) say(`the name in [ ] is ${repo}, the same as in the address`);
    if (text.length > TEXT_MAX || !/[.?!]$/.test(text)) say(`the description is one sentence of up to ${TEXT_MAX} characters, with a full stop`);
    if (/[|<>[\]`]|https?:|(^|\s)@\w/.test(text)) say('the description is plain words: no links, HTML, code or @names');
    else if (line !== row(repo, text)) say(`the badge is not the one of this repo. The whole line: ${row(repo, text)}`);
    if (seen.has(key)) say(`${repo} is already on line ${seen.get(key)}, or has the same badge as the repo there`);
    seen.set(key, i + 1);
    if (isBlocked({ repo }, COPY)) say(`${repo} cannot be on this list`);
    entries.push({ repo, text, topic, line: i + 1 });
  });
  for (const t of TOPICS) {
    const names = entries.filter((e) => e.topic === t).map((e) => e.repo.toLowerCase());
    if (!names.length) bad.push(`README.md: the topic "${t}" has no repos. Is its heading still there?`);
    names.forEach((n, i) => { if (i && n < names[i - 1]) bad.push(`README.md: under "${t}", ${n} comes before ${names[i - 1]}. The order is A to Z, so nobody buys the first place`); });
  }
  return { entries, bad };
}

/** What GitHub says against a repo, or ''. */
export async function problemOf(repo, { fetchFn = fetch, token = process.env.GITHUB_TOKEN } = {}) {
  const r = await fetchFn(`https://api.github.com/repos/${repo}`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'flisk-ranker-ci', ...(token && { authorization: `Bearer ${token}` }) } });
  if (r.status === 404) return 'there is no public repo at this address';
  if (!r.ok) throw new Error(`GitHub answered ${r.status} for ${repo}. Run the check again`);
  const g = await r.json();
  if (g.full_name.toLowerCase() !== repo.toLowerCase()) return `it is called ${g.full_name} now`;
  if (g.fork) return 'it is a fork. Add the original';
  if (g.archived) return 'it is archived, so nobody looks after it';
  if (!g.license) return 'GitHub finds no license in it. Add a LICENSE file to your repo';
  return '';
}

export const added = (now, before) => {
  const old = new Set(readList(before).entries.map((e) => e.repo.toLowerCase()));
  return readList(now).entries.filter((e) => !old.has(e.repo.toLowerCase()));
};

export async function submit(entries, { fetchFn = fetch, base = process.env.RANKER || 'https://ranker.flisk.si', log = console.log } = {}) {
  const known = await listed(fetchFn, base);
  const missing = entries.filter((e) => !known.has(e.repo.toLowerCase()));
  let sent = 0, failed = 0;
  for (const { repo } of missing) {
    const r = await fetchFn(`${base}/api/submit`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: `https://github.com/${repo}` }) });
    if (r.ok) sent++;
    else { failed++; log(`${repo}: ${r.status}`); if (r.status === 429) break; }
  }
  log(`${entries.length} repos on the list, ${missing.length} not on Ranker, ${sent} submitted, ${failed} failed`);
  return { missing: missing.length, sent, failed };
}

if (import.meta.main) {
  const [mode, file] = process.argv.slice(2), md = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const { entries, bad } = readList(md);
  if (mode === '--submit') process.exitCode = (await submit(entries)).failed ? 1 : 0;
  else {
    if (mode === '--new') for (const e of added(md, readFileSync(file, 'utf8'))) {
      const why = await problemOf(e.repo);
      if (why) bad.push(`README.md line ${e.line}: ${e.repo}: ${why}`);
    }
    // Words from a pull request go in the log: no line of theirs may look like a command to GitHub Actions.
    for (const b of bad) console.error(`- ${b.replace(/[\r\n]+/g, ' ')}`);
    console.log(bad.length ? `${bad.length} to fix` : `${entries.length} repos, all written correctly`);
    process.exitCode = bad.length ? 1 : 0;
  }
}

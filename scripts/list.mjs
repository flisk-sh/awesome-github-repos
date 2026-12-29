// The list in README.md (docs/adr/0009): one line for each repo, under a topic. People add a line with a pull request.
//   bun scripts/list.mjs --check            is every line right?
//   bun scripts/list.mjs --new <old file>   asks GitHub about the repos that are not in the old README, and puts them on Ranker
//   bun scripts/list.mjs --submit           puts the repos on Ranker that are not there yet, and fails when one does not get in
import { readFileSync } from 'node:fs';
import { slugOf } from '../src/github.js';
import COPY from '../src/ethics-rules.json';
import { isBlocked } from '../src/gate.js';
import { listed } from './listed.mjs';

export const TOPICS = ['AI agents', 'AI models', 'Tools for programmers', 'Websites and design', 'Apps', 'Games and 3D', 'Security', 'Learning'];
const REPO = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/;
const ROW = /^\| \[([^\]]+)\]\(https:\/\/github\.com\/([^)\s]+)\) \| (.+) \| (\S+) \|$/;
const TEXT_MAX = 130;
// The README stays a short list. Ranker takes every repo (docs/adr/0010).
export const PER_TOPIC = 25, MIN_STARS = 100, QUIET_MONTHS = 6;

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

const github = async (repo, { fetchFn = fetch, token = process.env.GITHUB_TOKEN } = {}) => {
  const r = await fetchFn(`https://api.github.com/repos/${repo}`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'flisk-ranker-ci', ...(token && { authorization: `Bearer ${token}` }) } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub answered ${r.status} for ${repo}. Run the check again`);
  return r.json();
};

/** {why, ranker}: what speaks against a place on the list, or '', and if Ranker still takes the repo. */
export async function problemOf(repo, { now = Date.now(), ...ask } = {}) {
  const g = await github(repo, ask), no = (why) => ({ why, ranker: false }), later = (why) => ({ why, ranker: true });
  if (!g) return no('there is no public repo at this address');
  if (g.full_name.toLowerCase() !== repo.toLowerCase()) return no(`it is called ${g.full_name} now`);
  if (g.fork) return no('it is a fork. Add the original');
  if (g.archived) return no('it is archived, so nobody looks after it');
  if (!g.license) return later('GitHub finds no license in it. Add a LICENSE file to your repo');
  if (g.stargazers_count < MIN_STARS) return later(`it has ${g.stargazers_count} stars, and this page starts at ${MIN_STARS}`);
  if (now - Date.parse(g.pushed_at) > QUIET_MONTHS * 30.5 * 864e5) return later(`its last commit is more than ${QUIET_MONTHS} months old`);
  return { why: '', ranker: true };
}

/** A topic with more repos than it has places, counted with the lines that this change takes out: what to do, or []. */
export async function fullTopic(topic, now, old, fresh, ask) {
  const key = (e) => slugOf(e.repo), keys = new Set(now.map(key)), own = new Set(fresh.map(key));
  const all = [...old.filter((e) => !own.has(key(e))), ...fresh].filter((e) => e.topic === topic);
  const gone = all.filter((e) => !keys.has(key(e)));
  let out = null;
  const bad = [];
  if (all.length > PER_TOPIC) {
    const stars = await Promise.all(all.map(async (e) => ({ e, n: (await github(e.repo, ask))?.stargazers_count ?? 0 })));
    const last = stars.sort((a, b) => a.n - b.n)[0];
    if (own.has(key(last.e))) bad.push(`"${topic}" is full, and the other ${PER_TOPIC} repos there have more stars than ${last.e.repo}`);
    else {
      out = last.e;
      if (!gone.includes(out)) bad.push(`"${topic}" is full with ${PER_TOPIC} repos. Take out the line of ${out.repo}, which has the fewest stars (${last.n})`);
    }
  }
  for (const e of gone) if (e !== out) bad.push(`put the line of ${e.repo} back`);
  return bad;
}

export const added = (now, before) => {
  const old = new Set(readList(before).entries.map((e) => e.repo.toLowerCase()));
  return readList(now).entries.filter((e) => !old.has(e.repo.toLowerCase()));
};

/** Puts repos on Ranker, as the Submit button does. `failed` are the ones that are not there after it. */
export async function submit(entries, { fetchFn = fetch, base = process.env.RANKER || 'https://ranker.flisk.si', log = console.log } = {}) {
  const known = await listed(fetchFn, base);
  const missing = entries.filter((e) => !known.has(e.repo.toLowerCase())), failed = [];
  for (const { repo } of missing) {
    const url = `https://github.com/${repo}`;
    let there = false, answer = 'no answer';
    try {
      const r = await fetchFn(`${base}/api/submit`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url }) });
      answer = r.status;
      // Submit can answer with another repo that has the same address on Ranker, so we ask for this one by name.
      there = r.ok && (await fetchFn(`${base}/api/v1/stars?repo=${encodeURIComponent(url)}`)).ok;
    } catch {} // the next repo may still get in, and this one is in `failed`
    log(`${repo}: ${there ? `is on Ranker now, ${base}/p/${slugOf(repo)}` : `is NOT on Ranker (submit: ${answer})`}`);
    if (!there) failed.push(repo);
  }
  log(`${entries.length} repos, ${entries.length - missing.length} were on Ranker, ${missing.length - failed.length} added, ${failed.length} failed`);
  return { missing: missing.length, failed };
}

/** A pull request: everything to fix, after each new repo that can be on Ranker was put there. */
export async function checkNew(md, before, { member = false, ...ask } = {}) {
  const { entries, bad } = readList(md), fresh = added(md, before);
  if (fresh.length > 1 && !member) return [...bad, `this adds ${fresh.length} repos. Please add one repo in each pull request`];
  const wanted = [];
  for (const e of fresh) {
    const { why, ranker } = isBlocked({ repo: e.repo }, COPY) ? { why: '', ranker: false } : await problemOf(e.repo, ask);
    if (why) bad.push(`README.md line ${e.line}: ${e.repo}: ${why}`);
    if (ranker) wanted.push(e);
  }
  for (const topic of new Set(fresh.map((e) => e.topic))) {
    bad.push(...await fullTopic(topic, entries, readList(before).entries, fresh, ask));
  }
  const { failed } = await submit(wanted, ask);
  for (const e of wanted) {
    if (failed.includes(e.repo)) bad.push(`${e.repo} could not be put on Ranker. Try https://ranker.flisk.si/submit, or run this check again tomorrow`);
    else if (bad.length) bad.push(`Good news: ${e.repo} is on Ranker already, with its rank and badge: https://ranker.flisk.si/p/${slugOf(e.repo)}`);
  }
  return bad;
}

if (import.meta.main) {
  const [mode, file] = process.argv.slice(2), md = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  if (mode === '--submit') process.exitCode = (await submit(readList(md).entries)).failed.length ? 1 : 0;
  else {
    const bad = mode === '--new' ? await checkNew(md, readFileSync(file, 'utf8'), { member: ['OWNER', 'MEMBER', 'COLLABORATOR'].includes(process.env.AUTHOR) }) : readList(md).bad;
    // Words from a pull request go in the log: no line of theirs may look like a command to GitHub Actions.
    for (const b of bad) console.error(`- ${b.replace(/[\r\n]+/g, ' ')}`);
    console.log(bad.length ? 'Please read the lines above' : 'The list is written correctly');
    process.exitCode = bad.length ? 1 : 0;
  }
}

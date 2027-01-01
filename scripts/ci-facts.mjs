// Run by CI: last-30-days git stats for every listed repo (commits, contributors, PRs and issues,
// releases) from GitHub GraphQL, posted to /api/ingest-facts. Env: GH_TOKEN, INGEST_KEY, RANKER
// Env also: GITHUB_RUN_NUMBER. One run takes a part of the list, so it ends within the job's time as the list
// grows, and the next run takes the next part. Rows are saved as they come, so a stopped run keeps its work.
const PART_MAX = 2000; // repos one run reads: about 250 questions to GitHub

export function part(list, run) {
  const parts = Math.max(1, Math.ceil(list.length / PART_MAX));
  return list.filter((_, i) => i % parts === run % parts);
}

export async function main({ env = process.env, fetch = globalThis.fetch, pause = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const base = env.RANKER || 'https://ranker.flisk.si', gh = env.GH_TOKEN, key = env.INGEST_KEY;
  if (!gh || !key) throw new Error('GH_TOKEN and INGEST_KEY are required');
  const list = part(await (await fetch(`${base}/api/repos`)).json(), Number(env.GITHUB_RUN_NUMBER) || 0);
  const since = new Date(Date.now() - 30 * 864e5).toISOString(), day = since.slice(0, 10), now = Date.now();
  const cnt = (n, repo, q) => `${n}:search(query:${JSON.stringify(`repo:${repo} ${q}`)},type:ISSUE,first:1){issueCount}`;
  let rows = [], saved = 0;
  const save = async () => {
    if (!rows.length) return;
    const r = await fetch(`${base}/api/ingest-facts`, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ rows }) });
    if (!r.ok) throw new Error(`ingest failed ${r.status} ${await r.text()}`);
    saved += rows.length;
    rows = [];
  };
  for (let i = 0; i < list.length; i += 8) {
    const chunk = list.slice(i, i + 8);
    const q = `query{${chunk.map((p, n) => {
      const [o, r] = p.repo.split('/');
      return `r${n}:repository(owner:${JSON.stringify(o)},name:${JSON.stringify(r)}){defaultBranchRef{target{...on Commit{history(since:${JSON.stringify(since)},first:100){totalCount nodes{author{user{login} email}}}}}} releases(first:20,orderBy:{field:CREATED_AT,direction:DESC}){nodes{tagName publishedAt isDraft}}}
  ${cnt(`m${n}`, p.repo, `is:pr is:merged merged:>=${day}`)} ${cnt(`po${n}`, p.repo, `is:pr created:>=${day}`)} ${cnt(`ic${n}`, p.repo, `is:issue is:closed closed:>=${day}`)} ${cnt(`io${n}`, p.repo, `is:issue created:>=${day}`)}`;
    }).join('\n')}}`;
    const r = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { authorization: `Bearer ${gh}`, 'user-agent': 'flisk-ranker-ci' }, body: JSON.stringify({ query: q }) });
    const j = await r.json().catch(() => ({}));
    if (!j.data) { console.error('batch failed', i, JSON.stringify(j).slice(0, 200)); await pause(4000); continue; }
    chunk.forEach((p, n) => {
      const v = j.data[`r${n}`]; if (!v) return;
      const h = v.defaultBranchRef?.target?.history, rels = (v.releases?.nodes || []).filter((x) => !x.isDraft);
      rows.push({ slug: p.slug, facts: {
        prs: j.data[`m${n}`]?.issueCount ?? null, prsOpened: j.data[`po${n}`]?.issueCount ?? null,
        issues: j.data[`ic${n}`]?.issueCount ?? null, issuesOpened: j.data[`io${n}`]?.issueCount ?? null,
        commits30: h ? h.totalCount : null,
        contributors30: h ? new Set(h.nodes.map((c) => c.author?.user?.login || c.author?.email).filter(Boolean)).size : null,
        contributorsMore: !!h && h.totalCount > 100,
        releases: rels.filter((x) => Date.parse(x.publishedAt) > now - 84 * 864e5).length,
        last: rels[0] ? { tag: String(rels[0].tagName || '').slice(0, 40), at: Date.parse(rels[0].publishedAt) || 0 } : null,
      } });
    });
    if (rows.length >= 96) await save();
    await pause(1500);
  }
  await save();
  console.log(`facts saved for ${saved} of ${list.length} repos`);
}

if (import.meta.main) await main().catch((e) => { console.error(e.message); process.exit(1); });

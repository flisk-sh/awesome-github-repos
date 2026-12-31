# 0007. Other sites read a checked catalog file

Status: Accepted (2026-12-28). The owner chose "Measure, gate, catalog" from [this proposal](https://claude.ai/artifact/BBY2cLmL1YHbZaxY2Jno4U).

Changed on 2026-12-28 by the ethics gate ([ADR 0174](https://github.com/flisk-sh/connectors/blob/main/docs/adr/0174-an-ethics-gate-for-everything-that-comes-in.md) in flisk-sh/connectors, accepted by the owner): `src/gate.json` is gone, and what a person blocks or trusts is in one list for all of Flisk.

## Context

Tools, MCPs, the roadmap and cmd list some of the same projects, and only Ranker reads GitHub about them every hour. The daily database limit is one for the whole Cloudflare account. Anyone can submit a project here with no sign-in, and nothing checked what other sites would take over.

## Decision

- **The hourly job writes `catalog.json`** on the branch `catalog`, one commit with no parent. `ranker.flisk.si/catalog.json` points at it. Items are keyed by `owner/repo` in lower case.
- **Other sites read it when they build.** Their visitors never read a database for it.
- **Three states.** `recommended`: no rule speaks against it. `listed`: Ranker ranks it, and others do not suggest it; `reasons` says why. `blocked`: a person put its repository, account or website on [the list](https://github.com/flisk-sh/connectors/blob/main/ethics/rules.json), which gives no reasons; Ranker leaves it out too.
- **Rules never block.** A word such as "casino", no license, no description, a fork, an archive, a repository under 14 days old, or 1000 stars with under 1 fork per 100 keeps a project `listed`. A repository or account that the list trusts is `recommended` whatever they say.
- **`/api/lookup` says it too**, as `gate`, so that Search knows which projects passed.

## Considered options

- **One shared database.** No extra capacity, and one schema change or heavy query hits every site.
- **A queue between the sites.** The free plan gives 10,000 operations a day, and nobody needs a change within minutes.
- **Serve the file from the database.** It would cost reads on every build.

## Consequences

- The data is hours old. A failed run leaves the last file in place.
- The rules do not read the code, the README or an MCP server's tool descriptions. "recommended" does not mean safe.
- `block` matches a name. A blocked repository that is renamed needs its new name added.
- A new blocked entry leaves the pages and the API within a few minutes, and `catalog.json` with the next hourly run.

Changed on 2026-12-31: the owner asked the awesome lists to sort and filter like Ranker. Each item also has `gain_day`, `gain_month`, `gain_year`
(null for a project with one day of numbers) and `verified`, so that a list can offer the same periods and the same filter without reading Ranker's database.

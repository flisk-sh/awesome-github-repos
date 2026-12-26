# 0004. Every product has its own line of stars

Status: Accepted (2026-12-26). Builds on [0002](0002-the-hourly-job-works-out-stars-by-kind.md).

## Context

A person looked for MCP servers on [Flisk Trends](https://trends.flisk.si), and could not find some of them, or see one over a day, a week or a year. Two reasons were ours: only the 60 fastest products had numbers, and 510 of 2,556 products had no kind, among them Zed, DeepSeek-V3 and Elasticsearch, so Trends left them out.

## Decision

- `buildLines` in `src/trends.js` gives every product its stars, what it gained on each of the last 30 days, and in each of the last 52 weeks. `GET /api/v1/trends/products` hands it out. A product that we know for a shorter time has shorter lists.
- The kinds go back 365 days and the fastest products have a `year` too. The job already keeps 400 days in its file, so this reads nothing more from the database.
- `src/kinds.js` has more words, and a short list of well-known products that say nothing clear about themselves.

## Considered options

- **All days of a year for each product.** Rejected: 365 numbers for 2,556 products is over 2 MB, and nobody can see single days in a chart of a year.
- **Trends asks for one product when somebody opens it.** Rejected: a request of the shared limit for each look.
- **Read and write the JSON in the Worker.** Rejected: the text is long and a request has 10 ms of CPU, so it goes out as it was saved.

## Consequences

- Snapshots start on November 16, 2026, so a year is full only in November 2027. The lists say so by their length.
- The list of known products is kept by hand. It is for the few that everybody looks for, not for all.

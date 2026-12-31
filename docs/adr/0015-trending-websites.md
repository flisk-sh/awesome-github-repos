# Ranker scans for websites made with AI, and very cool ones

- Status: Accepted (2026-12-31). The owner asked to scan for sites for [websites.flisk.si](https://websites.flisk.si) from Hacker News, Bluesky and elsewhere: "if it's built by Opus, or like if it's very, very cool, only then".

## In short

- The daily scanner of [ADR 0014](0014-trending-games-and-videos.md) gets a third list, `/api/v1/websites`.
- A site gets in two ways only: **its maker says an AI model made it** (`items`, Claude Opus first), or **Hacker News voted it very high** (`more`, 120 points or more).
- websites.flisk.si and the blog show the finds apart from the checked list, because nobody of ours has opened them.

## Sources

| Source | How | Catch |
| --- | --- | --- |
| [Hacker News search](https://hn.algolia.com/api), "Show HN" of 30 days | Free, no key | Makers often do not say which model they used |
| [Bluesky search](https://docs.bsky.app/docs/api/app-bsky-feed-search-posts), liked posts of 14 days with a link | Free, no key | It may refuse a search without an account. Then the run says so and goes on with Hacker News |
| X, Reddit | Not used | Paid, or closed to this use |
| GitHub | Already Ranker's own | A repo is not a site |

## Decision

- "Made with" is read only from the maker's title or post: a word of making, then "with", "by" or "using", then the model. "A tool for Claude users" does not count.
- Code hosts, video sites, app stores and posts are not websites. A page that answers 404 or 410 is left out. The picture is the site's own share picture (`og:image`), loaded from the site.
- No AI judges what is cool. The bar is votes.

## Options

ICE: impact, confidence, ease, 1 to 10, multiplied. Estimates.

| How | I | C | E | ICE | Why, or why not |
| --- | --- | --- | --- | --- | --- |
| **Maker's own words, or many votes** | 7 | 7 | 9 | 441 | Chosen. Free, and easy to check |
| A model judges each site | 8 | 4 | 4 | 128 | Cost, and it can be fooled by the page it reads |
| Add finds straight to `sites.json` | 6 | 3 | 7 | 126 | The list promises a post with the model and was checked |

## Consequences

- A maker who names no model is missed unless the site is voted very high.
- "Says it was made with" is the maker's claim, and the pages word it so.

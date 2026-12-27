# 0005. The home page starts with products

Status: Accepted (2026-12-27). First change to Ranker from [Analytics ADR 0021](https://github.com/flisk-sh/analytics/blob/main/docs/adr/0021-five-points-less-bounce-on-ten-sites.md), whose scores the owner approved.

## Context

Of 259 visits in the 30 days to December 27, 2026, 14:20 UTC, 91% ended after one page. On the home page 26 of 171 views got past the first tenth.

Between the search box and the first product came three or four totals, the periods, a bar with seven filters, a row of topics and a line that said "Showing all products". On a phone of 390 by 844 pixels the first product began at 675 pixels, so two fitted on the first screen.

## Decision

- **The products come right after the search box and the periods.** In the local preview the first one now begins at 465 pixels on that phone, and five fit.
- **The filters and topics are behind one button, "Filters".** An address with a filter in it opens them, and so does the page of awesome lists.
- **The line with the count shows only while a filter or a search is on.**
- **The totals are below the list.** They say something about Ranker, not about a product.

## Considered options

- **Take the title and the search box away on phones.** Rejected: somebody who arrives for the first time needs to know what the list is.
- **Filters open on a wide screen, folded on a phone.** Rejected for now: two behaviours to explain and test, for a bar that few people use.

## Consequences

- One press more to filter.
- Goal: 86% or less. Look on the 14th and the 30th day after this is live, against the same length of time before it, and compare the same sources: Hacker News sent 86 of these visitors, and its readers leave more often. Write the result here.
- The alternatives below the title of a product page (number 4 in that list) come as the next change, so that each can be judged.

# 0006. On a product page the way on is right below the title

Status: Accepted (2026-12-27). Number 4 of [Analytics ADR 0021](https://github.com/flisk-sh/analytics/blob/main/docs/adr/0021-five-points-less-bounce-on-ten-sites.md), whose scores the owner approved. Follows [0005](0005-the-home-page-starts-with-products.md).

## Context

In the 30 days to December 27, 2026, 14:20 UTC, 170 of the 259 visits to Ranker began on one of three product pages, most of them from Hacker News, and 158 of those saw no other page. The alternatives were the last card of the page, and a product without alternatives had none.

## Decision

- **The alternatives stand right below the title and its buttons**, up to four, each with its line, its stars and a "vs" that compares the two. The card at the end is gone.
- **A product without alternatives shows four products that rise today**, under that name and without "vs", because they do another job. When nothing gained a star, nothing is shown.

## Considered options

- **Take buttons away from the title.** Left for later: one change at a time, and Compare, Grow and the scan each have their users.
- **Alternatives and rising products together.** Rejected: more to read, and the first list is the better answer.

## Consequences

- The ranks and numbers of the product start one block lower: about 90 pixels on a wide screen, about 340 on a phone.
- A maker sees other products above the numbers of their own. That is what a visitor who compares came for.
- Look at visits that begin on a product page in the First pages list. Before: 158 of 170 left (93%). The home page changed on the same day and is read there on its own line. Goal for the site: 86% or less, on the 14th and the 30th day after this is live. Write the result here.

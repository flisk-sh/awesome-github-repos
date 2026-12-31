# 0016. A lookup reads lines, not the catalog

Date: 2026-12-31. Status: accepted. From Flisk Traces group 89af6c9f194b0ff7: `/api/lookup` was stopped 224 times for using more CPU than the free plan allows (10 ms a request). Extends [0013](0013-an-unchanged-view-is-not-parsed-again.md).

## Context

Search asks `/api/lookup` with a new text each time, so an answer is rarely in the cache. Each running Worker parsed the whole view (about 2 MB) and built every row to answer with three products. ADR 0013 helps only a Worker that has done that once, and a Worker that is stopped in the middle never has.

## Decision

The hourly job also saves `lookup`: one product a line, most stars first. A lookup compares the words with the lines and parses only those that match, until it has enough. Without that text, before the job's first run or when it is older than 36 hours, the old way answers.

## Consequences

The same answers as before, which a test compares. A product blocked later is still left out. A product added between two hourly runs is found after the next one. `/api/search` and the pages still read the whole view.

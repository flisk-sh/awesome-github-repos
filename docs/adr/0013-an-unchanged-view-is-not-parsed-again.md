# 0013. An unchanged view is not parsed again

Date: 2026-12-30. Status: accepted. From Flisk Traces group 08c2d8d7dc807117: pages were stopped for using more CPU than the free plan allows (10 ms a request).

## Context

A request that finds no cached page parses the view (about 2 MB) and renders from it. The copy in memory was dropped after ten minutes and parsed again, although the hourly job writes it only every few hours. A product page also built every row of five periods to find one rank in each.

## Decision

After ten minutes only the time of the saved view is read, and an unchanged view stays. A rank is found in the saved ranking without building its rows.

## Consequences

The first request of a new Worker still parses the whole view. If Traces still shows this group, what is left is to render pages in the hourly job, or a paid plan.

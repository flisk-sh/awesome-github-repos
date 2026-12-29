# 0008: Ranker follows every repository in Flisk's catalogs

Status: accepted, 2026-12-29

## Context

Flisk has a catalog for skills, apps, agents and MCP servers, and each one shows the stars of the week from Ranker. Ranker followed the tools and apps of the old store, and left skills out because one repository holds many of them. On 2026-12-29 it did not have 27 of the 40 repositories with skills.

## Decision

1. The hourly job submits the repositories of all four catalogs that Ranker does not have yet, each one once, up to 40 in a run.
2. Skills count too. Their repository is followed one time, and each skill shows its repository's number.
3. The catalogs of apps, agents and MCP servers hold one small file for each entry, so the job makes a shallow copy of each repository and reads the files.

## Alternatives

- **Read the JSON on the websites of the catalogs.** They leave out what is blocked, but Ranker's own addresses answer 403 to a GitHub runner, and theirs may too.
- **Each catalog submits its own.** Four jobs with the same code, and one shared daily limit.

## Consequences

- A new entry in a catalog has a weekly number a few hours to a day later. The catalogs' own checks decide what is listed, and Ranker's safety check still applies to each submission.

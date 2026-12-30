# 0011. A repo page reads the README from GitHub when it opens

Status: Accepted (2026-12-29). The owner asked for the README on a repo page and said we should not store every README in our database.

## Context

A repo page should show what the repo says about itself. Ranker has thousands of repos, and READMEs change often.

How others do it, as far as we could confirm on 2026-12-29:

| Who | Shows a README | How |
| --- | --- | --- |
| [npmjs.com](https://docs.npmjs.com/about-package-readme-files/) | yes | The file published with the package, rendered through GitHub's API. It changes only with a new version. |
| npm's earlier renderer, [marky-markdown](https://blog.npmjs.org/post/109508231330/nicely-presented-markup) | yes | Parsed on their server, cleaned with `sanitize-html`, relative links rewritten. |
| [npmx.dev](https://npmx.dev/package/marked) | yes | On the package page. We did not read how it renders it. |
| [GitHub's API](https://docs.github.com/en/rest/repos/contents) | | `application/vnd.github.html+json` gives any public README as HTML, without a token. |

Tools near bundlephobia and npx (the competitor list the owner asked for): [bundlephobia](https://bundlephobia.com), [packagephobia](https://github.com/samumbach/packagephobia), [pkg-size.dev](https://github.com/privatenumber/pkg-size.dev), [npmgraph](https://npmgraph.js.org), [npm trends](https://npmtrends.com), [bundlejs](https://bundlejs.com), [npmx.dev](https://npmx.dev), [deps.dev](https://deps.dev), [Socket](https://socket.dev), [Snyk](https://security.snyk.io). They are about size, dependencies or safety. We did not check for each one whether it shows a README.

## Decision

1. **The visitor's browser asks GitHub for the README as HTML** when the page opens. GitHub renders it, so we parse no markdown.
2. **Nothing is stored on our side.** The browser keeps it for the tab (`sessionStorage`).
3. **It is shown in a frame that cannot run scripts or send forms** (`sandbox` without `allow-scripts`), with its own rule that lets only pictures and video load. Scripts and event attributes are removed first as well.
4. Relative links and pictures point at GitHub. A long README is cut until the visitor asks for all of it.

## Considered options

- **Store READMEs in D1.** Against what the owner asked, and they would go out of date.
- **Our server asks GitHub and caches at the edge.** All visitors would share one limit: 60 requests an hour without a token, from addresses that other Workers share.
- **Render the markdown ourselves.** A parser and a sanitiser to keep safe, for a result that differs from GitHub's.

## Consequences

- GitHub allows a visitor 60 requests an hour without signing in. The OSS scan on the same page uses them too. Over the limit, the card says so and links to GitHub.
- A search engine or a program that reads our page does not see the README. A program can ask GitHub the same way.
- GitHub passes pictures through its image server (seen in its answer on 2026-12-29); anything else loads from where the README's author put it (PRIVACY.md says so).
- A website without a public repo has no README card.

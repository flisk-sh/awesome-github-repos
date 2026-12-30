# Privacy

<!-- gel:privacy facts=a5dddd21 -->

This page says what this app stores and who it talks to. GEL wrote it from what the code does, so it only lists what the code shows. Where GEL could not read a fact, the page says so.

## What is stored

The database holds these tables and fields:

- `catalog`: at, data, day, dirty, part
- `days`: day, n
- `facts`: at, json, slug
- `mentions`: at, author, slug, source, text, url
- `products`: created, history, homepage, language, license, mentioned, name, repo, slug, tagline, topics, verified
- `snapshots`: day, forks, slug, stars
- `views`: at, data, name, part

## The microphone

Press the microphone and talk, and your words are typed into the box. Nothing is sent by itself. A small frame of inference.flisk.si listens, only after you press it. It writes the words in your browser where it can, and then your voice stays on your device; the mic says so. Where it cannot, or while the model still loads, the sound goes to Flisk, which writes it down and does not keep it. Ranker never gets the sound.

## Cookies

The app sets these cookies:

- `__Host-flisk_ranker`: kept for 30 days
- `__Host-flisk_ranker_state`: kept for 10 minutes

## Other services

The code calls or loads these hosts:

- ads.flisk.si (one card beside the list: our server asks for it for all visitors together and sends nothing about you; its picture loads from there)
- api.github.com
- flisk.sh (a script: flisk.sh/a.js)
- flisk.si (a script: flisk.si/assets/bar.js, flisk.si/assets/footer.js)
- trendshift.io

A repository page asks GitHub for the README from your browser. GitHub passes a README's pictures through its own server; anything it does not pass through loads from the site its author chose, which then receives your IP address.

The typeface, Flisk Sans, loads from GitHub (raw.githubusercontent.com, with its stylesheet from flisk.si), so GitHub receives your IP address.

## Signing in

Sign-in goes through login.flisk.si (GitHub).

## What is public

GEL found nothing here in the code it can read.

## Contact

Questions or a request to remove your data: open an issue at https://github.com/flisk-sh/awesome-github-repos/issues.

Last generated: 2026-12-23

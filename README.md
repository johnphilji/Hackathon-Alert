# Hackathon Alert

Get a phone notification when a good new hackathon opens, then prepare your application in a couple of taps. It covers hackathons in India, online, and abroad when there is travel support.

![Setup, your picks, an event and your answers](docs/screens.png)

## How it works

1. **Every three hours** a GitHub Action reads open hackathons from Unstop, Devpost, Devfolio, Hack2skill, Knowafest and Hack Club.
2. **Worthwhile new ones are sent to your phone** through [ntfy](https://ntfy.sh), a free notification app. By default that means free to enter with a prize of at least ₹50,000 or $5,000, hosted by a well-known institute, or offering travel support.
3. **You decide.** Tap *Prepare application* to see answers drafted from your own profile, or ignore it. In the app, swipe through passes picked for you: right to save, left to skip.
4. **You submit.** The app opens the official page, where you sign in, paste your answers and register.

There is no server to run and no account needed. Your profile stays in your browser. If you want sign-in, sync between devices and email alerts, you can [turn them on](docs/ACCOUNTS.md) with a free Firebase project. See [Privacy](docs/PRIVACY.md).

### Why it doesn't press submit for you

Registering needs your login and commits you, and often a team, to attend. Unstop's `robots.txt` also disallows automated access to its competition registration pages. This app never asks for your passwords.

## What the app asks

Setup takes five answers, and each one changes what you see: your name, what you love building, where you would go (GPS can fill in your city), who you hack with, and whether you want phone alerts. Your college, projects and links are only needed when you prepare an application.

## Set up your own copy

1. Fork this repository, then enable workflows in the **Actions** tab.
2. In **Settings > Pages**, set **Source** to **GitHub Actions**.
3. In **Settings > Secrets and variables > Actions > Variables**, add `NTFY_TOPIC` with a name that is hard to guess. Without it, your copy posts to the shared topic in `config.json`.
4. In **Actions**, run **Check hackathons and publish**.
5. Open your Pages address, go to **Alerts**, and follow the steps on your phone.

GitHub may start scheduled runs late, and pauses them in public repositories after 60 days without activity.

## Change what you hear about

Edit `config.json`: prize thresholds, the most alerts per run, and how early to remind you.

## Add an event

Many events abroad are not on these sites. Add one to `curated.json` with a link to the organiser's page and its exact travel wording, then open a pull request.

## Develop

Needs Node 20 or later. There is nothing to install. `site/vendor/firebase.js` is Firebase 13.5.1, bundled from `scripts/vendor.js`; it loads only when accounts are on.

```bash
npm test
```

```bash
npm run fetch
```

```bash
npm start
```

`npm run fetch` prints the alerts it would send. It sends them only when `NOTIFY=1` is set.

## Daily web search

A scheduled Claude task searches the web once a day for hackathons these sites miss, and merges them into `found.json` with `node scripts/add-found.mjs new.json`. The app adds only events it doesn't already have, matched by link and name. Unconfirmed ones are labelled and never trigger a phone alert.

## Limits

- No list of every hackathon site exists. MLH, ETHGlobal, DoraHacks and TAIKAI refuse automated requests, so the app doesn't read them. Add their events to `curated.json`, or add a source that allows it in `scripts/fetch.mjs`.
- Devfolio sometimes refuses automated requests. The app doesn't work around that: it keeps Devfolio's last results, says so in the app, and carries on with the others.
- Dates and prizes come from the listings. Always check the organiser's page.
- Travel support is found by reading the event text on Unstop, and any refusal in the text wins. Devpost and Devfolio listings don't include that text, so in-person events abroad come from `curated.json`.
- ntfy topics are public to anyone who knows the name.

## Licence

MIT. City data is from [GeoNames](https://www.geonames.org), CC BY 4.0. Firebase is under Apache 2.0. The Big Shoulders and Instrument Sans fonts are under the SIL Open Font License, included in `site/fonts`.

<div align="center">

# Hackathon Alert

**Hear about good hackathons early. Apply with answers that are already drafted.**

Hackathons across India, online, and abroad when there is travel support, picked for what you build and where you live.

[**Open the app**](https://johnphilji.github.io/Hackathon-Alert/) · [Run your own](#run-your-own-copy) · [Can it scale?](#can-it-scale) · [Privacy](docs/PRIVACY.md)

[![Check hackathons and publish](https://github.com/johnphilji/Hackathon-Alert/actions/workflows/alerts.yml/badge.svg)](https://github.com/johnphilji/Hackathon-Alert/actions/workflows/alerts.yml)
[![MIT licence](https://img.shields.io/badge/licence-MIT-121214)](LICENSE)
![No runtime dependencies](https://img.shields.io/badge/runtime_dependencies-0-121214)

![Choosing interests, a pick near you, browsing by prize, filters in dark mode, an event, and drafted answers](docs/screens.png)

</div>

## Why it exists

Hackathons are scattered across many sites, good ones close quickly, and every form asks for the same things again. Hackathon Alert puts them in one list, tells you when a strong one opens, and drafts your answers from a profile you fill in once.

It is free, needs no account, and has no ads or trackers.

## What it does

| | |
|---|---|
| **Picks for you** | Swipe through hackathons ranked by your interests, city, team and past projects. Each one says why it was picked. |
| **Phone alerts** | Get a notification when a strong new hackathon opens, and a reminder before it closes. |
| **Drafted answers** | See an introduction, why you want to join, and your most relevant projects for each event. Edit, copy and submit. |
| **Filters** | Narrow by closing or event date, online or in person, city, topic, prize, team size, entry fee, travel support and website. Sort by deadline, prize, date or newest. |
| **Near you** | GPS finds your city on your phone. Only the city name is saved. |
| **Travel support** | In-person events abroad appear only when their listing mentions help with travel. |
| **Works like an app** | Install it on Android, iPhone or a computer. It opens offline and has light and dark modes. |

**It never submits for you.** Registering commits you, and often a team, so you press the final button on the official page. The app never asks for your passwords.

## Get started

1. **Open** [the app](https://johnphilji.github.io/Hackathon-Alert/) and answer five quick questions.
2. **Install it.** On iPhone, open it in Safari, tap **Share**, then **Add to Home Screen**. On Android, open the browser menu and tap **Install app** or **Add to Home screen**.
3. **Turn on alerts.** In the app, go to **You > Settings > Phone alerts**. Alerts arrive through [ntfy](https://ntfy.sh), a free notification app.

## How it works

```mermaid
flowchart LR
  A[Hackathon sites] -->|every 3 hours| C[GitHub Action]
  B[Daily web search] -->|found.json| C
  D[Added by hand] -->|curated.json| C
  C -->|clean, merge, remove closed| E[events.json]
  C -->|strong new events| F[ntfy phone alerts]
  E --> G[App on GitHub Pages]
  H[(Your profile, on your device)] --> G
  G -->|you submit| I[Official event page]
```

There is no server or database to run. A scheduled job builds one small file of events, and ranking, filtering and drafting all happen on your device.

### Where events come from

| Source | How it is read | Status |
|---|---|---|
| Unstop | Public listing data | Working |
| Devpost | Public listing data | Working, but see [permission](#what-breaks-first) |
| Hack2skill | Public listing data | Working |
| Knowafest | Public hackathon page | Working, first page only |
| Hack Club | Public events API | Working; many events are for school students |
| Devfolio | Public hackathon page | Often refuses; the last results are kept |
| Anywhere else | Daily Claude web search | Labelled until confirmed |
| Community | `curated.json` | Added by pull request |

MLH, ETHGlobal, DoraHacks and TAIKAI refuse automated requests. The app respects that and does not work around it.

### What counts as strong

An alert is sent when a new event mentions travel support, or is free to enter and has at least one of these: a prize of at least ₹50,000 or $5,000, a well-known host, or a featured listing. Events that haven't been confirmed never trigger an alert.

### How answers are drafted

Your skills and projects are matched to the event's topics, and the best matches fill a short template. No AI model runs in the app and nothing you type is sent to one. The drafts are a starting point, so make them sound like you. To polish them, the app can prepare a prompt for you to paste into an AI assistant of your choice.

## Can it scale?

**For readers, yes. For personal alerts and as a business, not yet.**

| Part | Today | Roughly how far it goes |
|---|---|---|
| App and event list | Static files, about 150 KB on a first visit | Hundreds of thousands of first visits a month, within GitHub Pages' [soft limit of 100 GB](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) |
| Profiles | Kept on each device | No limit, and no cost |
| Phone alerts | One shared ntfy topic | Any number of followers, but everyone gets the same alerts |
| Sign-in and sync | Optional, off by default | A few thousand active people a day on Firebase's [free quota](https://firebase.google.com/docs/firestore/quotas) (an estimate) |
| Email alerts | Optional, off by default | 300 emails a day on Brevo's [free plan](https://help.brevo.com/hc/en-us/articles/208580669) |

### What breaks first

1. **Permission to use the data.** This is the biggest risk. The app depends on other sites' listings, and any of them can change or block access. [Devpost's terms](https://info.devpost.com/legal/terms-of-service) restrict automated access. Growing safely needs permission or partnerships, not cleverer scraping.
2. **Alerts aren't personal.** Everyone following the topic gets the same ones and must install a second app. The topic is also public, so anyone who knows its name could post to it. Real push notifications, sent per person, would fix all three.
3. **Hosting rules.** GitHub Pages [doesn't allow](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) running an online business or paid software on it. A commercial version must move elsewhere.
4. **Listings can be wrong.** Dates, fees and travel support come from what each site publishes, and some leave them out.
5. **One maintainer.** When a site changes its layout, someone has to notice and fix it.

## Roadmap

- [ ] Ask the listing sites for permission or an official feed
- [ ] Personal push notifications inside the app, with no second app
- [ ] A form where organisers can submit their own hackathon
- [ ] Add deadlines to your calendar
- [ ] Report a wrong date or a closed event
- [ ] Find teammates for an event
- [ ] A custom domain and hosting that allows growth

## Similar projects

This isn't the only one, and some cover more sites. These descriptions come from each project's own pages in December 2026.

| Project | Known for |
|---|---|
| [Hackathon Radar](https://www.hackathonradar.com/) | A commercial worldwide database with paid plans, alerts and a page of events that cover travel |
| [Discord](https://github.com/Spartan-71/Discord-Hackathon-Bot) and [Telegram](https://github.com/Spartan-71/Telegram-Hackathon-Bot) hackathon bots | Alerts where students already chat, including MLH and DoraHacks |
| [Hackathon-Hub](https://github.com/yaswanthme007/Hackathon-Hub) | A daily list that includes HackerEarth, DoraHacks and MLH |
| [HackHub](https://github.com/kunj-sampat/HackHub) | Side-by-side comparison and calendar export |
| [Hackathon Searcher](https://github.com/Philipnil06/hackathon-searcher) | Researches travel support and can submit some applications |
| [HackMate AI](https://github.com/its-nishar/HackMate-AI) | AI matching with registration you approve |

**Where Hackathon Alert differs:** it focuses on students in India, ranks by how near an event is, drafts your answers, and does it all without an account.

## Run your own copy

1. Fork this repository and enable workflows in the **Actions** tab.
2. In **Settings > Pages**, set **Source** to **GitHub Actions**.
3. In **Settings > Secrets and variables > Actions > Variables**, add `NTFY_TOPIC` with a name that is hard to guess. Without it, your copy posts to this project's shared topic.
4. In **Actions**, run **Check hackathons and publish**.

GitHub can start scheduled runs late, and turns them off in public repositories after 60 days without activity.

**Optional:** [turn on Google sign-in, sync and email alerts](docs/ACCOUNTS.md) with a free Firebase project.

### Settings

Edit `config.json`:

| Setting | What it does | Default |
|---|---|---|
| `notable.minPrizeInr` | Smallest rupee prize that counts as strong | `50000` |
| `notable.minPrizeUsd` | Smallest dollar prize that counts as strong | `5000` |
| `maxAlertsPerRun` | Most separate alerts in one check; the rest are grouped into one | `4` |
| `remindHoursBefore` | How early to remind you before closing | `48` |

## Develop

You need Node 20 or later, and Python 3 for the local server. There is nothing to install and no build step.

Run the tests:

```bash
npm test
```

Fetch live events. This prints the alerts it would send, and sends them only when `NOTIFY=1` is set:

```bash
npm run fetch
```

Open the app at `http://localhost:8080`:

```bash
npm start
```

### Project layout

```text
site/                 The app: plain HTML, CSS and JavaScript
  app.js              Screens and navigation
  picks.js            Which events suit someone, and why
  filters.js          Filters and sorting
  match.js            Drafted answers
  geo.js, cities.js   City lookup, on the device
  cloud.js            Optional sign-in and sync
scripts/
  fetch.mjs           Reads every source, merges, sends alerts
  normalize.mjs       Turns each site's data into one format
  add-found.mjs       Adds events from the daily web search
  email.mjs           Optional daily email
test/                 Tests, run before every publish
curated.json          Events added by hand
found.json            Events found by the daily web search
```

### The daily web search

A scheduled Claude task searches for hackathons the other sources miss and adds them with `node scripts/add-found.mjs new.json`. It runs on the maintainer's own Claude account, so a fork won't have it unless you set up your own. Links and names are compared, so an event isn't listed twice.

## Contribute

Contributions are welcome, and the easiest one takes two minutes.

- **Add a hackathon.** Put it in `curated.json` with a link to the organiser's page. For events abroad, include the exact travel wording.
- **Add a source.** Check that the site allows automated reading, add a reader in `scripts/fetch.mjs` and a converter in `scripts/normalize.mjs`, then add a test.
- **Report a mistake.** [Open an issue](https://github.com/johnphilji/Hackathon-Alert/issues) with a link to the event.

Please don't add anything that gets around a site's block, collects passwords or submits applications.

## Privacy and security

- Without an account, your profile stays in your browser. Logging out deletes it.
- Your exact location never leaves your device.
- With accounts turned on, database rules let each person reach only their own data. The person running that copy can still access the database.
- Event text from other sites is always shown as plain text, never as code.

Read the full [privacy page](docs/PRIVACY.md).

## Licence and credits

[MIT](LICENSE). City data is from [GeoNames](https://www.geonames.org), CC BY 4.0. The Big Shoulders and Instrument Sans fonts are under the SIL Open Font License, included in `site/fonts`. Firebase is under Apache 2.0, and `site/vendor/firebase.js` is version 13.5.1 bundled from `scripts/vendor.js`.

Not affiliated with any of the sites listed here. Always check dates, fees and rules on the organiser's page.

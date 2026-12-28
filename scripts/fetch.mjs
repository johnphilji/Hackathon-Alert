import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fromUnstop, fromDevpost, fromDevfolio, fromHack2skill, fromKnowafest, fromHackClub, select, isNotable, key } from './normalize.mjs';

import { addFound } from './found.mjs';
import { sendDaily } from './email.mjs';

const root = new URL('../', import.meta.url);
const read = async (p, fallback) => { try { return JSON.parse(await readFile(new URL(p, root), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return fallback; throw e; } };
const config = await read('config.json');
const topic = process.env.NTFY_TOPIC || config.ntfyTopic, server = process.env.NTFY_SERVER || config.ntfyServer;
const siteUrl = (process.env.SITE_URL || '').replace(/\/?$/, '/');

async function get(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'hackathon-alert (open-source hackathon alerts)' }, signal: AbortSignal.timeout(40000) });
      if (!r.ok) throw Object.assign(new Error(`${r.status} from ${new URL(url).host}`), { refused: r.status < 500 });
      return r;
    } catch (e) { if (i === 2 || e.refused) throw e; // a site that says no is not asked again this run
      await new Promise(f => setTimeout(f, 1500 * (i + 1))); }
  }
}

const sources = {
  Unstop: async () => {
    const all = [];
    for (let page = 1, last = 1; page <= Math.min(last, 10); page++) {
      const { data } = await (await get(`https://unstop.com/api/public/opportunity/search-result?opportunity=hackathons&per_page=100&oppstatus=open&page=${page}`)).json();
      last = data.last_page; all.push(...data.data.map(fromUnstop));
    }
    return all;
  },
  Devpost: async () => {
    const all = [];
    for (let page = 1, last = 1; page <= Math.min(last, 20); page++) {
      const d = await (await get(`https://devpost.com/api/hackathons?status[]=open&status[]=upcoming&page=${page}`)).json();
      last = Math.ceil(d.meta.total_count / d.meta.per_page); all.push(...d.hackathons.map(fromDevpost));
    }
    return all;
  },
  Hack2skill: async () => {
    const { data } = await (await get('https://hack2skill.com/api/v1/innovator/public/event/list?page=1&records=100')).json();
    return (Array.isArray(data) ? data : Object.values(data).find(Array.isArray) || []).map(fromHack2skill);
  },
  Knowafest: async () => fromKnowafest(await (await get('https://www.knowafest.com/categories/hackathons')).text()),
  'Hack Club': async () => (await (await get('https://hackathons.hackclub.com/api/events/upcoming')).json()).map(fromHackClub),
  Devfolio: async () => {
    const html = await (await get('https://devfolio.co/hackathons')).text();
    const m = /__NEXT_DATA__"[^>]*>(.*?)<\/script>/s.exec(html);
    if (!m) throw new Error('Devfolio page layout changed');
    const lists = JSON.parse(m[1]).props.pageProps.dehydratedState.queries.map(q => q.state.data).filter(d => d?.open_hackathons);
    if (!lists.length) throw new Error('Devfolio page layout changed');
    return lists.flatMap(d => [...d.open_hackathons, ...(d.upcoming_hackathons || [])]).map(fromDevfolio);
  }
};

const old = await read('site/data/events.json', { events: [] });
const seen = await read('data/seen.json', null);
const failed = [], found = [];
await Promise.all(Object.entries(sources).map(async ([name, load]) => {
  try { const list = await load(); if (!list.length) throw new Error('returned nothing'); found.push(...list); console.log(`${name}: ${list.length}`); }
  catch (e) { failed.push(name); console.error(`${name} failed: ${e.message}. Keeping its last results.`); found.push(...old.events.filter(x => x.source === name)); }
}));
if (failed.length === Object.keys(sources).length) { console.error('Every source failed.'); process.exit(1); }
found.push(...(await read('curated.json', [])).map(e => ({ source: 'Community', mode: 'offline', approx: true, paid: false, prizeInr: 0, prizeUsd: 0, prize: '', team: '', topics: [], starts: '', ends: '', deadline: '', org: '', ...e })));
found.push(...addFound(found, await read('found.json', []), Object.keys(sources).filter(s => !failed.includes(s))));

const events = select(found).map(e => ({ ...e, notable: isNotable(e, config.notable) }));
const now = new Date().toISOString(), known = seen || {};
const fresh = events.filter(e => !known[key(e.name)]);
for (const e of fresh) { known[key(e.name)] = { first: now }; }
for (const e of events) e.firstSeen = known[key(e.name)].first;

const when = e => e.deadline ? new Date(e.deadline).toLocaleString('en-IN', { timeZone: e.approx ? 'UTC' : 'Asia/Kolkata', day: 'numeric', month: 'short' }) : 'date not listed';
const line = e => [`Closes ${when(e)}`, e.place || e.region, e.prize, e.paid ? 'Entry fee' : '', e.travel ? 'Mentions travel support' : ''].filter(Boolean).join(' · ');
const messages = [];
if (!seen) messages.push({ title: 'Hackathon Alert is on', message: `Watching ${events.length} open hackathons. You'll hear when a good new one appears.`, click: siteUrl });
else {
  const good = fresh.filter(e => e.notable).sort((a, b) => !!b.travel - !!a.travel || (b.prizeInr + b.prizeUsd * 85) - (a.prizeInr + a.prizeUsd * 85));
  for (const e of good.slice(0, config.maxAlertsPerRun)) messages.push({
    title: `New: ${e.name}`.slice(0, 120), message: line(e), click: `${siteUrl}#apply-${e.id}`,
    actions: [{ action: 'view', label: 'Prepare application', url: `${siteUrl}#apply-${e.id}` }, { action: 'view', label: 'Event page', url: e.url }]
  });
  if (good.length > config.maxAlertsPerRun) messages.push({ title: `${good.length - config.maxAlertsPerRun} more new hackathons`, message: good.slice(config.maxAlertsPerRun, config.maxAlertsPerRun + 5).map(e => e.name).join('\n'), click: siteUrl });
  const soon = events.filter(e => e.notable && e.deadline && !fresh.includes(e) && !known[key(e.name)].reminded && new Date(e.deadline) - Date.now() < config.remindHoursBefore * 36e5);
  if (soon.length) messages.push({ title: `${soon.length} closing soon`, message: soon.slice(0, 8).map(e => `${e.name} (${when(e)})`).join('\n'), click: siteUrl, soon });
}
for (const { soon, ...m } of messages) {
  if (process.env.NOTIFY !== '1') { console.log('Would send:', m.title, '|', m.message.replaceAll('\n', '; ')); continue; }
  const r = await fetch(server, { method: 'POST', body: JSON.stringify({ topic, ...m }), signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`Notification failed: ${r.status}`); // nothing is marked as seen, so the next run tries again
  for (const e of soon || []) known[key(e.name)].reminded = true;
}
await mkdir(new URL('data/', root), { recursive: true }); // Git doesn't keep the empty folder
const save = (p, v) => writeFile(new URL(p, root), JSON.stringify(v, null, 1) + '\n');
await save('site/data/events.json', { checked: now, failed, topic, server, events });
if (process.env.NOTIFY === '1') {
  await save('data/seen.json', known);
  try { await sendDaily(events, siteUrl); } catch (e) { console.log(`::warning::Email alerts failed: ${e.message}`); } // never blocks publishing
}
console.log(`${events.length} open, ${fresh.length} new${failed.length ? `, failed: ${failed}` : ''}`);

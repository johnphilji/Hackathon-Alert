// Turns the events found by the daily Claude web search into the app's format. Pure functions, no network.
import { topics } from '../site/topics.js';
import { key } from './normalize.mjs';
const clip = (s, n = 200) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const isDay = s => /^\d{4}-\d\d-\d\d$/.test(s || '') && !Number.isNaN(Date.parse(s));
const MONTHS = 'JanFebMarAprMayJunJulAugSepOctNovDec';
const iso = (d, m, y) => { const i = MONTHS.indexOf(m) / 3, s = `${y}-${String(i + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`; return Number.isInteger(i) && i >= 0 && isDay(s) ? s : ''; };
/** "5-7 Feb 2027", "9 Jan 2027" or "15 Dec 2026-20 Jan 2027" to [first, last]. Anything unclear is left empty. */
export function span(text) {
  const m = /^(\d{1,2})(?: ([A-Z][a-z]{2}))?(?: (20\d\d))?(?: ?[-–] ?(\d{1,2}))?(?: ([A-Z][a-z]{2}))?(?: (20\d\d))?(?=$|[ ,;])/.exec(clip(text));
  if (!m) return ['', ''];
  const [, d1, m1, y1, d2, m2, y2] = m, month = m2 || m1, year = y2 || y1;
  if (!month || !year) return ['', ''];
  const last = iso(d2 || d1, month, year), first = d2 ? iso(d1, m1 || month, y1 || year) : last;
  return first && last && first <= last ? [first, last] : ['', ''];
}
/** The first amount mentioned: [text to show, rupees, dollars]. */
export function money(text) {
  const m = /(₹|\$)\s?([\d,]+(?:\.\d+)?)(?:\s?(lakh|crore))?/i.exec(clip(text));
  if (!m || /last edition|not announced/i.test(text)) return ['', 0, 0];
  const n = +m[2].replaceAll(',', '') * ({ lakh: 1e5, crore: 1e7 }[m[3]?.toLowerCase()] || 1);
  return [m[0], m[1] === '₹' ? n : 0, m[1] === '$' ? n : 0];
}
/** The same event has one link even when sites word its name differently. */
export function linkId(url) {
  try {
    const u = new URL(url), host = u.host.replace(/^www\./, ''), path = u.pathname.replace(/\/+$/, '');
    if (host === 'unstop.com') return `unstop-${/(\d{5,})$/.exec(path)?.[1] || path}`;
    return /\.(devpost|devfolio)\.\w+$/.test(host) ? host : host + path;
  } catch { return ''; }
}
export function fromClaude(x) {
  let url; try { url = new URL(x.url); } catch { return null; }
  const name = clip(x.name, 120);
  if (url.protocol !== 'https:' || url.username || !name || !['India', 'Abroad'].includes(x.region) || (x.deadline && !isDay(x.deadline))) return null;
  const where = clip(x.place, 120), net = /\bonline\b|^global$/i.test(where), venue = /\b(then|finals?|hybrid)\b/i.test(where), mode = net ? (venue ? 'hybrid' : 'online') : 'offline';
  const [starts, ends] = span(x.dates), [prize, prizeInr, prizeUsd] = money(x.prize), fee = clip(x.fee), team = /teams? of (?:exactly |up to )?(\d+)(?:\s?[-–]\s?(\d+))?/i.exec(x.deadlineNote || '');
  return { id: `claude-${key(name).slice(0, 60)}`, source: 'Web search', name, org: '', url: url.href, region: x.region === 'Abroad' && mode === 'online' ? 'Online' : x.region, mode, place: mode === 'online' ? 'Online' : where,
    starts, ends, deadline: x.deadline || '', approx: true, paid: /[₹$]\s?\d/.test(fee), prize, prizeInr, prizeUsd, team: team ? team[1] + (team[2] ? `-${team[2]}` : '') : '', travel: clip(x.travel), topics: topics(name),
    ...(x.confirmed === true ? (x.deadlineNote ? { detail: clip(x.deadlineNote, 260) } : {}) : { note: clip(`Not confirmed yet, so check the event page.${fee ? '' : ' Entry fee not listed.'} ${x.deadlineNote || ''}`, 260) }) };
}
/** "Makeathon 9.0 (2027)" and "Makeathon 9.0" are the same event. */
const plain = name => key(name.replace(/\([^)]*\)/g, ' ').replace(/\b20\d\d(-\d\d)?\b/g, ' ')) || key(name);
/** Adds only what the app lacks. `direct` names the sites read successfully this run: if one of them no longer lists its own event, it has closed. */
export function addFound(events, extra, direct = []) {
  const links = new Set(events.map(e => linkId(e.url))), names = new Set(events.map(e => plain(e.name)));
  const home = u => { const h = new URL(u).host; return /(^|\.)unstop\.com$/.test(h) ? 'Unstop' : /(^|\.)devpost\.com$/.test(h) ? 'Devpost' : /(^|\.)devfolio\.co$/.test(h) ? 'Devfolio' : /(^|\.)hack2skill\.com$/.test(h) ? 'Hack2skill' : ''; };
  return extra.filter(e => { const l = linkId(e.url), n = plain(e.name); if (links.has(l) || names.has(n) || direct.includes(home(e.url))) return false; links.add(l); names.add(n); return true; });
}

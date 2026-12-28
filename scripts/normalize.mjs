// Pure functions: turn each source's records into one shape. No network here.
import { topics, mainTopics } from '../site/topics.js';
export { topics, mainTopics };
const NAMED = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', mdash: '-', ndash: '-', rsquo: "'", lsquo: "'" };
export const text = html => String(html || '')
  .replace(/<\/(p|li|h\d|div|tr)>|<br\s*\/?>/gi, '. ').replace(/<[^>]+>/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(+n, 0x10ffff)))
  .replace(/&(\w+);/g, (m, n) => NAMED[n] ?? ' ').replace(/\s+/g, ' ').trim();

const SUPPORT = /\b(travel(l?ing)?|flights?|airfare|ta\/da)\b[^.!?]{0,60}\b(reimburs\w*|grants?|stipends?|sponsor\w*|allowances?|support|cover(ed|age)?|provided|bursar\w*)\b|\b(reimburs\w*|grants?|stipends?|sponsor\w*|cover)\b[^.!?]{0,40}\b(travel|flights?|airfare)\b/i;
const NEGATIVE = /\b(no|not|non|never|cannot|without|exclud\w*|own|themselves|bear|responsib\w*)\b|n't/i;
/** The sentence that offers travel support, or ''. Any refusal in the text wins, so we never promise money that isn't there. */
export function travelSupport(plain) {
  const hits = [];
  const parts = plain.split(/(?<=[.!?])\s+/);
  for (let i = 0; i < parts.length; i++) {
    if (!SUPPORT.test(parts[i])) continue;
    const next = parts[i + 1] || '';
    if (NEGATIVE.test(parts[i]) || (parts[i].endsWith('?') && /^no\b/i.test(next))) return '';
    if (!parts[i].endsWith('?')) hits.push(parts[i]);
  }
  return (hits[0] || '').slice(0, 220);
}

// "Closes at 00:00 on the 30th" really means the end of the 29th.
export function closing(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return '';
  if (/T00:00:00/.test(iso)) d.setTime(d.getTime() - 60000);
  return d.toISOString();
}
const https = u => (/^https:\/\//.test(u || '') ? u : '');
const NOTED = /\b(IITs?|NITs?|IIITs?|BITS|IISc|IIMs?|DTU|NSUT|VIT|Indian Institute of (Technology|Science|Information Technology)|National Institute of Technology)\b/;

export function fromUnstop(x) {
  const r = x.regnRequirements || {}, a = x.address_with_country_logo || {}, plain = text(x.details);
  const listed = (x.prizes || []).filter(p => /rupee|INR/i.test(`${p.currency} ${p.currencyCode}`)).reduce((s, p) => s + (+p.cash || 0), 0);
  const cash = listed > 2e7 ? 0 : listed; // over ₹2 crore is almost always a typing mistake in the listing, so it isn't repeated
  const country = a.country?.name || '';
  const online = x.region === 'online';
  return {
    id: `unstop-${x.id}`, source: 'Unstop', name: text(x.title), org: x.organisation?.name || '',
    url: https(x.seo_url), region: !online && country && country !== 'India' ? 'Abroad' : 'India', mode: x.region || '',
    place: online ? 'Online' : [...new Set([a.city, a.state].filter(Boolean))].join(', '),
    starts: '', ends: '', deadline: closing(r.end_regn_dt || x.end_date), approx: false,
    paid: !!x.isPaid, prizeInr: cash, prizeUsd: 0, prize: cash ? `₹${cash.toLocaleString('en-IN')}` : '',
    team: r.max_team_size ? (r.min_team_size === r.max_team_size ? `${r.max_team_size}` : `${r.min_team_size}-${r.max_team_size}`) : '',
    travel: travelSupport(plain), topics: mainTopics(x.title || '', plain)
  };
}

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
export function devpostRange(s) {
  const m = /^(\w{3}) (\d+)(?:, (\d{4}))?(?: - (?:(\w{3}) )?(\d+))?, (\d{4})$/.exec((s || '').trim());
  if (!m) { const one = /^(\w{3}) (\d+), (\d{4})$/.exec((s || '').trim()); if (!one) return ['', '']; const d = day(one[3], one[1], one[2]); return [d, d]; }
  const endMonth = m[4] || m[1], endDay = m[5] || m[2], endYear = m[6];
  const startYear = m[3] || (MONTHS.indexOf(m[1]) > MONTHS.indexOf(endMonth) ? endYear - 1 : endYear);
  return [day(startYear, m[1], m[2]), day(endYear, endMonth, endDay)];
}
const day = (y, m, d) => `${y}-${String(MONTHS.indexOf(m) + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

const INDIA = /\b(india|mumbai|delhi|ncr|gurugram|gurgaon|noida|bengaluru|bangalore|hyderabad|chennai|pune|kolkata|jaipur|ahmedabad|kochi|goa|indore)\b/i;
export function fromDevpost(h) {
  const loc = h.displayed_location?.location || '', [starts, ends] = devpostRange(h.submission_period_dates);
  const amount = text(h.prize_amount), n = +amount.replace(/[^\d.]/g, '') || 0;
  const usd = /^\$/.test(amount) ? n : 0, inr = /₹/.test(amount) ? n : 0;
  const online = /^online$/i.test(loc);
  return {
    id: `devpost-${h.id}`, source: 'Devpost', name: text(h.title), org: h.organization_name || '', url: https(h.url),
    region: INDIA.test(loc) ? 'India' : online ? 'Online' : 'Abroad', mode: online ? 'online' : 'offline', place: online ? 'Online' : text(loc),
    starts, ends, deadline: ends ? `${ends}T00:00:00.000Z` : '', approx: true,
    paid: false, prizeInr: inr, prizeUsd: usd, prize: n ? amount : '', team: '', travel: '',
    topics: topics(`${h.title} ${(h.themes || []).map(t => t.name).join(' ')}`), inviteOnly: !!h.invite_only
  };
}

export function fromDevfolio(h) {
  const s = h.settings || {}, india = /Calcutta|Kolkata/.test(h.timezone || '');
  return {
    id: `devfolio-${h.uuid}`, source: 'Devfolio', name: text(h.name), org: '', url: `https://${encodeURIComponent(h.slug)}.devfolio.co/`,
    region: india ? 'India' : h.is_online ? 'Online' : 'Abroad', mode: h.is_online ? 'online' : 'offline', place: h.is_online ? 'Online' : '',
    starts: (h.starts_at || '').slice(0, 10), ends: (h.ends_at || '').slice(0, 10), deadline: closing(s.reg_ends_at), approx: false,
    paid: false, prizeInr: 0, prizeUsd: 0, prize: '', team: '', travel: '',
    topics: topics(`${h.name} ${(h.themes || []).map(t => t.theme?.name).join(' ')}`)
  };
}

const blank = { org: '', place: '', starts: '', ends: '', deadline: '', approx: false, paid: false, prizeInr: 0, prizeUsd: 0, prize: '', team: '', travel: '' };
export function fromHack2skill(x) {
  const t = x.tags || {}, mode = { VIRTUAL: 'online', HYBRID: 'hybrid', IN_PERSON: 'offline' }[t.mode?.value] || '', size = t.teamSize;
  return { ...blank, id: `hack2skill-${x._id}`, source: 'Hack2skill', name: text(x.title), url: `https://hack2skill.com/event/${encodeURIComponent(x.eventUrl)}/`, region: 'India', mode, place: mode === 'online' ? 'Online' : '',
    deadline: closing(x.registrationEnd), paid: !!t.ticket?.value && t.ticket.value !== 'FREE', team: size && !size.isHidden && size.max ? (size.min === size.max ? `${size.max}` : `${size.min}-${size.max}`) : '',
    topics: topics(`${x.title} ${(t.technology?.value || []).join(' ')}`), strong: x.flag === 'FLAGSHIP' };
}
/** Knowafest has no feed, so its hackathon page is read card by card. It gives the event date but not when registration closes. */
export function fromKnowafest(html) {
  return html.split('<article class="event-card"').slice(1).flatMap(part => {
    const c = part.split('</article>')[0], get = r => text((r.exec(c) || [])[1]);
    const url = (/class="card-title" href="(https:\/\/www\.knowafest\.com\/event\/[^"]+)"/.exec(c) || [])[1], when = /(\d{2}) (\w{3}) (20\d\d)<\/span>/.exec(c);
    if (!url || !when || !/^hackathons?$/i.test(get(/class="event-type-badge[^>]*>([^<]*)</))) return [];
    const mode = get(/class="event-mode-badge">([^<]*)</).toLowerCase(), city = get(/class="card-date-pill">.*?<\/svg>[^<]*<\/span>\s*<span>.*?<\/svg>([^<]*)</s), name = get(/class="card-title"[^>]*>([^<]*)</);
    return [{ ...blank, id: `knowafest-${url.split('/').pop()}`, source: 'Knowafest', name, org: get(/class="college"[^>]*>([^<]*)</), url, region: 'India', mode, place: mode === 'online' ? 'Online' : city, starts: day(when[3], when[2], when[1]), paid: !/free/i.test(get(/class="event-price-badge[^>]*>([^<]*)</)), topics: topics(name) }];
  });
}
export function fromHackClub(h) {
  const online = !!h.virtual, india = h.countryCode === 'IN';
  return { ...blank, id: `hackclub-${h.id}`, source: 'Hack Club', name: text(h.name), url: https(h.website), region: india ? 'India' : online ? 'Online' : 'Abroad', mode: online ? 'online' : h.hybrid ? 'hybrid' : 'offline', place: online ? 'Online' : [h.city, h.state].filter(Boolean).join(', '),
    starts: (h.start || '').slice(0, 10), ends: (h.end || '').slice(0, 10), topics: topics(h.name), note: 'Often only for school students. Check who can enter.' };
}

export const key = name => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');

/** Keep what a student in India can act on: open, not invite-only, and abroad in person only with travel support. */
export function select(events, now = new Date()) {
  const out = new Map();
  for (const e of events) {
    if (!e.name || !e.url || e.inviteOnly) continue;
    // A date-only deadline counts until that day has ended everywhere.
    if (e.deadline && new Date(e.deadline).getTime() + (e.approx ? 36 * 36e5 : 0) < now) continue;
    if (!e.deadline && e.starts && new Date(`${e.starts}T23:59:59+05:30`) < now) continue; // no closing date listed, and it has begun
    if (e.region === 'Abroad' && e.mode !== 'online' && !e.travel) continue;
    const k = key(e.name), had = out.get(k);
    if (!had) out.set(k, e);
    else if (e.source !== had.source) for (const f of ['travel', 'prize', 'place', 'starts', 'ends', 'deadline', 'team']) had[f] ||= e[f];
    else out.set(`${k}-${e.id}`, e);
  }
  return [...out.values()].sort((a, b) => (a.deadline || '9') < (b.deadline || '9') ? -1 : 1);
}

export const isNotable = (e, c) => !(e.source === 'Web search' && e.note) && (!!e.travel || (!e.paid && !e.note && (e.strong || e.prizeInr >= c.minPrizeInr || e.prizeUsd >= c.minPrizeUsd || NOTED.test(`${e.org} ${e.name}`))));

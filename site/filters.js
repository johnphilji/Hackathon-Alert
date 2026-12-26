// What the Browse filters mean. Pure functions, no DOM.
import { isOpen, daysLeft, minTeam } from './picks.js';
import { isNear } from './geo.js';
/** by: 'closing' or 'event'. from and to are YYYY-MM-DD, either can be empty. team: 0 means any, 5 means five or more. */
export const EMPTY = { by: 'closing', from: '', to: '', mode: '', where: '', city: '', topics: [], prize: 0, team: 0, sources: [], free: false, strong: false, travel: false, fresh: false };
const pad = n => String(n).padStart(2, '0');
export const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (d, n) => dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
/** Dates picked the wrong way round still mean the days between them. */
export const range = f => f.from && f.to && f.from > f.to ? [f.to, f.from] : [f.from, f.to];
/** A rough rupee value, only for comparing prizes. */
export const worth = e => e.prizeInr || (e.prizeUsd || 0) * 85;
const maxTeam = e => +(/(\d+)$/.exec(e.team || '')?.[1] || 0);

function inDates(e, f) {
  const [from, to] = range(f);
  if (!from && !to) return true;
  let first, last;
  if (f.by === 'event') { first = e.starts; last = e.ends || e.starts; }
  else if (e.deadline) first = last = e.approx ? e.deadline.slice(0, 10) : dayKey(new Date(e.deadline));
  return !!first && (!from || last >= from) && (!to || first <= to); // no date listed means it can't be promised to fit
}
function inPlace(e, f) {
  if (f.where === 'india' || f.where === 'abroad') return e.region === (f.where === 'india' ? 'India' : 'Abroad');
  return f.where !== 'city' || !f.city || (e.mode !== 'online' && !!e.place && isNear(e.place, f.city));
}
export const matches = (e, f, state = {}) => inDates(e, f) && inPlace(e, f)
  && (!f.mode || (f.mode === 'online' ? e.mode === 'online' || e.mode === 'hybrid' : e.mode !== 'online'))
  && (!f.topics.length || f.topics.some(t => e.topics.includes(t)))
  && (!f.prize || worth(e) >= f.prize)
  && (!f.team || !e.team || (f.team >= 5 ? maxTeam(e) >= 5 : minTeam(e) <= f.team && maxTeam(e) >= f.team))
  && (!f.sources.length || f.sources.includes(e.source))
  && (!f.free || !e.paid) && (!f.strong || !!e.notable) && (!f.travel || !!e.travel) && (!f.fresh || !state[e.id]);

export const SORTS = { closing: 'Closing soonest', newest: 'Newly added', prize: 'Biggest prize', event: 'Event date' };
const closes = (a, b) => (a.deadline || '9').localeCompare(b.deadline || '9');
const ORDER = { closing: closes, newest: (a, b) => (b.firstSeen || '').localeCompare(a.firstSeen || '') || closes(a, b), prize: (a, b) => worth(b) - worth(a) || closes(a, b), event: (a, b) => (a.starts || '9').localeCompare(b.starts || '9') || closes(a, b) };
export function search(events, f, { q = '', sort = 'closing', state = {}, now = Date.now() } = {}) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return events.filter(e => { if (!isOpen(e, now) || !matches(e, f, state)) return false; const hay = `${e.name} ${e.org} ${e.place || ''} ${e.region} ${e.source} ${e.topics.join(' ')}`.toLowerCase(); return words.every(w => hay.includes(w)); }).sort(ORDER[sort]);
}

const show = k => new Date(`${k}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const PRIZES = [[50000, '₹50,000+'], [100000, '₹1 lakh+'], [500000, '₹5 lakh+']];
export const TEAMS = [[1, 'Just me'], [2, '2'], [3, '3'], [4, '4'], [5, '5 or more']];
/** One [label, patch that removes it] for every filter in use. */
export function active(f) {
  const [from, to] = range(f), verb = f.by === 'event' ? 'Happens' : 'Closes', list = [];
  if (from || to) list.push([from === to ? `${verb} ${show(from)}` : from && to ? `${verb} ${show(from)} to ${show(to)}` : from ? `${verb} from ${show(from)}` : `${verb} by ${show(to)}`, { from: '', to: '' }]);
  if (f.mode) list.push([f.mode === 'online' ? 'Online' : 'In person', { mode: '' }]);
  if (f.where === 'city' ? f.city : f.where) list.push([f.where === 'city' ? `Near ${f.city}` : f.where === 'india' ? 'India' : 'Abroad', { where: '' }]);
  for (const t of f.topics) list.push([t, { topics: f.topics.filter(x => x !== t) }]);
  if (f.prize) list.push([PRIZES.find(p => p[0] === f.prize)[1], { prize: 0 }]);
  if (f.team) list.push([f.team === 1 ? 'Solo' : f.team === 5 ? 'Team of 5 or more' : `Team of ${f.team}`, { team: 0 }]);
  for (const s of f.sources) list.push([s, { sources: f.sources.filter(x => x !== s) }]);
  for (const [k, l] of [['free', 'Free entry'], ['strong', 'Strong picks'], ['travel', 'Travel support'], ['fresh', 'New to me']]) if (f[k]) list.push([l, { [k]: false }]);
  return list;
}

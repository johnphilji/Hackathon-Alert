// Which events suit someone, and why. Pure functions, no DOM.
import { fit } from './match.js';
import { isNear } from './geo.js';
export const INTERESTS = ['AI', 'Agents', 'Web', 'Mobile', 'Cloud', 'Web3', 'Hardware', 'Security', 'Data', 'Fintech', 'Health', 'Climate', 'Space', 'Voice', 'Education'];
export const isOpen = (e, now = Date.now()) => !e.deadline || new Date(e.deadline).getTime() + (e.approx ? 36 * 36e5 : 0) > now;

const dayNumber = (d, utc) => utc ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) : Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
/** Calendar days until the deadline: 0 is today, null is unknown. */
export function daysLeft(e, now = new Date()) {
  if (!e.deadline) return null;
  return Math.max(0, Math.round((dayNumber(new Date(e.deadline), e.approx) - dayNumber(now)) / 864e5));
}
/** ₹6,00,000 reads faster as ₹6 lakh. */
export const prize = e => !(e.prizeInr >= 1e5) ? e.prize : e.prizeInr >= 1e7 ? `₹${+(e.prizeInr / 1e7).toFixed(2)} crore` : `₹${+(e.prizeInr / 1e5).toFixed(2)} lakh`;
export const minTeam = e => +(/^\d+/.exec(e.team || '')?.[0] || 1);

export function reachable(e, prefs) {
  const w = prefs.where || [];
  if (!w.length) return true;
  const online = e.mode === 'online' || e.mode === 'hybrid' || e.region === 'Online';
  if (online && w.includes('online')) return true;
  if (e.mode === 'online' || e.region === 'Online') return false;
  if (e.region === 'Abroad') return w.includes('abroad');
  if (w.includes('india')) return true;
  // An unknown place is kept, so nothing near you is hidden by a gap in the listing.
  return w.includes('city') && (!prefs.city || !e.place || isNear(e.place, prefs.city));
}
export function judge(e, prefs = {}, profile = {}) {
  const liked = e.topics.filter(t => (prefs.topics || []).includes(t)), built = fit(e, profile).filter(t => !liked.includes(t));
  const near = e.mode !== 'online' && isNear(e.place, prefs.city), d = daysLeft(e);
  const short = prefs.team === 'solo' && minTeam(e) > 1;
  const score = Math.min(liked.length, 3) * 3 + Math.min(built.length, 2) + (near ? 3 : 0) + (e.notable ? 4 : 0) + (e.travel ? 3 : 0)
    + (d !== null && d >= 2 && d <= 21 ? 2 : 0) - (d === 0 ? 3 : 0) - (short ? 3 : 0) - (e.paid ? 2 : 0) - (e.note ? 3 : 0);
  const why = [e.travel && 'Mentions travel support', near && 'Near you', liked.length && `You like ${liked.slice(0, 2).join(' and ')}`, !liked.length && built.length && `You've built ${built[0]} projects`].filter(Boolean)[0]
    || (e.notable ? 'A strong prize or host' : 'Open now');
  return { score, why, warn: short ? `Needs a team of ${minTeam(e)}` : '' };
}
export const picks = (events, prefs, profile, state = {}) => events
  .filter(e => !state[e.id] && isOpen(e) && !(prefs.freeOnly && e.paid) && reachable(e, prefs))
  .map(e => ({ e, ...judge(e, prefs, profile) })).filter(x => x.score >= 4)
  .sort((a, b) => b.score - a.score || (a.e.deadline || '9').localeCompare(b.e.deadline || '9')).slice(0, 40);

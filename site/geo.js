// Location without any outside service: GPS is matched to a city on the device, and only the city name is kept.
import { CITIES } from './cities.js';
const ALIAS = { bangalore: 'bengaluru', gurgaon: 'gurugram', allahabad: 'prayagraj', mysore: 'mysuru', cochin: 'kochi', kharghar: 'panvel', vaghodia: 'vadodara', bombay: 'mumbai', calcutta: 'kolkata', madras: 'chennai', trivandrum: 'thiruvananthapuram', vizag: 'visakhapatnam', baroda: 'vadodara', 'delhi ncr': 'delhi', 'navi-mumbai': 'navi mumbai', 'south goa': 'madgaon', 'north goa': 'panaji', goa: 'panaji', mohali: 'chandigarh', vasai: 'virar', 'vasai-virar': 'virar', 'mumbai suburban': 'mumbai', 'pune division': 'pune' };
const clean = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z\- ]/g, ' ').replace(/\s+/g, ' ').replace(/^[- ]+|[- ]+$/g, '');
const byName = new Map(CITIES.map(c => [clean(c[0]), c])), MAJOR = CITIES.slice(0, 200).map(c => clean(c[0])).filter(n => n.length > 3);
const known = n => byName.get(ALIAS[n] || n);
const cache = new Map();
/** Finds the city in text such as "Kharghar, Maharashtra" or "OJone Building, Bengaluru". */
export function findCity(place) {
  if (!place) return null;
  if (cache.has(place)) return cache.get(place);
  const parts = place.split(/[,(]/).map(clean).filter(Boolean);
  let hit = known(parts[0] || '') || null;
  if (!hit) { const all = ` ${parts.join(' ')} `, name = [...Object.keys(ALIAS), ...MAJOR].find(n => all.includes(` ${n} `)); hit = name ? known(name) || null : null; }
  cache.set(place, hit); return hit;
}
export function km([, a, b], [, c, d]) {
  const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export function nearestCity(lat, lon) {
  let best = null, least = 60;
  for (const c of CITIES.slice(0, 450)) { const d = km(['', lat, lon], c); if (d < least) { least = d; best = c; } }
  return best && best[0];
}
export function isNear(place, city, within = 75) {
  if (!place || !city) return false;
  if (clean(place).includes(clean(city))) return true;
  const a = findCity(place), b = findCity(city);
  return !!a && !!b && km(a, b) <= within;
}
export const SUGGESTED = CITIES.slice(0, 300).map(c => c[0]);
/** Asks for the location once and resolves to a city name, or throws with words we can show. */
export const locate = () => new Promise((ok, fail) => {
  if (!navigator.geolocation) return fail(new Error('This browser has no location access. Type your city instead.'));
  navigator.geolocation.getCurrentPosition(
    p => { const c = nearestCity(p.coords.latitude, p.coords.longitude); c ? ok(c) : fail(new Error("We couldn't match a city in India. Type yours instead.")); },
    e => fail(new Error(e.code === 1 ? 'Location is blocked for this app. Allow it in your browser settings, or type your city.' : "Couldn't get your location. Type your city instead.")),
    { timeout: 12000, maximumAge: 6e5 });
});

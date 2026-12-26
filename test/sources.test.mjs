import test from 'node:test';
import assert from 'node:assert/strict';
import { fromKnowafest, fromHack2skill, fromHackClub, select, isNotable } from '../scripts/normalize.mjs';
const card = (type, price) => `<article class="event-card" x> <span class="event-type-badge tone">${type}</span><span class="event-mode-badge">Offline</span> <a class="card-title" href="https://www.knowafest.com/event/sec-26">SEC&#039;26</a> <a class="college" href="#">S. A. College</a> <span class="card-date-pill"><svg><path d="M"/></svg> 29 Dec 2026</span> <span><svg></svg> Chennai</span> <strong class="event-price-badge is-paid">${price}</strong></article>`;
test('Knowafest cards', () => {
  const [e] = fromKnowafest(card('Hackathons', '₹ Paid'));
  assert.deepEqual([e.name, e.org, e.place, e.starts, e.paid, e.id], ["SEC'26", 'S. A. College', 'Chennai', '2026-12-29', true, 'knowafest-sec-26']);
  assert.equal(fromKnowafest(card('Technical Events', 'Free entry')).length, 0); assert.equal(fromKnowafest(card('Hackathons', 'Free entry'))[0].paid, false);
  assert.equal(select([e], new Date('2026-12-28')).length, 1); assert.equal(select([e], new Date('2026-12-31')).length, 0);
});
test('Hack2skill and Hack Club', () => {
  const h = fromHack2skill({ _id: '1', eventUrl: 'nest3', title: 'NEST', tags: { mode: { value: 'VIRTUAL' }, ticket: { value: 'FREE' } }, flag: 'FLAGSHIP', registrationEnd: '2027-01-24T18:29:00.000Z' });
  assert.equal(h.place, 'Online'); assert.ok(isNotable(h, { minPrizeInr: 1, minPrizeUsd: 1 }));
  assert.equal(fromHackClub({ id: 'a', name: 'X', website: 'https://x.co', virtual: false, countryCode: 'US' }).region, 'Abroad');
});

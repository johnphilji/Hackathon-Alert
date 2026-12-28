import test from 'node:test';
import assert from 'node:assert/strict';
import { span, money, linkId, fromClaude, addFound } from '../scripts/found.mjs';
import { isNotable } from '../scripts/normalize.mjs';
const x = { name: 'HackTU 8.0', region: 'India', place: 'Thapar Institute, Patiala', dates: '6-7 Feb 2027', deadline: '2027-01-18', deadlineNote: 'Teams of 4-5', fee: 'Free', prize: '₹1,70,000', travel: '', url: 'https://hacktu-8.devfolio.co/', confirmed: false };
test('dates and money', () => {
  assert.deepEqual(span('5-7 Feb 2027'), ['2027-02-05', '2027-02-07']); assert.deepEqual(span('9 Jan 2027'), ['2027-01-09', '2027-01-09']); assert.deepEqual(span('15 Dec 2026-20 Jan 2027'), ['2026-12-15', '2027-01-20']); assert.deepEqual(span('1 Jan-28 Feb 2027'), ['2027-01-01', '2027-02-28']);
  for (const bad of ['', 'Spring', 'Finale 24 Jan 2027', '30-31 Jan and 27-28 Feb 2027', '40 Jan 2027']) assert.deepEqual(span(bad), ['', '']);
  assert.deepEqual(money('₹1.5 lakh+'), ['₹1.5 lakh', 150000, 0]); assert.deepEqual(money('$30,000'), ['$30,000', 0, 30000]); assert.equal(money('2027 pool not announced; $9,000+ last edition')[2], 0);
});
test('a find becomes an app event, and bad ones are refused', () => {
  const e = fromClaude(x); assert.deepEqual([e.starts, e.prizeInr, e.team, e.paid, e.mode], ['2027-02-06', 170000, '4-5', false, 'offline']); assert.match(e.note, /Not confirmed/);
  assert.equal(isNotable({ ...e, travel: 'Flights' }, { minPrizeInr: 1, minPrizeUsd: 1 }), false); // unconfirmed never buzzes a phone
  assert.equal(fromClaude({ ...x, confirmed: true, fee: '₹199 per person' }).paid, true); assert.equal(fromClaude({ ...x, region: 'Abroad', place: 'Online, global' }).region, 'Online');
  for (const bad of [{ url: '' }, { url: 'javascript:alert(1)' }, { url: 'http://a.co' }, { name: '' }, { region: 'Mars' }, { deadline: 'soon' }]) assert.equal(fromClaude({ ...x, ...bad }), null);
});
test('only what the app lacks is added', () => {
  const e = fromClaude(x), u = fromClaude({ ...x, name: 'LOOP 2.0 (2027)', url: 'https://unstop.com/hackathons/loop-20-navi-mumbai-1856859' });
  assert.equal(addFound([{ name: 'Other words', url: 'https://unstop.com/hackathons/renamed-1856859' }], [u]).length, 0);
  assert.equal(addFound([{ name: 'HackTU 8.0', url: 'https://other.co/' }], [fromClaude({ ...x, name: 'HackTU 8.0 (2027)', url: 'https://hacktu.in/' })]).length, 0);
  assert.equal(addFound([], [u], ['Unstop']).length, 0); assert.equal(addFound([], [u, u, e], ['Devpost']).length, 2);
  assert.equal(linkId('https://www.hacktu-8.devfolio.co/overview?x=1'), 'hacktu-8.devfolio.co');
});

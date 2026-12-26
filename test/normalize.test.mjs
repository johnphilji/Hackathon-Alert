import test from 'node:test';
import assert from 'node:assert/strict';
import { travelSupport, devpostRange, closing, select, topics, mainTopics, text, isNotable } from '../scripts/normalize.mjs';
const ev = o => ({ id: 'a', source: 'Unstop', name: 'X', url: 'https://x.co', region: 'India', mode: 'offline', deadline: '', approx: false, travel: '', ...o });
test('travel refusals are never reported as support', () => {
  for (const s of ['Travel Policy: No travel reimbursement will be provided.', 'Travelling allowance will not be provided.', 'Is travel reimbursed? No. Travel costs are not reimbursed.',
    'Travel and accommodation support will not be provided.', 'No TA/DA will be provided for travel to the venue.', 'Travel & Tech: redesign IRCTC.', 'Participants must cover their own travel.'])
    assert.equal(travelSupport(s), '', s);
});
test('travel offers are found', () => {
  assert.match(travelSupport('Come along. Travel reimbursement up to $300 for finalists. Food is free.'), /\$300/);
  assert.match(travelSupport('We offer travel grants to international hackers.'), /travel grants/);
});
test('devpost date ranges', () => {
  assert.deepEqual(devpostRange('Dec 14, 2026 - Jan 17, 2027'), ['2026-12-14', '2027-01-17']);
  assert.deepEqual(devpostRange('Jan 25 - Feb 11, 2027'), ['2027-01-25', '2027-02-11']);
  assert.deepEqual(devpostRange('Dec 22 - 28, 2026'), ['2026-12-22', '2026-12-28']);
  assert.deepEqual(devpostRange('Jul 05, 2027'), ['2027-07-05', '2027-07-05']);
  assert.deepEqual(devpostRange('soon'), ['', '']);
});
test('midnight deadlines belong to the day before', () => assert.equal(closing('2027-01-30T00:00:00+05:30'), '2027-01-29T18:29:00.000Z'));
test('selection', () => {
  const now = new Date('2027-01-10T12:00:00Z');
  assert.equal(select([ev({ deadline: '2027-01-09T00:00:00Z' })], now).length, 0);
  assert.equal(select([ev({ deadline: '2027-01-10T00:00:00Z', approx: true })], now).length, 1);
  assert.equal(select([ev({ region: 'Abroad' })], now).length, 0);
  assert.equal(select([ev({ region: 'Abroad', travel: 'yes' })], now).length, 1);
  assert.equal(select([ev({ name: 'Hack 6.0' }), ev({ id: 'b', source: 'Devfolio', name: 'HACK 6.0', place: 'Hamirpur' })], now)[0].place, 'Hamirpur');
});
test('topics, text and quality', () => {
  assert.deepEqual(topics('Agentic AI for banking'), ['AI', 'Agents', 'Fintech']);
  assert.deepEqual(mainTopics('Hack', 'health desk, AI and more AI, plus AI'), ['AI']);
  assert.equal(text('<p>A &amp; B</p>'), 'A & B.');
  const c = { minPrizeInr: 50000, minPrizeUsd: 5000 };
  assert.ok(isNotable(ev({ org: 'IIT Bombay' }), c)); assert.ok(!isNotable(ev({ org: 'IIT Bombay', paid: true }), c)); assert.ok(!isNotable(ev({ prizeInr: 1000 }), c));
});

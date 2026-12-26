import test from 'node:test';
import assert from 'node:assert/strict';
import { daysLeft, judge, picks, reachable, minTeam, prize } from '../site/picks.js';
const ev = o => ({ id: 'a', name: 'X', region: 'India', mode: 'offline', place: 'Pune, Maharashtra', topics: [], team: '', deadline: '', notable: false, ...o });
test('days left counts calendar days', () => {
  const now = new Date(2027, 0, 10, 22);
  assert.equal(daysLeft(ev({ deadline: new Date(2027, 0, 11, 1).toISOString() }), now), 1);
  assert.equal(daysLeft(ev({ deadline: new Date(2027, 0, 10, 23).toISOString() }), now), 0);
  assert.equal(daysLeft(ev({ deadline: '2027-01-13T00:00:00.000Z', approx: true }), now), 3);
  assert.equal(daysLeft(ev({}), now), null);
});
test('where you would go decides what you see', () => {
  assert.ok(reachable(ev({}), { where: ['city'], city: 'pune' })); assert.ok(!reachable(ev({}), { where: ['city'], city: 'Delhi' }));
  assert.ok(!reachable(ev({}), { where: ['online'] })); assert.ok(reachable(ev({ mode: 'hybrid' }), { where: ['online'] }));
  assert.ok(!reachable(ev({ region: 'Abroad' }), { where: ['india', 'online'] })); assert.ok(reachable(ev({ region: 'Abroad' }), { where: ['abroad'] }));
});
test('interests rank first and solo hackers are warned about team sizes', () => {
  const list = [ev({ id: 'x', notable: true }), ev({ id: 'y', notable: true, topics: ['AI'] })];
  assert.equal(picks(list, { topics: ['AI'], where: ['india'] }, {})[0].e.id, 'y');
  assert.equal(picks(list, { topics: ['AI'], where: ['india'] }, {}, { y: 'skipped' }).length, 1);
  assert.equal(minTeam({ team: '3-4' }), 3); assert.match(judge(ev({ team: '3-4' }), { team: 'solo' }).warn, /team of 3/); assert.equal(judge(ev({ team: '1-4' }), { team: 'solo' }).warn, '');
});
test('prizes read in lakh and crore', () => { assert.equal(prize({ prizeInr: 600000 }), '₹6 lakh'); assert.equal(prize({ prizeInr: 125000 }), '₹1.25 lakh'); assert.equal(prize({ prizeInr: 0, prize: '$5,000' }), '$5,000'); });

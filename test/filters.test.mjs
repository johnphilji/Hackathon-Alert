import test from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY, matches, search, active, worth, addDays } from '../site/filters.js';
const e = { id: 'a', name: 'Hack One', org: 'IIT', region: 'India', mode: 'offline', place: 'Mumbai, Maharashtra', starts: '2027-01-10', ends: '2027-01-12', deadline: '2027-01-05T06:00:00.000Z', team: '2-4', prizeInr: 100000, topics: ['AI'], source: 'Unstop', firstSeen: '2026-12-01' };
const ok = (f, x = {}, s) => matches({ ...e, ...x }, { ...EMPTY, ...f }, s);
test('dates: closing, event overlap, one-sided, reversed and unknown', () => {
  assert.ok(ok({ from: '2027-01-05', to: '2027-01-05' })); assert.ok(!ok({ from: '2027-01-06' })); assert.ok(!ok({ to: '2027-01-04' }));
  assert.ok(ok({ from: '2027-01-09', to: '2027-01-01' })); assert.ok(!ok({ to: '2027-02-01' }, { deadline: '' }));
  assert.ok(ok({ by: 'event', from: '2027-01-12', to: '2027-01-20' })); assert.ok(!ok({ by: 'event', from: '2027-01-13' })); assert.ok(!ok({ by: 'event', from: '2027-01-01' }, { starts: '', ends: '' }));
  assert.equal(addDays(new Date(2026, 11, 28), 7), '2027-01-04');
});
test('place, format, team, prize and the rest', () => {
  assert.ok(ok({ where: 'city', city: 'Thane' })); assert.ok(!ok({ where: 'city', city: 'Delhi' })); assert.ok(!ok({ where: 'city', city: 'Mumbai' }, { mode: 'online' })); assert.ok(ok({ where: 'city', city: '' }));
  assert.ok(!ok({ where: 'abroad' })); assert.ok(!ok({ mode: 'online' })); assert.ok(ok({ mode: 'online' }, { mode: 'hybrid' })); assert.ok(ok({ mode: 'offline' }, { mode: 'hybrid' }));
  assert.deepEqual([1, 2, 4, 5].map(team => ok({ team })), [false, true, true, false]); assert.ok(ok({ team: 1 }, { team: '' })); assert.ok(ok({ team: 5 }, { team: '3-6' })); assert.ok(ok({ team: 3 }, { team: '3' }));
  assert.ok(ok({ prize: 100000 })); assert.ok(!ok({ prize: 500000 })); assert.equal(worth({ prizeUsd: 1000 }), 85000);
  assert.ok(ok({ topics: ['AI', 'Web'] })); assert.ok(!ok({ topics: ['Web'] })); assert.ok(!ok({ sources: ['Devpost'] })); assert.ok(!ok({ free: true }, { paid: true })); assert.ok(!ok({ fresh: true }, {}, { a: 'saved' }));
});
test('search and sort leave the original list alone', () => {
  const b = { ...e, id: 'b', name: 'Two', deadline: '2027-01-02T06:00:00.000Z', prizeInr: 5, firstSeen: '2026-12-20' }, list = [e, b], now = Date.parse('2026-12-27');
  const ids = o => search(list, EMPTY, { now, ...o }).map(x => x.id).join('');
  assert.equal(ids(), 'ba'); assert.equal(ids({ sort: 'prize' }), 'ab'); assert.equal(ids({ sort: 'newest' }), 'ba'); assert.equal(ids({ q: 'mumbai one' }), 'a'); assert.equal(list[0], e);
});
test('every active filter can be removed', () => {
  let f = { ...EMPTY, from: '2027-01-01', to: '2027-01-09', mode: 'online', where: 'city', city: 'Pune', topics: ['AI', 'Web'], prize: 50000, team: 2, sources: ['Unstop'], free: true, strong: true, travel: true, fresh: true };
  assert.equal(active(f).length, 12); assert.equal(active(f)[0][0], 'Closes 1 Jan to 9 Jan');
  for (let n = 0; active(f).length && n < 20; n++) f = { ...f, ...active(f)[0][1] };
  assert.equal(active(f).length, 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { merge } from '../site/cloud.js';
import { compose } from '../scripts/email.mjs';
const side = (data, stamps) => ({ data, stamps });
test('the newer copy wins', () => {
  const m = merge(side({ profile: 'old', state: { a: 1 } }, { profile: 1, state: 9 }), side({ profile: 'new', state: {} }, { profile: 5, state: 2 }), false);
  assert.equal(m.data.profile, 'new'); assert.deepEqual(m.data.state, { a: 1 });
});
test('signing in on a new phone brings your account back and keeps what you just saved', () => {
  const m = merge(side({ profile: { name: 'x' }, state: { b: 'saved' } }, { profile: 99, state: 99 }), side({ profile: { name: 'Asha' }, state: { a: 'applied' } }, { profile: 5, state: 5 }), true, 100);
  assert.equal(m.data.profile.name, 'Asha'); assert.deepEqual(m.data.state, { a: 'applied', b: 'saved' });
});
test('emails escape listing text and always carry an unsubscribe link', () => {
  const c = compose([{ e: { id: 'u-1', name: '<img src=x>', place: 'Pune', topics: [] }, why: 'Near you' }], 'https://x.co/', 'abc');
  assert.ok(!c.htmlContent.includes('<img')); assert.ok(c.htmlContent.includes('#unsubscribe-abc') && c.textContent.includes('#unsubscribe-abc'));
});

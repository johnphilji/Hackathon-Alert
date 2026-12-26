import test from 'node:test';
import assert from 'node:assert/strict';
import { findCity, nearestCity, isNear } from '../site/geo.js';
test('GPS becomes a city', () => { assert.equal(nearestCity(12.97, 77.59), 'Bengaluru'); assert.equal(nearestCity(26.91, 75.79), 'Jaipur'); assert.equal(nearestCity(51.5, -0.12), null); });
test('near means distance, not the same name', () => {
  assert.ok(isNear('Mumbai, Maharashtra', 'Virar')); assert.ok(isNear('Mumbai, Maharashtra', 'Vasai')); assert.ok(isNear('Kharghar, Maharashtra', 'Mumbai')); assert.ok(isNear('Bangalore, Karnataka', 'Bengaluru')); assert.ok(isNear('Noida, Uttar Pradesh', 'New Delhi'));
  assert.ok(!isNear('Pune, Maharashtra', 'Mumbai')); assert.ok(!isNear('', 'Mumbai')); assert.ok(!isNear('Pune', ''));
  assert.equal(findCity('OJone Building, Bengaluru.')[0], 'Bengaluru'); assert.equal(findCity('Gurugram, Delhi NCR (Exact Venue TBA)')[0], 'Gurugram');
});

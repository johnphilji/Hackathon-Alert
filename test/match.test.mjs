import test from 'node:test';
import assert from 'node:assert/strict';
import { rank, draft } from '../site/match.js';
const event = { name: 'FinHack', org: '', url: 'https://x.co', topics: ['AI', 'Fintech'] };
const p = { name: 'Asha', degree: 'B.Tech', college: 'ABC', projects: [{ name: 'Rover', stack: 'ESP32', what: 'A robotics kit' }, { name: 'LoanAI', stack: 'Python', what: 'Machine learning for banking' }] };
test('most relevant project comes first', () => assert.equal(rank(event, p.projects)[0].name, 'LoanAI'));
test('drafts use only the profile and leave out empty sections', () => {
  const d = Object.fromEntries(draft(event, p));
  assert.match(d['About me'], /Asha, studying B.Tech at ABC/);
  assert.ok(!('Achievements' in d) && !('Skills' in d));
  assert.ok(!JSON.stringify(d).includes('undefined'));
});
test('an empty profile drafts nothing broken', () => assert.deepEqual(draft(event, {}), []));

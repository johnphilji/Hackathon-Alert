// Picks your most relevant projects for an event and drafts answers using only what is in your profile.
import { topics } from './topics.js';
const words = s => new Set(String(s || '').toLowerCase().match(/[a-z][a-z0-9+#.]{2,}/g) || []);
const list = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;
const stop = s => { s = String(s || '').trim(); return s && !/[.!?]$/.test(s) ? `${s}.` : s; };

export function rank(event, projects = []) {
  const name = words(event.name);
  return projects.map((p, i) => {
    const t = topics(`${p.name} ${p.stack} ${p.what}`), shared = event.topics.filter(x => t.includes(x));
    const overlap = [...words(`${p.name} ${p.what}`)].filter(w => name.has(w)).length;
    return { ...p, shared, score: shared.length * 3 + overlap - i * 0.1 }; // earlier projects win ties
  }).sort((a, b) => b.score - a.score);
}
export const fit = (event, profile) => {
  const mine = topics([(profile.skills || []).join(' '), ...(profile.projects || []).map(p => `${p.stack} ${p.what}`)].join(' '));
  return event.topics.filter(t => mine.includes(t));
};
export function draft(event, p) {
  const best = rank(event, p.projects).slice(0, 2), shared = fit(event, p);
  const who = [p.degree, p.college].filter(Boolean).join(' at ');
  const project = x => stop([x.name + (x.stack ? ` (${x.stack})` : ''), x.what].filter(Boolean).join(': ')) + (x.link ? ` ${x.link}` : '');
  const out = [
    ['About me', [who && `I'm ${p.name}, studying ${who}${p.year ? `, graduating in ${p.year}` : ''}.`, stop(p.summary)].filter(Boolean).join(' ')],
    [`Why ${event.name}`, best.length ? `${shared.length ? `This event's focus on ${list(shared.slice(0, 3))} matches what I already build. ` : ''}I recently worked on ${best[0].name}. ${stop(best[0].what)} I'd like to bring that experience here and ship a working prototype within the event.` : ''],
    ['Relevant projects', best.map(project).join('\n\n')],
    ['Skills', (p.skills || []).join(', ')],
    ['Achievements', (p.achievements || []).join('\n')],
    ['Links', [p.github, p.linkedin, p.portfolio].filter(Boolean).join('\n')]
  ];
  return out.filter(([, v]) => v);
}
export const aiPrompt = (event, p) => `Improve my hackathon application answers for "${event.name}"${event.org ? ` by ${event.org}` : ''} (${event.url}).
Use only the facts below. Do not invent results, numbers or experience. Keep each answer under 120 words, specific and plain.

${draft(event, p).map(([k, v]) => `${k}:\n${v}`).join('\n\n')}`;

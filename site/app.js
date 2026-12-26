import { draft, fit, aiPrompt } from './match.js';
const view = document.getElementById('view');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
// Text always goes in through textContent: event names come from other people's sites.
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) e[k] = v; else if (k === 'class') e.className = v; else if (v !== undefined && v !== false) e.setAttribute(k, v);
  e.append(...kids.flat().filter(x => x !== '' && x != null && x !== false)); return e;
}
const status = el('div', { role: 'status' }); document.body.append(status);
let timer; const say = m => { status.textContent = m; clearTimeout(timer); timer = setTimeout(() => status.textContent = '', 3500); };
const copy = async (t, what) => { try { await navigator.clipboard.writeText(t); say(`${what} copied`); } catch { say('Copy was blocked. Select the text and copy it instead.'); } };
const out = (href, label, cls = 'btn') => /^(https|ntfy):\/\//.test(href) ? el('a', { href, class: cls, target: '_blank', rel: 'noopener noreferrer' }, label) : '';

const zone = e => e.approx ? 'UTC' : undefined;
const day = (d, e) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: zone(e) });
const dayOnly = d => day(`${d}T00:00:00Z`, { approx: true });
const due = e => e.deadline ? day(e.deadline, e) : 'No date';
const dueNote = e => !e.deadline ? 'Check the event page' : e.approx ? 'Submissions close' : `Register by ${new Date(e.deadline).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
const dates = e => e.starts ? (e.ends && e.ends !== e.starts ? `${dayOnly(e.starts)} to ${dayOnly(e.ends)}` : dayOnly(e.starts)) : '';
const isOpen = e => !e.deadline || new Date(e.deadline).getTime() + (e.approx ? 36 * 36e5 : 0) > Date.now();

let data = { events: [] }, loadError = false;
const filters = { pick: 'Best', q: '' };
const PICKS = {
  Best: e => e.notable, 'Fits me': e => fit(e, store.get('profile', {})).length > 0, India: e => e.region === 'India', Online: e => e.mode === 'online',
  'Travel support': e => e.travel, All: () => true, 'My applications': e => store.get('state', {})[e.id]
};

function card(e) {
  const mine = store.get('state', {})[e.id];
  return el('article', {}, el('div', { class: 'due' }, due(e), el('small', {}, dueNote(e))), el('div', {},
    el('h2', {}, e.name), el('p', { class: 'mut' }, [e.org, e.place, dates(e), `via ${e.source}`].filter(Boolean).join(' · ')),
    el('div', {}, mine && el('span', { class: 'tag good' }, mine === 'applied' ? 'Applied' : 'Skipped'), e.prize && el('span', { class: 'tag' }, e.prize), e.team && el('span', { class: 'tag' }, `Team of ${e.team}`),
      e.paid && el('span', { class: 'tag' }, 'Entry fee'), e.topics.slice(0, 4).map(t => el('span', { class: 'tag' }, t))),
    e.travel && el('p', {}, el('strong', {}, 'Travel: '), e.travel),
    el('div', { class: 'bar' }, el('a', { class: 'btn main', href: `#apply-${e.id}` }, 'Prepare application'), out(e.url, 'Event page'))));
}
function listView() {
  const box = el('div'), count = el('p', { class: 'mut', 'aria-live': 'polite' });
  const draw = () => {
    const q = filters.q.toLowerCase(), state = store.get('state', {});
    const hits = data.events.filter(e => (isOpen(e) || state[e.id]) && PICKS[filters.pick](e) && (filters.pick === 'My applications' || state[e.id] !== 'skipped') && `${e.name} ${e.org} ${e.place} ${e.topics}`.toLowerCase().includes(q));
    count.textContent = `${hits.length} ${hits.length === 1 ? 'hackathon' : 'hackathons'}${hits.length > 60 ? ', showing the 60 closing soonest' : ''}`;
    box.replaceChildren(...hits.slice(0, 60).map(card));
    if (!hits.length) box.append(el('p', {}, filters.pick === 'Fits me' && !store.get('profile', null) ? 'Add your skills and projects in Profile to see your matches.' : filters.pick === 'Travel support' ? 'No open event clearly offers travel support right now. Alerts put these first when one appears.' : 'Nothing matches. Try another filter or search.'));
  };
  const picks = Object.keys(PICKS).map(k => el('button', { type: 'button', 'aria-pressed': String(k === filters.pick), onclick: ev => { filters.pick = k; for (const b of ev.target.parentNode.children) b.setAttribute('aria-pressed', String(b === ev.target)); draw(); } }, k));
  const old = data.checked && Date.now() - new Date(data.checked) > 864e5;
  view.replaceChildren(el('h1', {}, 'Open hackathons'),
    loadError ? el('p', {}, 'Events could not be loaded. Check your connection and reload.') : el('p', { class: 'mut' }, data.checked ? `Checked ${new Date(data.checked).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}.${old ? ' This is over a day old, so some may have closed.' : ''}${data.failed?.length ? ` ${data.failed.join(' and ')} could not be refreshed.` : ''}` : ''),
    el('div', { class: 'bar' }, picks), el('div', { class: 'bar' }, el('input', { id: 'q', type: 'search', 'aria-label': 'Search hackathons', placeholder: 'Search name, city or topic', value: filters.q, oninput: ev => { filters.q = ev.target.value; draw(); } })), count, box);
  draw();
}

function applyView(id) {
  const e = data.events.find(x => x.id === id), p = store.get('profile', null);
  if (!e) return view.replaceChildren(el('h1', {}, 'This event is no longer listed'), el('p', {}, 'It has probably closed.'), el('a', { class: 'btn', href: '#list' }, 'See open events'));
  const set = s => { const m = store.get('state', {}); if (s) m[id] = s; else delete m[id]; store.set('state', m); render(); say(s === 'applied' ? 'Marked as applied' : s ? 'Skipped' : 'Status cleared'); };
  const mine = store.get('state', {})[id], shared = p ? fit(e, p) : [];
  const head = [el('p', {}, el('a', { href: '#list' }, 'Back to events')), el('h1', {}, e.name),
    el('p', { class: 'mut' }, [e.org, e.place, dates(e), e.prize, e.team && `Team of ${e.team}`, e.paid && 'Entry fee'].filter(Boolean).join(' · ')),
    el('p', {}, el('strong', {}, `${e.approx ? 'Submissions close' : 'Register by'}: `), e.deadline ? `${due(e)}${e.approx ? ' (check the exact time)' : ''}` : 'not listed, check the event page'),
    e.travel && el('p', {}, el('strong', {}, 'Travel: '), e.travel), shared.length && el('p', {}, el('strong', {}, 'Fits you: '), shared.join(', '))];
  if (!p) return view.replaceChildren(...head.filter(Boolean), el('div', { class: 'note' }, el('p', {}, 'Add your profile once and answers are drafted for every event.'), el('a', { class: 'btn main', href: '#profile' }, 'Add my profile')), out(e.url, 'Event page'));
  const saved = store.get('drafts', {})[id] || {};
  const fields = draft(e, p).map(([k, v], i) => { const t = el('textarea', { id: `d${i}`, rows: 5, oninput: () => { const d = store.get('drafts', {}); (d[id] ||= {})[k] = t.value; store.set('drafts', d); } }); t.value = saved[k] ?? v;
    return el('div', {}, el('label', { for: `d${i}` }, k), t, el('div', { class: 'bar' }, el('button', { type: 'button', onclick: () => copy(t.value, k) }, 'Copy'))); });
  view.replaceChildren(...head.filter(Boolean),
    el('div', { class: 'note' }, el('p', {}, 'Nothing is sent from here. Review the answers, then open the event page to sign in, paste them and submit.')),
    el('h2', {}, 'Your draft answers'), ...fields,
    el('div', { class: 'bar' }, out(e.url, 'Looks good, open registration', 'btn main'), el('button', { type: 'button', onclick: () => copy(aiPrompt(e, p), 'AI prompt') }, 'Copy AI prompt')),
    el('p', { class: 'mut' }, 'The AI prompt asks Claude, Gemini or ChatGPT to polish these answers without inventing anything. It includes your answers, not your phone or email.'),
    el('div', { class: 'bar' }, mine !== 'applied' && el('button', { type: 'button', onclick: () => set('applied') }, 'I submitted it'), mine !== 'skipped' && el('button', { type: 'button', onclick: () => set('skipped') }, 'Skip this one'), mine && el('button', { type: 'button', onclick: () => set('') }, 'Clear status')));
}

const lines = s => s.split('\n').map(x => x.trim()).filter(Boolean);
const FIELDS = [['name', 'Name'], ['college', 'College'], ['degree', 'Degree'], ['year', 'Graduation year'], ['github', 'GitHub link'], ['linkedin', 'LinkedIn link'], ['portfolio', 'Portfolio link']];
function profileView() {
  const p = store.get('profile', {}), input = {};
  const area = (k, label, hint, value) => { input[k] = el('textarea', { id: k, rows: 6 }); input[k].value = value; return el('div', {}, el('label', { for: k }, label, hint && el('small', {}, hint)), input[k]); };
  const small = FIELDS.map(([k, l]) => { input[k] = el('input', { id: k }); input[k].value = p[k] || ''; return el('div', {}, el('label', { for: k }, l), input[k]); });
  const read = () => ({ ...Object.fromEntries(FIELDS.map(([k]) => [k, input[k].value.trim()])), summary: input.summary.value.trim(), skills: input.skills.value.split(/[,\n]/).map(s => s.trim()).filter(Boolean), achievements: lines(input.achievements.value),
    projects: lines(input.projects.value).map(l => { const [name, stack = '', what = '', link = ''] = l.split('|').map(s => s.trim()); return { name, stack, what, link }; }) });
  const save = () => { say(store.set('profile', read()) ? 'Profile saved on this device' : 'This browser blocked saving'); };
  const file = el('input', { type: 'file', id: 'import', accept: '.json,application/json', onchange: async () => {
    try { const j = JSON.parse(await file.files[0].text()); if (typeof j.name !== 'string' || !Array.isArray(j.projects) || !Array.isArray(j.skills)) throw 0;
      if (!store.set('profile', j)) return say('This browser blocked saving'); profileView(); say('Profile imported'); } catch { say('That file is not a Hackathon Alert profile'); } } });
  view.replaceChildren(el('h1', {}, 'Your profile'), el('p', {}, 'Used to match events and draft answers. It stays on this device and is never uploaded.'),
    el('label', { for: 'import' }, 'Import a profile file'), file,
    el('form', { onsubmit: ev => { ev.preventDefault(); save(); } }, el('div', { class: 'grid' }, small), area('summary', 'Summary', 'Two or three sentences', p.summary || ''), area('skills', 'Skills', 'Separate with commas', (p.skills || []).join(', ')),
      area('projects', 'Projects', 'One per line: name | tools | what you built | link', (p.projects || []).map(x => [x.name, x.stack, x.what, x.link].join(' | ')).join('\n')),
      area('achievements', 'Achievements', 'One per line', (p.achievements || []).join('\n')),
      el('div', { class: 'bar' }, el('button', { class: 'main', type: 'submit' }, 'Save profile'), el('button', { type: 'button', onclick: () => copy(JSON.stringify(read(), null, 2), 'Profile') }, 'Copy as JSON'),
        el('button', { type: 'button', onclick: () => { for (const k of ['profile', 'drafts', 'state']) try { localStorage.removeItem(k); } catch {} profileView(); say('Your data was deleted from this device'); } }, 'Delete my data'))));
}
function alertsView() {
  const t = data.topic || '', host = (data.server || 'https://ntfy.sh').replace(/^https:\/\//, '');
  view.replaceChildren(el('h1', {}, 'Get alerts on your phone'), el('p', {}, 'Alerts arrive through ntfy, a free open-source notification app. No account is needed.'),
    el('h3', {}, '1. Install ntfy'), el('div', { class: 'bar' }, out('https://play.google.com/store/apps/details?id=io.heckel.ntfy', 'Android'), out('https://apps.apple.com/us/app/ntfy/id1625396347', 'iPhone')),
    el('h3', {}, '2. Subscribe to this topic'), el('p', {}, el('strong', {}, t || 'Topic not set yet')),
    el('div', { class: 'bar' }, t && el('button', { type: 'button', onclick: () => copy(t, 'Topic') }, 'Copy topic'), t && out(`ntfy://${host}/${t}`, 'Open in ntfy (Android)'), t && out(`https://${host}/${t}`, 'Open in browser')),
    el('h3', {}, '3. Tap an alert'), el('p', {}, 'You get the deadline, prize and place. Tap Prepare application to review drafted answers, or ignore it.'),
    el('div', { class: 'note' }, el('p', {}, 'The topic is public, so anyone who knows its name can post to it. Check that a link goes to a site you know, and never enter a password or payment because of an alert.')),
    el('h3', {}, 'Install this app'), el('p', {}, 'Android: open the browser menu and tap Install app. iPhone: tap Share, then Add to Home Screen.'));
}
function render() {
  const h = decodeURIComponent(location.hash.slice(1));
  for (const a of document.querySelectorAll('nav a')) a.toggleAttribute('aria-current', a.hash.slice(1) === (h || 'list'));
  if (h.startsWith('apply-')) applyView(h.slice(6)); else if (h === 'profile') profileView(); else if (h === 'alerts') alertsView(); else listView();
}
addEventListener('hashchange', () => { render(); scrollTo(0, 0); view.focus({ preventScroll: true }); });
try { const r = await fetch('data/events.json', { cache: 'no-cache' }); if (!r.ok) throw 0; data = await r.json(); } catch { loadError = true; }
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

import { draft, aiPrompt } from './match.js';
import { INTERESTS, isOpen, daysLeft, judge, picks, prize } from './picks.js';
import { art, paint } from './art.js';

const $ = id => document.getElementById(id), view = $('view'), tabs = $('tabs'), toast = $('toast');
const memory = {}; // keeps the app usable when a browser blocks storage
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? memory[k] ?? d; } catch { return memory[k] ?? d; } },
  set(k, v) { memory[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  clear(...keys) { for (const k of keys) { delete memory[k]; try { localStorage.removeItem(k); } catch {} } }
};
const prefs = () => store.get('prefs', null), profile = () => store.get('profile', {}), state = () => store.get('state', {});

// Text always goes in through textContent: event names come from other people's sites.
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) e[k] = v; else if (k === 'class') e.className = v; else if (v !== undefined && v !== false) e.setAttribute(k, v);
  e.append(...kids.flat(2).filter(x => x !== '' && x != null && x !== false)); return e;
}
const button = (label, onclick, cls = '', more = {}) => el('button', { type: 'button', class: cls, onclick, ...more }, label);
const out = (href, label, cls = 'btn') => /^(https|ntfy):\/\//.test(href) ? el('a', { href, class: cls, target: '_blank', rel: 'noopener noreferrer' }, label) : '';
let timer;
function say(message, label, action) {
  toast.replaceChildren(message, ...(label ? [button(label, () => { toast.replaceChildren(); action(); })] : []));
  clearTimeout(timer); timer = setTimeout(() => toast.replaceChildren(), label ? 6000 : 3000);
}
const copy = async (t, what) => { try { await navigator.clipboard.writeText(t); say(`${what} copied`); } catch { say('Copy was blocked. Select the text to copy it.'); } };
function mark(id, s) { const m = state(); if (s) m[id] = s; else delete m[id]; store.set('state', m); }

let data = { events: [] }, failed = false;
const shortDate = (d, utc) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: utc ? 'UTC' : undefined });
const dates = e => !e.starts ? '' : e.ends && e.ends !== e.starts ? `${shortDate(e.starts, true)} to ${shortDate(e.ends, true)}` : shortDate(e.starts, true);
const place = e => [...new Set((e.place || '').split(', '))].join(', ') || (e.region === 'Abroad' ? 'Abroad' : e.region === 'Online' ? 'Online' : 'India');
const long = s => s.length > 26 ? 'long' : '';
function countdown(e) {
  const d = daysLeft(e);
  return !isOpen(e) ? ['Closed', shortDate(e.deadline, e.approx)] : d === null ? ['Open', 'date not listed'] : d === 0 ? ['Today', 'last day'] : [String(d), d === 1 ? 'day left' : 'days left'];
}
const fact = (big, small) => big && el('div', {}, el('span', { class: 'big' }, big), el('small', {}, small));

/* ---------- For you ---------- */
function pass({ e, why, warn }) {
  const [n, unit] = countdown(e);
  return paint(el('article', { class: 'pass', 'aria-label': e.name }, art(e.id), el('span', { class: 'stamp yes', 'aria-hidden': 'true' }, 'Save'), el('span', { class: 'stamp no', 'aria-hidden': 'true' }, 'Skip'),
    el('div', { class: 'body' }, el('h2', { class: long(e.name) }, el('a', { href: `#apply-${e.id}`, draggable: 'false' }, e.name)), el('p', {}, [...new Set(`${e.org}, ${place(e)}`.split(', '))].filter(Boolean).join(', ')),
      el('p', { class: 'why' }, warn || why), el('div', { class: 'facts' }, fact(n, unit), e.prize && fact(prize(e), 'in prizes'), !e.prize && e.team && fact(e.team, 'per team')))), e.topics, e.id);
}

function forYou() {
  let queue = picks(data.events, prefs(), profile(), state());
  const first = (prefs().name || '').split(' ')[0], deck = el('div', { class: 'deck' }), count = el('p', { class: 'mut', 'aria-live': 'polite' }), actions = el('div', { class: 'act' });
  const decide = (kind, x = kind === 'saved' ? 1 : -1) => {
    const top = queue.shift(); if (!top) return;
    const card = deck.lastElementChild;
    mark(top.e.id, kind);
    card.classList.remove('drag'); card.classList.add('fly'); card.inert = true; card.style.transform = `translateX(${x * 130}%) rotate(${x * 18}deg)`;
    setTimeout(draw, 230);
    const undo = () => { mark(top.e.id, ''); if (location.hash.slice(1) === 'picks' || !location.hash) { queue.unshift(top); draw(); } else render(); };
    say(kind === 'saved' ? 'Saved to Mine' : 'Skipped', 'Undo', undo);
  };
  const draw = () => {
    count.textContent = queue.length ? `${queue.length} ${queue.length === 1 ? 'pick' : 'picks'} for you` : '';
    actions.hidden = !queue.length;
    if (!queue.length) return deck.replaceChildren(el('div', { class: 'panel' }, el('h2', {}, failed ? 'No connection' : "You're all caught up"), el('p', {}, failed ? 'Events could not be loaded. Check your connection and reload.' : "New hackathons are checked every few hours. We'll alert you about the strong ones."),
      el('div', { class: 'row' }, el('a', { class: 'btn go', href: '#browse' }, 'Browse all'), el('a', { class: 'btn', href: '#setup' }, 'Widen my picks'))));
    const cards = queue.slice(0, 3).map(pass).reverse();
    cards.slice(0, -1).forEach(c => { c.inert = true; });
    deck.replaceChildren(...cards); swipe(cards.at(-1), decide);
  };
  actions.append(button('Skip', () => decide('skipped')), el('a', { class: 'btn', href: '#', onclick: ev => { ev.preventDefault(); if (queue[0]) location.hash = `apply-${queue[0].e.id}`; } }, 'Open'), button('Save', () => decide('saved'), 'go'));
  view.replaceChildren(el('div', { class: 'home' }, el('div', { class: 'stack' }, el('h1', {}, first ? `Your move, ${first}` : 'Your move'), count), el('div', {}, deck, actions)));
  draw();
}
function swipe(card, decide) {
  let x0 = 0, dx = 0, active = false, moved = false;
  const yes = card.querySelector('.yes'), no = card.querySelector('.no');
  card.onpointerdown = ev => { if (ev.button) return; x0 = ev.clientX; dx = 0; active = true; moved = false; };
  card.onpointermove = ev => {
    if (!active) return; dx = ev.clientX - x0;
    if (!moved && Math.abs(dx) > 7) { moved = true; card.setPointerCapture(ev.pointerId); card.classList.add('drag'); }
    if (moved) { card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`; yes.style.opacity = Math.min(1, Math.max(0, dx / 90)); no.style.opacity = Math.min(1, Math.max(0, -dx / 90)); }
  };
  const end = cancelled => { if (!active) return; active = false; card.classList.remove('drag');
    if (!cancelled && Math.abs(dx) > 95) return decide(dx > 0 ? 'saved' : 'skipped');
    card.style.transform = ''; yes.style.opacity = no.style.opacity = 0; };
  card.onpointerup = () => end(false); card.onpointercancel = () => end(true);
  card.addEventListener('click', ev => { if (moved) { ev.preventDefault(); ev.stopPropagation(); moved = false; } else if (!ev.target.closest('a')) card.querySelector('a').click(); }, true);
}

/* ---------- Browse and Mine ---------- */
function item(e) {
  const [n, unit] = countdown(e), s = state()[e.id];
  return el('a', { class: 'item', href: `#apply-${e.id}` }, paint(el('div', { class: 'thumb' }, art(e.id, 3, 3)), e.topics, e.id),
    el('div', {}, el('h3', {}, e.name), el('p', { class: 'mut' }, [s && { saved: 'Saved', applied: 'Applied', skipped: 'Skipped' }[s], place(e), prize(e), e.paid && 'Entry fee', e.travel && 'Travel support'].filter(Boolean).join(' · '))),
    el('div', { class: 'left' }, el('span', { class: 'big' }, n), el('small', {}, unit)));
}
const FILTERS = { All: () => true, 'Strong picks': e => e.notable, 'This week': e => { const d = daysLeft(e); return d !== null && d <= 7; }, Online: e => e.mode === 'online' || e.mode === 'hybrid', 'In person': e => e.mode !== 'online', 'Travel support': e => e.travel, 'Free entry': e => !e.paid };
const browsing = { q: '', filter: 'All', shown: 30 };
function browse() {
  const box = el('div', { class: 'list' }), count = el('p', { class: 'mut', 'aria-live': 'polite' }), more = button('Show more', () => { browsing.shown += 30; draw(); }, 'wide');
  const draw = () => {
    const q = browsing.q.toLowerCase(), hits = data.events.filter(e => isOpen(e) && FILTERS[browsing.filter](e) && `${e.name} ${e.org} ${place(e)} ${e.topics.join(' ')}`.toLowerCase().includes(q));
    count.textContent = `${hits.length} open, closing soonest first`; box.replaceChildren(...hits.slice(0, browsing.shown).map(item)); more.hidden = hits.length <= browsing.shown;
    if (!hits.length) box.append(el('p', {}, failed ? 'Events could not be loaded. Check your connection and reload.' : browsing.filter === 'Travel support' ? 'No open event clearly offers travel support right now.' : 'Nothing matches. Try another word or filter.'));
  };
  const chips = Object.keys(FILTERS).map(k => button(k, ev => { browsing.filter = k; browsing.shown = 30; for (const c of chips) c.setAttribute('aria-pressed', c === ev.currentTarget); draw(); }, 'chip', { 'aria-pressed': String(k === browsing.filter) }));
  const input = el('input', { id: 'q', type: 'search', 'aria-label': 'Search hackathons', placeholder: 'Name, city, college or topic', oninput: () => { browsing.q = input.value; browsing.shown = 30; draw(); } }); input.value = browsing.q;
  const stale = data.checked && Date.now() - new Date(data.checked) > 864e5;
  view.replaceChildren(el('div', { class: 'stack' }, el('h1', {}, 'Every hackathon'), input, el('div', { class: 'scroll' }, chips), count, box, more,
    data.checked && el('p', { class: 'mut' }, `Checked ${new Date(data.checked).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}.${stale ? ' That is over a day ago, so some may have closed.' : ''}${data.failed?.length ? ` ${data.failed.join(' and ')} could not be refreshed.` : ''}`)));
  draw();
}
function mine() {
  const s = state(), of = k => data.events.filter(e => s[e.id] === k), section = (title, k) => { const list = of(k); return list.length && el('section', { class: 'stack' }, el('h2', {}, title), el('div', { class: 'list' }, list.map(item))); };
  const parts = [section('Ready to apply', 'saved'), section('Applied', 'applied')].filter(Boolean), skipped = of('skipped');
  view.replaceChildren(el('div', { class: 'stack' }, el('h1', {}, 'Your hackathons'), ...(parts.length ? parts : [el('div', { class: 'panel' }, el('p', {}, 'Save a pass from For you and it waits here with its deadline.'), el('a', { class: 'btn go', href: '#picks' }, 'See my picks'))]),
    skipped.length && button(`Bring back ${skipped.length} skipped`, () => { for (const e of skipped) mark(e.id, ''); mine(); say('Back in your picks'); }, 'text')));
}

/* ---------- One event ---------- */
function eventPage(id) {
  const e = data.events.find(x => x.id === id);
  if (!e) return view.replaceChildren(el('div', { class: 'stack narrow' }, el('h1', {}, failed ? 'No connection' : 'This one has closed'), el('p', {}, failed ? 'Reload when you are back online.' : 'It is no longer listed.'), el('a', { class: 'btn go', href: '#browse' }, 'See open hackathons')));
  const p = profile(), s = state()[id], [n, unit] = countdown(e), { why, warn } = judge(e, prefs() || {}, p);
  const set = (k, message) => { mark(id, k); eventPage(id); say(message); };
  const by = !e.deadline ? 'Date not listed. Check the event page.' : e.approx ? `Submissions close around ${shortDate(e.deadline, true)}` : `Register by ${new Date(e.deadline).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`;
  const hero = paint(el('header', { class: 'pass hero' }, art(e.id, 9, 3), el('div', { class: 'body' }, el('h1', { class: long(e.name) }, e.name), el('p', {}, [e.org, place(e), dates(e)].filter(Boolean).join(' · ')), el('div', { class: 'facts' }, fact(n, unit), e.prize && fact(prize(e), 'in prizes'), e.team && fact(e.team, 'per team')))), e.topics, e.id);
  const ready = (p.projects || []).length > 0, saved = store.get('drafts', {})[id] || {};
  const answers = !ready ? quickProject(() => eventPage(id)) : draft(e, p).map(([k, v], i) => {
    const t = el('textarea', { id: `d${i}`, oninput: () => { const d = store.get('drafts', {}); (d[id] ||= {})[k] = t.value; store.set('drafts', d); } }); t.value = saved[k] ?? v;
    return el('div', { class: 'answer' }, el('div', { class: 'row between' }, el('label', { for: `d${i}` }, k), button('Copy', () => copy(t.value, k), '', { 'aria-label': `Copy ${k}` })), t);
  });
  view.replaceChildren(el('div', { class: 'stack narrow' }, el('div', { class: 'row between' }, button('Back', () => history.length > 1 ? history.back() : (location.hash = 'picks'), 'text'), s ? button({ saved: 'Saved', applied: 'Applied', skipped: 'Skipped' }[s] + ' · Undo', () => set('', 'Removed'), 'text') : button('Save for later', () => set('saved', 'Saved to Mine'), 'text')),
    hero, el('div', {}, el('p', {}, el('strong', {}, by)), el('p', { class: 'mut' }, [warn || why, e.paid && 'Has an entry fee', `Listed on ${e.source}`].filter(Boolean).join(' · ')), e.travel && el('p', {}, el('strong', {}, 'Travel: '), e.travel)),
    ready && el('div', {}, el('h2', {}, 'Your answers are ready'), el('p', { class: 'mut' }, 'Edit anything, copy it across, then submit on the official page. Nothing is sent from here.')), answers,
    ready && button('Copy a prompt to polish these with AI', () => copy(aiPrompt(e, p), 'Prompt'), 'wide'),
    s !== 'applied' && button("I've applied", () => set('applied', 'Nice work. Moved to Applied.'), 'wide'), el('div', { class: 'dock' }, out(e.url, isOpen(e) ? 'Open registration' : 'Open event page', 'btn go wide'))));
}
function quickProject(done) {
  const f = { name: el('input', { id: 'pn', required: '', placeholder: 'Swarm-AI' }), what: el('textarea', { id: 'pw', required: '', placeholder: 'What it does and what you built' }), stack: el('input', { id: 'ps', placeholder: 'Python, FastAPI, React' }), link: el('input', { id: 'pl', type: 'url', placeholder: 'https://github.com/…' }) };
  return el('form', { class: 'panel', onsubmit: ev => { ev.preventDefault(); const p = profile(); store.set('profile', { ...p, name: p.name || prefs()?.name || '', projects: [Object.fromEntries(Object.entries(f).map(([k, i]) => [k, i.value.trim()]))] }); done(); say('Your answers are ready'); } },
    el('h2', {}, 'Add one project'), el('p', {}, "Tell us your best project once and we'll draft your answers for every hackathon."), el('label', {}, 'Project name', f.name), el('label', {}, 'What you built', f.what), el('label', {}, 'Tools used', f.stack), el('label', {}, 'Link (optional)', f.link), el('button', { class: 'go', type: 'submit' }, 'Draft my answers'), importer(done));
}

/* ---------- You ---------- */
function badge(p) {
  const topics = (p.topics || []).slice(-1), where = (p.where || []).map(w => ({ city: p.city || 'My city', india: 'India', online: 'Online', abroad: 'Abroad' })[w]).join(', ');
  return paint(el('div', { class: 'badge', 'aria-hidden': 'true' }, el('div', { class: 'pass' }, art(`${p.name || ''}${(p.topics || []).join('')}${p.team || ''}` || 'you', 5, 4), el('div', { class: 'body' }, el('span', { class: 'big' }, (p.name || 'Your name').slice(0, 22)), el('small', {}, (p.topics || []).slice(0, 3).join(', ') || 'Hacker'), el('small', {}, where)))), topics);
}
function importer(done) {
  const file = el('input', { type: 'file', accept: '.json,application/json', hidden: '', 'aria-label': 'Profile file', onchange: async () => {
    try { const j = JSON.parse(await file.files[0].text()); if (typeof j.name !== 'string' || !Array.isArray(j.projects) || !Array.isArray(j.skills)) throw 0; store.set('profile', j); done(j); say('Profile imported'); }
    catch { say('That is not a Hackathon Alert profile file'); } } });
  return el('div', {}, file, button('I have a profile file', () => file.click(), 'text'));
}
const BASICS = [['name', 'Name'], ['college', 'College'], ['degree', 'Degree'], ['year', 'Graduation year'], ['github', 'GitHub link'], ['linkedin', 'LinkedIn link'], ['portfolio', 'Portfolio link']];
function you() {
  const p = profile(), f = {}, list = el('div', { class: 'stack' });
  const save = () => { const val = k => f[k].value.trim();
    const next = { ...profile(), ...Object.fromEntries(BASICS.map(([k]) => [k, val(k)])), summary: val('summary'), skills: val('skills').split(/[,\n]/).map(s => s.trim()).filter(Boolean), achievements: val('achievements').split('\n').map(s => s.trim()).filter(Boolean),
      projects: [...list.children].map(c => Object.fromEntries([...c.querySelectorAll('[data-k]')].map(i => [i.dataset.k, i.value.trim()]))).filter(x => x.name) };
    if (!store.set('profile', next)) say('This browser blocked saving'); };
  const field = (k, label, hint, area) => { f[k] = el(area ? 'textarea' : 'input', { id: `f-${k}`, placeholder: hint }); f[k].value = Array.isArray(p[k]) ? p[k].join(k === 'skills' ? ', ' : '\n') : p[k] || ''; return el('label', {}, label, f[k]); };
  const project = x => { const box = el('div', { class: 'panel' }, [['name', 'Project name'], ['stack', 'Tools used'], ['what', 'What you built', 1], ['link', 'Link']].map(([k, l, a]) => { const i = el(a ? 'textarea' : 'input', { 'data-k': k }); i.value = x[k] || ''; return el('label', {}, l, i); }), button('Remove project', () => { box.remove(); save(); }, 'text')); return box; };
  list.append(...(p.projects || []).map(project));
  view.replaceChildren(el('div', { class: 'stack narrow' }, el('h1', {}, prefs()?.name || 'You'), el('div', { class: 'row' }, el('a', { class: 'btn go', href: '#setup' }, 'Change my picks'), el('a', { class: 'btn', href: '#alerts' }, 'Phone alerts')),
    el('form', { class: 'stack', onsubmit: ev => ev.preventDefault(), oninput: ev => { if (ev.target.type !== 'file') save(); } }, el('div', {}, el('h2', {}, 'For your applications'), el('p', { class: 'mut' }, 'Saves as you type, on this device only.')), importer(() => you()),
      el('div', { class: 'grid' }, BASICS.map(([k, l]) => field(k, l, ''))), field('summary', 'About you', 'Two or three sentences', true), field('skills', 'Skills', 'Python, React, Figma', true), field('achievements', 'Achievements', 'One per line', true),
      el('h2', {}, 'Projects'), list, button('Add a project', () => { list.append(project({})); list.lastChild.querySelector('input').focus(); }, 'wide')),
    el('div', { class: 'row' }, button('Copy my profile', () => copy(JSON.stringify(profile(), null, 2), 'Profile'), 'text'), button('Delete my data', ev => { const b = ev.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete everything'; return; } store.clear('profile', 'prefs', 'drafts', 'state'); location.hash = 'setup'; }, 'text'))));
}
function alertSteps() {
  const t = data.topic || '', host = (data.server || 'https://ntfy.sh').replace(/^https:\/\//, ''), android = /Android/i.test(navigator.userAgent);
  return el('div', { class: 'stack' }, el('div', { class: 'panel' }, el('h3', {}, '1. Get ntfy, a free alerts app'), el('div', { class: 'row' }, out('https://play.google.com/store/apps/details?id=io.heckel.ntfy', 'Android'), out('https://apps.apple.com/us/app/ntfy/id1625396347', 'iPhone'))),
    el('div', { class: 'panel' }, el('h3', {}, '2. Subscribe to this topic'), el('p', {}, el('strong', {}, t || 'Not loaded yet')), t && el('div', { class: 'row' }, button('Copy topic', () => copy(t, 'Topic')), android && out(`ntfy://${host}/${t}`, 'Open in ntfy'))));
}
function alerts() {
  view.replaceChildren(el('div', { class: 'stack narrow' }, el('h1', {}, 'Hear about it first'), el('p', {}, 'Strong new hackathons reach your phone within a few hours. Everyone gets the same alerts; your picks here are personal.'), alertSteps(),
    el('p', { class: 'mut' }, 'The topic is public, so anyone can post to it. Never enter a password or pay because of an alert.'),
    el('div', { class: 'panel' }, el('h3', {}, 'Add this app to your home screen'), el('p', {}, 'Android: browser menu, then Install app. iPhone: Share, then Add to Home Screen.'))));
}

/* ---------- Setup: five answers, each one changes what you see ---------- */
function setup() {
  const old = profile(), p = { name: old.name || '', topics: [], where: ['india', 'online'], city: '', team: '', ...prefs() };
  let step = 0; const holder = el('div'), bar = el('div', { class: 'steps' }), panel = el('section'), root = el('div', { class: 'start' }, el('div', { class: 'stack' }, holder, bar), panel);
  const rebadge = () => holder.replaceChildren(badge(p));
  const many = (key, options, cls = 'chip') => options.map(([v, label, hint]) => button(hint ? [label, el('small', {}, hint)] : label, ev => { p[key] = p[key].includes(v) ? p[key].filter(x => x !== v) : [...p[key], v]; ev.currentTarget.setAttribute('aria-checked', p[key].includes(v)); rebadge(); check(); }, cls, { role: 'checkbox', 'aria-checked': String(p[key].includes(v)) }));
  let check = () => {};
  const finish = () => { store.set('prefs', p); if (p.name) store.set('profile', { ...profile(), name: profile().name || p.name }); if (location.hash === '#picks') render(); else location.hash = 'picks'; };
  const STEPS = [
    () => { const i = el('input', { id: 'name', autocomplete: 'given-name', maxlength: '40', placeholder: 'Your name' }); i.value = p.name; i.oninput = () => { p.name = i.value.trim(); holder.querySelector('.big').textContent = p.name.slice(0, 22) || 'Your name'; check(); };
      return ['What goes on your badge?', '', [el('label', { for: 'name' }, 'Name'), i, importer(j => { p.name = j.name; go(1); })], () => p.name]; },
    () => ['What do you love building?', 'Pick as many as you like.', el('div', { class: 'row' }, many('topics', INTERESTS.map(t => [t, t]))), () => p.topics.length],
    () => { const c = el('input', { id: 'city', autocomplete: 'address-level2', placeholder: 'Mumbai', 'aria-label': 'Your city' }); c.value = p.city; c.oninput = () => { p.city = c.value.trim(); check(); };
      return ['Where would you go?', '', el('div', { class: 'stack' }, el('label', { for: 'city' }, 'Your city'), c, el('div', { class: 'row' }, many('where', [['city', 'Near me'], ['india', 'Anywhere in India'], ['online', 'Online'], ['abroad', 'Abroad, if travel is funded']]))), () => p.where.length && (p.city || !p.where.includes('city'))]; },
    () => ['Who are you hacking with?', '', el('div', { class: 'stack', role: 'radiogroup' }, [['solo', 'Just me', 'Events that need a team rank lower'], ['team', 'I have a team', 'Every team size is fine'], ['open', "I'll find teammates", 'Every team size is fine']].map(([v, l, h]) => button([l, el('small', {}, h)], ev => { p.team = v; for (const b of ev.currentTarget.parentNode.children) b.setAttribute('aria-checked', b === ev.currentTarget); check(); }, 'pick', { role: 'radio', 'aria-checked': String(p.team === v) }))), () => p.team],
    () => ['Want alerts on your phone?', 'Two quick steps, no account.', alertSteps(), () => true]
  ];
  const go = n => {
    step = n; const [title, hint, body, ok] = STEPS[n](), last = n === STEPS.length - 1;
    const next = button(last ? 'Show my hackathons' : 'Continue', () => last ? finish() : go(n + 1), 'go wide'); check = () => { next.disabled = !ok(); }; check();
    bar.replaceChildren(...STEPS.map((_, i) => el('i', { class: i <= n ? 'on' : '' }))); rebadge();
    const h = el('h1', { tabindex: '-1' }, title);
    panel.replaceChildren(el('form', { class: 'ask', 'aria-label': `Step ${n + 1} of ${STEPS.length}`, onsubmit: ev => { ev.preventDefault(); if (!next.disabled) next.click(); } }, h, hint && el('p', { class: 'mut' }, hint), body, el('div', { class: 'end' }, next, n > 0 && button('Back', () => go(n - 1), 'text'))));
    scrollTo(0, 0); if (n) h.focus({ preventScroll: true });
  };
  view.replaceChildren(root); go(0);
}

/* ---------- Routes. #list, #profile and #apply-… are used by older installs and alerts already sent. ---------- */
const ROUTES = { picks: forYou, browse, list: browse, mine, you, profile: you, alerts, setup }, TAB = { list: 'browse', profile: 'you', alerts: 'you' };
function render() {
  let h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch {}
  const event = h.startsWith('apply-'); if (!event && !ROUTES[h]) h = 'picks';
  if (!prefs() && !event && h !== 'alerts') h = 'setup';
  tabs.hidden = h === 'setup' || event; toast.replaceChildren();
  for (const a of tabs.children) if (a.hash.slice(1) === (TAB[h] || h)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  if (event) eventPage(h.slice(6)); else ROUTES[h]();
}
addEventListener('hashchange', () => { render(); scrollTo(0, 0); if (!view.contains(document.activeElement)) view.focus({ preventScroll: true }); });
addEventListener('keydown', ev => { const deck = view.querySelector('.act:not([hidden])'); if (!deck || ev.altKey || ev.ctrlKey || ev.metaKey || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return; if (ev.key === 'ArrowRight') deck.lastChild.click(); if (ev.key === 'ArrowLeft') deck.firstChild.click(); });
try { const r = await fetch('data/events.json', { cache: 'no-cache' }); if (!r.ok) throw 0; data = await r.json(); } catch { failed = true; }
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

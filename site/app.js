import { draft, aiPrompt } from './match.js';
import { INTERESTS, isOpen, daysLeft, judge, picks, prize } from './picks.js';
import { EMPTY, SORTS, PRIZES, TEAMS, addDays, search, active } from './filters.js';
import { art, paint } from './art.js';
import { locate, SUGGESTED } from './geo.js';
import * as cloud from './cloud.js';

const $ = id => document.getElementById(id), view = $('view'), tabs = $('tabs'), toast = $('toast');
const memory = {}; // keeps the app usable when a browser blocks storage
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? memory[k] ?? d; } catch { return memory[k] ?? d; } },
  set(k, v, quiet) { memory[k] = v; if (!quiet && cloud.KEYS.includes(k)) { this.set('stamps', { ...this.get('stamps', {}), [k]: Date.now() }); queueSync(); } try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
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
const settings = () => store.get('settings', {});
const icon = d => { const n = 'http://www.w3.org/2000/svg', v = document.createElementNS(n, 'svg'), q = document.createElementNS(n, 'path'); v.setAttribute('viewBox', '0 0 24 24'); v.setAttribute('class', 'icon'); v.setAttribute('aria-hidden', 'true'); q.setAttribute('d', d); v.append(q); return v; };
const PIN = 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21ZM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z', SUN = 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8', MOON = 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z', GEAR = 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z';
function themeButton() {
  const b = button('', () => { theme.set(theme.isDark() ? 'light' : 'dark'); draw(); }, 'round');
  const draw = () => { b.replaceChildren(icon(theme.isDark() ? SUN : MOON)); b.setAttribute('aria-label', theme.isDark() ? 'Use light mode' : 'Use dark mode'); }; draw(); return b;
}
/** A yes/no sheet built into the page. Resolves to true only when the action is chosen. */
const confirmSheet = (title, text, yes, extra) => new Promise(done => {
  const d = el('dialog', { 'aria-labelledby': 'sheet-title' }, el('div', { class: 'stack' }, el('h2', { id: 'sheet-title' }, title), el('p', {}, text), extra, button(yes, () => d.close('yes'), 'go wide'), button('Cancel', () => d.close(''), 'wide')));
  d.onclose = () => { d.remove(); done(d.returnValue === 'yes'); }; document.body.append(d); d.showModal();
});

/* ---------- Account sync (only when accounts are switched on) ---------- */
let user = null, syncTimer, syncing = null, syncNote = '';
function queueSync() { if (!user) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => syncNow().catch(() => {}), 1500); }
function syncNow() {
  clearTimeout(syncTimer);
  return syncing ||= (async () => {
    try {
      for (let again = true; again;) {
        const first = store.get('syncedAs', '') !== user.uid, before = JSON.stringify(store.get('stamps', {}));
        const r = await cloud.sync({ data: Object.fromEntries(cloud.KEYS.map(k => [k, store.get(k, null)])), stamps: store.get('stamps', {}) }, first);
        again = JSON.stringify(store.get('stamps', {})) !== before; // changed while we were talking to the server, so go round once more
        if (again) continue;
        let changed = false;
        for (const k of cloud.KEYS) if (r.data[k] != null && JSON.stringify(r.data[k]) !== JSON.stringify(store.get(k, null))) { store.set(k, r.data[k], true); changed = true; }
        store.set('stamps', r.stamps, true); store.set('syncedAs', user.uid, true); if (changed) setTimeout(refresh);
      }
      syncNote = 'Backed up to your account';
    } catch (e) { syncNote = navigator.onLine ? 'Backup failed. It will try again.' : 'Will back up when you are online'; throw e; } finally { syncing = null; }
  })();
}
async function signIn() {
  try { await cloud.signIn(); } catch (e) { say(e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request' ? 'Sign-in was cancelled' : e.code === 'auth/popup-blocked' ? 'Allow pop-ups for this app, then try again' : "Couldn't sign in. Check your connection and try again."); }
}
const wipe = () => { store.clear('profile', 'prefs', 'drafts', 'state', 'stamps', 'syncedAs', 'mail', 'settings'); editing = null; };
async function logOut() {
  if (user) {
    if (!await confirmSheet('Log out?', `Your data stays safe in your account (${user.email}) and is removed from this device.`, 'Log out')) return;
    try { await syncNow(); } catch { if (!await confirmSheet("Your latest changes aren't backed up", 'We could not reach your account. Logging out now loses changes made on this device since the last backup.', 'Log out anyway')) return; }
    try { await cloud.signOut(); } catch { return say("Couldn't log out. Try again."); }
  } else if (!await confirmSheet('Log out of this device?', cloud.enabled ? 'You are not signed in, so your profile and saved hackathons exist only here and will be deleted.' : 'Your profile and saved hackathons exist only on this device and will be deleted. Download a backup first if you want them later.', 'Log out and delete', button('Download a backup', backup, 'wide'))) return;
  wipe(); location.hash = 'setup'; render(); say('Logged out');
}
function backup() {
  const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ ...profile(), backup: { prefs: prefs(), state: state(), drafts: store.get('drafts', {}) } }, null, 2)], { type: 'application/json' })), download: 'hackathon-alert-backup.json' });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function mark(id, s) { const m = state(); if (s) m[id] = s; else delete m[id]; store.set('state', m); }

let data = { events: [] }, failed = false;
const shortDate = (d, utc) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: utc ? 'UTC' : undefined });
const dates = e => !e.starts ? '' : e.ends && e.ends !== e.starts ? `${shortDate(e.starts, true)} to ${shortDate(e.ends, true)}` : shortDate(e.starts, true);
const place = e => [...new Set((e.place || '').split(', '))].join(', ') || (e.region === 'Abroad' ? 'Abroad' : e.region === 'Online' ? 'Online' : 'India');
const long = s => s.length > 26 ? 'long' : '';
function countdown(e) {
  const d = daysLeft(e);
  return !isOpen(e) ? ['Closed', shortDate(e.deadline, e.approx)] : d === null ? (e.starts ? [shortDate(e.starts, true), 'starts'] : ['Open', 'date not listed']) : d === 0 ? ['Today', 'last day'] : [String(d), d === 1 ? 'day left' : 'days left'];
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
    if (!queue.length) return deck.replaceChildren(el('div', { class: 'panel' }, el('h2', {}, failed ? 'No connection' : "You're all caught up"), el('p', {}, failed ? 'Events could not be loaded.' : "New hackathons are checked every few hours. We'll alert you about the strong ones."),
      el('div', { class: 'row' }, failed ? button('Try again', retry, 'go') : el('a', { class: 'btn go', href: '#browse' }, 'Browse all'), !failed && el('a', { class: 'btn', href: '#setup' }, 'Widen my picks'))));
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
const FUNNEL = 'M4 7h16M7 12h10M10 17h4', CROSS = 'M7 7l10 10M17 7L7 17';
const browsing = { q: '', sort: 'closing', f: { ...EMPTY }, shown: 30 };
const weekOf = () => ({ by: 'closing', from: addDays(new Date(), 0), to: addDays(new Date(), 7) });
const QUICK = [['Strong picks', () => ({ strong: true })], ['Closing this week', weekOf], ['Online', () => ({ mode: 'online' })], ['In person', () => ({ mode: 'offline' })], ['Free entry', () => ({ free: true })], ['Travel support', () => ({ travel: true })]];
const has = (f, patch) => Object.entries(patch).every(([k, v]) => f[k] === v);
function browse() {
  const box = el('div', { class: 'list' }), count = el('p', { 'aria-live': 'polite' }), row = el('div', { class: 'scroll', role: 'group', 'aria-label': 'Quick filters' }), badge = el('span', { class: 'dot', 'aria-hidden': 'true' });
  const more = button('Show more', () => { browsing.shown += 30; draw(); }, 'wide');
  const change = (patch, focus) => { Object.assign(browsing.f, patch); browsing.shown = 30; draw(); row.scrollLeft = 0; if (focus) (row.querySelector('button') || open).focus({ preventScroll: true }); };
  const open = button([icon(FUNNEL), badge], () => filterSheet(f => { browsing.f = f; browsing.shown = 30; draw(); row.scrollLeft = 0; scrollTo(0, 0); }), 'filter');
  const draw = () => {
    const hits = search(data.events, browsing.f, { q: browsing.q, sort: browsing.sort, state: state() }), on = active(browsing.f), week = has(browsing.f, weekOf());
    count.replaceChildren(el('strong', {}, String(hits.length)), hits.length === 1 ? ' hackathon' : ' hackathons');
    badge.textContent = on.length || ''; badge.hidden = !on.length; open.setAttribute('aria-label', on.length ? `Filters, ${on.length} on` : 'Filters');
    // Filters in use come first, each removable; the rest of the row offers quick ones.
    row.replaceChildren(...on.map(([l, off]) => { const label = 'from' in off && week ? 'Closing this week' : l; return button([label, icon(CROSS)], () => change(off, true), 'chip on', { 'aria-label': `Remove filter: ${label}` }); }),
      ...QUICK.filter(([, patch]) => !has(browsing.f, patch())).map(([l, patch]) => button(l, () => change(patch(), true), 'chip')));
    box.replaceChildren(...hits.slice(0, browsing.shown).map(item)); more.hidden = hits.length <= browsing.shown;
    if (!hits.length) box.append(failed ? el('p', {}, 'Events could not be loaded. Check your connection and reload.') : el('div', { class: 'panel' }, el('h2', {}, 'Nothing fits yet'), el('p', {}, on.length ? 'Remove a filter or two to see more.' : 'Try another word.'),
      button(on.length ? 'Clear filters' : 'Clear search', () => { browsing.q = input.value = ''; change({ ...EMPTY }); }, 'go')));
  };
  const input = el('input', { id: 'q', type: 'search', 'aria-label': 'Search hackathons', placeholder: 'Name, city, college or topic', oninput: () => { browsing.q = input.value; browsing.shown = 30; draw(); } }); input.value = browsing.q;
  const sort = el('select', { 'aria-label': 'Sort by', onchange: () => { browsing.sort = sort.value; browsing.shown = 30; draw(); } }, Object.entries(SORTS).map(([v, l]) => el('option', { value: v }, l))); sort.value = browsing.sort;
  const stale = data.checked && Date.now() - new Date(data.checked) > 864e5;
  view.replaceChildren(el('div', { class: 'stack' }, el('h1', {}, 'Every hackathon'), el('div', { class: 'find' }, input, open), row, el('div', { class: 'row between' }, count, sort), box, more,
    data.checked && el('p', { class: 'mut' }, `Checked ${new Date(data.checked).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}.${stale ? ' That is over a day ago, so some may have closed.' : ''}${data.failed?.length ? ` ${data.failed.join(' and ')} could not be refreshed.` : ''}`)));
  draw();
}
/** Every filter in one sheet. Works on a copy, so closing it without tapping Show changes nothing. */
function filterSheet(done) {
  let f = structuredClone(browsing.f); f.city ||= prefs()?.city || '';
  const openNow = data.events.filter(e => isOpen(e)), today = new Date(), body = el('div', { class: 'sheet-body' }), go = button('', () => { done({ ...f, city: f.where === 'city' ? f.city : '' }); d.close(); }, 'go wide');
  const clear = button('Clear all', () => { f = { ...EMPTY, topics: [], sources: [], city: prefs()?.city || '' }; build(); body.scrollTop = 0; }, 'text');
  const d = el('dialog', { class: 'sheet', 'aria-labelledby': 'filter-title', onclick: ev => { if (ev.target === d) d.close(); } }, el('header', {}, el('h2', { id: 'filter-title' }, 'Filters'), clear, button(icon(CROSS), () => d.close(), 'round', { 'aria-label': 'Close filters' })), body, el('footer', {}, go));
  const update = () => { const n = search(data.events, f, { q: browsing.q, state: state() }).length; go.textContent = n ? `Show ${n} hackathon${n === 1 ? '' : 's'}` : 'No hackathons fit'; clear.disabled = !active(f).length; };
  const block = (title, ...kids) => el('section', { role: 'group', 'aria-label': title }, el('h3', {}, title), kids);
  /** Chips where one is chosen, or several when the value is a list. */
  const chips = (k, options, after) => { const list = Array.isArray(f[k]), all = options.map(([v, l]) => [v, button(l, () => { f[k] = !list ? v : f[k].includes(v) ? f[k].filter(x => x !== v) : [...f[k], v]; paintAll(); after?.(); update(); }, 'chip')]); const paintAll = () => { for (const [v, b] of all) b.setAttribute('aria-pressed', String(list ? f[k].includes(v) : f[k] === v)); }; paintAll(); return el('div', { class: 'chips' }, all.map(x => x[1])); };
  function build() {
    const box = k => { const i = el('input', { type: 'date', onchange: () => { f[k] = i.value; drawDates(); update(); } }); return i; }, from = box('from'), to = box('to'), note = el('p', { class: 'mut' });
    const presets = [['Any time', '', ''], ...[['Next 7 days', 7], ['Next 30 days', 30], ['Next 3 months', 91]].map(([l, n]) => [l, addDays(today, 0), addDays(today, n)])].map(([l, a, b]) => [a, b, button(l, () => { f.from = a; f.to = b; drawDates(); update(); }, 'chip')]);
    const drawDates = () => { from.value = f.from; to.value = f.to; for (const [a, b, c] of presets) c.setAttribute('aria-pressed', String(f.from === a && f.to === b));
      const known = openNow.filter(e => f.by === 'event' ? e.starts : e.deadline).length; note.textContent = f.by === 'event' ? `Only ${known} of ${openNow.length} list an event date. The rest are hidden when you pick dates.` : ''; note.hidden = f.by !== 'event'; };
    const city = el('div', {}, cityPicker(f.city, v => { f.city = v; update(); })), near = () => { city.hidden = f.where !== 'city'; }; drawDates(); near();
    const flip = (k, l, hint) => toggle(l, hint, f[k], on => { f[k] = on; update(); }), found = k => [...new Set(openNow.flatMap(k))];
    body.replaceChildren(
      block('Dates', el('div', { class: 'seg' }, chips('by', [['closing', 'Registration closes'], ['event', 'Event happens']], drawDates)), el('div', { class: 'chips' }, presets.map(x => x[2])), el('div', { class: 'dates' }, el('label', {}, 'From', from), el('label', {}, 'To', to)), note),
      block('Format', chips('mode', [['', 'Any'], ['online', 'Online'], ['offline', 'In person']]), el('p', { class: 'mut' }, 'Hybrid events show in both.')),
      block('Place', chips('where', [['', 'Anywhere'], ['city', 'Near a city'], ['india', 'India'], ['abroad', 'Abroad']], near), city),
      block('Topics', chips('topics', INTERESTS.filter(t => found(e => e.topics).includes(t)).map(t => [t, t]))),
      block('Prize', chips('prize', [[0, 'Any'], ...PRIZES]), el('p', { class: 'mut' }, 'Prizes in dollars are converted roughly.')),
      block('Team size', chips('team', [[0, 'Any'], ...TEAMS]), el('p', { class: 'mut' }, "Events that don't list a size still show.")),
      el('section', { class: 'group' }, el('h3', {}, 'Only show'), flip('free', 'Free entry', 'No entry fee'), flip('strong', 'Strong picks', 'A big prize or a well-known host'), flip('travel', 'Travel support', 'Mentions help with travel costs'), flip('fresh', 'New to me', "Hide ones I've saved, applied to or skipped")),
      block('Website', chips('sources', found(e => [e.source]).map(s => [s, s]))));
    update();
  }
  const leave = () => d.close(); addEventListener('hashchange', leave, { once: true });
  d.onclose = () => { removeEventListener('hashchange', leave); document.body.append(toast); d.remove(); };
  build(); document.body.append(d); d.append(toast); d.showModal();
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
  const by = !e.deadline ? 'Closing date not listed. Check the event page.' : e.approx ? `Submissions close around ${shortDate(e.deadline, true)}` : `Register by ${new Date(e.deadline).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`;
  const hero = paint(el('header', { class: 'pass hero' }, art(e.id, 9, 3), el('div', { class: 'body' }, el('h1', { class: long(e.name) }, e.name), el('p', {}, [e.org, place(e), dates(e)].filter(Boolean).join(' · ')), el('div', { class: 'facts' }, fact(n, unit), e.prize && fact(prize(e), 'in prizes'), e.team && fact(e.team, 'per team')))), e.topics, e.id);
  const ready = (p.projects || []).length > 0, saved = store.get('drafts', {})[id] || {};
  const answers = !ready ? quickProject(() => eventPage(id)) : draft(e, p).map(([k, v], i) => {
    const t = el('textarea', { id: `d${i}`, oninput: () => { const d = store.get('drafts', {}); (d[id] ||= {})[k] = t.value; store.set('drafts', d); } }); t.value = saved[k] ?? v;
    return el('div', { class: 'answer' }, el('div', { class: 'row between' }, el('label', { for: `d${i}` }, k), button('Copy', () => copy(t.value, k), '', { 'aria-label': `Copy ${k}` })), t);
  });
  view.replaceChildren(el('div', { class: 'stack narrow' }, el('div', { class: 'row between' }, button('Back', () => history.length > 1 ? history.back() : (location.hash = 'picks'), 'text'), s ? button({ saved: 'Saved', applied: 'Applied', skipped: 'Skipped' }[s] + ' · Undo', () => set('', 'Removed'), 'text') : button('Save for later', () => set('saved', 'Saved to Mine'), 'text')),
    hero, el('div', {}, el('p', {}, el('strong', {}, by)), el('p', { class: 'mut' }, [warn || why, e.paid && 'Has an entry fee', e.source === 'Web search' ? 'Found by web search' : `Listed on ${e.source}`].filter(Boolean).join(' · ')), e.note && el('p', {}, el('strong', {}, e.note)), e.detail && el('p', {}, e.detail), e.travel && el('p', {}, el('strong', {}, 'Travel: '), e.travel)),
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
    try { const j = JSON.parse(await file.files[0].text()); if (typeof j.name !== 'string' || !Array.isArray(j.projects) || !Array.isArray(j.skills)) throw 0; const { backup: old, ...p } = j; store.set('profile', p); if (old && typeof old === 'object') for (const k of ['prefs', 'state', 'drafts']) if (old[k] && typeof old[k] === 'object') store.set(k, old[k]); done(p); say('Profile imported'); }
    catch { say('That is not a Hackathon Alert profile file'); } } });
  return el('div', {}, file, button('Restore from a file', () => file.click(), 'text'));
}
/** City box with suggestions and a GPS button. Only the city name is kept, never the coordinates. */
function cityPicker(value, onChange) {
  const input = el('input', { id: 'city', autocomplete: 'address-level2', placeholder: 'Mumbai', list: 'cities' }); input.value = value || ''; input.oninput = () => onChange(input.value.trim());
  const gps = button([icon(PIN), 'Use my location'], async () => { gps.disabled = true; gps.lastChild.textContent = 'Finding your city…'; try { input.value = await locate(); onChange(input.value); say(`You're near ${input.value}`); } catch (e) { say(e.message); } gps.disabled = false; gps.lastChild.textContent = 'Use my location'; });
  return el('div', { class: 'stack' }, el('label', {}, 'Your city', input), el('datalist', { id: 'cities' }, SUGGESTED.map(c => el('option', { value: c }))), gps);
}
const BASICS = [['name', 'Name'], ['college', 'College'], ['degree', 'Degree'], ['year', 'Graduation year'], ['github', 'GitHub link'], ['linkedin', 'LinkedIn link'], ['portfolio', 'Portfolio link']];
let editing = null; // unsaved edits survive a visit to another tab
function you() {
  const p = profile(), started = !!(p.college || p.projects?.length || p.skills?.length);
  view.replaceChildren(el('div', { class: 'stack narrow' }, el('div', { class: 'row between' }, el('h1', {}, prefs()?.name || p.name || 'You'), el('a', { class: 'btn round', href: '#settings', 'aria-label': 'Settings' }, icon(GEAR))),
    cloud.enabled && !user && el('div', { class: 'panel' }, el('p', {}, 'Sign in to keep your profile and saved hackathons on every device.'), button('Continue with Google', signIn, 'go')),
    editing || !started ? editor(editing || p, started) : locked(p)));
}
function locked(p) {
  const row = (label, value) => value && el('div', {}, el('dt', {}, label), el('dd', {}, value));
  return el('section', { class: 'stack' }, el('div', { class: 'row between' }, el('h2', {}, 'Your profile'), button('Edit', () => { editing = structuredClone(p); you(); scrollTo(0, 0); }, 'go')), el('p', { class: 'mut' }, user ? syncNote || 'Backed up to your account' : 'Saved and locked on this device.'),
    el('dl', { class: 'panel' }, BASICS.map(([k, l]) => row(l, p[k])), row('About you', p.summary), row('Skills', (p.skills || []).join(', ')), row('Achievements', (p.achievements || []).join('\n'))),
    p.projects?.length && el('h2', {}, 'Projects'), (p.projects || []).map(x => el('div', { class: 'panel tight' }, el('h3', {}, x.name), x.stack && el('p', { class: 'mut' }, x.stack), x.what && el('p', {}, x.what), x.link && out(x.link, x.link.replace(/^https:\/\//, ''), 'link'))));
}
function editor(p, canCancel) {
  const f = {}, list = el('div', { class: 'stack' });
  const read = () => { const val = k => f[k].value.trim(); return { ...profile(), ...Object.fromEntries(BASICS.map(([k]) => [k, val(k)])), summary: val('summary'), skills: val('skills').split(/[,\n]/).map(s => s.trim()).filter(Boolean), achievements: val('achievements').split('\n').map(s => s.trim()).filter(Boolean),
    projects: [...list.children].map(c => Object.fromEntries([...c.querySelectorAll('[data-k]')].map(i => [i.dataset.k, i.value.trim()]))).filter(x => x.name || x.what) }; };
  const keep = () => { editing = read(); };
  const field = (k, label, hint, area) => { f[k] = el(area ? 'textarea' : 'input', { id: `f-${k}`, placeholder: hint, inputmode: k === 'year' ? 'numeric' : /link/.test(label) ? 'url' : undefined }); f[k].value = Array.isArray(p[k]) ? p[k].join(k === 'skills' ? ', ' : '\n') : p[k] || ''; return el('label', {}, label, f[k]); };
  const project = x => { const box = el('div', { class: 'panel' }, [['name', 'Project name'], ['stack', 'Tools used'], ['what', 'What you built', 1], ['link', 'Link']].map(([k, l, a]) => { const i = el(a ? 'textarea' : 'input', { 'data-k': k }); i.value = x[k] || ''; return el('label', {}, l, i); }), button('Remove project', () => { box.remove(); keep(); }, 'text')); return box; };
  list.append(...(p.projects || []).map(project));
  const save = ev => { ev.preventDefault(); const next = read(), bad = next.projects.find(x => !x.name); if (bad) return say('Give every project a name first');
    for (const k of ['github', 'linkedin', 'portfolio']) if (next[k] && !/^https?:\/\//.test(next[k])) next[k] = `https://${next[k]}`;
    for (const x of next.projects) if (x.link && !/^https?:\/\//.test(x.link)) x.link = `https://${x.link}`;
    const ok = store.set('profile', next); editing = null; you(); scrollTo(0, 0); say(ok ? 'Saved and locked' : 'This browser blocks saving, so this will be lost when you close it'); };
  return el('form', { class: 'stack', onsubmit: save, oninput: ev => { if (ev.target.type !== 'file') keep(); } }, el('div', {}, el('h2', {}, canCancel ? 'Edit your profile' : 'Your profile'), el('p', { class: 'mut' }, 'Used to draft your applications.')), !canCancel && importer(() => { editing = null; you(); }),
    el('div', { class: 'grid' }, BASICS.map(([k, l]) => field(k, l, ''))), field('summary', 'About you', 'Two or three sentences', true), field('skills', 'Skills', 'Python, React, Figma', true), field('achievements', 'Achievements', 'One per line', true),
    el('h2', {}, 'Projects'), list, button('Add a project', () => { list.append(project({})); list.lastChild.querySelector('input').focus(); }, 'wide'),
    el('div', { class: 'dock two' }, canCancel && button('Cancel', () => { editing = null; you(); scrollTo(0, 0); }), el('button', { class: 'go', type: 'submit' }, 'Save')));
}

/* ---------- Settings ---------- */
let installer = null; addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); installer = ev; if (location.hash === '#settings') render(); });
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function toggle(label, hint, on, change) {
  const b = el('button', { type: 'button', class: 'setting', role: 'switch', 'aria-checked': String(!!on), onclick: async () => { const next = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(next)); b.disabled = true; try { await change(next); } catch { b.setAttribute('aria-checked', String(!next)); say("Couldn't save that. Check your connection and try again."); } b.disabled = false; } }, el('span', {}, label, el('small', {}, hint)), el('i', { 'aria-hidden': 'true' })); return b;
}
async function setMail(on) {
  const old = store.get('mail', null), token = old?.token || [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, '0')).join('');
  if (!on) await cloud.unsubscribe(token);
  store.set('mail', { on, token });
  try { await syncNow(); } catch (e) { if (on) { store.set('mail', { on: false, token }); throw e; } }
  say(on ? 'Email alerts are on' : 'Email alerts are off');
}
function settingsPage() {
  const themes = [['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => button(l, ev => { theme.set(v); for (const b of ev.currentTarget.parentNode.children) b.setAttribute('aria-checked', String(b === ev.currentTarget)); }, 'chip', { role: 'radio', 'aria-checked': String(theme.get() === v) }));
  const link = (label, hint, href) => el('a', { class: 'setting', href }, el('span', {}, label, el('small', {}, hint)), el('b', { 'aria-hidden': 'true' }, '›')), p = prefs() || {};
  const iPhone = /iPhone|iPad/.test(navigator.userAgent);
  view.replaceChildren(el('div', { class: 'stack narrow' }, el('div', {}, el('a', { class: 'btn text', href: '#you' }, 'Back')), el('h1', {}, 'Settings'),
    el('section', { class: 'stack' }, el('h2', {}, 'Appearance'), el('div', { class: 'row', role: 'radiogroup', 'aria-label': 'Appearance' }, themes)),
    el('section', { class: 'stack' }, el('h2', {}, 'Location'), cityPicker(p.city, v => store.set('prefs', { ...prefs(), city: v })), el('p', { class: 'mut' }, 'Hackathons within about 75 km rank higher. Your exact location never leaves this device.')),
    el('section', { class: 'group' }, el('h2', {}, 'Picks'), link('Interests, places and team', (p.topics || []).join(', ') || 'Not chosen yet', '#setup'), toggle('Only free hackathons', 'Hide events with an entry fee from For you', p.freeOnly, on => store.set('prefs', { ...prefs(), freeOnly: on }))),
    el('section', { class: 'group' }, el('h2', {}, 'Alerts'), link('Phone alerts', 'Strong new hackathons, through ntfy', '#alerts'), cloud.enabled && (user ? toggle('Email alerts', `One email a day at most, to ${user.email}, only when something new suits you`, store.get('mail', {}).on, setMail) : el('button', { type: 'button', class: 'setting', onclick: signIn }, el('span', {}, 'Email alerts', el('small', {}, 'Sign in with Google to turn on')), el('b', { 'aria-hidden': 'true' }, '›')))),
    !installed() && el('section', { class: 'stack' }, el('h2', {}, 'Install the app'), installer ? button('Install', async () => { const i = installer; installer = null; await i.prompt(); render(); }, 'go wide') : el('p', {}, iPhone ? 'In Safari, tap Share, then Add to Home Screen.' : 'Open your browser menu and tap Install app or Add to Home screen.')),
    el('section', { class: 'stack' }, el('h2', {}, 'Your data'), el('p', { class: 'mut' }, user ? `Signed in as ${user.email}. ${syncNote || 'Backed up to your account'}.` : 'Kept only on this device.'), el('div', { class: 'row' }, button('Download a backup', backup), importer(() => settingsPage()))),
    el('section', { class: 'stack' }, cloud.enabled && !user && button('Continue with Google', signIn, 'go wide'), button('Log out', logOut, 'wide'), user && button('Delete my account', async () => { if (!await confirmSheet('Delete your account?', 'This deletes your profile, saved hackathons and email alerts from this device and our database. It cannot be undone.', 'Delete everything')) return; try { await cloud.removeAccount(store.get('mail', {}).token); } catch { return say("Couldn't delete your account. Check your connection and try again."); } wipe(); location.hash = 'setup'; render(); say('Your account was deleted'); }, 'text')),
    el('p', { class: 'mut' }, 'Free and open source. ', out('https://github.com/johnphilji/Hackathon-Alert', 'See the code', 'link'), ' · ', out('https://github.com/johnphilji/Hackathon-Alert/blob/main/docs/PRIVACY.md', 'Privacy', 'link'), ' · City data by GeoNames')));
}
function unsubscribePage(code) {
  view.replaceChildren(el('div', { class: 'stack narrow' }, el('h1', {}, 'Stop email alerts?'), el('p', {}, "You won't get hackathon emails any more. Phone alerts are not affected."), button('Stop emails', async ev => { const b = ev.currentTarget; b.disabled = true; try { await cloud.unsubscribe(code); const m = store.get('mail', null); if (m?.token === code) store.set('mail', { ...m, on: false }); view.replaceChildren(el('div', { class: 'stack narrow' }, el('h1', {}, 'Emails stopped'), el('a', { class: 'btn go', href: '#picks' }, 'Open the app'))); } catch { b.disabled = false; say("That didn't work. Check your connection and try again."); } }, 'go wide')));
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
  let step = 0; const holder = el('div'), bar = el('div', { class: 'steps' }), panel = el('section'), root = el('div', { class: 'start' }, el('div', { class: 'stack' }, el('div', { class: 'corner' }, prefs() && el('a', { class: 'btn', href: '#you' }, 'Close'), themeButton()), holder, bar), panel);
  const rebadge = () => holder.replaceChildren(badge(p));
  const many = (key, options, cls = 'chip') => options.map(([v, label, hint]) => button(hint ? [label, el('small', {}, hint)] : label, ev => { p[key] = p[key].includes(v) ? p[key].filter(x => x !== v) : [...p[key], v]; ev.currentTarget.setAttribute('aria-checked', p[key].includes(v)); rebadge(); check(); }, cls, { role: 'checkbox', 'aria-checked': String(p[key].includes(v)) }));
  let check = () => {};
  const finish = () => { store.set('prefs', p); if (p.name) store.set('profile', { ...profile(), name: profile().name || p.name }); if (location.hash === '#picks') render(); else location.hash = 'picks'; };
  const STEPS = [
    () => { const i = el('input', { id: 'name', autocomplete: 'given-name', maxlength: '40', placeholder: 'Your name' }); i.value = p.name; i.oninput = () => { p.name = i.value.trim(); holder.querySelector('.big').textContent = p.name.slice(0, 22) || 'Your name'; check(); };
      return ['What goes on your badge?', '', [el('label', { for: 'name' }, 'Name'), i, el('div', { class: 'row' }, cloud.enabled && !user && button('Continue with Google', signIn), importer(j => { if (prefs()) return location.hash === '#picks' ? render() : (location.hash = 'picks'); p.name = j.name; go(1); }))], () => p.name]; },
    () => ['What do you love building?', 'Pick as many as you like.', el('div', { class: 'row' }, many('topics', INTERESTS.map(t => [t, t]))), () => p.topics.length],
    () => { const c = cityPicker(p.city, v => { p.city = v; rebadge(); check(); });
      return ['Where would you go?', '', el('div', { class: 'stack' }, c, el('div', { class: 'row' }, many('where', [['city', 'Near me'], ['india', 'Anywhere in India'], ['online', 'Online'], ['abroad', 'Abroad, if travel is funded']]))), () => p.where.length && (p.city || !p.where.includes('city'))]; },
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
const ROUTES = { picks: forYou, browse, list: browse, mine, you, profile: you, alerts, setup, settings: settingsPage }, TAB = { list: 'browse', profile: 'you', alerts: 'you', settings: 'you' };
function render() {
  let h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch {}
  const event = h.startsWith('apply-'); if (!event && !h.startsWith('unsubscribe-') && !ROUTES[h]) h = 'picks';
  if (h.startsWith('unsubscribe-') && cloud.enabled) { tabs.hidden = false; return unsubscribePage(h.slice(12)); }
  if (!prefs() && !event && h !== 'alerts') h = 'setup';
  tabs.hidden = h === 'setup' || event; toast.replaceChildren();
  for (const a of tabs.children) if (a.hash.slice(1) === (TAB[h] || h)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  if (event) eventPage(h.slice(6)); else ROUTES[h]();
}
addEventListener('hashchange', () => { render(); scrollTo(0, 0); if (!view.contains(document.activeElement)) view.focus({ preventScroll: true }); });
addEventListener('keydown', ev => { const deck = view.querySelector('.act:not([hidden])'); if (!deck || ev.altKey || ev.ctrlKey || ev.metaKey || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return; if (ev.key === 'ArrowRight') deck.lastChild.click(); if (ev.key === 'ArrowLeft') deck.firstChild.click(); });
let loaded = 0;
async function load() {
  try { const r = await fetch('data/events.json', { cache: 'no-cache', signal: AbortSignal.timeout?.(15000) }); if (!r.ok) throw 0; data = await r.json(); failed = false; loaded = Date.now(); } catch { failed = !data.events.length; }
}
const retry = async () => { say('Trying again…'); await load(); render(); };
/** Redraws after data arrives, but never while someone is typing, swiping or reading a sheet. */
function refresh() {
  const h = location.hash.slice(1);
  if (document.querySelector('dialog[open]') || /INPUT|TEXTAREA/.test(document.activeElement?.tagName) || view.querySelector('.drag') || editing) return;
  if (h === 'setup' && prefs() && store.get('syncedAs', '')) { location.hash = 'picks'; return; }
  const y = scrollY; render(); scrollTo(0, y);
}
document.addEventListener('visibilitychange', async () => { if (document.visibilityState !== 'visible') return; if (user) syncNow().catch(() => {}); if (Date.now() - loaded > 18e5) { const old = data.checked; await load(); if (data.checked !== old) refresh(); } });
addEventListener('offline', () => say("You're offline. Everything saved here still works."));
addEventListener('online', async () => { if (user) syncNow().catch(() => {}); if (failed) { await load(); refresh(); } });
await load(); render();
if (cloud.enabled) cloud.watch(u => { const was = user; user = u; if (u) syncNow().then(refresh, () => refresh()); else if (was) refresh(); }).catch(() => {});
navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear saved data when space is low
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

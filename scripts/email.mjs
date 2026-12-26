// Once a day, emails each subscriber the new hackathons that suit them. Does nothing until the three secrets are set.
import { createSign } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { picks, prize, daysLeft } from '../site/picks.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export function compose(list, site, code) {
  const left = e => { const d = daysLeft(e); return d === null ? 'Date not listed' : d === 0 ? 'Last day' : `${d} ${d === 1 ? 'day' : 'days'} left`; };
  const line = e => [left(e), e.place, prize(e)].filter(Boolean).join(' · '), stop = `${site}#unsubscribe-${code}`;
  return {
    subject: list.length === 1 ? `New hackathon: ${list[0].e.name}`.replace(/[\r\n]/g, ' ') : `${list.length} new hackathons for you`,
    textContent: `${list.map(({ e, why }) => `${e.name}\n${line(e)}\n${why}\n${site}#apply-${e.id}`).join('\n\n')}\n\nStop these emails: ${stop}`,
    htmlContent: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#121214"><h1 style="font-size:26px">New hackathons for you</h1>${list.map(({ e, why }) => `<div style="border-radius:16px;background:#f0eff3;padding:18px;margin:0 0 14px"><h2 style="margin:0 0 6px;font-size:20px">${esc(e.name)}</h2><p style="margin:0 0 4px">${esc(line(e))}</p><p style="margin:0 0 14px;color:#5d5c66">${esc(why)}</p><a href="${esc(`${site}#apply-${e.id}`)}" style="display:inline-block;background:#121214;color:#fff;padding:12px 18px;border-radius:12px;text-decoration:none">Prepare application</a></div>`).join('')}<p style="color:#5d5c66;font-size:14px">Always check dates on the organiser's page. <a href="${esc(stop)}">Stop these emails</a></p></div>`
  };
}
async function token(account) {
  const b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000);
  const body = `${b({ alg: 'RS256', typ: 'JWT' })}.${b({ iss: account.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${body}.${createSign('RSA-SHA256').update(body).sign(account.private_key, 'base64url')}` }) });
  if (!r.ok) throw new Error(`Firebase sign-in failed (${r.status})`);
  return (await r.json()).access_token;
}
async function subscribers(account) {
  const emulator = process.env.FIRESTORE_EMULATOR_HOST, base = emulator ? `http://${emulator}` : 'https://firestore.googleapis.com', bearer = emulator ? 'owner' : await token(account), all = new Map();
  for (let page = ''; ;) {
    const r = await fetch(`${base}/v1/projects/${account.project_id}/databases/(default)/documents/subscribers?pageSize=300${page && `&pageToken=${encodeURIComponent(page)}`}`, { headers: { authorization: `Bearer ${bearer}` } });
    if (!r.ok) throw new Error(`Reading subscribers failed (${r.status})`);
    const d = await r.json();
    for (const x of d.documents || []) { let prefs = {}; try { prefs = JSON.parse(x.fields.prefs.stringValue); } catch {} all.set(x.fields.email.stringValue, { email: x.fields.email.stringValue, code: x.name.split('/').pop(), prefs }); }
    if (!(page = d.nextPageToken)) return [...all.values()];
  }
}
export async function sendDaily(events, siteUrl, now = new Date()) {
  const { FIREBASE_SERVICE_ACCOUNT: key, BREVO_API_KEY: api, EMAIL_FROM: from } = process.env;
  if (!key || !api || !from) return console.log('Email alerts are not set up. Skipping.');
  const file = new URL('../data/email.json', import.meta.url), day = d => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  let last = new Date(now - 864e5).toISOString(); try { last = JSON.parse(await readFile(file, 'utf8')).last; if (day(last) === day(now)) return; } catch {}
  if (+now.toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }) < 8) return;
  const fresh = events.filter(e => e.firstSeen > last), people = fresh.length ? await subscribers(JSON.parse(key)) : [];
  let sent = 0, failed = 0;
  for (const p of people) {
    const list = picks(fresh, p.prefs, {}).slice(0, 5); if (!list.length) continue;
    // Logs are public, so only totals are ever printed, never an address.
    try { const r = await fetch(process.env.BREVO_URL || 'https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': api, 'content-type': 'application/json' }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ sender: { name: 'Hackathon Alert', email: from }, to: [{ email: p.email }], ...compose(list, siteUrl, p.code) }) }); r.ok ? sent++ : failed++; } catch { failed++; }
  }
  await writeFile(file, JSON.stringify({ last: now.toISOString() }) + '\n');
  console.log(`Emails: ${sent} sent, ${failed} failed`); if (failed) console.log(`::warning::${failed} emails could not be sent. Check the daily limit of the email service.`);
}

// Optional accounts. Loaded only when config.js has a Firebase project. Each saved item carries the time it changed; the newer copy wins.
import { firebase } from './config.js';
export const enabled = !!firebase;
export const KEYS = ['prefs', 'profile', 'state', 'drafts', 'mail'];
let sdk, auth, db, ready;
function load() {
  return ready ||= (async () => {
    sdk = await import('./vendor/firebase.js');
    const app = sdk.initializeApp(firebase); auth = sdk.getAuth(app); db = sdk.getFirestore(app);
    if (firebase.emulator) { sdk.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); sdk.connectFirestoreEmulator(db, '127.0.0.1', 8085); window.testSignIn = email => sdk.signInWithCredential(auth, sdk.GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true, name: 'Test' }))); }
  })().catch(e => { ready = null; throw e; });
}
export async function watch(onUser) { await load(); sdk.onAuthStateChanged(auth, u => onUser(u && { uid: u.uid, email: u.email, name: u.displayName })); }
export async function signIn() { await load(); await sdk.signInWithPopup(auth, new sdk.GoogleAuthProvider()); }
export async function signOut() { await load(); await sdk.signOut(auth); }

/** Pure merge. `first` is the first sync of this account on this device. */
export function merge(local, remote, first, now = Date.now()) {
  const out = {}, stamps = {};
  for (const k of KEYS) {
    const a = local.data[k], b = remote.data[k], ta = local.stamps[k] || 0, tb = remote.stamps[k] || 0;
    if (first && b != null && a != null && (k === 'state' || k === 'drafts')) { out[k] = { ...b, ...a }; stamps[k] = now; }
    else if (b != null && (a == null || first || tb > ta)) { out[k] = b; stamps[k] = tb; }
    else if (a != null) { out[k] = a; stamps[k] = ta; }
  }
  return { data: out, stamps };
}
export async function sync(local, first) {
  await load();
  const user = auth.currentUser, ref = sdk.doc(db, 'users', user.uid);
  const result = await sdk.runTransaction(db, async t => {
    const s = await t.get(ref), v = s.exists() ? s.data() : {}, remote = { data: {}, stamps: v.stamps || {} };
    for (const k of KEYS) if (typeof v[k] === 'string') remote.data[k] = JSON.parse(v[k]);
    const m = merge(local, remote, first);
    if (KEYS.some(k => (m.stamps[k] || 0) !== (remote.stamps[k] || 0))) t.set(ref, { ...Object.fromEntries(Object.entries(m.data).map(([k, x]) => [k, JSON.stringify(x)])), stamps: m.stamps });
    return m;
  });
  const { mail, prefs } = result.data;
  if (mail?.on) await sdk.setDoc(sdk.doc(db, 'subscribers', mail.token), { uid: user.uid, email: user.email, prefs: JSON.stringify(prefs || {}) });
  return result;
}
export async function unsubscribe(token) { await load(); await sdk.deleteDoc(sdk.doc(db, 'subscribers', token)); }
export async function removeAccount(token) { await load(); if (token) await unsubscribe(token); await sdk.deleteDoc(sdk.doc(db, 'users', auth.currentUser.uid)); try { await sdk.deleteUser(auth.currentUser); } catch { await sdk.signOut(auth); } }

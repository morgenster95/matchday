// Google sign-in, claim (code PK-XXXX commented on Instagram) and player orders (shop, training, position).
// Firebase comes from the gstatic CDN only when needed (no bundler here). Rules: firestore.rules, the bot checks everything again.
import { firebaseConfig } from '../web/firebase-config.js';

const V = '11.0.2', CDN = `https://www.gstatic.com/firebasejs/${V}`;
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|Line\/|Twitter|TikTok/i;
const DEV = /^(localhost|127\.)/.test(location.hostname) && new URLSearchParams(location.search).get('as'); // local preview: ?as=handle = signed-in owner
let fb = null;
async function lib() {
  if (fb) return fb;
  const [app, auth, fs] = await Promise.all([import(`${CDN}/firebase-app.js`), import(`${CDN}/firebase-auth.js`), import(`${CDN}/firebase-firestore.js`)]);
  // iPhone/Safari blocks the sign-in handler on a foreign domain: on our own domain the handler is served from the same origin
  const own = /(^|\.)pixkicker\.app$/.test(location.hostname);
  const a = app.getApps()[0] || app.initializeApp(own ? { ...firebaseConfig, authDomain: 'pixkicker.app' } : firebaseConfig);
  fb = { auth, fs, A: auth.getAuth(a), db: fs.getFirestore(a) };
  return fb;
}
export const inApp = () => IN_APP.test(navigator.userAgent);
export function warm() { if (!DEV && localStorage.getItem('pk_auth')) lib().catch(() => {}); }

// signed in on this device? { uid, email } or null (Firebase loads only for someone who signed in here before)
export async function currentUser() {
  if (DEV) return { uid: 'dev', email: 'dev' };
  if (!localStorage.getItem('pk_auth')) return null;
  const { auth, A } = await lib();
  await auth.getRedirectResult(A).catch(() => null); // back from the Google page (iPhone, home-screen app, blocked popup)
  await A.authStateReady();
  if (!A.currentUser) localStorage.removeItem('pk_auth');
  return A.currentUser ? { uid: A.currentUser.uid, email: A.currentUser.email } : null;
}
export async function signIn() {
  if (DEV) return { uid: 'dev', email: 'dev' };
  const { auth, A } = await lib();
  const prov = new auth.GoogleAuthProvider();
  localStorage.setItem('pk_auth', '1');
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone) { await auth.signInWithRedirect(A, prov); return null; } // no popups in a home-screen app
  try {
    const r = await auth.signInWithPopup(A, prov);
    return { uid: r.user.uid, email: r.user.email };
  } catch (e) {
    if (e?.code === 'auth/popup-blocked' || e?.code === 'auth/cancelled-popup-request') { await auth.signInWithRedirect(A, prov); return null; } // comes back to #me signed in
    localStorage.removeItem('pk_auth'); throw e;
  }
}
export async function signOut() {
  localStorage.removeItem('pk_auth');
  if (DEV) return;
  const { auth, A } = await lib(); await auth.signOut(A);
}

// claims/{uid}: { handle, code, status: pending | done }
const devClaim = () => ({ handle: DEV, code: 'PK-DEV1', status: 'done' });
export async function myClaim(uid) {
  if (DEV) return devClaim();
  const { fs, db } = await lib();
  const d = await fs.getDoc(fs.doc(db, 'claims', uid));
  return d.exists() ? d.data() : null;
}
const code4 = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const r = crypto.getRandomValues(new Uint8Array(4)); return [...r].map((x) => a[x % a.length]).join(''); };
// one account = one player; asking again shows the same code (a new one would cancel the code already copied)
export async function startClaim(uid, handle) {
  if (DEV) return { code: 'PK-DEV1' };
  const prev = await myClaim(uid);
  if (prev?.status === 'done') return prev.handle === handle ? { done: true } : { other: prev.handle };
  if (prev?.status === 'pending' && prev.handle === handle) return { code: prev.code };
  const { fs, db } = await lib();
  const code = `PK-${code4()}`;
  await fs.setDoc(fs.doc(db, 'claims', uid), { handle, code, uid, status: 'pending', createdAt: fs.serverTimestamp() });
  return { code };
}

// orders/{uid}: { handle, list: [{ id, op, k }] }; the bot applies them within ~10 minutes and removes them from the list
let devOrders = [];
export async function myOrders(uid) {
  if (DEV) return devOrders;
  const { fs, db } = await lib();
  const d = await fs.getDoc(fs.doc(db, 'orders', uid));
  return d.exists() ? d.data().list || [] : [];
}
export async function sendOrder(uid, handle, op, k, done = [], extra = {}) {
  const o = { id: `o${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, op, k, ...extra };
  if (DEV) { devOrders = [...devOrders, o]; return o; }
  const { fs, db } = await lib();
  const ref = fs.doc(db, 'orders', uid);
  await fs.runTransaction(db, async (tx) => {
    const cur = await tx.get(ref);
    const list = (cur.exists() ? cur.data().list || [] : []).filter((x) => !done.includes(x.id));
    if (list.length >= 40) throw new Error('Too many orders waiting. Give your coach a few minutes.');
    tx.set(ref, { handle, list: [...list, o], updatedAt: fs.serverTimestamp() });
  });
  return o;
}

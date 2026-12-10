// Firestore check for the bot (Actions -> fscheck): can the service account read and write? No data is printed.
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = getFirestore();
const ref = db.collection('_check').doc('bot');
await ref.set({ at: new Date() });
const ok = (await ref.get()).exists;
await ref.delete();
const n = (await db.collection('claims').count().get()).data().count;
console.log(`firestore ok: write/read ${ok}, claims ${n}`);

import { 
  collection, 
  getDocs, 
  doc, 
  setDoc, 
  writeBatch, 
  deleteDoc
} from 'firebase/firestore';
import { db, collections } from './firebase';

export async function fetchFromFirebase() {
  const [matsSnap, recsSnap, ordsSnap, vipSnap, socialSnap] = await Promise.all([
    getDocs(collections.materials),
    getDocs(collections.recipes),
    getDocs(collections.orders),
    getDocs(collections.vipSubscribers),
    getDocs(collections.socialPosts)
  ]);

  return {
    materials: matsSnap.docs.map(d => d.data()),
    recipes: recsSnap.docs.map(d => d.data()),
    orders: ordsSnap.docs.map(d => d.data()),
    vipSubscribers: vipSnap.docs.map(d => d.data()),
    socialPosts: socialSnap.docs.map(d => d.data())
  };
}

export async function pushToFirebase(
  materials: any[], 
  recipes: any[], 
  orders: any[], 
  vipSubscribers: any[], 
  socialPosts: any[]
) {
  // Firestore batches support up to 500 operations. We'll chunk them if necessary.
  const allDocs = [
    ...materials.map(m => ({ ref: doc(collections.materials, String(m.id)), data: m })),
    ...recipes.map(r => ({ ref: doc(collections.recipes, String(r.id)), data: r })),
    ...orders.map(o => ({ ref: doc(collections.orders, String(o.id)), data: o })),
    ...vipSubscribers.map(v => ({ ref: doc(collections.vipSubscribers, String(v.id)), data: v })),
    ...socialPosts.map(s => ({ ref: doc(collections.socialPosts, String(s.id)), data: s }))
  ];

  const chunks = [];
  for (let i = 0; i < allDocs.length; i += 450) {
    chunks.push(allDocs.slice(i, i + 450));
  }

  for (const chunk of chunks) {
    const batch = writeBatch(db);
    for (const item of chunk) {
      batch.set(item.ref, item.data, { merge: true });
    }
    await batch.commit();
  }
}

export async function saveDocument(collectionName: string, id: string, data: any) {
  await setDoc(doc(db, collectionName, id), data, { merge: true });
}

export async function deleteDocument(collectionName: string, id: string) {
  await deleteDoc(doc(db, collectionName, id));
}

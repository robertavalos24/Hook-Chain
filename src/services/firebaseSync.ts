import { 
  collection, 
  getDocs, 
  getDoc,
  doc, 
  setDoc, 
  writeBatch, 
  deleteDoc,
  onSnapshot
} from 'firebase/firestore';
import { db, collections } from './firebase';

export async function fetchFromFirebase() {
  const [matsSnap, recsSnap, ordsSnap, vipSnap, socialSnap, settingsSnap] = await Promise.all([
    getDocs(collections.materials),
    getDocs(collections.recipes),
    getDocs(collections.orders),
    getDocs(collections.vipSubscribers),
    getDocs(collections.socialPosts),
    getDoc(doc(db, 'settings', 'studioConfig')).catch(() => null)
  ]);

  return {
    materials: matsSnap.docs.map(d => d.data()),
    recipes: recsSnap.docs.map(d => d.data()),
    orders: ordsSnap.docs.map(d => d.data()),
    vipSubscribers: vipSnap.docs.map(d => d.data()),
    socialPosts: socialSnap.docs.map(d => d.data()),
    settings: settingsSnap && settingsSnap.exists() ? settingsSnap.data() : null
  };
}

export async function pushToFirebase(
  materials: any[], 
  recipes: any[], 
  orders: any[], 
  vipSubscribers: any[], 
  socialPosts: any[],
  extraSettings?: any
) {
  const allDocs: { ref: any; data: any }[] = [
    ...materials.map(m => ({ ref: doc(collections.materials, String(m.id)), data: { ...m } })),
    ...recipes.map(r => ({ ref: doc(collections.recipes, String(r.id)), data: { ...r } })),
    ...orders.map(o => ({ ref: doc(collections.orders, String(o.id)), data: { ...o } })),
    ...vipSubscribers.map(v => ({ ref: doc(collections.vipSubscribers, String(v.id)), data: { ...v } })),
    ...socialPosts.map(s => ({ ref: doc(collections.socialPosts, String(s.id)), data: { ...s } }))
  ];

  if (extraSettings) {
    allDocs.push({
      ref: doc(db, 'settings', 'studioConfig'),
      data: { ...extraSettings, lastUpdated: new Date().toISOString() }
    });
  }

  const chunks = [];
  for (let i = 0; i < allDocs.length; i += 400) {
    chunks.push(allDocs.slice(i, i + 400));
  }

  for (const chunk of chunks) {
    const batch = writeBatch(db);
    for (const item of chunk) {
      batch.set(item.ref, item.data, { merge: true });
    }
    await batch.commit();
  }

  return {
    materialsCount: materials.length,
    recipesCount: recipes.length,
    ordersCount: orders.length,
    vipCount: vipSubscribers.length,
    socialCount: socialPosts.length
  };
}

export async function saveDocument(collectionName: string, id: string, data: any) {
  try {
    await setDoc(doc(db, collectionName, id), data, { merge: true });
  } catch (err) {
    console.warn(`[Firebase] Failed to save doc in ${collectionName}/${id}:`, err);
  }
}

export async function deleteDocument(collectionName: string, id: string) {
  try {
    await deleteDoc(doc(db, collectionName, id));
  } catch (err) {
    console.warn(`[Firebase] Failed to delete doc in ${collectionName}/${id}:`, err);
  }
}


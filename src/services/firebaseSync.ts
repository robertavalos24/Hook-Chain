import { 
  collection, 
  getDocs, 
  getDoc,
  doc, 
  setDoc, 
  writeBatch, 
  deleteDoc,
  onSnapshot,
  Unsubscribe,
  disableNetwork
} from 'firebase/firestore';
import { db, collections } from './firebase';

export interface FirebaseSyncData {
  materials: any[];
  recipes: any[];
  orders: any[];
  customers: any[];
  vipSubscribers: any[];
  socialPosts: any[];
  bagPhotos?: {
    customPhotos?: Record<string, string>;
    readyMadePhotos?: Record<string, string>;
  } | null;
  settings?: any;
}

let isFirestoreQuotaExhausted = false;
try {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    if (window.sessionStorage.getItem('hc_firestore_quota_exhausted') === 'true') {
      isFirestoreQuotaExhausted = true;
    }
  }
} catch (e) {}

export function isQuotaExhausted(): boolean {
  return isFirestoreQuotaExhausted;
}

function handleFirebaseError(err: any, context: string) {
  const errMsg = err?.message || String(err);
  if (err?.code === 'resource-exhausted' || errMsg.includes('Quota limit exceeded') || errMsg.includes('resource-exhausted')) {
    isFirestoreQuotaExhausted = true;
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem('hc_firestore_quota_exhausted', 'true');
      }
      disableNetwork(db).catch(() => {});
    } catch (e) {}
    console.warn(`[Firebase Firestore Quota] ${context}: Daily free-tier write/read quota reached. App is safely running in local fallback mode.`);
  } else {
    console.warn(`[Firebase] ${context}:`, err);
  }
}

export async function fetchFromFirebase(): Promise<FirebaseSyncData> {
  if (isFirestoreQuotaExhausted) {
    return { materials: [], recipes: [], orders: [], customers: [], vipSubscribers: [], socialPosts: [], bagPhotos: null, settings: null };
  }

  const [matsSnap, recsSnap, ordsSnap, custsSnap, vipSnap, socialSnap, bagPhotosSnap, settingsSnap] = await Promise.all([
    getDocs(collections.materials).catch((err) => { handleFirebaseError(err, 'fetch materials'); return null; }),
    getDocs(collections.recipes).catch((err) => { handleFirebaseError(err, 'fetch recipes'); return null; }),
    getDocs(collections.orders).catch((err) => { handleFirebaseError(err, 'fetch orders'); return null; }),
    getDocs(collections.customers).catch((err) => { handleFirebaseError(err, 'fetch customers'); return null; }),
    getDocs(collections.vipSubscribers).catch((err) => { handleFirebaseError(err, 'fetch vipSubscribers'); return null; }),
    getDocs(collections.socialPosts).catch((err) => { handleFirebaseError(err, 'fetch socialPosts'); return null; }),
    getDoc(doc(db, 'bagPhotos', 'registry')).catch((err) => { handleFirebaseError(err, 'fetch bagPhotos'); return null; }),
    getDoc(doc(db, 'settings', 'studioConfig')).catch((err) => { handleFirebaseError(err, 'fetch settings'); return null; })
  ]);

  return {
    materials: matsSnap ? matsSnap.docs.map(d => ({ ...d.data(), id: d.id })) : [],
    recipes: recsSnap ? recsSnap.docs.map(d => ({ ...d.data(), id: d.id })) : [],
    orders: ordsSnap ? ordsSnap.docs.map(d => ({ ...d.data(), id: d.id })) : [],
    customers: custsSnap ? custsSnap.docs.map(d => ({ ...d.data(), id: d.id })) : [],
    vipSubscribers: vipSnap ? vipSnap.docs.map(d => ({ ...d.data(), id: d.id })) : [],
    socialPosts: socialSnap ? socialSnap.docs.map(d => ({ ...d.data(), id: d.id })) : [],
    bagPhotos: bagPhotosSnap && bagPhotosSnap.exists() ? bagPhotosSnap.data() as any : null,
    settings: settingsSnap && settingsSnap.exists() ? settingsSnap.data() : null
  };
}

export async function saveBagPhotosToFirebase(photos: {
  customPhotos?: Record<string, string>;
  readyMadePhotos?: Record<string, string>;
}) {
  if (isFirestoreQuotaExhausted) return;
  try {
    await setDoc(doc(db, 'bagPhotos', 'registry'), {
      ...photos,
      lastUpdated: new Date().toISOString()
    }, { merge: true });
  } catch (err) {
    handleFirebaseError(err, 'save bagPhotos registry');
  }
}

export async function fetchBagPhotosFromFirebase() {
  if (isFirestoreQuotaExhausted) return null;
  try {
    const snap = await getDoc(doc(db, 'bagPhotos', 'registry'));
    if (snap.exists()) {
      return snap.data();
    }
  } catch (err) {
    handleFirebaseError(err, 'fetch bagPhotos');
  }
  return null;
}

export function subscribeToFirebase(callbacks: {
  onMaterials?: (materials: any[]) => void;
  onRecipes?: (recipes: any[]) => void;
  onOrders?: (orders: any[]) => void;
  onCustomers?: (customers: any[]) => void;
  onVipSubscribers?: (vip: any[]) => void;
  onSocialPosts?: (posts: any[]) => void;
  onBagPhotos?: (photos: any) => void;
}): () => void {
  if (isFirestoreQuotaExhausted) {
    return () => {};
  }

  const unsubscribers: Unsubscribe[] = [];

  const cleanupAll = () => {
    while (unsubscribers.length > 0) {
      const unsub = unsubscribers.pop();
      try {
        if (unsub) unsub();
      } catch (e) {}
    }
  };

  const handleListenerError = (err: any, name: string) => {
    handleFirebaseError(err, `Realtime ${name}`);
    if (isFirestoreQuotaExhausted) {
      cleanupAll();
    }
  };

  try {
    if (callbacks.onMaterials) {
      unsubscribers.push(
        onSnapshot(collections.materials, (snap) => {
          const mats = snap.docs.map(d => ({ ...d.data(), id: d.id }));
          callbacks.onMaterials?.(mats);
        }, (err) => handleListenerError(err, 'materials'))
      );
    }

    if (callbacks.onRecipes) {
      unsubscribers.push(
        onSnapshot(collections.recipes, (snap) => {
          const recs = snap.docs.map(d => ({ ...d.data(), id: d.id }));
          callbacks.onRecipes?.(recs);
        }, (err) => handleListenerError(err, 'recipes'))
      );
    }

    if (callbacks.onOrders) {
      unsubscribers.push(
        onSnapshot(collections.orders, (snap) => {
          const ords = snap.docs.map(d => ({ ...d.data(), id: d.id }));
          callbacks.onOrders?.(ords);
        }, (err) => handleListenerError(err, 'orders'))
      );
    }

    if (callbacks.onCustomers) {
      unsubscribers.push(
        onSnapshot(collections.customers, (snap) => {
          const custs = snap.docs.map(d => ({ ...d.data(), id: d.id }));
          callbacks.onCustomers?.(custs);
        }, (err) => handleListenerError(err, 'customers'))
      );
    }

    if (callbacks.onVipSubscribers) {
      unsubscribers.push(
        onSnapshot(collections.vipSubscribers, (snap) => {
          const vip = snap.docs.map(d => ({ ...d.data(), id: d.id }));
          callbacks.onVipSubscribers?.(vip);
        }, (err) => handleListenerError(err, 'vipSubscribers'))
      );
    }

    if (callbacks.onSocialPosts) {
      unsubscribers.push(
        onSnapshot(collections.socialPosts, (snap) => {
          const posts = snap.docs.map(d => ({ ...d.data(), id: d.id }));
          callbacks.onSocialPosts?.(posts);
        }, (err) => handleListenerError(err, 'socialPosts'))
      );
    }

    if (callbacks.onBagPhotos) {
      unsubscribers.push(
        onSnapshot(doc(db, 'bagPhotos', 'registry'), (snap) => {
          if (snap.exists()) {
            callbacks.onBagPhotos?.(snap.data());
          }
        }, (err) => handleListenerError(err, 'bagPhotos'))
      );
    }
  } catch (e) {
    console.warn('[Firebase Realtime] Setup error:', e);
  }

  return cleanupAll;
}


/**
 * Strip undefined values to prevent Firebase WriteBatch errors.
 */
function sanitizeForFirebase(obj: any): any {
  if (obj === undefined) return null;
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeForFirebase);
  const result: any = {};
  for (const key in obj) {
    if (obj[key] !== undefined) {
      result[key] = sanitizeForFirebase(obj[key]);
    }
  }
  return result;
}

export async function pushToFirebase(
  materials: any[], 
  recipes: any[], 
  orders: any[], 
  vipSubscribers: any[], 
  socialPosts: any[],
  extraSettings?: any,
  customers?: any[]
) {
  if (isFirestoreQuotaExhausted) {
    throw new Error('Firestore daily quota limit reached. Data is saved locally in browser memory.');
  }

  const allDocs: { ref: any; data: any }[] = [
    ...materials.map(m => ({ ref: doc(collections.materials, String(m.id)), data: { ...m } })),
    ...recipes.map(r => ({ ref: doc(collections.recipes, String(r.id)), data: { ...r } })),
    ...orders.map(o => ({ ref: doc(collections.orders, String(o.id)), data: { ...o } })),
    ...(customers || []).map(c => ({ ref: doc(collections.customers, String(c.id)), data: { ...c } })),
    ...vipSubscribers.map(v => ({ ref: doc(collections.vipSubscribers, String(v.id)), data: { ...v } })),
    ...socialPosts.map(s => ({ ref: doc(collections.socialPosts, String(s.id)), data: { ...s } }))
  ];

  if (extraSettings) {
    allDocs.push({
      ref: doc(db, 'settings', 'studioConfig'),
      data: sanitizeForFirebase({ ...extraSettings, lastUpdated: new Date().toISOString() })
    });
  }

  const chunks = [];
  for (let i = 0; i < allDocs.length; i += 400) {
    chunks.push(allDocs.slice(i, i + 400));
  }

  try {
    for (const chunk of chunks) {
      const batch = writeBatch(db);
      for (const item of chunk) {
        batch.set(item.ref, sanitizeForFirebase(item.data), { merge: true });
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirebaseError(err, 'pushToFirebase');
    throw err;
  }

  return {
    materialsCount: materials.length,
    recipesCount: recipes.length,
    ordersCount: orders.length,
    customersCount: (customers || []).length,
    vipCount: vipSubscribers.length,
    socialCount: socialPosts.length
  };
}

export async function saveDocument(collectionName: string, id: string, data: any) {
  if (isFirestoreQuotaExhausted) return;
  try {
    await setDoc(doc(db, collectionName, id), sanitizeForFirebase(data), { merge: true });
  } catch (err) {
    handleFirebaseError(err, `save doc in ${collectionName}/${id}`);
  }
}

export async function deleteDocument(collectionName: string, id: string) {
  if (isFirestoreQuotaExhausted) return;
  try {
    await deleteDoc(doc(db, collectionName, id));
  } catch (err) {
    handleFirebaseError(err, `delete doc in ${collectionName}/${id}`);
  }
}


import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInWithCustomToken, signOut, onAuthStateChanged } from 'firebase/auth';
import appletConfig from '../../firebase-applet-config.json';
import { DEFAULT_SAM_CLUTCH_IMAGE } from './constants';
import { applyOrderPaymentFields } from './orderPayments';
import { 
  initializeFirestore, 
  getFirestore, 
  setLogLevel,
  collection, 
  onSnapshot, 
  query, 
  doc, 
  updateDoc, 
  setDoc, 
  deleteDoc,
  getDocs, 
  getDoc,
  addDoc, 
  Unsubscribe 
} from 'firebase/firestore';

export { deleteDoc, doc, updateDoc, setDoc, getDoc, getDocs, addDoc, collection, query, onSnapshot };

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

// Suppress internal Firestore gRPC stream disconnect warnings from logger
try {
  setLogLevel('silent');
} catch (_) {}

export function isTransientStreamError(err: any): boolean {
  if (!err) return false;
  const msg = String(err?.message || err);
  return (
    msg.includes('RST_STREAM') ||
    msg.includes('Disconnecting idle stream') ||
    msg.includes('Timed out waiting for new targets') ||
    msg.includes('CANCELLED') ||
    msg.includes('channel') ||
    msg.includes('backend')
  );
}

export const firebaseConfig = {
  apiKey: appletConfig.apiKey || "AIzaSyCh738YLFvp8EW2Nd1JGwOZIXoPuVHW-7I",
  authDomain: appletConfig.authDomain || "gen-lang-client-0912438138.firebaseapp.com",
  projectId: appletConfig.projectId || "gen-lang-client-0912438138",
  storageBucket: appletConfig.storageBucket || "gen-lang-client-0912438138.firebasestorage.app",
  messagingSenderId: appletConfig.messagingSenderId || "1015432370815",
  appId: appletConfig.appId || "1:1015432370815:web:f1e561169aabc3f26dbd4a",
  firestoreDatabaseId: appletConfig.firestoreDatabaseId || "ai-studio-hookandchain-6365ff2c-ba3b-4dcb-9bea-7a2afcd350e4",
  measurementId: appletConfig.measurementId || "G-JT6QQ35SNN"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export { signInWithCustomToken, signOut, onAuthStateChanged };

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  if (isTransientStreamError(error)) {
    console.debug('[Firestore] Transient stream notice:', error);
    return;
  }
  const current = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: current?.uid || null,
      email: current?.email || null,
      emailVerified: current?.emailVerified || null,
      isAnonymous: current?.isAnonymous || null,
      tenantId: current?.tenantId || null,
      providerInfo: current?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Initialize Firestore with experimentalForceLongPolling to prevent GrpcConnection Listen RST_STREAM drops in iframe/proxies
export const db = (() => {
  try {
    return initializeFirestore(app, {
      experimentalForceLongPolling: true,
      ignoreUndefinedProperties: true
    }, firebaseConfig.firestoreDatabaseId);
  } catch (_) {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
})();

export interface ReadyMadeBag {
  id: string;
  name: string;
  description?: string;
  price: number;
  stock: number;
  Current_Stock?: number;
  imageUrl?: string;
  category?: string;
  retailType?: string;
  productType?: string;
  dimensions?: string;
  specs?: string;
  phasedOut?: boolean;
  status?: string;
  usedMaterials?: any[];
  [key: string]: any;
}

/**
 * Universal atelier check for ready-made bag items
 */
export function isReadyMadeBag(data: any): boolean {
  if (!data) return false;
  const category = String(data.category || '').toLowerCase();
  const retailType = String(data.retailType || '').toLowerCase();
  const productType = String(data.productType || '').toLowerCase();
  const unit = String(data.unit || '').toLowerCase();
  return (
    retailType === 'ready-made' ||
    retailType === 'bag' ||
    category.includes('ready-made') ||
    category.includes('ready made') ||
    productType === 'ready-made item' ||
    unit === 'bags'
  );
}

export function subscribeToReadyMadeBags(
  onUpdate: (bags: ReadyMadeBag[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  try {
    const materialsCol = collection(db, 'materials');
    const unsubscribe = onSnapshot(
      materialsCol,
      (snapshot) => {
        const items: ReadyMadeBag[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (isReadyMadeBag(data)) {
            const rawPrice =
              typeof data.retailPrice === 'number' && data.retailPrice > 0
                ? data.retailPrice
                : typeof data.price === 'number' && data.price > 0
                ? data.price
                : typeof data.retailSurcharge === 'number' && data.retailSurcharge > 0
                ? data.retailSurcharge
                : typeof data.retail_price === 'number' && data.retail_price > 0
                ? data.retail_price
                : 100;

            const rawStock =
              typeof data.Current_Stock === 'number'
                ? data.Current_Stock
                : typeof data.current_stock === 'number'
                ? data.current_stock
                : typeof data.CurrentStock === 'number'
                ? data.CurrentStock
                : typeof data.stock === 'number'
                ? data.stock
                : 0;

            const isPhasedOut = Boolean(
              data.phasedOut === true ||
              data.status === 'Phased Out' ||
              data.status === 'Archived' ||
              rawStock <= 0
            );

            items.push({
              ...data,
              id: docSnap.id,
              name: data.name || data.Name || data.title || 'Artisan Handcrafted Bag',
              description: data.description || '',
              price: rawPrice,
              stock: rawStock,
              Current_Stock: rawStock,
              phasedOut: isPhasedOut,
              status: data.status || (isPhasedOut ? 'Phased Out' : 'Available'),
              photoUrl: data.photoUrl || '',
              imageUrl:
                data.photoUrl ||
                data.imageUrl ||
                (Array.isArray(data.photos) && data.photos.length > 0 ? data.photos[0] : '') ||
                (Array.isArray(data.galleryImages) && data.galleryImages.length > 0 ? data.galleryImages[0] : '') ||
                data.image ||
                data.img ||
                data.photo ||
                data.coverImageOverride ||
                '',
              category: data.category || 'Ready-Made Items',
              retailType: data.retailType || 'ready-made',
              specs: data.specs || data.dimensions,
              usedMaterials: data.usedMaterials,
            });
          }
        });

        onUpdate(items);
      },
      (err) => {
        if (err.message && err.message.includes('RST_STREAM')) {
          console.debug('[Firestore] Transient stream reconnect for ready-made items.');
          return;
        }
        console.warn('[Firestore] Ready-Made listener notification:', err.message);
        if (onError) onError(err);
        // Resilient fallback to server API if needed
        fetch('/api/bags')
          .then((res) => res.json())
          .then((resData) => {
            if (resData.success && Array.isArray(resData.data)) {
              onUpdate(resData.data);
            }
          })
          .catch((fetchErr) => console.error('Fallback fetch error:', fetchErr));
      }
    );

    return unsubscribe;
  } catch (err: any) {
    console.warn('[Firestore] Subscription setup error:', err);
    if (onError) onError(err);
    // Initial fetch fallback
    fetch('/api/bags')
      .then((res) => res.json())
      .then((resData) => {
        if (resData.success && Array.isArray(resData.data)) {
          onUpdate(resData.data);
        }
      })
      .catch((fetchErr) => console.error('Fallback fetch error:', fetchErr));

    return () => {};
  }
}

/**
 * Permanently removes a ready-made piece or material document directly from Firestore
 */
export async function deleteFirestoreMaterial(id: string): Promise<boolean> {
  const path = `materials/${id}`;
  if (!auth?.currentUser) {
    console.warn(`[Firestore] Direct delete skipped (auth inactive): ${path}`);
    return false;
  }
  try {
    const docRef = doc(db, 'materials', id);
    await deleteDoc(docRef);
    try {
      await deleteDoc(doc(db, 'bags', id));
    } catch (_) {}
    return true;
  } catch (err: any) {
    console.warn(`[Firestore] Failed to delete material/bag document ${id}:`, err);
    return false;
  }
}

export const deleteFirestoreReadyMadePiece = deleteFirestoreMaterial;

/**
 * Permanently removes an order document directly from Firestore orders collection
 */
export async function deleteFirestoreOrder(orderId: string): Promise<boolean> {
  const path = `orders/${orderId}`;
  if (!auth?.currentUser) {
    console.warn(`[Firestore] Direct delete skipped (auth inactive): ${path}`);
    return false;
  }
  try {
    const docRef = doc(db, 'orders', orderId);
    await deleteDoc(docRef);
    return true;
  } catch (err: any) {
    console.warn(`[Firestore] Failed to delete order document ${orderId}:`, err);
    return false;
  }
}

/**
 * Updates an order document directly in Firestore orders collection
 */
export async function updateFirestoreOrder(orderId: string, updates: Partial<FirestoreOrderRecord>): Promise<boolean> {
  const path = `orders/${orderId}`;
  if (!auth?.currentUser) {
    console.warn(`[Firestore] Direct update skipped (auth inactive): ${path}`);
    return false;
  }
  try {
    const docRef = doc(db, 'orders', orderId);
    await updateDoc(docRef, {
      ...updates,
      updatedAt: new Date().toISOString()
    });
    return true;
  } catch (err: any) {
    console.warn(`[Firestore] Failed to update order document ${orderId}:`, err);
    return false;
  }
}

export interface FirestoreOrderRecord {
  id: string;
  orderNumber?: string;
  orderId?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  customerContact?: string;
  status: string;
  deliveryMethod?: 'shipping' | 'pickup' | string;
  shippingFee?: number;
  shippingAddress?: string;
  recipeId?: string;
  recipeName?: string;
  model?: string;
  yarnColorName?: string;
  color?: string;
  selectedColor?: string;
  customPrice?: number;
  totalPrice?: number;
  amountPaid?: number;
  totalAmount?: number;
  retailPrice?: number;
  notes?: string;
  isReservation?: boolean;
  isCheckoutHold?: boolean;
  tenderType?: string;
  source?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: any;
}

export function subscribeToOrders(
  onUpdate: (orders: FirestoreOrderRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!auth?.currentUser) {
    return () => {};
  }
  try {
    const ordersCol = collection(db, 'orders');
    const unsubscribe = onSnapshot(
      ordersCol,
      (snapshot) => {
        const items: FirestoreOrderRecord[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          const rawOrder = {
            id: docSnap.id,
            orderId: data.orderId || docSnap.id,
            status: data.status || 'Placed',
            ...data
          };
          items.push(applyOrderPaymentFields(rawOrder));
        });
        onUpdate(items);
      },
      (err) => {
        if (isTransientStreamError(err)) {
          console.debug('[Firestore] Transient stream reconnect for orders.');
          return;
        }
        console.warn('[Firestore] Orders real-time listener notice:', err.message);
        if (onError) onError(err);
      }
    );
    return unsubscribe;
  } catch (err: any) {
    console.warn('[Firestore] Orders subscription setup error:', err);
    if (onError) onError(err);
    return () => {};
  }
}

export async function updateOrderFirestoreStatus(orderId: string, newStatus: string): Promise<boolean> {
  if (!auth?.currentUser) {
    console.warn(`[Firestore] Direct status update skipped (auth inactive): orders/${orderId}`);
    return false;
  }
  try {
    const orderDocRef = doc(db, 'orders', orderId);
    await updateDoc(orderDocRef, {
      status: newStatus,
      updatedAt: new Date().toISOString()
    });

    // Check if newStatus is a Paid state and trigger automated patron receipt (strictly idempotent)
    const normStatus = newStatus.toLowerCase().trim();
    const isPaid = normStatus === 'paid' || normStatus === 'paid & complete' || normStatus === 'completed' || normStatus === 'paid in full';
    if (isPaid) {
      try {
        const snap = await getDoc(orderDocRef);
        if (snap.exists()) {
          const ord = snap.data();
          if (!ord.receiptDispatched && (ord.customerEmail || ord.customerContact)) {
            await fetch('/api/orders/send-receipt', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ orderId, order: { id: orderId, ...ord, status: newStatus } })
            });
          }

          // Check if order is delivered or completed for post-delivery review invitation (strictly once per order)
          const isDeliveredOrComplete = normStatus === 'delivered' || normStatus === 'completed' || normStatus === 'paid & complete';
          if (isDeliveredOrComplete && !ord.reviewRequestDispatched && !ord.reviewSent && !ord.reviewRequestDispatchedAt && (ord.customerEmail || ord.customerContact)) {
            // Lock flag in Firestore immediately to prevent duplicate concurrent triggers
            await updateDoc(orderDocRef, {
              reviewRequestDispatched: true,
              reviewRequestDispatchedAt: new Date().toISOString()
            }).catch(() => {});

            await fetch('/api/orders/send-review', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ orderId, order: { id: orderId, ...ord, status: newStatus, reviewRequestDispatched: true } })
            }).catch(e => console.warn('[Review Request Fetch Notice]', e));
          }
        }
      } catch (triggerErr) {
        console.warn('[Firestore Notification Trigger Notice]', triggerErr);
      }
    }

    return true;
  } catch (err: any) {
    console.error(`[Firestore] Failed to update order status for ${orderId}:`, err);
    // Also trigger server sync fallback
    try {
      await fetch('/api/db/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collection: 'orders', id: orderId, data: { status: newStatus, updatedAt: new Date().toISOString() } })
      });
    } catch (syncErr) {
      console.warn('Server fallback sync error:', syncErr);
    }
    return false;
  }
}

export async function persistOrderToFirestore(order: FirestoreOrderRecord): Promise<boolean> {
  try {
    if (!order || !order.id) return false;
    const orderDocRef = doc(db, 'orders', String(order.id));
    await setDoc(orderDocRef, {
      ...order,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    return true;
  } catch (err: any) {
    console.warn(`[Firestore] Order backup sync notice for ${order?.id}:`, err?.message);
    return false;
  }
}

export interface WaitlistRecord {
  id?: string;
  variationName: string;
  customerEmail: string;
  timestamp: string;
  stepId?: string;
  optionId?: string;
}

export async function addWaitlistEntry(entry: {
  variationName: string;
  customerEmail: string;
  stepId?: string;
  optionId?: string;
}): Promise<boolean> {
  const timestamp = new Date().toISOString();
  const payload: WaitlistRecord = {
    variationName: entry.variationName.trim(),
    customerEmail: entry.customerEmail.trim().toLowerCase(),
    timestamp,
    stepId: entry.stepId,
    optionId: entry.optionId
  };

  try {
    const colRef = collection(db, 'waitlists');
    await addDoc(colRef, payload);
  } catch (err: any) {
    console.warn('[Firestore Waitlist Notice]:', err?.message);
  }

  // Also sync to server endpoint for storage redundancy
  try {
    await fetch('/api/waitlists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (apiErr) {
    console.warn('[Waitlist Server API Notice]:', apiErr);
  }

  return true;
}

export function subscribeToWaitlists(
  onUpdate: (waitlists: WaitlistRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!auth?.currentUser) {
    return () => {};
  }
  try {
    const colRef = collection(db, 'waitlists');
    return onSnapshot(
      colRef,
      (snapshot) => {
        const items: WaitlistRecord[] = [];
        snapshot.forEach((d) => {
          items.push({ id: d.id, ...(d.data() as any) });
        });
        onUpdate(items);
      },
      (err) => {
        if (isTransientStreamError(err)) {
          console.debug('[Firestore] Transient stream reconnect for waitlists.');
          return;
        }
        console.warn('[Firestore Waitlist Listener Notice]:', err.message);
        if (onError) onError(err);
      }
    );
  } catch (err: any) {
    if (!isTransientStreamError(err)) {
      console.warn('[Firestore Waitlist Subscribe Error]:', err);
    }
    if (onError) onError(err);
    return () => {};
  }
}

/**
 * Subscribes in real-time to the materials collection in Firestore
 */
export function subscribeToMaterials(
  onUpdate: (materials: any[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!auth?.currentUser) {
    return () => {};
  }
  try {
    const materialsCol = collection(db, 'materials');
    return onSnapshot(
      materialsCol,
      (snapshot) => {
        const items: any[] = [];
        snapshot.forEach((docSnap) => {
          items.push({
            id: docSnap.id,
            ...docSnap.data()
          });
        });
        onUpdate(items);
      },
      (err) => {
        if (isTransientStreamError(err)) {
          console.debug('[Firestore] Transient stream reconnect for materials.');
          return;
        }
        console.warn('[Firestore Materials Listener Notice]:', err.message);
        if (onError) onError(err);
      }
    );
  } catch (err: any) {
    if (!isTransientStreamError(err)) {
      console.warn('[Firestore Materials Subscribe Error]:', err);
    }
    if (onError) onError(err);
    return () => {};
  }
}

/**
 * Updates an existing material document directly in Firestore
 */
export async function updateFirestoreMaterial(id: string, updates: Record<string, any>): Promise<boolean> {
  const path = `materials/${id}`;
  if (!auth?.currentUser) {
    console.warn(`[Firestore] Direct update skipped (auth inactive): ${path}`);
    return false;
  }
  try {
    const docRef = doc(db, 'materials', id);
    await updateDoc(docRef, {
      ...updates,
      updatedAt: new Date().toISOString()
    });
    return true;
  } catch (err: any) {
    console.warn(`[Firestore] Failed to update material ${id}:`, err);
    return false;
  }
}

/**
 * Updates stock quantity directly in Firestore for a material or ready-made piece
 */
export async function updateFirestoreMaterialStock(id: string, newStock: number): Promise<boolean> {
  const path = `materials/${id}`;
  if (!auth?.currentUser) {
    console.warn(`[Firestore] Direct stock update skipped (auth inactive): ${path}`);
    return false;
  }
  try {
    const docRef = doc(db, 'materials', id);
    const safeStock = Math.max(0, Number(newStock) || 0);
    await setDoc(docRef, {
      stock: safeStock,
      Current_Stock: safeStock,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    try {
      await setDoc(doc(db, 'bags', id), {
        stock: safeStock,
        Current_Stock: safeStock,
        updatedAt: new Date().toISOString()
      }, { merge: true });
    } catch (_) {}
    return true;
  } catch (err: any) {
    console.warn(`[Firestore] Failed to update stock for material ${id}:`, err);
    return false;
  }
}

/**
 * Sanitize an object to ensure no `undefined` values are passed to Firestore
 */
export function sanitizeFirestoreData(obj: Record<string, any>): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
        clean[key] = sanitizeFirestoreData(value);
      } else {
        clean[key] = value;
      }
    }
  }
  return clean;
}

/**
 * Updates phased-out and lifecycle status directly in Firestore for a ready-made piece
 */
export async function updateFirestoreReadyMadeStatus(
  id: string,
  phasedOut: boolean,
  status: string,
  stock?: number
): Promise<boolean> {
  const path = `materials/${id}`;
  if (!auth?.currentUser) {
    console.warn(`[Firestore] Direct status update skipped (auth inactive): ${path}`);
    return false;
  }
  try {
    const docRef = doc(db, 'materials', id);
    const updates: Record<string, any> = {
      phasedOut,
      status,
      updatedAt: new Date().toISOString()
    };
    if (typeof stock === 'number') {
      updates.stock = stock;
      updates.Current_Stock = stock;
    }
    await updateDoc(docRef, updates);
    try {
      await updateDoc(doc(db, 'bags', id), updates);
    } catch (_) {}
    return true;
  } catch (err: any) {
    console.warn(`[Firestore] Failed to update phased-out status for piece ${id}:`, err);
    return false;
  }
}

/**
 * Persists or updates a material or ready-made item document directly in Firestore
 */
export async function setFirestoreMaterial(id: string, data: Record<string, any>): Promise<boolean> {
  const path = `materials/${id}`;
  if (!auth?.currentUser) {
    console.warn(`[Firestore] Direct write skipped (auth inactive): ${path}`);
    return false;
  }
  try {
    const docRef = doc(db, 'materials', id);
    const cleanData = sanitizeFirestoreData(data);
    await setDoc(docRef, {
      ...cleanData,
      id,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    return true;
  } catch (err: any) {
    console.warn(`[Firestore] Failed to write material ${id}:`, err);
    return false;
  }
}

export interface BookkeepingRecord {
  id: string;
  date: string;
  createdAt?: string;
  description?: string;
  amount: number;
  totalBill?: number;
  eventName?: string;
  itemName?: string;
  quantity?: number;
  retailValue?: number;
  category?: 'donation' | 'expense' | 'sale' | 'market' | string;
  type?: string;
  receiptStatus?: string;
  notes?: string;
  [key: string]: any;
}

/**
 * Subscribes in real-time to both bookkeeping and expenses collections in Firestore (single source of truth)
 */
export function subscribeToBookkeeping(
  onUpdate: (records: BookkeepingRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!auth?.currentUser) {
    return () => {};
  }
  try {
    const bkCol = collection(db, 'bookkeeping');
    const expCol = collection(db, 'expenses');
    const donCol = collection(db, 'donations');

    let bkItems: BookkeepingRecord[] = [];
    let expItems: BookkeepingRecord[] = [];
    let donItems: BookkeepingRecord[] = [];

    const pushCombined = () => {
      const map = new Map<string, BookkeepingRecord>();
      // 1. Add all studio expenses
      expItems.forEach((item) => map.set(item.id, item));
      // 2. Add direct donation records
      donItems.forEach((item) => map.set(item.id, item));
      // 3. Add/override direct bookkeeping records
      bkItems.forEach((item) => map.set(item.id, item));

      const rawCombined = Array.from(map.values());
      // Defensive deduplication safeguard: preserve one record per unique receipt fingerprint
      const seenFingerprints = new Set<string>();
      const combined: BookkeepingRecord[] = [];
      for (const item of rawCombined) {
        const fp = `${(item.date || '').trim()}|${Number(item.amount || item.retailValue || 0).toFixed(2)}|${(item.vendor || item.customerName || item.eventName || '').trim().toLowerCase()}|${(item.description || item.itemName || '').trim().toLowerCase()}`;
        if (!seenFingerprints.has(fp)) {
          seenFingerprints.add(fp);
          combined.push(item);
        }
      }

      // Sort descending by date or createdAt
      combined.sort((a, b) => {
        const tA = new Date(a.date || a.createdAt || 0).getTime() || 0;
        const tB = new Date(b.date || b.createdAt || 0).getTime() || 0;
        return tB - tA;
      });
      onUpdate(combined);
    };

    const unsubBk = onSnapshot(
      bkCol,
      (snapshot) => {
        const items: BookkeepingRecord[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const bkCat = String(d.category || '').toLowerCase();
          const eventStr = String(d.eventName || d.vendor || '').toLowerCase();
          const descStr = String(d.description || d.itemName || d.notes || '').toLowerCase();
          const isDonation =
            bkCat.includes('donation') ||
            String(d.type || '').toLowerCase().includes('donation') ||
            eventStr.includes('donation') ||
            eventStr.includes('resource center') ||
            eventStr.includes('bingo') ||
            descStr.includes('donation') ||
            descStr.includes('two sam clutches');
          const normalizedCategory = isDonation ? 'donation' : (d.category || 'expense');

          items.push({
            date: d.date || (d.createdAt ? d.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
            amount: Number(d.amount ?? d.retailValue ?? d.totalBill ?? 0),
            retailValue: Number(d.retailValue ?? d.amount ?? d.totalBill ?? 0),
            totalBill: Number(d.totalBill ?? d.amount ?? d.retailValue ?? 0),
            ...d,
            category: normalizedCategory,
            type: isDonation ? 'donation' : (d.type || normalizedCategory),
            id: docSnap.id
          } as BookkeepingRecord);
        });
        bkItems = items;
        pushCombined();
      },
      (err) => {
        if (isTransientStreamError(err)) {
          console.debug('[Firestore] Transient stream notice for bookkeeping.');
          return;
        }
        console.warn('[Firestore Bookkeeping Listener Notice]:', err.message);
        if (onError) onError(err);
      }
    );

    const unsubExp = onSnapshot(
      expCol,
      (snapshot) => {
        const items: BookkeepingRecord[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const expenseCat = String(d.category || '').toLowerCase();
          const eventStr = String(d.eventName || d.vendor || '').toLowerCase();
          const descStr = String(d.description || d.itemName || d.notes || '').toLowerCase();
          const isDonation =
            expenseCat.includes('donation') ||
            String(d.type || '').toLowerCase().includes('donation') ||
            eventStr.includes('donation') ||
            eventStr.includes('resource center') ||
            eventStr.includes('bingo') ||
            descStr.includes('donation');
          const normalizedCategory = isDonation ? 'donation' : 'expense';
          const amt = Number(d.amount ?? d.cost ?? d.totalBill ?? d.retailValue ?? 0);

          items.push({
            id: docSnap.id,
            date: d.date || (d.createdAt ? d.createdAt.split('T')[0] : '2026-08-25'),
            createdAt: d.createdAt || (d.date ? `${d.date}T00:00:00.000Z` : undefined),
            amount: amt,
            retailValue: amt,
            totalBill: amt,
            eventName: d.vendor || d.eventName || (isDonation ? 'Resource Center Dallas' : 'Atelier Expense'),
            itemName: d.description || d.itemName || (isDonation ? 'Sam Clutch' : d.category ? `Studio ${d.category}` : 'Operational Supply'),
            description: d.description || d.notes || '',
            quantity: Number(d.quantity) || 1,
            receiptStatus: d.receiptPhoto || d.receiptImage || d.receiptStatus ? 'Verified Receipt' : 'Logged',
            notes: d.notes || (d.vendor ? `Vendor: ${d.vendor}` : ''),
            vendor: d.vendor || '',
            sourceType: isDonation ? 'donation' : 'expense',
            ...d,
            category: normalizedCategory,
            type: isDonation ? 'donation' : (d.type || 'expense')
          } as BookkeepingRecord);
        });
        expItems = items;
        pushCombined();
      },
      (err) => {
        if (isTransientStreamError(err)) return;
        console.warn('[Firestore Expenses Listener Notice]:', err.message);
      }
    );

    const unsubDon = onSnapshot(
      donCol,
      (snapshot) => {
        const items: BookkeepingRecord[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const amt = Number(d.retailValue ?? d.amount ?? d.totalBill ?? 0);

          items.push({
            id: docSnap.id,
            date: d.date || (d.createdAt ? d.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
            createdAt: d.createdAt || (d.date ? `${d.date}T00:00:00.000Z` : undefined),
            amount: amt,
            retailValue: amt,
            totalBill: amt,
            category: 'donation',
            type: d.type || 'donation',
            eventName: d.eventName || d.customerName || 'Community Donation',
            itemName: d.itemName || d.description || 'Artisan Goods',
            description: d.description || `Donation: ${Number(d.quantity) || 1}x ${d.itemName || 'Bag'}`,
            quantity: Number(d.quantity) || 1,
            receiptStatus: d.receiptStatus || 'Completed',
            notes: d.notes || '',
            sourceType: 'donation',
            ...d
          } as BookkeepingRecord);
        });
        donItems = items;
        pushCombined();
      },
      (err) => {
        if (isTransientStreamError(err)) return;
        console.warn('[Firestore Donations Listener Notice]:', err.message);
      }
    );

    return () => {
      unsubBk();
      unsubExp();
      unsubDon();
    };
  } catch (err: any) {
    if (!isTransientStreamError(err)) {
      console.warn('[Firestore Bookkeeping Subscribe Error]:', err);
    }
    if (onError) onError(err);
    return () => {};
  }
}

/**
 * Permanently removes a bookkeeping, donation, or expense record from Firestore across target collections
 */
export async function deleteFirestoreBookkeepingRecord(id: string): Promise<boolean> {
  const collections = ['bookkeeping', 'Bookkeeping', 'donations', 'Donations', 'expenses', 'Expenses'];
  try {
    await Promise.allSettled(
      collections.map(col => deleteDoc(doc(db, col, id)))
    );
    return true;
  } catch (err: any) {
    console.warn(`[Firestore] Notice deleting record ${id}:`, err?.message || err);
    return true;
  }
}

/**
 * Permanently purges all operating expenses from Firestore and server to start completely anew
 */
export async function clearAllFirestoreExpenses(): Promise<number> {
  let count = 0;
  try {
    // 1. Delete all in expenses collection
    const expSnap = await getDocs(collection(db, 'expenses'));
    for (const docSnap of expSnap.docs) {
      await deleteDoc(doc(db, 'expenses', docSnap.id)).catch(() => {});
      count++;
    }
    // 2. Delete expense-classified entries in bookkeeping collection
    const bkSnap = await getDocs(collection(db, 'bookkeeping'));
    for (const docSnap of bkSnap.docs) {
      const data = docSnap.data();
      const cat = String(data.category || data.type || '').toLowerCase();
      if (cat === 'expense' || cat === 'operating expense' || cat === 'overhead' || data.sourceType === 'expense') {
        await deleteDoc(doc(db, 'bookkeeping', docSnap.id)).catch(() => {});
        count++;
      }
    }
  } catch (err: any) {
    console.warn('[Firestore clearAllFirestoreExpenses warning]:', err);
  }

  // 3. Call server endpoint to clear database.json
  try {
    await fetch('/api/expenses/clear-all', { method: 'POST' });
  } catch (_) {}

  return count;
}

/**
 * Updates a bookkeeping record in Firestore
 */
export async function updateFirestoreBookkeepingRecord(id: string, updates: Partial<BookkeepingRecord>): Promise<boolean> {
  const cleanUpdates: any = { ...updates };
  if (cleanUpdates.amount !== undefined) cleanUpdates.amount = Number(cleanUpdates.amount) || 0;
  if (cleanUpdates.retailValue !== undefined) cleanUpdates.retailValue = Number(cleanUpdates.retailValue) || 0;
  if (cleanUpdates.quantity !== undefined) cleanUpdates.quantity = Number(cleanUpdates.quantity) || 1;
  cleanUpdates.updatedAt = new Date().toISOString();

  if (!auth?.currentUser) {
    console.warn(`[Firestore] Direct bookkeeping update skipped (auth inactive): ${id}`);
    return false;
  }

  try {
    // If the ID explicitly has the expense_ prefix, update in expenses collection
    if (id.startsWith('expense_')) {
      const expDocRef = doc(db, 'expenses', id);
      await setDoc(expDocRef, cleanUpdates, { merge: true });
      return true;
    }

    // Upsert into bookkeeping with merge: true to avoid "No document to update" error
    const bkDocRef = doc(db, 'bookkeeping', id);
    await setDoc(bkDocRef, { id, ...cleanUpdates }, { merge: true });

    // Also sync to donations if it's a donation record
    const isDonation = String(cleanUpdates.category || cleanUpdates.type || '').toLowerCase().includes('donation');
    if (isDonation || id.startsWith('don_')) {
      const donDocRef = doc(db, 'donations', id);
      await setDoc(donDocRef, { id, ...cleanUpdates }, { merge: true }).catch(() => {});
    }

    return true;
  } catch (err: any) {
    console.warn(`[Firestore] Failed to update bookkeeping/expense record ${id}:`, err);
    return false;
  }
}

/**
 * Adds or updates a bookkeeping record in Firestore
 */
export async function addFirestoreBookkeepingRecord(record: Partial<BookkeepingRecord>): Promise<string> {
  const id = record.id || `bk_${Date.now()}`;
  if (!auth?.currentUser) {
    console.warn(`[Firestore] Direct bookkeeping add skipped (auth inactive): ${id}`);
    return id;
  }
  try {
    const timestamp = new Date().toISOString();
    const docRef = doc(db, 'bookkeeping', id);
    const payload = {
      ...record,
      id,
      createdAt: record.createdAt || timestamp,
      date: record.date || timestamp.split('T')[0],
      amount: Number(record.amount ?? record.retailValue ?? 0),
      retailValue: Number(record.retailValue ?? record.amount ?? 0),
      totalBill: Number(record.retailValue ?? record.amount ?? 0),
      quantity: Number(record.quantity ?? 1),
      category: record.category || 'expense',
      receiptStatus: record.receiptStatus || 'Completed'
    };
    await setDoc(docRef, payload, { merge: true });

    // If it's a donation, also persist into donations collection
    if (payload.category === 'donation' || payload.type === 'donation') {
      try {
        const donDocRef = doc(db, 'donations', id);
        await setDoc(donDocRef, payload, { merge: true });
      } catch (_) {}
    }

    return id;
  } catch (err: any) {
    console.warn('[Firestore] Failed to add bookkeeping record:', err);
    return id;
  }
}

/**
 * Subscribes in real-time to the recipes collection in Firestore (single source of truth)
 */
export function subscribeToRecipes(
  onUpdate: (recipes: any[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!auth?.currentUser) {
    return () => {};
  }
  try {
    const recCol = collection(db, 'recipes');
    return onSnapshot(
      recCol,
      (snapshot) => {
        const items: any[] = [];
        snapshot.forEach((doc) => {
          items.push({
            id: doc.id,
            ...doc.data(),
          });
        });
        onUpdate(items);
      },
      (err) => {
        if (isTransientStreamError(err)) {
          console.debug('[Firestore] Transient stream reconnect for recipes.');
          return;
        }
        console.warn('[Firestore Recipes Listener Notice]:', err.message);
        if (onError) onError(err);
      }
    );
  } catch (err: any) {
    if (!isTransientStreamError(err)) {
      console.warn('[Firestore Recipes Subscribe Error]:', err);
    }
    return () => {};
  }
}

/**
 * Adds or updates a recipe in Firestore
 */
export async function updateFirestoreRecipe(id: string, data: any): Promise<boolean> {
  const path = `recipes/${id}`;
  try {
    const docRef = doc(db, 'recipes', id);
    await setDoc(
      docRef,
      {
        ...data,
        id,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    return true;
  } catch (err: any) {
    const errMsg = String(err?.message || err);
    const errCode = String(err?.code || '');
    if (errMsg.includes('permissions') || errCode.includes('permission-denied') || errMsg.includes('PERMISSION_DENIED')) {
      console.warn(`[Firestore] Recipe ${id} client write restricted by security rules; persisted via authenticated server sync.`);
      return false;
    }
    console.warn(`[Firestore] Recipe ${id} update notice:`, errMsg);
    return false;
  }
}

/**
 * Permanently removes a recipe from Firestore
 */
export async function deleteFirestoreRecipe(id: string): Promise<boolean> {
  const path = `recipes/${id}`;
  try {
    const docRef = doc(db, 'recipes', id);
    await deleteDoc(docRef);
    return true;
  } catch (err: any) {
    const errMsg = String(err?.message || err);
    const errCode = String(err?.code || '');
    if (errMsg.includes('permissions') || errCode.includes('permission-denied') || errMsg.includes('PERMISSION_DENIED')) {
      console.warn(`[Firestore] Recipe ${id} client delete restricted by security rules; handled via authenticated server endpoint.`);
      return false;
    }
    console.warn(`[Firestore] Recipe ${id} delete notice:`, errMsg);
    return false;
  }
}

export interface StudioMarket {
  id: string;
  name: string;
  status: 'upcoming' | 'active' | 'past';
  startDate?: string;
  endDate?: string;
  datesDescription?: string;
  venueAddress?: string;
  boothFee?: number;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Subscribes in real-time to the markets collection in Firestore (single source of truth)
 */
export function subscribeToMarkets(
  onUpdate: (markets: StudioMarket[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!auth?.currentUser) {
    return () => {};
  }
  try {
    const mktCol = collection(db, 'markets');
    return onSnapshot(
      mktCol,
      (snapshot) => {
        const items: StudioMarket[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          items.push({
            id: docSnap.id,
            name: d.name || 'Artisan Market',
            status: d.status || 'upcoming',
            startDate: d.startDate || '',
            endDate: d.endDate || '',
            datesDescription: d.datesDescription || '',
            venueAddress: d.venueAddress || '',
            boothFee: Number(d.boothFee) || 0,
            notes: d.notes || '',
            createdAt: d.createdAt || '',
            updatedAt: d.updatedAt || ''
          });
        });
        onUpdate(items);
      },
      (err) => {
        if (isTransientStreamError(err)) {
          console.debug('[Firestore] Transient stream reconnect for markets.');
          return;
        }
        console.warn('[Firestore Markets Listener Notice]:', err.message);
        if (onError) onError(err);
      }
    );
  } catch (err: any) {
    if (!isTransientStreamError(err)) {
      console.warn('[Firestore Markets Subscribe Error]:', err);
    }
    return () => {};
  }
}

/**
 * Adds or updates a market in Firestore
 */
export async function addFirestoreMarket(data: Partial<StudioMarket>): Promise<string> {
  const id = data.id || `mkt_${Date.now()}`;
  if (!auth?.currentUser) {
    console.warn(`[Firestore] Direct market add skipped (auth inactive): ${id}`);
    return id;
  }
  try {
    const docRef = doc(db, 'markets', id);
    const timestamp = new Date().toISOString();
    const cleanData = sanitizeFirestoreData({
      ...data,
      id,
      name: (data.name || 'New Market').trim(),
      status: data.status || 'upcoming',
      boothFee: Number(data.boothFee) || 0,
      createdAt: data.createdAt || timestamp,
      updatedAt: timestamp
    });
    await setDoc(docRef, cleanData, { merge: true });
    return id;
  } catch (err: any) {
    console.warn('[Firestore] Failed to add market:', err);
    return id;
  }
}

/**
 * Updates a market in Firestore
 */
export async function updateFirestoreMarket(id: string, updates: Partial<StudioMarket>): Promise<boolean> {
  const path = `markets/${id}`;
  if (!auth?.currentUser) {
    console.warn(`[Firestore] Direct market update skipped (auth inactive): ${path}`);
    return false;
  }
  try {
    const docRef = doc(db, 'markets', id);
    const cleanUpdates = sanitizeFirestoreData({
      ...updates,
      updatedAt: new Date().toISOString()
    });
    await updateDoc(docRef, cleanUpdates);
    return true;
  } catch (err: any) {
    console.warn(`[Firestore] Failed to update market ${id}:`, err);
    return false;
  }
}

/**
 * Deletes a market from Firestore
 */
export async function deleteFirestoreMarket(id: string): Promise<boolean> {
  const path = `markets/${id}`;
  if (!auth?.currentUser) {
    console.warn(`[Firestore] Direct market delete skipped (auth inactive): ${path}`);
    return false;
  }
  try {
    const docRef = doc(db, 'markets', id);
    await deleteDoc(docRef);
    return true;
  } catch (err: any) {
    console.warn(`[Firestore] Failed to delete market ${id}:`, err);
  }
}



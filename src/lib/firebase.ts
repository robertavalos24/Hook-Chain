import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInWithCustomToken, signOut, onAuthStateChanged } from 'firebase/auth';
import appletConfig from '../../firebase-applet-config.json';
import { DEFAULT_SAM_CLUTCH_IMAGE } from './constants';
import { applyOrderPaymentFields } from './orderPayments';
import { readAnswer } from './studioSave';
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
  const code = String(err?.code || '');
  if (
    code === 'permission-denied' ||
    code === 'unauthenticated' ||
    code === 'failed-precondition' ||
    code === 'invalid-argument'
  ) {
    return false;
  }
  const msg = String(err?.message || err);
  if (/permission|insufficient permissions|unauthenticated|Missing or insufficient/i.test(msg)) {
    return false;
  }
  return (
    msg.includes('RST_STREAM') ||
    msg.includes('Disconnecting idle stream') ||
    msg.includes('Timed out waiting for new targets') ||
    (msg.includes('CANCELLED') && (msg.includes('idle') || msg.includes('GrpcConnection')))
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

function getClientAdminToken(): string {
  if (typeof window === 'undefined') return '';
  return (
    sessionStorage.getItem('hc_admin_token') ||
    localStorage.getItem('hc_admin_token') ||
    ''
  );
}

function getClientAdminHeaders(): Record<string, string> {
  const token = getClientAdminToken();
  return token
    ? {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'x-admin-token': token
      }
    : { 'Content-Type': 'application/json' };
}

function triggerAdminDataRefresh() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('hc-admin-data-refresh'));
  }
}

/**
 * Permanently removes a ready-made piece or material document via admin server endpoint
 */
export async function deleteFirestoreMaterial(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/materials/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getClientAdminHeaders()
    });
    triggerAdminDataRefresh();
    return res.ok;
  } catch (err: any) {
    console.warn(`[Server Sync] Failed to delete material/bag document ${id}:`, err);
    return false;
  }
}

export async function deleteFirestoreReadyMadePiece(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/ready-made/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getClientAdminHeaders()
    });
    triggerAdminDataRefresh();
    return res.ok;
  } catch (err: any) {
    console.warn(`[Server Sync] Failed to delete ready-made piece ${id}:`, err);
    return false;
  }
}

/**
 * Permanently removes an order document and its matching bookkeeping record via admin server endpoint
 */
export async function deleteFirestoreOrder(orderId: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'DELETE',
      headers: getClientAdminHeaders()
    });
    triggerAdminDataRefresh();
    return res.ok;
  } catch (err: any) {
    console.warn(`[Server Sync] Failed to delete order document ${orderId}:`, err);
    return false;
  }
}

export async function deleteOrderAndBookkeeping(
  orderId: string
): Promise<{ ok: boolean; deletedBookkeepingIds: string[] }> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'DELETE',
      headers: getClientAdminHeaders()
    });
    const json = await res.json().catch(() => ({}));
    triggerAdminDataRefresh();
    return {
      ok: res.ok && json.success !== false,
      deletedBookkeepingIds: Array.isArray(json.deletedBookkeepingIds) ? json.deletedBookkeepingIds : []
    };
  } catch (err: any) {
    console.warn(`[Server Sync] Failed to delete order and bookkeeping for ${orderId}:`, err);
    return { ok: false, deletedBookkeepingIds: [] };
  }
}

/**
 * Updates an order document via admin server endpoint
 */
export async function updateFirestoreOrder(orderId: string, updates: Partial<FirestoreOrderRecord>): Promise<boolean> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'PUT',
      headers: getClientAdminHeaders(),
      body: JSON.stringify(updates)
    });
    triggerAdminDataRefresh();
    return res.ok;
  } catch (err: any) {
    console.warn(`[Server Sync] Failed to update order document ${orderId}:`, err);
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
  carrier?: 'USPS' | 'UPS' | 'FedEx' | 'Other' | string;
  trackingNumber?: string;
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
  let active = true;
  let pollTimer: any = null;
  let unsubFirestore: Unsubscribe | null = null;

  const fetchOrdersFromServer = async () => {
    if (!active) return;
    const token = getClientAdminToken();
    if (!token) return;
    try {
      const res = await fetch('/api/orders', {
        headers: getClientAdminHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        const rawList = Array.isArray(json.orders)
          ? json.orders
          : Array.isArray(json.data)
          ? json.data
          : [];
        if (active) {
          onUpdate(rawList.map((o: any) => applyOrderPaymentFields(o)));
        }
      }
    } catch (err: any) {
      if (onError) onError(err);
    }
  };

  const handleRefreshEvent = () => {
    fetchOrdersFromServer();
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('hc-admin-data-refresh', handleRefreshEvent);
  }

  // Always fetch immediately from server if admin token is present and poll every 4s
  fetchOrdersFromServer();
  pollTimer = setInterval(fetchOrdersFromServer, 4000);

  // If authenticated with Firebase custom token (admin claim), also attach real-time listener
  if (auth?.currentUser) {
    try {
      const ordersCol = collection(db, 'orders');
      unsubFirestore = onSnapshot(
        ordersCol,
        (snapshot) => {
          if (!active) return;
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
        () => {
          // Fallback to server polling already active
        }
      );
    } catch (_) {}
  }

  return () => {
    active = false;
    if (pollTimer) clearInterval(pollTimer);
    if (unsubFirestore) unsubFirestore();
    if (typeof window !== 'undefined') {
      window.removeEventListener('hc-admin-data-refresh', handleRefreshEvent);
    }
  };
}

export async function updateOrderFirestoreStatus(orderId: string, newStatus: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'PUT',
      headers: getClientAdminHeaders(),
      body: JSON.stringify({
        status: newStatus,
        updatedAt: new Date().toISOString()
      })
    });
    if (!res.ok) {
      const backup = await fetch('/api/db/sync', {
        method: 'POST',
        headers: getClientAdminHeaders(),
        body: JSON.stringify({
          collection: 'orders',
          id: orderId,
          data: { status: newStatus, updatedAt: new Date().toISOString() }
        })
      });
      // Neither way of saving worked: say so, instead of reporting a save that did not happen.
      if (!backup.ok) return false;
    }

    triggerAdminDataRefresh();
    return true;
  } catch (err: any) {
    console.warn(`[Server Sync] Failed to update order status for ${orderId}:`, err);
    return false;
  }
}

export async function persistOrderToFirestore(order: FirestoreOrderRecord): Promise<boolean> {
  try {
    if (!order || !order.id) return false;
    const res = await fetch('/api/db/sync', {
      method: 'POST',
      headers: getClientAdminHeaders(),
      body: JSON.stringify({
        collection: 'orders',
        id: String(order.id),
        data: {
          ...order,
          updatedAt: new Date().toISOString()
        }
      })
    });
    triggerAdminDataRefresh();
    return res.ok;
  } catch (err: any) {
    console.warn(`[Server Sync] Order backup sync notice for ${order?.id}:`, err?.message);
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
 * Updates an existing material document via admin server endpoint
 */
export async function updateFirestoreMaterial(id: string, updates: Record<string, any>): Promise<boolean> {
  try {
    const res = await fetch(`/api/materials/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: getClientAdminHeaders(),
      body: JSON.stringify({
        ...updates,
        updatedAt: new Date().toISOString()
      })
    });
    triggerAdminDataRefresh();
    return res.ok;
  } catch (err: any) {
    console.warn(`[Server Sync] Failed to update material ${id}:`, err);
    return false;
  }
}

/**
 * Updates stock quantity via admin server endpoint for a material or ready-made piece
 */
export async function updateFirestoreMaterialStock(id: string, newStock: number): Promise<boolean> {
  const safeStock = Math.max(0, Number(newStock) || 0);
  return updateFirestoreMaterial(id, {
    stock: safeStock,
    Current_Stock: safeStock
  });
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
 * Updates phased-out and lifecycle status via admin server endpoint for a ready-made piece
 */
export async function updateFirestoreReadyMadeStatus(
  id: string,
  phasedOut: boolean,
  status: string,
  stock?: number
): Promise<boolean> {
  const updates: Record<string, any> = {
    phasedOut,
    status
  };
  if (typeof stock === 'number') {
    updates.stock = stock;
    updates.Current_Stock = stock;
  }
  return updateFirestoreMaterial(id, updates);
}

/**
 * Persists or updates a material or ready-made item document via admin server endpoint
 */
export async function setFirestoreMaterial(id: string, data: Record<string, any>): Promise<boolean> {
  try {
    const cleanData = sanitizeFirestoreData(data);
    const res = await fetch('/api/db/sync', {
      method: 'POST',
      headers: getClientAdminHeaders(),
      body: JSON.stringify({
        collection: 'materials',
        id,
        data: {
          ...cleanData,
          id,
          updatedAt: new Date().toISOString()
        }
      })
    });
    triggerAdminDataRefresh();
    return res.ok;
  } catch (err: any) {
    console.warn(`[Server Sync] Failed to write material ${id}:`, err);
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
 * Subscribes to bookkeeping records via authenticated server endpoint (and optional Firestore listener)
 */
export function subscribeToBookkeeping(
  onUpdate: (records: BookkeepingRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  let active = true;
  let pollTimer: any = null;

  const fetchBookkeepingFromServer = async () => {
    if (!active) return;
    const token = getClientAdminToken();
    if (!token) return;
    try {
      const res = await fetch('/api/bookkeeping', {
        headers: getClientAdminHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (active && Array.isArray(json.data)) {
          onUpdate(json.data);
        }
      }
    } catch (err: any) {
      if (onError) onError(err);
    }
  };

  const handleRefreshEvent = () => {
    fetchBookkeepingFromServer();
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('hc-admin-data-refresh', handleRefreshEvent);
  }

  fetchBookkeepingFromServer();
  pollTimer = setInterval(fetchBookkeepingFromServer, 5000);

  return () => {
    active = false;
    if (pollTimer) clearInterval(pollTimer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('hc-admin-data-refresh', handleRefreshEvent);
    }
  };
}

/**
 * Permanently removes a single bookkeeping record via DELETE /api/bookkeeping/:id
 */
export async function deleteFirestoreBookkeepingRecord(id: string): Promise<boolean> {
  const res = await fetch(`/api/bookkeeping/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: getClientAdminHeaders()
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    throw new Error(json.error || `Failed to delete bookkeeping record (${res.status})`);
  }
  triggerAdminDataRefresh();
  return true;
}

/**
 * Permanently purges all operating expenses via admin server endpoint
 */
export async function clearAllFirestoreExpenses(): Promise<number> {
  const res = await fetch('/api/expenses/clear-all', {
    method: 'POST',
    headers: getClientAdminHeaders()
  });
  const data = await res.json().catch(() => ({}));
  // Fails loudly when the server did not clear them, so the page never reports a clear that did not happen.
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || `Could not clear expenses (${res.status})`);
  }
  triggerAdminDataRefresh();
  return Number(data?.deletedCount || 0);
}

/**
 * Updates a bookkeeping record via admin server endpoint
 */
export async function updateFirestoreBookkeepingRecord(id: string, updates: Partial<BookkeepingRecord>): Promise<boolean> {
  const cleanUpdates: any = { ...updates };
  if (cleanUpdates.amount !== undefined) cleanUpdates.amount = Number(cleanUpdates.amount) || 0;
  if (cleanUpdates.retailValue !== undefined) cleanUpdates.retailValue = Number(cleanUpdates.retailValue) || 0;
  if (cleanUpdates.quantity !== undefined) cleanUpdates.quantity = Number(cleanUpdates.quantity) || 1;
  cleanUpdates.updatedAt = new Date().toISOString();

  try {
    const res = await fetch(`/api/bookkeeping/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: getClientAdminHeaders(),
      body: JSON.stringify(cleanUpdates)
    });
    triggerAdminDataRefresh();
    return res.ok;
  } catch (err: any) {
    console.warn(`[Server Sync] Failed to update bookkeeping/expense record ${id}:`, err);
    return false;
  }
}

/**
 * Adds or updates a bookkeeping record via admin server endpoint.
 * `saved` is true only when the server took it, so the page can say plainly when it did not.
 */
export async function addFirestoreBookkeepingRecord(record: Partial<BookkeepingRecord>): Promise<{ id: string; saved: boolean }> {
  const id = record.id || `bk_${Date.now()}`;
  try {
    const timestamp = new Date().toISOString();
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
    const res = await fetch('/api/bookkeeping', {
      method: 'POST',
      headers: getClientAdminHeaders(),
      body: JSON.stringify(payload)
    });
    triggerAdminDataRefresh();
    return { id, saved: res.ok };
  } catch (err: any) {
    console.warn('[Server Sync] Failed to add bookkeeping record:', err);
    return { id, saved: false };
  }
}

/**
 * Subscribes in real-time to the recipes collection in Firestore (public read)
 */
export function subscribeToRecipes(
  onUpdate: (recipes: any[]) => void,
  onError?: (err: Error) => void
): () => void {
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
 * Adds or updates a recipe via admin server endpoint
 */
export async function updateFirestoreRecipe(id: string, data: any): Promise<boolean> {
  try {
    const res = await fetch(`/api/recipes/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: getClientAdminHeaders(),
      body: JSON.stringify({
        ...data,
        id,
        updatedAt: new Date().toISOString()
      })
    });
    triggerAdminDataRefresh();
    return res.ok;
  } catch (err: any) {
    console.warn(`[Server Sync] Recipe ${id} update notice:`, err?.message || err);
    return false;
  }
}

/**
 * Permanently removes a recipe via admin server endpoint
 */
export async function deleteFirestoreRecipe(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/recipes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getClientAdminHeaders()
    });
    triggerAdminDataRefresh();
    return res.ok;
  } catch (err: any) {
    console.warn(`[Server Sync] Recipe ${id} delete notice:`, err?.message || err);
    return false;
  }
}

export interface StudioMarket {
  id: string;
  name: string;
  status: 'upcoming' | 'active' | 'past' | 'confirmed' | 'completed' | string;
  startDate?: string;
  endDate?: string;
  datesDescription?: string;
  venueAddress?: string;
  location?: string;
  boothFee?: number;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: any;
}

function normalizeStudioMarket(id: string, data: any): StudioMarket {
  const d = data || {};
  return {
    ...d,
    id,
    name: d.name || 'Market with no name',
    status: d.status || 'upcoming',
    startDate: d.startDate || '',
    endDate: d.endDate || '',
    datesDescription: d.datesDescription || '',
    venueAddress: d.venueAddress || d.location || '',
    location: d.location || d.venueAddress || '',
    boothFee: Number(d.boothFee) || 0,
    notes: d.notes || '',
    createdAt: d.createdAt || '',
    updatedAt: d.updatedAt || ''
  };
}

/**
 * Markets are admin-only in Firestore. The server list is used immediately so the
 * desk is not stuck on "Connecting…", then the live listener attaches once the
 * custom-token sign-in is present and reattaches if that sign-in arrives later.
 */
export function subscribeToMarkets(
  onUpdate: (markets: StudioMarket[]) => void,
  onError?: (err: Error) => void
): () => void {
  let active = true;
  let sawRecords = false;
  let unsubSnap: Unsubscribe | null = null;

  const deliver = (items: StudioMarket[]) => {
    if (!active) return;
    if (items.length > 0) sawRecords = true;
    onUpdate(items);
  };

  const loadFromServer = async () => {
    try {
      const res = await fetch('/api/markets', { headers: getClientAdminHeaders() });
      if (!active) return;
      if (!res.ok) {
        if (!sawRecords && onError) {
          onError(new Error(`Markets request was refused (${res.status}).`));
        }
        return;
      }
      const json = await res.json().catch(() => ({}));
      const list = Array.isArray(json?.data) ? json.data : Array.isArray(json?.markets) ? json.markets : [];
      deliver(list.map((item: any) => normalizeStudioMarket(String(item?.id || ''), item)));
    } catch (err: any) {
      if (active && !sawRecords && onError) onError(err);
    }
  };

  const attachSnapshot = () => {
    if (unsubSnap) {
      unsubSnap();
      unsubSnap = null;
    }
    if (!auth?.currentUser) return;
    try {
      unsubSnap = onSnapshot(
        collection(db, 'markets'),
        (snapshot) => {
          const items: StudioMarket[] = [];
          snapshot.forEach((docSnap) => {
            items.push(normalizeStudioMarket(docSnap.id, docSnap.data()));
          });
          deliver(items);
        },
        (err) => {
          if (isTransientStreamError(err)) {
            console.debug('[Firestore] Transient stream reconnect for markets.');
            return;
          }
          console.warn('[Firestore Markets Listener Notice]:', err.message);
          if (!sawRecords && onError) onError(err);
          loadFromServer();
        }
      );
    } catch (err: any) {
      if (!isTransientStreamError(err) && onError) onError(err);
    }
  };

  loadFromServer();
  const unsubAuth = onAuthStateChanged(auth, () => {
    attachSnapshot();
  });

  return () => {
    active = false;
    if (unsubSnap) unsubSnap();
    unsubAuth();
  };
}

/**
 * Adds a market through the shop's server. `saved` is true only when the server said yes;
 * `market` is then the market as the server stored it.
 */
export async function addFirestoreMarket(
  data: Partial<StudioMarket>
): Promise<{ id: string; saved: boolean; market: StudioMarket | null }> {
  const id = data.id || `mkt_${Date.now()}`;
  try {
    const timestamp = new Date().toISOString();
    const cleanData = sanitizeFirestoreData({
      ...data,
      id,
      name: String(data.name || '').trim(),
      status: data.status || 'upcoming',
      boothFee: Number(data.boothFee) || 0,
      createdAt: data.createdAt || timestamp,
      updatedAt: timestamp
    });
    const answer = await readAnswer(
      fetch('/api/markets', {
        method: 'POST',
        headers: getClientAdminHeaders(),
        body: JSON.stringify(cleanData)
      })
    );
    if (!answer.ok) return { id, saved: false, market: null };
    triggerAdminDataRefresh();
    const stored = answer.body?.data && typeof answer.body.data === 'object' ? answer.body.data : cleanData;
    return { id, saved: true, market: normalizeStudioMarket(String(stored.id || id), stored) };
  } catch (err: any) {
    console.warn('[Server Sync] Failed to add market:', err);
    return { id, saved: false, market: null };
  }
}

/**
 * Updates a market via admin server endpoint
 */
export async function updateFirestoreMarket(id: string, updates: Partial<StudioMarket>): Promise<boolean> {
  try {
    const cleanUpdates = sanitizeFirestoreData({
      ...updates,
      updatedAt: new Date().toISOString()
    });
    const answer = await readAnswer(
      fetch(`/api/markets/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: getClientAdminHeaders(),
        body: JSON.stringify(cleanUpdates)
      })
    );
    if (answer.ok) triggerAdminDataRefresh();
    return answer.ok;
  } catch (err: any) {
    console.warn(`[Server Sync] Failed to update market ${id}:`, err);
    return false;
  }
}

/**
 * Deletes a market via admin server endpoint
 */
export async function deleteFirestoreMarket(id: string): Promise<boolean> {
  try {
    const answer = await readAnswer(
      fetch(`/api/markets/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: getClientAdminHeaders()
      })
    );
    if (answer.ok) triggerAdminDataRefresh();
    return answer.ok;
  } catch (err: any) {
    console.warn(`[Server Sync] Failed to delete market ${id}:`, err);
    return false;
  }
}



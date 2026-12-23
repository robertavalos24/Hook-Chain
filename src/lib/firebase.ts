import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInWithCustomToken, signOut, onAuthStateChanged } from 'firebase/auth';
import appletConfig from '../../firebase-applet-config.json';
import { applyOrderPaymentFields } from './orderPayments';
import { sendSave } from './studioSave';
import { initializeFirestore, getFirestore, setLogLevel, collection, onSnapshot, Unsubscribe } from 'firebase/firestore';

export { collection, onSnapshot };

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

/** Sends a change to the studio's server. The orders and the books on the page then read themselves again. */
async function save(method: 'POST' | 'PUT' | 'DELETE', at: string, data?: unknown) {
  const reply = await sendSave(method, at, data);
  triggerAdminDataRefresh();
  return reply;
}

const one = (kind: string, id: string) => `/api/${kind}/${encodeURIComponent(id)}`;

/** Something new carries its id, so that it is still one thing when it is sent twice. */
export type New<T> = Partial<T> & { id: string };

// One way to save each thing. Each answers whether it was saved, and if not, why.
export const addFirestoreOrder = (order: any) => save('POST', '/api/orders', order);
export const updateFirestoreOrder = (id: string, changes: any) => save('PUT', one('orders', id), changes);
export const deleteFirestoreOrder = (id: string, putBagsBack: boolean) => save('DELETE', `${one('orders', id)}?restoreInventory=${putBagsBack}`);
const onePayment = (orderId: string, id: string) => `${one('orders', orderId)}/payments/${encodeURIComponent(id)}`;
export const addFirestorePayment = (orderId: string, payment: any) => save('POST', `${one('orders', orderId)}/payments`, payment);
export const updateFirestorePayment = (orderId: string, id: string, changes: any) => save('PUT', onePayment(orderId, id), changes);
export const deleteFirestorePayment = (orderId: string, id: string) => save('DELETE', onePayment(orderId, id));

// Bags and supplies are kept together
export const addFirestoreMaterial = (item: any) => save('POST', '/api/db/sync', { collection: 'materials', id: item.id, data: item });
export const updateFirestoreMaterial = (id: string, changes: any) => save('PUT', one('materials', id), changes);
export const deleteFirestoreMaterial = (id: string) => save('DELETE', one('materials', id));
export const donateFirestoreBag = (donation: any) => save('POST', '/api/donate-ready-made', donation);
export const undoFirestoreDonation = (bagId: string) => save('POST', `${one('ready-made', bagId)}/undo-donation`);

export const addFirestoreBookkeepingRecord = (entry: New<BookkeepingRecord>) => save('POST', '/api/bookkeeping', entry);
export const updateFirestoreBookkeepingRecord = (id: string, changes: Partial<BookkeepingRecord>) => save('PUT', one('bookkeeping', id), changes);
export const deleteFirestoreBookkeepingRecord = (id: string) => save('DELETE', one('bookkeeping', id));
export const clearAllFirestoreExpenses = () => save('POST', '/api/expenses/clear-all');

export const updateFirestoreRecipe = (id: string, changes: any) => save('PUT', one('recipes', id), changes);
export const deleteFirestoreRecipe = (id: string) => save('DELETE', one('recipes', id));

export const addFirestoreMarket = (market: New<StudioMarket>) => save('POST', '/api/markets', market);
export const updateFirestoreMarket = (id: string, changes: Partial<StudioMarket>) => save('PUT', one('markets', id), changes);
export const deleteFirestoreMarket = (id: string) => save('DELETE', one('markets', id));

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

export interface WaitlistRecord {
  id?: string;
  variationName: string;
  customerEmail: string;
  timestamp: string;
  stepId?: string;
  optionId?: string;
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

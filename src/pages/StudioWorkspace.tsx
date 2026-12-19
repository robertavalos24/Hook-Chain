import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingBag,
  Layers,
  Sparkles,
  Package,
  Camera,
  Users,
  CreditCard,
  Settings,
  LogOut,
  ArrowLeft,
  Lock,
  Unlock,
  AlertCircle,
  Plus,
  Trash2,
  Edit3,
  Search,
  CheckCircle2,
  Clock,
  Truck,
  ExternalLink,
  RefreshCw,
  Mail,
  ChevronRight,
  Filter,
  X,
  Gift,
  Receipt,
  Archive,
  RotateCcw,
  Minus,
  Compass,
  Store,
  DollarSign,
  Printer,
  Link2,
  Calculator,
  FileText,
  MoreHorizontal,
  Star,
  Menu
} from 'lucide-react';

import { OrderStatusDashboard, OrderItem } from '../OrderStatusDashboard';
import StudioTodayPanel from '../components/StudioTodayPanel';
import VisitorStatsCard from '../components/VisitorStatsCard';
import { FALLBACK_BAG_IMAGE } from '../constants/images';
import { isItemPublished, normalizePublishFields } from '../lib/publishedFilter';
import { RecipeBuilderMatrix, RecipeItem, MaterialItem } from '../RecipeBuilderMatrix';
import { ReadyMadeBuilderModal } from '../ReadyMadeBuilderModal';
import { ReadyMadeDonationModal } from '../ReadyMadeDonationModal';
import { EditMaterialModal } from '../components/EditMaterialModal';
import { EditReadyMadeBagModal } from '../components/EditReadyMadeBagModal';
import { MarketsRegisterManager } from '../MarketsRegisterManager';
import { StudioSettingsHub } from '../StudioSettingsHub';
import { ProductionKanbanBoard } from '../ProductionKanbanBoard';
import { BookkeepingLedger } from '../components/BookkeepingLedger';
import { StudioMarketsHub } from '../components/StudioMarketsHub';
import { 
  db,
  doc,
  deleteDoc,
  updateDoc,
  setDoc,
  collection,
  auth,
  signInWithCustomToken,
  signOut,
  onAuthStateChanged,
  subscribeToOrders, 
  subscribeToMaterials,
  subscribeToBookkeeping,
  subscribeToMarkets,
  StudioMarket,
  updateOrderFirestoreStatus, 
  persistOrderToFirestore,
  deleteFirestoreMaterial,
  updateFirestoreMaterialStock,
  updateFirestoreMaterial,
  setFirestoreMaterial,
  deleteFirestoreOrder,
  updateFirestoreOrder,
  deleteFirestoreBookkeepingRecord,
  updateFirestoreBookkeepingRecord,
  addFirestoreBookkeepingRecord,
  BookkeepingRecord,
  subscribeToRecipes,
  updateFirestoreRecipe,
  deleteFirestoreRecipe,
  isReadyMadeBag,
  updateFirestoreReadyMadeStatus
} from '../lib/firebase';
import { Kanban } from 'lucide-react';
import {
  normalizeOrderPayments,
  applyOrderPaymentFields,
  roundCurrency,
  OrderPaymentEntry,
  OrderPaymentStatus,
  SHIPPING_CARRIERS,
  normalizeShippingCarrier,
  isPickupOrder,
} from '../lib/orderPayments';
import {
  OrderPaymentSummary,
  OrderTrackingAndPickupControl,
  RecordPaymentModal,
  SendBalanceLinkModal,
  EditOrderModal,
  ResendConfirmationEmailModal,
  getAdminAuthHeaders,
} from '../components/OrderPaymentActions';
import { MoneyDashboard } from '../components/MoneyDashboard';
import { PrintableOrderInvoiceModal } from '../components/PrintableOrderInvoiceModal';
import { ShippingLabelModal } from '../components/ShippingLabelModal';
import OrderQuickActions from '../components/OrderQuickActions';
import StudioSearch from '../components/StudioSearch';
import QuickAddBagSheet from '../components/QuickAddBagSheet';
import SalesReport from '../components/SalesReport';
import CustomerList from '../components/CustomerList';
import { OrderActivityTimeline } from '../components/OrderActivityTimeline';
import { CustomPriceBuilder, QuotesManagerPanel } from '../components/CustomPriceBuilder';
import { StudioReviewsManager, StudioReviewItem } from '../components/StudioReviewsManager';
import { AdminErrorBoundary } from '../components/AdminErrorBoundary';

interface StudioWorkspaceProps {
  initialTab?: 'dashboard' | 'money' | 'orders' | 'quotes' | 'kanban' | 'materials' | 'recipes' | 'ready-made' | 'markets' | 'reviews' | 'customers' | 'pos' | 'bookkeeping' | 'settings';
}

export default function StudioWorkspace({ initialTab }: StudioWorkspaceProps = {}) {
  const navigate = useNavigate();

  // 1. Studio Authentication State (Backed by Server-Side Verified Token)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('hc_admin_auth') === 'true' && Boolean(sessionStorage.getItem('hc_admin_token'));
    }
    return false;
  });
  const [isFirebaseSignedIn, setIsFirebaseSignedIn] = useState<boolean>(() => Boolean(auth?.currentUser));
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  // Sync Firebase authentication state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setIsFirebaseSignedIn(Boolean(user));
    });
    return () => unsub();
  }, []);

  // Silently verify stored session token with the server on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const token = sessionStorage.getItem('hc_admin_token');
    if (!token) {
      setIsAuthenticated(false);
      setIsFirebaseSignedIn(false);
      sessionStorage.removeItem('hc_admin_auth');
      signOut(auth).catch(() => {});
      return;
    }

    fetch('/api/admin/verify-session', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(async (res) => {
        if (!res.ok) {
          setIsAuthenticated(false);
          setIsFirebaseSignedIn(false);
          sessionStorage.removeItem('hc_admin_auth');
          sessionStorage.removeItem('hc_admin_token');
          signOut(auth).catch(() => {});
        } else {
          setIsAuthenticated(true);
          try {
            const data = await res.json();
            if (data?.customToken) {
              await signInWithCustomToken(auth, data.customToken);
              setIsFirebaseSignedIn(true);
            } else if (auth?.currentUser) {
              setIsFirebaseSignedIn(true);
            } else {
              setIsFirebaseSignedIn(false);
            }
          } catch (tokenErr) {
            console.warn('Notice: Firebase sign-in from session check:', tokenErr);
          }
        }
      })
      .catch(() => {
        // If offline or network issue, maintain local state for graceful resiliency
      });
  }, []);

  // 2. Active Tab State (supports initialTab prop or URL search param ?tab=)
  const [activeTab, setActiveTab] = useState<'dashboard' | 'money' | 'orders' | 'quotes' | 'kanban' | 'materials' | 'recipes' | 'ready-made' | 'markets' | 'reviews' | 'customers' | 'pos' | 'bookkeeping' | 'settings'>(() => {
    if (initialTab) return initialTab;
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const tabParam = urlParams.get('tab') as any;
      if (['dashboard', 'money', 'orders', 'quotes', 'kanban', 'materials', 'recipes', 'ready-made', 'markets', 'reviews', 'customers', 'pos', 'bookkeeping', 'settings'].includes(tabParam)) {
        return tabParam;
      }
    }
    return 'dashboard';
  });

  // Bookkeeping fiscal records (Single source of truth: Firestore)
  const [bookkeepingRecords, setBookkeepingRecords] = useState<BookkeepingRecord[]>([]);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Strict SEO Privacy Guard: Ensure admin workspace is never indexed by search engines
  useEffect(() => {
    const robotsMeta = document.querySelector('meta[name="robots"]');
    const prevContent = robotsMeta ? robotsMeta.getAttribute('content') : null;

    if (robotsMeta) {
      robotsMeta.setAttribute('content', 'noindex, nofollow, noarchive');
    } else {
      const meta = document.createElement('meta');
      meta.name = 'robots';
      meta.content = 'noindex, nofollow, noarchive';
      document.head.appendChild(meta);
    }

    return () => {
      if (robotsMeta && prevContent) {
        robotsMeta.setAttribute('content', prevContent);
      }
    };
  }, []);

  // 3. Database State (Materials, Orders, Recipes, Settings) with Instant Cache Hydration
  const [isLoading, setIsLoading] = useState(true);
  const [materials, setMaterials] = useState<any[]>(() => {
    try {
      const cached = localStorage.getItem('hc_materials');
      return cached ? JSON.parse(cached) : [];
    } catch (_) {
      return [];
    }
  });
  const [orders, setOrders] = useState<any[]>([]);
  const [recipes, setRecipes] = useState<any[]>(() => {
    try {
      const cached = localStorage.getItem('hc_recipes');
      return cached ? JSON.parse(cached) : [];
    } catch (_) {
      return [];
    }
  });
  const [appSettings, setAppSettings] = useState<any>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Markets & Pop-up Registry State (Hydrated from cache/REST, subscribed when Firebase auth active)
  const [markets, setMarkets] = useState<StudioMarket[]>(() => {
    try {
      const cached = localStorage.getItem('hc_markets');
      return cached ? JSON.parse(cached) : [];
    } catch (_) {
      return [];
    }
  });

  // 4. Orders Filter State
  const [ordersFilter, setOrdersFilter] = useState<'all' | 'active' | 'owed' | 'completed' | 'delayed' | 'donations'>('all');
  const [ordersSearch, setOrdersSearch] = useState('');
  const [orderToDelete, setOrderToDelete] = useState<any | null>(null);
  const [isDeletingOrder, setIsDeletingOrder] = useState(false);
  const [restoreInventoryOnDelete, setRestoreInventoryOnDelete] = useState(true);

  // In-DOM Deletion & Undo Donation Modal States (Replaces iframe-blocked window.confirm)
  const [pieceToDelete, setPieceToDelete] = useState<{ id: string; name: string } | null>(null);
  const [isDeletingPiece, setIsDeletingPiece] = useState(false);
  const [bagToUndoDonation, setBagToUndoDonation] = useState<any | null>(null);
  const [isUndoingDonation, setIsUndoingDonation] = useState(false);
  const [materialToDelete, setMaterialToDelete] = useState<{ id: string; name: string } | null>(null);
  const [isDeletingMaterial, setIsDeletingMaterial] = useState(false);

  // Mobile Navigation Drawer State
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  // Orders Management Edit Modal State
  const [editingOrder, setEditingOrder] = useState<any | null>(null);
  const [isEditOrderModalOpen, setIsEditOrderModalOpen] = useState(false);
  const [isSavingOrderEdit, setIsSavingOrderEdit] = useState(false);
  const [editOrderForm, setEditOrderForm] = useState({
    status: 'Placed',
    deliveryMethod: 'shipping',
    shippingAddress: '',
    shippingFee: 0,
    carrier: 'USPS',
    trackingNumber: '',
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    notes: '',
    customPrice: 0,
    yarnColorName: '',
    recipeName: ''
  });

  // Manual Order Creation Modal State
  const [isManualOrderModalOpen, setIsManualOrderModalOpen] = useState(false);
  const [isCreatingManualOrder, setIsCreatingManualOrder] = useState(false);
  const [recordPaymentOrder, setRecordPaymentOrder] = useState<any | null>(null);
  const [balanceLinkOrder, setBalanceLinkOrder] = useState<any | null>(null);
  const [printInvoiceOrder, setPrintInvoiceOrder] = useState<any | null>(null);
  const [shippingLabelOrder, setShippingLabelOrder] = useState<any | null>(null);
  const [editOrderModalTarget, setEditOrderModalTarget] = useState<any | null>(null);
  const [resendConfirmationOrder, setResendConfirmationOrder] = useState<any | null>(null);
  const [studioReviews, setStudioReviews] = useState<StudioReviewItem[]>([]);
  const [manualOrderForm, setManualOrderForm] = useState<{
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    deliveryMethod: string;
    shippingAddress: string;
    recipeName: string;
    variationName: string;
    yarnMaterialId: string;
    yarnColorName: string;
    hardwareMaterialId: string;
    hardwareColor: string;
    customPrice: number;
    depositAmount: string | number;
    status: string;
    notes: string;
  }>({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    deliveryMethod: 'pickup',
    shippingAddress: '',
    recipeName: 'Chelsea',
    variationName: 'Regular',
    yarnMaterialId: '',
    yarnColorName: '',
    hardwareMaterialId: 'none',
    hardwareColor: 'None',
    customPrice: 80,
    depositAmount: '',
    status: 'Placed',
    notes: ''
  });

  // Ready-Made Builder Modal & Donation Modal Toggles
  const [isReadyMadeModalOpen, setIsReadyMadeModalOpen] = useState(false);
  const [isDonateModalOpen, setIsDonateModalOpen] = useState(false);
  const [donateBag, setDonateBag] = useState<any | null>(null);
  const [readyMadeFilter, setReadyMadeFilter] = useState<'all' | 'active' | 'donated' | 'phased-out'>('all');

  // Materials Filter & Search
  const [materialCategoryFilter, setMaterialCategoryFilter] = useState('All');
  const [materialSearchQuery, setMaterialSearchQuery] = useState('');

  // Add Material Modal State
  const [isAddMaterialModalOpen, setIsAddMaterialModalOpen] = useState(false);
  const [isEditMaterialModalOpen, setIsEditMaterialModalOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<any | null>(null);

  // Edit Ready-Made Bag Modal State
  const [isEditReadyMadeModalOpen, setIsEditReadyMadeModalOpen] = useState(false);
  const [editingReadyMadeBag, setEditingReadyMadeBag] = useState<any | null>(null);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);

  const [newMaterial, setNewMaterial] = useState({
    name: '',
    category: 'Yarn',
    yarnType: 'T-Shirt Yarn',
    unit: 'skein',
    stock: 1,
    unitCost: 7.00,
    retailSurcharge: 0,
    brand: '',
    link: '',
    color: '',
    hex: '#7A5D33',
    lowStockThreshold: 3
  });

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  // Fetch Full Atelier State from Server with Graceful Retry & Cache Hydration
  const fetchStudioState = useCallback(async () => {
    setIsLoading(true);
    let attempts = 0;
    const maxAttempts = 2;

    while (attempts < maxAttempts) {
      attempts++;
      try {
        const token = sessionStorage.getItem('hc_admin_token');
        const res = await fetch('/api/db/state', {
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
        if (res.status === 401) {
          setIsAuthenticated(false);
          setIsFirebaseSignedIn(false);
          signOut(auth).catch(() => {});
          sessionStorage.removeItem('hc_admin_auth');
          sessionStorage.removeItem('hc_admin_token');
          setPinError('Admin session expired. Please enter your Studio PIN.');
          setIsLoading(false);
          return;
        }
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            const rawMats = Array.isArray(json.data.materials) ? json.data.materials : [];
            const rawRecs = Array.isArray(json.data.recipes) ? json.data.recipes : [];

            setMaterials(rawMats);
            setRecipes(rawRecs);

            try {
              localStorage.setItem('hc_materials', JSON.stringify(rawMats));
              localStorage.setItem('hc_recipes', JSON.stringify(rawRecs));
            } catch (_) {}

            const incomingOrders = Array.isArray(json.data.orders) ? json.data.orders : [];
            setOrders((prevOrders) => {
              // Non-destructive merge preserving any existing local/completed orders while trusting incoming Firestore payment fields
              const orderMap = new Map<string, any>();
              prevOrders.forEach((o) => {
                if (o && (o.id || o.orderId)) orderMap.set(String(o.id || o.orderId), o);
              });
              incomingOrders.forEach((io: any) => {
                if (io && (io.id || io.orderId)) {
                  const key = String(io.id || io.orderId);
                  const existing = orderMap.get(key);
                  orderMap.set(
                    key,
                    applyOrderPaymentFields(existing ? { ...existing, ...io } : io)
                  );
                }
              });
              return Array.from(orderMap.values());
            });

            if (Array.isArray(json.data.bookkeeping)) {
              setBookkeepingRecords(json.data.bookkeeping);
            }

            if (Array.isArray(json.data.markets)) {
              setMarkets(json.data.markets);
              try {
                localStorage.setItem('hc_markets', JSON.stringify(json.data.markets));
              } catch (_) {}
            }

            if (Array.isArray(json.data.reviews)) {
              setStudioReviews(json.data.reviews);
            }

            setAppSettings(json.data.appSettings || {});
            setIsLoading(false);
            return;
          }
        }
      } catch (err) {
        if (attempts < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          continue;
        }
        console.warn('Notice: Active studio session continuing with local atelier cache:', err);
      }
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      fetchStudioState();

      // Real-time Firestore listener on the orders collection (100% single source of truth)
      const unsubscribeOrders = subscribeToOrders(
        (firestoreOrders) => {
          if (Array.isArray(firestoreOrders)) {
            setOrders(firestoreOrders.map((o) => applyOrderPaymentFields(o)));
          }
        },
        (err) => {
          console.warn('Real-time orders listener notice:', err);
        }
      );

      // Only start additional listeners if Firebase sign-in succeeded
      if (!isFirebaseSignedIn) {
        return () => {
          unsubscribeOrders();
        };
      }

      // Real-time Firestore listener on the materials collection (100% single source of truth)
      const unsubscribeMaterials = subscribeToMaterials(
        (firestoreMaterials) => {
          if (Array.isArray(firestoreMaterials) && firestoreMaterials.length > 0) {
            setMaterials(firestoreMaterials);
          }
        },
        (err) => {
          console.warn('Real-time materials listener notice:', err);
        }
      );

      // Real-time Firestore listener on the bookkeeping collection (100% single source of truth)
      const unsubscribeBookkeeping = subscribeToBookkeeping(
        (records) => {
          if (Array.isArray(records)) {
            setBookkeepingRecords(records);
          }
        },
        (err) => {
          console.warn('Real-time bookkeeping listener notice:', err);
        }
      );

      // Real-time Firestore listener on the recipes collection (single source of truth)
      const unsubscribeRecipes = subscribeToRecipes(
        (firestoreRecipes) => {
          if (Array.isArray(firestoreRecipes) && firestoreRecipes.length > 0) {
            setRecipes(firestoreRecipes);
          }
        },
        (err) => {
          console.warn('Real-time recipes listener notice:', err);
        }
      );

      // Real-time Firestore listener on the markets collection (single source of truth)
      const unsubscribeMarkets = subscribeToMarkets(
        (items) => setMarkets(items),
        (err) => {
          console.warn('Real-time markets listener notice:', err);
        }
      );

      return () => {
        unsubscribeOrders();
        unsubscribeMaterials();
        unsubscribeBookkeeping();
        unsubscribeRecipes();
        unsubscribeMarkets();
      };
    }
  }, [isAuthenticated, isFirebaseSignedIn, fetchStudioState]);

  // Handle PIN Submission with Server Authentication & Brute-Force Shield
  const handlePinSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!pinInput.trim() || isAuthenticating) return;

    setIsAuthenticating(true);
    setPinError(null);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput.trim() })
      });

      const data = await res.json();

      if (res.status === 429) {
        setPinError(data.error || 'Too many attempts. Studio locked for 15 minutes.');
        return;
      }

      if (!res.ok || !data.success) {
        setPinError(data.error || 'Incorrect Studio PIN. Please try again.');
        return;
      }

      // Success: Save the PIN session, then sign into Firebase before the desk
      // starts its Firestore listeners. Listeners key off isFirebaseSignedIn.
      sessionStorage.setItem('hc_admin_auth', 'true');
      if (data.token) {
        sessionStorage.setItem('hc_admin_token', data.token);
      }
      setPinError(null);
      setPinInput('');

      if (data.customToken) {
        try {
          await signInWithCustomToken(auth, data.customToken);
          setIsFirebaseSignedIn(true);
          console.log('[Admin Portal] Signed in to Firebase with custom token.');
        } catch (authErr: any) {
          console.warn('[Admin Portal] Firebase sign-in with custom token failed:', authErr?.message || authErr);
          setIsFirebaseSignedIn(false);
        }
      } else {
        setIsFirebaseSignedIn(Boolean(auth?.currentUser));
      }
      setIsAuthenticated(true);
    } catch (err: any) {
      console.error('Login error:', err);
      setPinError('Connection error. Please try again.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleLogout = async () => {
    try {
      const token = sessionStorage.getItem('hc_admin_token');
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
    } catch (_) {}
    try {
      await signOut(auth);
    } catch (_) {}
    setIsFirebaseSignedIn(false);
    setIsAuthenticated(false);
    sessionStorage.removeItem('hc_admin_auth');
    sessionStorage.removeItem('hc_admin_token');
    navigate('/home');
  };

  // Synchronize a specific collection update to the server (with admin auth token)
  const syncServerEntity = async (collection: string, id: string, data: any, action?: 'delete') => {
    try {
      const token = sessionStorage.getItem('hc_admin_token');
      const res = await fetch('/api/db/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ collection, id, data, action })
      });
      if (!res.ok) throw new Error('Sync failed');
      return true;
    } catch (err) {
      console.error(`Sync error on ${collection}:`, err);
      showToast('Network notice: Local update applied, server sync pending.');
      return false;
    }
  };

  // Orders Management Helpers
  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    // 1. Optimistic local state update
    setOrders(prev => prev.map(o => (o.id === orderId || o.orderId === orderId ? { ...o, status: newStatus } : o)));

    // 2. Server-side atomic update FIRST so activityLog records oldStatus -> newStatus in Firestore
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        method: 'PUT',
        headers: getAdminAuthHeaders(),
        body: JSON.stringify({ status: newStatus })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.order) {
        const savedOrder = applyOrderPaymentFields(data.order);
        setOrders(prev =>
          prev.map(o =>
            o.id === orderId || o.orderId === orderId
              ? applyOrderPaymentFields({ ...o, ...savedOrder })
              : o
          )
        );
        setEditingOrder((prev: any) =>
          prev && (String(prev.id || prev.orderId) === String(orderId))
            ? applyOrderPaymentFields({ ...prev, ...savedOrder })
            : prev
        );
        showToast(`Order status updated to "${newStatus}"`);
        return;
      }
    } catch (err) {
      console.warn('Server PUT /api/orders/:id notice, falling back to direct sync:', err);
    }

    // 3. Fallback direct Firestore + sync
    await updateOrderFirestoreStatus(orderId, newStatus);
    const target = orders.find(o => o.id === orderId || o.orderId === orderId);
    if (target) {
      await syncServerEntity('orders', orderId, { ...target, status: newStatus });
    }
    showToast(`Order status updated to "${newStatus}"`);
  };

  // Save a new ready-made bag (full builder and quick add share this)
  const saveNewReadyMadeBag = async (bag: any) => {
    const id = `ready_made_${Date.now()}`;
    const newBagItem = {
      ...bag,
      id,
      category: 'Ready-Made Items',
      retailType: 'ready-made',
      productType: 'Ready-Made Item',
      isReadyMade: true,
      type: 'ready-made',
      unit: 'bags',
      stock: Number(bag.stockQty || bag.stock) || 1,
      Current_Stock: Number(bag.stockQty || bag.stock) || 1,
      retailPrice: Number(bag.salePrice || bag.retailPrice) || 0,
      price: Number(bag.salePrice || bag.retailPrice) || 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const updated = [newBagItem, ...materials];
    setMaterials(updated);
    setIsReadyMadeModalOpen(false);
    setIsQuickAddOpen(false);
    try {
      await setFirestoreMaterial(id, newBagItem);
      await syncServerEntity('materials', id, newBagItem);
      showToast(`Ready-made piece "${newBagItem.name}" saved to Firestore.`);
    } catch (err: any) {
      console.error('Error saving ready-made bag to Firestore:', err);
      await syncServerEntity('materials', id, newBagItem);
      showToast(`Piece "${newBagItem.name}" saved locally with backup.`);
    }
  };

  // Move Completed Order to Bookkeeping
  const handleMoveOrderToBookkeeping = async (orderId: string) => {
    try {
      await updateFirestoreOrder(orderId, {
        archivedToBookkeeping: true,
        status: 'Paid & Complete'
      });
      setOrders(prev => prev.map(o => (o.id === orderId || o.orderId === orderId) ? { ...o, archivedToBookkeeping: true, status: 'Paid & Complete' } : o));
      showToast(`📁 Order #${orderId.slice(-6)} finalized and moved to Bookkeeping.`);
    } catch (err: any) {
      console.error('Error archiving order to bookkeeping:', err);
      showToast(`❌ Failed to finalize order: ${err.message}`);
    }
  };

  // Move Order back to active Orders queue from Bookkeeping
  const handleReopenOrder = async (orderId: string) => {
    try {
      await updateFirestoreOrder(orderId, {
        archivedToBookkeeping: false,
        status: 'Crocheting'
      });
      setOrders(prev => prev.map(o => (o.id === orderId || o.orderId === orderId) ? { ...o, archivedToBookkeeping: false, status: 'Crocheting' } : o));
      showToast(`🔄 Order #${orderId.slice(-6)} returned to active Orders queue.`);
      setActiveTab('orders');
    } catch (err: any) {
      console.error('Error reopening order:', err);
      showToast(`❌ Failed to move order back to queue: ${err.message}`);
    }
  };

  // Open Delete Confirmation Modal for Order
  const handleDeleteOrder = (orderId: string, customerName?: string) => {
    const found = orders.find(o => String(o.id) === String(orderId) || String(o.orderId) === String(orderId));
    if (found) {
      setOrderToDelete(found);
    } else {
      setOrderToDelete({ id: orderId, orderId, customerName: customerName || 'Patron' });
    }
  };

  // Confirmed Permanent Order Deletion (Firestore + Server + Matching Bookkeeping Entry — Never refunds Square or sends email)
  const handleConfirmDeleteOrder = async () => {
    if (!orderToDelete) return;
    const orderId = String(orderToDelete.id || orderToDelete.orderId);
    const linkedBkId = orderToDelete.bookkeepingId ? String(orderToDelete.bookkeepingId) : '';
    setIsDeletingOrder(true);
    try {
      // 1. Authenticated server DELETE /api/orders/:id (removes order + matching bookkeeping/tax entries via Admin SDK)
      await fetch(`/api/orders/${encodeURIComponent(orderId)}?restoreInventory=${restoreInventoryOnDelete ? 'true' : 'false'}`, {
        method: 'DELETE',
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ restoreInventory: restoreInventoryOnDelete })
      }).catch((sErr) => {
        console.warn('Server delete call notice:', sErr);
      });

      // 2. Direct deleteDoc against Firestore order & matching bookkeeping collections
      const candidateBkIds = Array.from(
        new Set(
          [
            orderId,
            linkedBkId,
            `order_sale_${orderId}`,
            `order_cogs_${orderId}`,
            `cogs_${orderId}`,
            ...bookkeepingRecords
              .filter(
                (r: any) =>
                  String(r.id) === orderId ||
                  String(r.orderId || '') === orderId ||
                  (linkedBkId && String(r.id) === linkedBkId) ||
                  String(r.description || '').includes(`Order #${orderId}`) ||
                  String(r.notes || '').includes(`Order #${orderId}`)
              )
              .map((r) => String(r.id)),
          ].filter(Boolean)
        )
      );

      await Promise.allSettled([
        deleteDoc(doc(db, 'orders', orderId)),
        ...candidateBkIds.flatMap((bkId) => [
          deleteDoc(doc(db, 'bookkeeping', bkId)),
          deleteDoc(doc(db, 'Bookkeeping', bkId)),
          deleteDoc(doc(db, 'donations', bkId)),
          deleteDoc(doc(db, 'Donations', bkId)),
          deleteDoc(doc(db, 'expenses', bkId)),
          deleteDoc(doc(db, 'Expenses', bkId)),
        ]),
      ]);

      // 3. Record deleted bookkeeping IDs locally so derived rows in BookkeepingLedger are suppressed immediately
      try {
        const rawDeleted = localStorage.getItem('hc_deleted_bookkeeping_ids');
        const existingSet = new Set<string>(rawDeleted ? JSON.parse(rawDeleted) : []);
        candidateBkIds.forEach((id) => existingSet.add(id));
        localStorage.setItem('hc_deleted_bookkeeping_ids', JSON.stringify(Array.from(existingSet)));
      } catch (_) {}

      // 4. Restore inventory if selected and associated item exists
      if (restoreInventoryOnDelete && (orderToDelete.bagId || orderToDelete.materialId)) {
        const targetMaterialId = orderToDelete.bagId || orderToDelete.materialId;
        setMaterials(prev => prev.map(m => {
          if (m.id === targetMaterialId || String(m.id) === String(targetMaterialId)) {
            const newStock = Math.max(1, (Number(m.inStock) || 0) + 1);
            return { ...m, inStock: newStock, status: 'In Stock' };
          }
          return m;
        }));
      }

      // 5. Update client state immediately (both orders and bookkeepingRecords)
      setOrders(prev => prev.filter(o => String(o.id) !== orderId && String(o.orderId) !== orderId));
      setBookkeepingRecords(prev =>
        prev.filter(
          (r: any) =>
            !candidateBkIds.includes(String(r.id)) &&
            String(r.orderId || '') !== orderId
        )
      );
      showToast(`Order #${orderId} and its bookkeeping entry permanently deleted.`);
      setOrderToDelete(null);
    } catch (err: any) {
      console.error('Error deleting order:', err);
      showToast(`Failed to delete order #${orderId}: ${err?.message || 'Error'}`);
    } finally {
      setIsDeletingOrder(false);
    }
  };

  // Orders Management Edit Modal Handlers
  const handleOpenEditOrderModal = (order: any) => {
    const normalized = applyOrderPaymentFields(order);
    setEditingOrder(normalized);
    setEditOrderForm({
      status: normalized.status || 'Placed',
      deliveryMethod: normalized.deliveryMethod || 'shipping',
      shippingAddress: normalized.shippingAddress || '',
      shippingFee: Number(normalized.shippingFee || 0),
      carrier: normalizeShippingCarrier(normalized.carrier) || 'USPS',
      trackingNumber: normalized.trackingNumber || '',
      customerName: normalized.customerName || '',
      customerEmail: normalized.customerEmail || normalized.customerContact || '',
      customerPhone: normalized.customerPhone || '',
      notes: normalized.notes || '',
      customPrice: normalized.total,
      yarnColorName: normalized.yarnColorName || '',
      recipeName: normalized.recipeName || normalized.model || ''
    });
    setIsEditOrderModalOpen(true);
  };

  const handleSaveOrderEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    const orderId = String(editingOrder.id || editingOrder.orderId);
    setIsSavingOrderEdit(true);

    try {
      const latestOrder =
        orders.find((o) => String(o.id || o.orderId) === orderId) || editingOrder;
      const newTotal = roundCurrency(Number(editOrderForm.customPrice) || 0);
      const currentNorm = normalizeOrderPayments({ ...latestOrder, total: newTotal });
      const newBalanceDue = Math.max(0, roundCurrency(newTotal - currentNorm.amountPaid));
      const newPaymentStatus: OrderPaymentStatus =
        newTotal > 0 && newBalanceDue <= 0.009 && currentNorm.amountPaid > 0
          ? 'paid_in_full'
          : currentNorm.amountPaid > 0
          ? 'deposit_paid'
          : 'unpaid';

      const isPickup = isPickupOrder({ deliveryMethod: editOrderForm.deliveryMethod });
      const trimmedTracking = isPickup ? '' : editOrderForm.trackingNumber.trim();
      const normalizedCarrier = isPickup
        ? ''
        : normalizeShippingCarrier(editOrderForm.carrier) || (trimmedTracking ? 'USPS' : '');
      const effectiveStatus =
        !isPickup && trimmedTracking && editOrderForm.status !== 'Shipped'
          ? 'Shipped'
          : editOrderForm.status;

      const updates = applyOrderPaymentFields({
        ...latestOrder,
        status: effectiveStatus,
        deliveryMethod: editOrderForm.deliveryMethod,
        shippingAddress: editOrderForm.shippingAddress.trim(),
        shippingFee: Number(editOrderForm.shippingFee) || 0,
        carrier: normalizedCarrier,
        trackingNumber: trimmedTracking,
        customerName: editOrderForm.customerName.trim(),
        customerEmail: editOrderForm.customerEmail.trim(),
        customerContact: editOrderForm.customerEmail.trim(),
        customerPhone: editOrderForm.customerPhone.trim(),
        notes: editOrderForm.notes.trim(),
        total: newTotal,
        customPrice: newTotal,
        totalAmount: newTotal,
        totalPrice: newTotal,
        payments: currentNorm.payments,
        amountPaid: currentNorm.amountPaid,
        balanceDue: newBalanceDue,
        remainingBalance: newBalanceDue,
        paymentStatus: newPaymentStatus,
        yarnColorName: editOrderForm.yarnColorName.trim(),
        recipeName: editOrderForm.recipeName.trim(),
        updatedAt: new Date().toISOString()
      });

      // 1. Server atomic update FIRST so server compares previous Firestore state and appends activityLog entry
      let savedOrder = updates;
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
          method: 'PUT',
          headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            ...updates,
            saveTracking: Boolean(!isPickup && trimmedTracking),
          })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.order) {
          savedOrder = applyOrderPaymentFields(data.order);
        } else {
          const orderDocRef = doc(db, 'orders', orderId);
          await updateDoc(orderDocRef, updates);
          await syncServerEntity('orders', orderId, updates);
        }
      } catch (_) {
        const orderDocRef = doc(db, 'orders', orderId);
        await updateDoc(orderDocRef, updates);
        await syncServerEntity('orders', orderId, updates);
      }

      // 2. Update client state immediately
      setOrders(prev => prev.map(o => (o.id === orderId || o.orderId === orderId) ? savedOrder : o));
      setEditingOrder(savedOrder);

      showToast(`Order #${orderId} successfully updated in Firestore.`);
      setIsEditOrderModalOpen(false);
      setEditingOrder(null);
    } catch (err: any) {
      console.error('Error updating order in Firestore:', err);
      showToast(`Failed to update order: ${err?.message || 'Error'}`);
    } finally {
      setIsSavingOrderEdit(false);
    }
  };

  // Real Studio Materials Mapped for Manual Orders (Strictly From Studio Catalog, Zero Injected Data)
  const yarnMaterials = useMemo(() => {
    return materials
      .filter((m) => {
        if (!m) return false;
        const cat = (m.category || '').toLowerCase();
        const unit = (m.unit || '').toLowerCase();
        return cat.includes('yarn') || unit.includes('skein');
      })
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [materials]);

  const hardwareMaterials = useMemo(() => {
    return materials
      .filter((m) => {
        if (!m) return false;
        const cat = (m.category || '').toLowerCase();
        return (
          cat.includes('hardware') ||
          cat.includes('strap') ||
          cat.includes('chain') ||
          cat.includes('base') ||
          cat.includes('frame') ||
          cat.includes('ring') ||
          cat.includes('notion')
        );
      })
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [materials]);

  const currentRecipeVariants = useMemo(() => {
    const match = recipes.find(
      (r) => (r.name || '').toLowerCase() === (manualOrderForm.recipeName || '').toLowerCase()
    );
    if (!match) return ['Regular'];
    const fromVariants = Array.isArray(match.yarnVariants)
      ? match.yarnVariants.map((v: any) => v.name).filter(Boolean)
      : [];
    const fromPhotos = match.variationPhotos && typeof match.variationPhotos === 'object'
      ? Object.keys(match.variationPhotos).filter(k => k && typeof k === 'string' && !k.includes('logo.svg'))
      : [];
    const combined = Array.from(new Set([...fromVariants, ...fromPhotos]));
    return combined.length > 0 ? combined : ['Regular'];
  }, [recipes, manualOrderForm.recipeName]);

  const handleOpenManualOrderModal = () => {
    const defaultRecipe = recipes.find(r => r.isProductionReady) || recipes[0];
    const defaultRecipeName = (defaultRecipe?.name || 'Chelsea').replace(/^The\s+/i, '');
    const defaultVariant = defaultRecipe?.yarnVariants?.[0]?.name || (defaultRecipe?.variationPhotos ? Object.keys(defaultRecipe.variationPhotos)[0] : 'Regular') || 'Regular';
    const defaultPrice = defaultRecipe?.retailPrice || defaultRecipe?.yarnVariants?.[0]?.retailPrice || 80;

    const firstYarnMat = yarnMaterials.length > 0 ? yarnMaterials[0] : null;
    const firstYarnId = firstYarnMat ? String(firstYarnMat.id) : '';
    const firstYarnName = firstYarnMat ? (firstYarnMat.color || firstYarnMat.name) : '';
    const firstHw = 'None';

    setManualOrderForm({
      customerName: '',
      customerEmail: '',
      customerPhone: '',
      deliveryMethod: 'pickup',
      shippingAddress: '',
      recipeName: defaultRecipeName,
      variationName: defaultVariant,
      yarnMaterialId: firstYarnId,
      yarnColorName: firstYarnName,
      hardwareMaterialId: 'none',
      hardwareColor: firstHw,
      customPrice: defaultPrice,
      depositAmount: '',
      status: 'Placed',
      notes: ''
    });
    setIsManualOrderModalOpen(true);
  };

  const handleCreateManualOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualOrderForm.customerName.trim()) {
      showToast('⚠️ Please provide a customer name.');
      return;
    }

    setIsCreatingManualOrder(true);
    const orderTimestamp = new Date().toISOString();
    const generatedId = `hc_man_${Date.now()}`;

    // Match exact yarn and hardware materials from live materials list
    const matchedYarn = yarnMaterials.find(y => String(y.id) === String(manualOrderForm.yarnMaterialId)) ||
                        yarnMaterials.find(y => (y.name || '').toLowerCase() === (manualOrderForm.yarnColorName || '').toLowerCase());
    const matchedHw = hardwareMaterials.find(h => String(h.id) === String(manualOrderForm.hardwareMaterialId)) ||
                      hardwareMaterials.find(h => (h.name || '').toLowerCase() === (manualOrderForm.hardwareColor || '').toLowerCase());

    const actualMaterials: any[] = [];
    if (matchedYarn) {
      actualMaterials.push({
        materialId: matchedYarn.id,
        name: matchedYarn.name,
        category: matchedYarn.category || 'Yarn',
        color: matchedYarn.color || matchedYarn.name,
        quantity: 2,
        unit: matchedYarn.unit || 'skeins'
      });
    }
    if (matchedHw && matchedHw.id !== 'none') {
      actualMaterials.push({
        materialId: matchedHw.id,
        name: matchedHw.name,
        category: matchedHw.category || 'Hardware',
        quantity: 1,
        unit: matchedHw.unit || 'piece'
      });
    }

    const resolvedYarnColor = matchedYarn
      ? (matchedYarn.color || matchedYarn.name)
      : manualOrderForm.yarnColorName.trim();
    const resolvedHardware = matchedHw
      ? matchedHw.name
      : manualOrderForm.hardwareColor;

    // A blank "Deposit Paid ($)" strictly means $0 paid (never fills in the full price)
    const totalOrderPrice = roundCurrency(Number(manualOrderForm.customPrice) || 0);
    const rawDepositStr = String(manualOrderForm.depositAmount ?? '').trim();
    const depositPaidAmount =
      rawDepositStr === '' ? 0 : Math.max(0, roundCurrency(Number(rawDepositStr) || 0));

    const initialPayments: OrderPaymentEntry[] =
      depositPaidAmount > 0
        ? [
            {
              id: `pay_${Date.now()}`,
              amount: depositPaidAmount,
              date: orderTimestamp,
              method: 'cash',
              squarePaymentId: null,
              type: depositPaidAmount >= totalOrderPrice && totalOrderPrice > 0 ? 'other' : 'deposit',
              note: 'Initial payment recorded on manual order creation',
            },
          ]
        : [];

    const amountPaid = roundCurrency(
      initialPayments.reduce((sum, p) => sum + p.amount, 0)
    );
    const balanceDue = Math.max(0, roundCurrency(totalOrderPrice - amountPaid));
    const paymentStatus: OrderPaymentStatus =
      totalOrderPrice > 0 && balanceDue <= 0.009 && amountPaid > 0
        ? 'paid_in_full'
        : amountPaid > 0
        ? 'deposit_paid'
        : 'unpaid';

    const newOrderPayload = {
      id: generatedId,
      orderId: generatedId,
      customerName: manualOrderForm.customerName.trim(),
      customerEmail: manualOrderForm.customerEmail.trim(),
      customerPhone: manualOrderForm.customerPhone.trim(),
      customerContact: manualOrderForm.customerEmail.trim() || manualOrderForm.customerPhone.trim(),
      deliveryMethod: manualOrderForm.deliveryMethod,
      shippingAddress: manualOrderForm.deliveryMethod === 'shipping' ? manualOrderForm.shippingAddress.trim() : undefined,
      recipeName: manualOrderForm.recipeName.trim(),
      model: manualOrderForm.recipeName.trim(),
      bagName: manualOrderForm.recipeName.trim(),
      variationName: manualOrderForm.variationName.trim(),
      yarnMaterialId: matchedYarn?.id || manualOrderForm.yarnMaterialId || undefined,
      yarnColorName: resolvedYarnColor,
      hardwareMaterialId: (matchedHw && matchedHw.id !== 'none') ? matchedHw.id : undefined,
      hardwareColor: resolvedHardware,
      actualMaterials: actualMaterials.length > 0 ? actualMaterials : undefined,
      total: totalOrderPrice,
      payments: initialPayments,
      amountPaid,
      balanceDue,
      paymentStatus,
      customPrice: totalOrderPrice,
      totalAmount: totalOrderPrice,
      totalPrice: totalOrderPrice,
      depositAmount: depositPaidAmount,
      depositPaid: depositPaidAmount > 0,
      remainingBalance: balanceDue,
      status: manualOrderForm.status || 'Placed',
      notes: manualOrderForm.notes.trim(),
      source: 'manual_studio',
      createdAt: orderTimestamp,
      updatedAt: orderTimestamp
    };

    try {
      // 1. Direct Firestore write if initialized
      try {
        const orderRef = doc(db, 'orders', generatedId);
        await setDoc(orderRef, newOrderPayload);
      } catch (fErr) {
        console.warn('Firestore direct order create notice:', fErr);
      }

      // 2. Server API write
      const token = sessionStorage.getItem('hc_admin_token');
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(newOrderPayload)
      });

      const resJson = res.ok ? await res.json() : null;
      const savedOrder = resJson?.order || newOrderPayload;

      // 3. Immediately prepend to local state
      setOrders(prev => [savedOrder, ...prev.filter(o => o.id !== savedOrder.id && o.orderId !== savedOrder.id)]);
      try {
        const cached = localStorage.getItem('hc_orders');
        const list = cached ? JSON.parse(cached) : [];
        localStorage.setItem('hc_orders', JSON.stringify([savedOrder, ...list.filter((o: any) => o.id !== savedOrder.id && o.orderId !== savedOrder.id)]));
      } catch (_) {}

      showToast(`✅ Manual order created for ${savedOrder.customerName}.`);
      setIsManualOrderModalOpen(false);
    } catch (err: any) {
      console.error('Failed to create manual order:', err);
      // Fallback local update
      setOrders(prev => [newOrderPayload, ...prev]);
      showToast('⚠️ Saved locally to queue. Syncing when connection is restored.');
      setIsManualOrderModalOpen(false);
    } finally {
      setIsCreatingManualOrder(false);
    }
  };

  const handleInitiateDeleteOrder = (order: any) => {
    setOrderToDelete(order);
  };

  // Material Management Helpers (Firestore Single Source of Truth)
  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMaterial.name.trim()) {
      alert('Please enter a material name.');
      return;
    }
    const id = `mat_${Date.now()}`;
    const materialRecord = {
      ...newMaterial,
      id,
      stock: Number(newMaterial.stock) || 0,
      Current_Stock: Number(newMaterial.stock) || 0,
      unitCost: Number(newMaterial.unitCost) || 0,
      retailSurcharge: Number(newMaterial.retailSurcharge) || 0,
      premiumSurcharge: Number(newMaterial.retailSurcharge) || 0,
      hex: newMaterial.hex || '#7A5D33',
      color: newMaterial.color || newMaterial.name,
      lowStockThreshold: Number(newMaterial.lowStockThreshold) || 3,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const updated = [materialRecord, ...materials];
    setMaterials(updated);
    setIsAddMaterialModalOpen(false);
    setNewMaterial({
      name: '',
      category: 'Yarn',
      yarnType: 'T-Shirt Yarn',
      unit: 'skein',
      stock: 1,
      unitCost: 7.00,
      retailSurcharge: 0,
      brand: '',
      link: '',
      color: '',
      hex: '#7A5D33',
      lowStockThreshold: 3
    });

    try {
      // 1. Direct Firestore setDoc write
      await setFirestoreMaterial(id, materialRecord);
      // 2. Server persistence sync
      await syncServerEntity('materials', id, materialRecord);
      showToast(`Added "${materialRecord.name}" to Firestore & studio matrix.`);
    } catch (err: any) {
      console.error('Error saving material to Firestore:', err);
      await syncServerEntity('materials', id, materialRecord);
      showToast(`Saved "${materialRecord.name}" locally with server sync.`);
    }
  };

  const handleDeleteMaterial = (id: string, name: string) => {
    setMaterialToDelete({ id, name });
  };

  const handleConfirmDeleteMaterial = async () => {
    if (!materialToDelete) return;
    const { id, name } = materialToDelete;
    setIsDeletingMaterial(true);
    try {
      // 1. Direct Firestore deleteDoc single source of truth
      await deleteFirestoreMaterial(id);

      // 2. Synchronize deletion with server state and stored database
      await syncServerEntity('materials', id, null, 'delete');
      await fetch(`/api/materials/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});

      // 3. Immediately update client state
      setMaterials(prev => prev.filter(m => m.id !== id));
      showToast(`Material "${name}" permanently deleted from Firestore.`);
    } catch (err: any) {
      console.error('Error deleting material from Firestore:', err);
      // Fallback
      await syncServerEntity('materials', id, null, 'delete');
      setMaterials(prev => prev.filter(m => m.id !== id));
      showToast(`Material "${name}" deleted via server sync.`);
    } finally {
      setIsDeletingMaterial(false);
      setMaterialToDelete(null);
    }
  };

  // Open Edit Material Modal
  const handleOpenEditMaterial = (m: any) => {
    setEditingMaterial(m);
    setIsEditMaterialModalOpen(true);
  };

  // Save Edited Material to Firestore and server
  const handleSaveEditedMaterial = async (updatedMaterial: any) => {
    try {
      await updateFirestoreMaterial(updatedMaterial.id, updatedMaterial);
      await syncServerEntity('materials', updatedMaterial.id, updatedMaterial);
      setMaterials(prev => prev.map(m => m.id === updatedMaterial.id ? { ...m, ...updatedMaterial } : m));
      showToast(`Material "${updatedMaterial.name}" updated successfully.`);
    } catch (err: any) {
      console.error('Failed to update material in Firestore:', err);
      // Fallback server sync
      await syncServerEntity('materials', updatedMaterial.id, updatedMaterial);
      setMaterials(prev => prev.map(m => m.id === updatedMaterial.id ? { ...m, ...updatedMaterial } : m));
      showToast(`Material "${updatedMaterial.name}" updated via server sync.`);
    }
  };

  // Open Edit Ready-Made Bag Modal
  const handleOpenEditReadyMadeBag = (bag: any) => {
    setEditingReadyMadeBag(bag);
    setIsEditReadyMadeModalOpen(true);
  };

  // Save Edited Ready-Made Bag to Firestore and server
  const handleSaveEditedReadyMadeBag = async (rawUpdatedBag: any) => {
    const updatedBag = normalizePublishFields(rawUpdatedBag);
    try {
      await updateFirestoreMaterial(updatedBag.id, updatedBag);
      await syncServerEntity('materials', updatedBag.id, updatedBag);
      await fetch(`/api/materials/${encodeURIComponent(updatedBag.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify(updatedBag)
      }).catch(() => {});
      setMaterials(prev => prev.map(m => m.id === updatedBag.id ? { ...m, ...updatedBag } : m));
      showToast(`Ready-made piece "${updatedBag.name}" updated ($${Number(updatedBag.retailPrice || updatedBag.price || 0).toFixed(2)}).`);
    } catch (err: any) {
      console.error('Failed to update ready-made bag in Firestore:', err);
      // Fallback server sync
      await syncServerEntity('materials', updatedBag.id, updatedBag);
      setMaterials(prev => prev.map(m => m.id === updatedBag.id ? { ...m, ...updatedBag } : m));
      showToast(`Ready-made piece "${updatedBag.name}" updated via server sync.`);
    }
  };

  // Toggle Live / Draft Status for Ready-Made Bag
  const handleToggleDraftReadyMade = async (bag: any) => {
    const currentlyPublished = isItemPublished(bag);
    const nextPublished = !currentlyPublished;
    const isPhased = isBagPhasedOut(bag);
    const updates = normalizePublishFields({
      isProductionReady: nextPublished,
      isDraft: !nextPublished,
      isHidden: false,
      status: nextPublished ? (isPhased ? 'Phased Out' : 'Available') : 'Draft',
      updatedAt: new Date().toISOString()
    }, bag);

    setMaterials(prev => prev.map(m => (m.id === bag.id ? { ...m, ...updates } : m)));

    try {
      await updateFirestoreMaterial(bag.id, updates);
      await syncServerEntity('materials', bag.id, updates);
      await fetch(`/api/materials/${encodeURIComponent(bag.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify(updates)
      }).catch(() => {});
      showToast(nextPublished ? `"${bag.name}" is now Live on the public storefront.` : `"${bag.name}" set to Draft (hidden from public).`);
    } catch (err: any) {
      console.error('Error toggling ready-made bag draft status:', err);
      await syncServerEntity('materials', bag.id, updates);
      showToast(`Draft status updated via server sync.`);
    }
  };

  // Ready-Made Pieces Management (Donate & Delete)
  const handleOpenDonateModal = (bag: any) => {
    setDonateBag(bag);
    setIsDonateModalOpen(true);
  };

  const handleDeleteReadyMadePiece = (id: string, name: string) => {
    setPieceToDelete({ id, name });
  };

  const handleConfirmDeleteReadyMadePiece = async () => {
    if (!pieceToDelete) return;
    const { id } = pieceToDelete;
    const targetId = String(id || '').trim();
    if (!targetId) return;
    setIsDeletingPiece(true);

    try {
      const res = await fetch(`/api/ready-made/${encodeURIComponent(targetId)}`, {
        method: 'DELETE',
        headers: getAdminAuthHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to delete bag');
      }

      setMaterials(prev => {
        const next = prev.filter(m => String(m?.id || '').trim() !== targetId);
        try {
          localStorage.setItem('hc_materials', JSON.stringify(next));
        } catch (_) {}
        return next;
      });

      setPieceToDelete(null);
      showToast('Bag deleted');
    } catch (err: any) {
      console.error('Error deleting ready-made piece:', err);
      showToast(err?.message || 'Failed to delete bag');
    } finally {
      setIsDeletingPiece(false);
    }
  };

  // Undo Donation on Ready-Made Bag (Clears donated/write-off fields & removes matching tax write-off log entry linked to exact bag ID)
  const handleConfirmUndoDonation = async () => {
    if (!bagToUndoDonation) return;
    const targetBag = bagToUndoDonation;
    const targetId = String(targetBag.id || '').trim();
    if (!targetId) return;

    setIsUndoingDonation(true);
    try {
      const res = await fetch(`/api/ready-made/${encodeURIComponent(targetId)}/undo-donation`, {
        method: 'POST',
        headers: getAdminAuthHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to undo donation');
      }

      const removedIds = new Set<string>(
        Array.isArray(data?.removedDonationEntryIds) ? data.removedDonationEntryIds.map(String) : []
      );

      // Update only this bag in local state, preserving stock, prices, photos, and all other bags
      setMaterials(prev =>
        prev.map(m => {
          if (String(m.id).trim() !== targetId) return m;
          const updated: Record<string, any> = {
            ...m,
            ...(data?.bag || {}),
            status: 'Active',
            phasedOut: false,
            isPhasedOut: false,
            donationCleared: true,
            updatedAt: new Date().toISOString()
          };
          [
            'isDonated',
            'donated',
            'donatedAt',
            'donatedDate',
            'donatedTo',
            'donationEvent',
            'donationAmount',
            'taxWriteOff',
            'writeOff',
            'writeOffAmount',
            'donationNotes',
            'donationId',
            'donationRecordId'
          ].forEach(k => delete updated[k]);
          return updated;
        })
      );

      // Remove matching donation entry from bookkeepingRecords ONLY if linked to this exact bag ID
      setBookkeepingRecords(prev =>
        prev.filter(b => {
          if (removedIds.has(String(b.id))) return false;
          const cat = String(b.category || b.type || '').toLowerCase();
          if (!cat.includes('donation')) return true;
          const linkedToExactBag =
            String(b.selectedBagId || '').trim() === targetId ||
            String((b as any).itemId || '').trim() === targetId ||
            String((b as any).bagId || '').trim() === targetId ||
            String((b as any).materialId || '').trim() === targetId;
          return !linkedToExactBag;
        })
      );

      const stockQty = Number(targetBag.stock ?? targetBag.Current_Stock ?? 0);
      showToast(
        stockQty > 0
          ? `Undo donation complete: "${targetBag.name}" returned to Active stock (${stockQty} in Studio) & public boutique.`
          : `Undo donation complete: "${targetBag.name}" donation & write-off status cleared.`
      );
      setBagToUndoDonation(null);
    } catch (err: any) {
      console.error('Error undoing ready-made donation:', err);
      showToast(`Could not undo donation: ${err?.message || 'Error'}`);
    } finally {
      setIsUndoingDonation(false);
    }
  };

  // Toggle Phased-Out Status for Ready-Made Bag
  const handleTogglePhaseOutReadyMade = async (bag: any) => {
    const currentlyPhased = isBagPhasedOut(bag);
    const willPhaseOut = !currentlyPhased;
    const newStock = willPhaseOut ? 0 : Math.max(1, Number(bag.stock ?? bag.Current_Stock ?? 0) || 1);
    const updates = {
      phasedOut: willPhaseOut,
      status: willPhaseOut ? 'Phased Out' : 'Available',
      stock: newStock,
      Current_Stock: newStock,
      updatedAt: new Date().toISOString()
    };

    // 1. Optimistic update
    setMaterials(prev => prev.map(m => (m.id === bag.id ? { ...m, ...updates } : m)));

    // 2. Direct Firestore update
    try {
      await updateFirestoreReadyMadeStatus(bag.id, willPhaseOut, updates.status, newStock);
      await syncServerEntity('materials', bag.id, updates);
      await fetch(`/api/materials/${encodeURIComponent(bag.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify(updates)
      }).catch(() => {});
      showToast(willPhaseOut ? `Piece "${bag.name}" moved to Phased Out / Vault Archive.` : `Piece "${bag.name}" reactivated in Studio Catalog.`);
    } catch (err: any) {
      console.error('Error updating bag phase status:', err);
      await syncServerEntity('materials', bag.id, updates);
      showToast(`Piece status updated via server fallback.`);
    }
  };

  // Quick Stock Adjustment for Ready-Made Piece
  const handleQuickAdjustBagStock = async (bag: any, delta: number) => {
    const current = Number(bag.stock ?? bag.Current_Stock ?? 0);
    const newStock = Math.max(0, current + delta);
    const willPhaseOut = newStock === 0;
    const updates = {
      stock: newStock,
      Current_Stock: newStock,
      phasedOut: willPhaseOut,
      status: willPhaseOut ? 'Phased Out' : 'Available',
      updatedAt: new Date().toISOString()
    };

    // 1. Optimistic update
    setMaterials(prev => prev.map(m => (m.id === bag.id ? { ...m, ...updates } : m)));

    // 2. Firestore & server sync
    try {
      await updateFirestoreMaterialStock(bag.id, newStock);
      await updateFirestoreReadyMadeStatus(bag.id, willPhaseOut, updates.status, newStock);
      await syncServerEntity('materials', bag.id, updates);
      await fetch(`/api/materials/${encodeURIComponent(bag.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify(updates)
      }).catch(() => {});
      showToast(`Updated "${bag.name}" stock to ${newStock}.`);
    } catch (err: any) {
      console.error('Error updating bag stock:', err);
      await syncServerEntity('materials', bag.id, updates);
      showToast(`Stock updated via fallback.`);
    }
  };

  const handleUpdateMaterialStock = async (id: string, newStock: number) => {
    const safeStock = Math.max(0, Number(newStock) || 0);
    // Optimistic local state update
    setMaterials(prev => prev.map(m => (m.id === id ? { ...m, stock: safeStock, Current_Stock: safeStock } : m)));

    try {
      // 1. Direct Firestore updateDoc single source of truth
      await updateFirestoreMaterialStock(id, safeStock);

      // 2. Sync server database (only stock fields, never overwrite existing image fields)
      await syncServerEntity('materials', id, { stock: safeStock, Current_Stock: safeStock });
    } catch (err: any) {
      console.error('Failed to update material stock in Firestore:', err);
      await syncServerEntity('materials', id, { stock: safeStock, Current_Stock: safeStock });
      showToast(`Stock updated; sync notice: ${err?.message || 'Warning'}`);
    }
  };

  // Bookkeeping Handlers (Firestore Single Source of Truth)
  const handleDeleteBookkeepingRecord = async (id: string, _description?: string) => {
    setBookkeepingRecords((prev) => prev.filter((b) => String(b.id) !== String(id)));
    await fetchStudioState();
  };

  const handleAddBookkeepingRecord = async (entry: Partial<BookkeepingRecord>) => {
    const id = entry.id || `bk_${Date.now()}`;
    const isDonation = String(entry.category || entry.type || '').toLowerCase().includes('donation');
    const selectedBagId = entry.selectedBagId;

    const payload: BookkeepingRecord = {
      id,
      date: entry.date || new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString(),
      eventName: entry.eventName || 'General Entry',
      itemName: entry.itemName || 'Artisan Goods',
      quantity: Number(entry.quantity) || 1,
      amount: Number(entry.amount) || 0,
      retailValue: Number(entry.retailValue || entry.amount) || 0,
      totalBill: Number(entry.amount) || 0,
      category: entry.category || 'donation',
      type: entry.category || 'donation',
      description: entry.description || 'Fiscal Ledger Entry',
      receiptStatus: entry.receiptStatus || 'Completed',
      notes: entry.notes || '',
      selectedBagId: selectedBagId || undefined
    };

    // 1. Direct Firestore write
    await addFirestoreBookkeepingRecord(payload);

    // 2. Server sync
    await syncServerEntity('bookkeeping', id, payload);
    const token = sessionStorage.getItem('hc_admin_token');
    await fetch('/api/bookkeeping', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(payload)
    }).catch(() => {});

    if (isDonation) {
      await syncServerEntity('donations', id, payload).catch(() => {});
      await fetch('/api/donations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(payload)
      }).catch(() => {});

      // Atomically decrement ready-made bag inventory if a catalog piece was selected
      if (selectedBagId) {
        const qtyToDeduct = Number(payload.quantity) || 1;
        const targetBag = materials.find(m => m.id === selectedBagId);
        const currentStock = targetBag ? Number(targetBag.stock ?? targetBag.Current_Stock ?? 0) : 0;
        const newStock = Math.max(0, currentStock - qtyToDeduct);

        // Update local React inventory state immediately
        setMaterials(prev => prev.map(m => {
          if (m.id === selectedBagId) {
            return { ...m, stock: newStock, Current_Stock: newStock, updatedAt: new Date().toISOString() };
          }
          return m;
        }));

        // Persist stock reduction to Firestore & backend
        await updateFirestoreMaterialStock(selectedBagId, newStock).catch(err => {
          console.warn('Failed to update Firestore bag stock for donation:', err);
        });
        if (targetBag) {
          const updatedBag = { ...targetBag, stock: newStock, Current_Stock: newStock, updatedAt: new Date().toISOString() };
          await syncServerEntity('materials', selectedBagId, updatedBag).catch(() => {});
        }

        // Record a zero-revenue order with status 'Donated' in Orders ledger for audit trail
        const donationOrder = {
          id: `ord_don_${Date.now()}`,
          status: 'Donated',
          orderType: 'DONATION',
          items: [{ id: selectedBagId, name: payload.itemName, quantity: qtyToDeduct }],
          recipeId: payload.itemName,
          yarnColorName: 'Donation',
          totalPrice: 0,
          customPrice: 0,
          retailValue: payload.retailValue,
          createdAt: new Date().toISOString(),
          date: payload.date,
          customerName: payload.eventName || 'Charitable Donation',
          customerContact: 'Donation',
          deliveryMethod: 'pickup',
          eventName: payload.eventName || 'Charitable Donation',
          notes: `Charitable Bag Donation:\nPiece: ${payload.itemName} (x${qtyToDeduct})\nBeneficiary: ${payload.eventName}\nFair Market Value: $${(Number(payload.retailValue) || 0).toFixed(2)}`
        };
        await persistOrderToFirestore(donationOrder as any).catch(() => {});
        await syncServerEntity('orders', donationOrder.id, donationOrder).catch(() => {});
        setOrders(prev => [donationOrder as any, ...prev]);
      }
    }

    // 3. Update bookkeeping state
    setBookkeepingRecords(prev => {
      if (prev.some(b => b.id === id)) {
        return prev.map(b => (b.id === id ? payload : b));
      }
      return [payload, ...prev];
    });

    showToast(
      isDonation
        ? `🎁 Charitable donation for "${payload.itemName}" saved to ledger & inventory updated.`
        : `Bookkeeping record "${payload.eventName}" saved to Firestore.`
    );
  };

  const handleUpdateBookkeepingRecord = async (id: string, updates: Partial<BookkeepingRecord>) => {
    try {
      // 1. Direct Firestore updateDoc single source of truth
      await updateFirestoreBookkeepingRecord(id, updates);

      // 2. Server sync
      await syncServerEntity('bookkeeping', id, updates);
      await fetch(`/api/bookkeeping/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      }).catch(() => {});

      // 3. Update state
      setBookkeepingRecords(prev => prev.map(b => (b.id === id ? { ...b, ...updates } : b)));
      showToast('Bookkeeping entry updated in Firestore.');
    } catch (err: any) {
      console.error('Failed to update bookkeeping record:', err);
      showToast(`Failed to update record: ${err?.message || 'Error'}`);
    }
  };

  // Donation lookup map cross-referencing orders and bookkeeping records
  const donationInfoByBag = useMemo(() => {
    const map = new Map<string, { eventName: string; date: string; amount: number; quantity: number; orderId?: string }>();

    // 1. Scan orders for donations
    (orders || []).forEach((o) => {
      const s = String(o.status || '').toLowerCase();
      const type = String(o.orderType || o.tenderType || '').toUpperCase();
      const notes = String(o.notes || '').toLowerCase();
      const cust = String(o.customerName || '').toLowerCase();
      const isDonation =
        s.includes('donat') ||
        type === 'DONATION' ||
        notes.includes('tender: donation') ||
        notes.includes('[tax write-off donation]') ||
        notes.includes('charitable bag donation') ||
        notes.includes('donation') ||
        cust.includes('(donation)') ||
        o.customerContact === 'Donation';

      if (!isDonation) return;

      let eventName = o.eventName || o.customerName || 'Community Charity';
      const eventMatch = String(o.notes || '').match(/Event:\s*([^.\n]+)/i);
      if (eventMatch && eventMatch[1].trim()) eventName = eventMatch[1].trim();

      const date = o.date || (o.createdAt ? o.createdAt.split('T')[0] : '');
      const fmvMatch = notes.match(/fmv:\s*\$?([0-9.]+)/i);
      const amount = Number(o.retailValue) || (fmvMatch ? parseFloat(fmvMatch[1]) : 80);

      // Match items array
      if (Array.isArray(o.items)) {
        o.items.forEach((it: any) => {
          if (it.id) map.set(it.id, { eventName, date, amount, quantity: Number(it.quantity) || 1, orderId: o.id });
          if (it.name) map.set(it.name.toLowerCase().trim(), { eventName, date, amount, quantity: Number(it.quantity) || 1, orderId: o.id });
        });
      }

      // Match recipe or bagName
      if (o.recipeId) map.set(o.recipeId, { eventName, date, amount, quantity: 1, orderId: o.id });
      if (o.bagName) map.set(o.bagName.toLowerCase().trim(), { eventName, date, amount, quantity: 1, orderId: o.id });

      // Match piece from notes
      const pieceMatch = String(o.notes || '').match(/(?:Piece|Item):\s*([^\n(]+)/i);
      if (pieceMatch && pieceMatch[1].trim()) {
        map.set(pieceMatch[1].trim().toLowerCase(), { eventName, date, amount, quantity: 1, orderId: o.id });
      }

      // Match colorway
      if (o.yarnColorName && o.yarnColorName !== 'Donation' && o.yarnColorName !== 'As Sold at Market') {
        map.set(`sam clutch - ${o.yarnColorName.toLowerCase().trim()}`, { eventName, date, amount, quantity: 1, orderId: o.id });
      }
    });

    // 2. Scan bookkeeping records for donations
    (bookkeepingRecords || []).forEach((b) => {
      const cat = String(b.category || b.type || '').toLowerCase();
      if (!cat.includes('donation')) return;

      const eventName = b.eventName || b.customerName || 'Community Charity';
      const date = b.date || (b.createdAt ? b.createdAt.split('T')[0] : '');
      const amount = Number(b.retailValue || b.amount || 80);
      const qty = Number(b.quantity) || 1;

      if (b.selectedBagId) map.set(b.selectedBagId, { eventName, date, amount, quantity: qty });
      if (b.itemName) map.set(b.itemName.toLowerCase().trim(), { eventName, date, amount, quantity: qty });
    });

    return map;
  }, [orders, bookkeepingRecords]);

  // Resolve donation metadata for a specific bag (respecting donationCleared when donation was undone)
  const getBagDonationInfo = useCallback(
    (bag: any) => {
      if (!bag) return undefined;
      const statusLower = String(bag.status || '').trim().toLowerCase();
      if (bag.donationCleared === true && bag.isDonated !== true && statusLower !== 'donated') {
        return undefined;
      }
      return (
        donationInfoByBag.get(bag.id) ||
        donationInfoByBag.get(String(bag.name || '').toLowerCase().trim())
      );
    },
    [donationInfoByBag]
  );

  // Check if a bag has been donated to charity
  const isBagDonated = useCallback(
    (bag: any): boolean => {
      if (!bag) return false;
      const statusLower = String(bag.status || '').trim().toLowerCase();
      if (bag.isDonated === true || statusLower === 'donated') return true;
      if (bag.donationCleared === true) return false;
      return Boolean(getBagDonationInfo(bag));
    },
    [getBagDonationInfo]
  );

  // Phased-out detection helper (Donated pieces are categorized as Donated, not Phased Out)
  const isBagPhasedOut = useCallback((bag: any): boolean => {
    if (isBagDonated(bag)) return false;
    return Boolean(
      bag.phasedOut === true ||
      bag.status === 'Phased Out' ||
      bag.status === 'Archived' ||
      (Number(bag.stock ?? bag.Current_Stock ?? 0) <= 0)
    );
  }, [isBagDonated]);

  // Ready-Made Bags Extraction (Universal atelier check across all category & tag variants)
  const readyMadeBags = useMemo(() => {
    return materials.filter(isReadyMadeBag);
  }, [materials]);

  const donatedReadyMadeBags = useMemo(() => {
    return readyMadeBags.filter(b => isBagDonated(b));
  }, [readyMadeBags, isBagDonated]);

  const activeReadyMadeBags = useMemo(() => {
    return readyMadeBags.filter(b => !isBagPhasedOut(b) && !isBagDonated(b));
  }, [readyMadeBags, isBagPhasedOut, isBagDonated]);

  const phasedOutReadyMadeBags = useMemo(() => {
    return readyMadeBags.filter(b => isBagPhasedOut(b) && !isBagDonated(b));
  }, [readyMadeBags, isBagPhasedOut, isBagDonated]);

  const filteredReadyMadeBags = useMemo(() => {
    if (readyMadeFilter === 'active') return activeReadyMadeBags;
    if (readyMadeFilter === 'donated') return donatedReadyMadeBags;
    if (readyMadeFilter === 'phased-out') return phasedOutReadyMadeBags;
    return readyMadeBags;
  }, [readyMadeBags, readyMadeFilter, activeReadyMadeBags, donatedReadyMadeBags, phasedOutReadyMadeBags]);

  // Dedicated helper to identify donation orders
  const isOrderDonation = useCallback((o: any): boolean => {
    if (!o) return false;
    const s = String(o.status || '').toLowerCase();
    const type = String(o.orderType || o.tenderType || '').toUpperCase();
    const notes = String(o.notes || '').toLowerCase();
    const cust = String(o.customerName || '').toLowerCase();
    return (
      s.includes('donat') ||
      type === 'DONATION' ||
      notes.includes('tender: donation') ||
      notes.includes('[tax write-off donation]') ||
      notes.includes('charitable bag donation') ||
      notes.includes('donation') ||
      cust.includes('(donation)') ||
      o.customerContact === 'Donation'
    );
  }, []);

  // Donation Orders
  const donationOrders = useMemo(() => {
    return orders.filter(isOrderDonation);
  }, [orders, isOrderDonation]);

  // Active Orders (Not yet completed/fulfilled and not donated)
  const activeOrders = useMemo(() => {
    return orders.filter(o => {
      if (isOrderDonation(o)) return false;
      const s = (o.status || '').toLowerCase();
      return s !== 'paid & complete' && s !== 'completed' && s !== 'fulfilled' && s !== 'unpaid & complete';
    });
  }, [orders, isOrderDonation]);

  // Aggregate Material Requirements across all Active Orders
  // An item ONLY enters Low Stock / Re-Order alerts if active order demand exceeds current stock
  const activeOrdersMaterialDemand = useMemo(() => {
    const demandMap = new Map<string, { materialId?: string; name: string; required: number; orderCount: number }>();

    activeOrders.forEach(order => {
      // 1. Direct bag or ready-made piece linkage
      if (order.bagId || order.materialId) {
        const targetId = String(order.bagId || order.materialId);
        const prev = demandMap.get(targetId) || {
          materialId: targetId,
          name: order.bagName || order.recipeName || 'Ready-Made Piece',
          required: 0,
          orderCount: 0
        };
        prev.required += 1;
        prev.orderCount += 1;
        demandMap.set(targetId, prev);
      }

      // 2. Custom or explicit materials attached to order
      if (Array.isArray(order.actualMaterials) && order.actualMaterials.length > 0) {
        order.actualMaterials.forEach((mat: any) => {
          if (mat && mat.materialId) {
            const mId = String(mat.materialId);
            const qty = Number(mat.quantity) || 1;
            const prev = demandMap.get(mId) || {
              materialId: mId,
              name: mat.name || 'Order Material Spec',
              required: 0,
              orderCount: 0
            };
            prev.required += qty;
            prev.orderCount += 1;
            demandMap.set(mId, prev);
          }
        });
      }

      // 3. Match Recipe BOM Specs if recipeId is provided
      if (order.recipeId && Array.isArray(recipes)) {
        const recipe = recipes.find(r => r && (r.id === order.recipeId || String(r.name).toLowerCase() === String(order.recipeId).toLowerCase()));
        if (recipe && Array.isArray(recipe.materials)) {
          recipe.materials.forEach((spec: any) => {
            if (spec && spec.materialId) {
              const sId = String(spec.materialId);
              const qty = Number(spec.quantity) || 1;
              const prev = demandMap.get(sId) || {
                materialId: sId,
                name: spec.notes || spec.materialId,
                required: 0,
                orderCount: 0
              };
              prev.required += qty;
              prev.orderCount += 1;
              demandMap.set(sId, prev);
            }
          });
        }
      }

      // 4. Match Yarn Colorway by name/color if customer picked a colorway
      if (order.yarnColorName) {
        const colorName = String(order.yarnColorName).toLowerCase().trim();
        const matchedYarn = materials.find(m => {
          const mColor = String(m.color || '').toLowerCase().trim();
          const mName = String(m.name || '').toLowerCase().trim();
          return (mColor && (mColor === colorName || colorName.includes(mColor))) ||
                 (mName && (mName === colorName || colorName.includes(mName)));
        });
        if (matchedYarn) {
          const yId = String(matchedYarn.id);
          const prev = demandMap.get(yId) || {
            materialId: yId,
            name: matchedYarn.name,
            required: 0,
            orderCount: 0
          };
          prev.required += 2; // Baseline 2 skeins per bag commission
          prev.orderCount += 1;
          demandMap.set(yId, prev);
        }
      }
    });

    return demandMap;
  }, [activeOrders, recipes, materials]);

  // Low Stock Items: STRICTLY triggered only if current stock is insufficient to fulfill active orders
  const lowStockMaterials = useMemo(() => {
    const alerts: Array<any & { deficit: number; requiredForOrders: number; orderCount: number }> = [];

    materials.forEach(m => {
      if (m.category === 'Ready-Made Items' || m.unit === 'bags') return;
      const stock = Number(m.stock || 0);
      const demand = activeOrdersMaterialDemand.get(String(m.id));

      if (demand && demand.required > stock) {
        const deficit = demand.required - stock;
        alerts.push({
          ...m,
          deficit,
          requiredForOrders: demand.required,
          orderCount: demand.orderCount
        });
      }
    });

    return alerts;
  }, [materials, activeOrdersMaterialDemand]);

  // Completed & Settled Orders
  const completedOrders = useMemo(() => {
    return orders.filter(o => {
      const s = (o.status || '').toLowerCase();
      return s === 'paid & complete' || s === 'completed' || s === 'fulfilled' || s === 'unpaid & complete';
    });
  }, [orders]);

  // Order Timestamp & Formatting Helpers
  const getOrderTimestamp = useCallback((order: any): number => {
    if (order.createdAt) {
      const t = new Date(order.createdAt).getTime();
      if (!isNaN(t) && t > 0) return t;
    }
    if (order.date) {
      const t = new Date(order.date).getTime();
      if (!isNaN(t) && t > 0) return t;
    }
    if (order.timestamp) {
      const t = new Date(order.timestamp).getTime();
      if (!isNaN(t) && t > 0) return t;
    }
    const idStr = String(order.id || order.orderId || '');
    const match = idStr.match(/\d{12,14}/);
    if (match) {
      const t = Number(match[0]);
      if (!isNaN(t) && t > 1500000000000) return t;
    }
    return 0;
  }, []);

  const getDaysSinceOrder = useCallback((order: any): number => {
    const ts = getOrderTimestamp(order);
    if (!ts || ts <= 0) return 0;
    const diffMs = Math.max(0, Date.now() - ts);
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
  }, [getOrderTimestamp]);

  // Orders with a balance due (balanceDue > 0), sorted oldest first
  const owedOrders = useMemo(() => {
    return orders
      .filter((o) => {
        if (isOrderDonation(o)) return false;
        const norm = normalizeOrderPayments(o);
        return norm.balanceDue > 0.009;
      })
      .sort((a, b) => {
        const tA = getOrderTimestamp(a);
        const tB = getOrderTimestamp(b);
        return tA - tB;
      });
  }, [orders, isOrderDonation, getOrderTimestamp]);

  const [ordersStatusFilter, setOrdersStatusFilter] = useState<string>('all');
  const [ordersDateFrom, setOrdersDateFrom] = useState<string>('');
  const [ordersDateTo, setOrdersDateTo] = useState<string>('');

  const getOrderIsoDate = useCallback((order: any): string => {
    if (order?.date && /^\d{4}-\d{2}-\d{2}/.test(String(order.date))) {
      return String(order.date).slice(0, 10);
    }
    if (order?.createdAt && /^\d{4}-\d{2}-\d{2}/.test(String(order.createdAt))) {
      return String(order.createdAt).slice(0, 10);
    }
    const ts = getOrderTimestamp(order);
    if (ts > 0) {
      return new Date(ts).toISOString().slice(0, 10);
    }
    return '';
  }, [getOrderTimestamp]);

  const hasActiveOrderFilters =
    ordersFilter !== 'all' ||
    ordersStatusFilter !== 'all' ||
    ordersSearch.trim() !== '' ||
    ordersDateFrom !== '' ||
    ordersDateTo !== '';

  const clearOrderFilters = useCallback(() => {
    setOrdersFilter('all');
    setOrdersStatusFilter('all');
    setOrdersSearch('');
    setOrdersDateFrom('');
    setOrdersDateTo('');
    setOrdersPage(1);
  }, []);

  // Filtered Orders for Queue Tab
  const filteredOrders = useMemo(() => {
    const baseList = ordersFilter === 'owed' ? owedOrders : orders;
    return baseList.filter(o => {
      const s = (o.status || '').toLowerCase();
      if (ordersFilter === 'active') {
        if (isOrderDonation(o)) return false;
        if (s === 'paid & complete' || s === 'completed' || s === 'fulfilled') return false;
      } else if (ordersFilter === 'owed') {
        if (isOrderDonation(o)) return false;
        if (normalizeOrderPayments(o).balanceDue <= 0.009) return false;
      } else if (ordersFilter === 'completed') {
        if (s !== 'paid & complete' && s !== 'completed' && s !== 'fulfilled' && s !== 'unpaid & complete') return false;
      } else if (ordersFilter === 'delayed') {
        if (!s.includes('delay') && !s.includes('hold')) return false;
      } else if (ordersFilter === 'donations') {
        if (!isOrderDonation(o)) return false;
      }

      if (ordersStatusFilter !== 'all') {
        const sf = ordersStatusFilter.toLowerCase();
        if (sf === 'custom') {
          const isCust =
            String(o.orderType || '').toLowerCase() === 'custom' ||
            Boolean(o.isCustomOrder) ||
            String(o.category || '').toLowerCase() === 'custom' ||
            String(o.source || '') === 'quote_conversion';
          if (!isCust) return false;
        } else if (sf === 'completed') {
          if (s !== 'completed' && s !== 'paid & complete' && s !== 'fulfilled') return false;
        } else if (sf === 'delayed') {
          if (!s.includes('delay') && !s.includes('hold')) return false;
        } else if (sf === 'donated') {
          if (!isOrderDonation(o)) return false;
        } else {
          if (s !== sf) return false;
        }
      }

      if (ordersDateFrom || ordersDateTo) {
        const isoDate = getOrderIsoDate(o);
        if (!isoDate) return false;
        if (ordersDateFrom && isoDate < ordersDateFrom) return false;
        if (ordersDateTo && isoDate > ordersDateTo) return false;
      }

      if (ordersSearch.trim()) {
        const q = ordersSearch.toLowerCase().trim();
        const matchName = (o.customerName || '').toLowerCase().includes(q);
        const matchEmail = (o.customerEmail || o.customerContact || '').toLowerCase().includes(q);
        const matchId = String(o.id || o.orderId || '').toLowerCase().includes(q);
        const matchBag = (o.bagName || o.recipeName || o.model || o.baseModel || o.recipeId || '').toLowerCase().includes(q);
        const matchColor = (o.yarnColorName || '').toLowerCase().includes(q);
        if (!matchName && !matchEmail && !matchId && !matchBag && !matchColor) return false;
      }
      return true;
    });
  }, [
    orders,
    owedOrders,
    ordersFilter,
    ordersStatusFilter,
    ordersDateFrom,
    ordersDateTo,
    ordersSearch,
    isOrderDonation,
    getOrderIsoDate
  ]);

  const ORDERS_PAGE_SIZE = 25;
  const [ordersPage, setOrdersPage] = useState(1);
  const [openOrderMenuId, setOpenOrderMenuId] = useState<string | null>(null);

  useEffect(() => {
    setOrdersPage(1);
  }, [ordersFilter, ordersStatusFilter, ordersDateFrom, ordersDateTo, ordersSearch]);

  useEffect(() => {
    if (!openOrderMenuId) return;
    const closeMenu = () => setOpenOrderMenuId(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, [openOrderMenuId]);

  const totalOrderPages = Math.max(1, Math.ceil(filteredOrders.length / ORDERS_PAGE_SIZE));
  const safeOrdersPage = Math.min(ordersPage, totalOrderPages);
  const paginatedOrders = useMemo(() => {
    const startIdx = (safeOrdersPage - 1) * ORDERS_PAGE_SIZE;
    return filteredOrders.slice(startIdx, startIdx + ORDERS_PAGE_SIZE);
  }, [filteredOrders, safeOrdersPage]);

  const totalBalanceDue = useMemo(() => {
    return roundCurrency(
      owedOrders.reduce((sum, o) => sum + normalizeOrderPayments(o).balanceDue, 0)
    );
  }, [owedOrders]);

  const formatOrderDate = useCallback((order: any): string => {
    const ts = getOrderTimestamp(order);
    if (ts > 0) {
      return new Date(ts).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    }
    if (order.date) return String(order.date);
    return 'Recent';
  }, [getOrderTimestamp]);

  // Sequential order number map starting from #0 onwards (sorted chronologically)
  const orderNumberMap = useMemo(() => {
    const map = new Map<string, number>();
    const sorted = [...orders].sort((a, b) => {
      const tA = getOrderTimestamp(a);
      const tB = getOrderTimestamp(b);
      return tA - tB;
    });
    sorted.forEach((o, index) => {
      const key = String(o.id || o.orderId);
      map.set(key, index);
    });
    return map;
  }, [orders, getOrderTimestamp]);

  // Resolves human-readable atelier base model name (eliminates raw IDs like r1789...)
  const resolveOrderModel = useCallback((order: any): string => {
    const candidate = order.recipeName || order.model || order.bagName || order.baseModel || '';
    if (candidate && !/^r\d+|^m\d+|^recipe-|^mat_|^id_|^test-/.test(candidate)) {
      return candidate;
    }

    const targetId = order.recipeId || order.recipeName || order.model;
    if (targetId && Array.isArray(recipes)) {
      const match = recipes.find(r => r && (r.id === targetId || String(r.name).toLowerCase() === String(targetId).toLowerCase()));
      if (match && match.name) return match.name;
    }

    const modelLookup: Record<string, string> = {
      'r1789075804432': 'Sam Clutch',
      'r1787629928760': 'Chelsea',
      'r1787630005249': 'Chelsea Double',
      'r1787639130670': 'Chelsea Mini',
      'recipe-custom-1789791904605': 'Ella B',
      'r1787629292060': 'Chelsea',
      'r1787630717232': 'Chelsea',
      'r1787629183219': 'Chelsea',
      'r1787629226507': 'Chelsea Mini',
      'r1787632058688': 'Sam Clutch',
      'test-bag-123': 'Sam Clutch'
    };
    if (targetId && modelLookup[targetId]) {
      return modelLookup[targetId];
    }

    const text = `${order.notes || ''} ${order.customerName || ''} ${order.description || ''}`.toLowerCase();
    if (text.includes('sam clutch')) return 'Sam Clutch';
    if (text.includes('chelsea double')) return 'Chelsea Double';
    if (text.includes('chelsea mini')) return 'Chelsea Mini';
    if (text.includes('chelsea')) return 'Chelsea';
    if (text.includes('ella b')) return 'Ella B';

    return 'Bespoke Clutch';
  }, [recipes]);

  // Resolves the yarn color palette, cleaned of raw skein calculations
  const resolveOrderColor = useCallback((order: any): string => {
    let rawColor = order.yarnColorName || order.yarnColor || order.color || '';
    if (!rawColor && Array.isArray(order.actualMaterials)) {
      const mainYarn = order.actualMaterials.find((m: any) => 
        m.roleName?.toLowerCase().includes('yarn') || m.category?.toLowerCase() === 'yarn'
      );
      if (mainYarn && mainYarn.name) rawColor = mainYarn.name;
    }
    if (!rawColor && order.notes) {
      const colorMatch = order.notes.match(/color:\s*([^\n,]+)/i);
      if (colorMatch) rawColor = colorMatch[1].trim();
    }
    if (!rawColor) return 'Standard Colorway';

    // Strip formulas like "(1.8 skeins)" or "(0.75 Skein)"
    const cleaned = rawColor.replace(/\s*\([\d\.]+\s*(?:skeins?|pieces?)\)/i, '').trim();
    return cleaned || rawColor;
  }, []);

  // Helper to distinguish raw supplies from finished bags
  const isRawMaterial = useCallback((m: any) => {
    if (!m) return false;
    if (isReadyMadeBag(m)) return false;
    const cat = String(m.category || '').toLowerCase();
    if (cat.includes('ready') || cat.includes('finished')) return false;
    return true;
  }, []);

  const rawMaterials = useMemo(() => {
    return materials.filter(isRawMaterial);
  }, [materials, isRawMaterial]);

  // Filtered Materials for Display (Raw supplies only, strictly excluding ready-made finished bags)
  const filteredMaterials = useMemo(() => {
    return rawMaterials.filter(m => {
      if (materialCategoryFilter !== 'All' && m.category !== materialCategoryFilter) {
        return false;
      }
      if (materialSearchQuery.trim()) {
        const query = materialSearchQuery.toLowerCase();
        const n = (m.name || '').toLowerCase();
        const b = (m.brand || '').toLowerCase();
        const c = (m.color || '').toLowerCase();
        return n.includes(query) || b.includes(query) || c.includes(query);
      }
      return true;
    });
  }, [rawMaterials, materialCategoryFilter, materialSearchQuery]);

  // Available Categories in raw atelier supplies inventory
  const materialCategories = useMemo(() => {
    const defaultCats = ['All', 'Yarn', 'Hardware', 'Chains & Straps', 'Lining & Fabric', 'Accessories', 'Packaging', 'Tags'];
    const custom = Array.from(new Set(rawMaterials.map(m => m.category).filter(Boolean)));
    return Array.from(new Set([...defaultCats, ...custom])).filter(c => !c.toLowerCase().includes('ready'));
  }, [rawMaterials]);

  // ==========================================
  // VIEW: PIN UNLOCK PROMPT (If unauthenticated)
  // ==========================================
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex flex-col items-center justify-center p-6 text-[#1C1917]">
        <div className="w-full max-w-md bg-white border border-[#1C1917]/10 p-8 sm:p-10 rounded-2xl shadow-xl flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-full bg-[#FAF8F5] border border-[#1C1917]/10 flex items-center justify-center mb-6 text-[#7A5D33]">
            <Lock size={24} />
          </div>

          <span className="text-[10px] font-mono tracking-[0.25em] uppercase text-[#1C1917]/50 mb-2">
            Dallas Studio Portal &bull; 75219
          </span>
          <h2 className="text-2xl sm:text-3xl font-serif font-light mb-3">
            Studio Owner Access
          </h2>
          <p className="text-xs text-[#1C1917]/60 mb-8 leading-relaxed">
            Enter your studio PIN to access the materials inventory matrix, live order queues, and bespoke recipe costing.
          </p>

          <form onSubmit={handlePinSubmit} className="w-full space-y-4">
            <div>
              <input
                type="password"
                maxLength={8}
                value={pinInput}
                onChange={e => {
                  setPinInput(e.target.value);
                  setPinError(null);
                }}
                placeholder="Enter 4-digit PIN"
                autoFocus
                className="w-full px-4 py-3 text-center tracking-[0.4em] font-mono text-xl border border-[#1C1917]/20 rounded-xl focus:outline-none focus:border-[#7A5D33] transition-all bg-[#FAF8F5]"
              />
              {pinError && (
                <p className="text-xs text-rose-600 mt-2 flex items-center justify-center gap-1">
                  <AlertCircle size={14} />
                  <span>{pinError}</span>
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isAuthenticating}
              className="w-full py-3.5 bg-[#1C1917] text-white text-xs font-mono uppercase tracking-[0.2em] rounded-xl hover:bg-[#7A5D33] transition-colors duration-300 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
            >
              {isAuthenticating ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                  <span>Verifying PIN...</span>
                </>
              ) : (
                <span>Unlock Studio &rarr;</span>
              )}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-[#1C1917]/10 w-full flex items-center justify-center text-xs text-[#1C1917]/50">
            <Link to="/home" className="hover:text-[#1C1917] transition-colors flex items-center gap-1">
              &larr; Public Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // VIEW: AUTHENTICATED ATELIER WORKSPACE
  // ==========================================
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] flex flex-col md:flex-row antialiased selection:bg-[#7A5D33] selection:text-white overflow-x-hidden">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-[99999] bg-[#1C1917] text-white text-xs px-4 py-3 rounded-xl shadow-2xl border border-white/10 flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
          <CheckCircle2 size={16} className="text-[#7A5D33]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Studio Sidebar Navigation (Compact Menu on Mobile, Sticky Sidebar on Desktop) */}
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-[#1C1917]/10 flex flex-col shrink-0 md:sticky md:top-0 md:h-screen md:overflow-hidden z-30">
        {/* Brand Banner + Mobile Compact Menu Toggle */}
        <div className="px-4 py-3.5 md:p-6 border-b border-[#1C1917]/10 flex items-center justify-between shrink-0">
          <div className="leading-none">
            <p className="font-serif !font-medium text-[21px] tracking-[0.2em] text-[#1C1814] whitespace-nowrap">HOOK &amp; CHAIN</p>
            <p className="mt-1.5 text-[10px] uppercase tracking-[0.32em] text-[#7A5D33] font-medium">Studio</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={fetchStudioState}
              title="Refresh Studio Database"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-stone-400 hover:text-stone-800 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
            >
              <RefreshCw size={15} className={isLoading ? 'animate-spin text-[#7A5D33]' : ''} />
            </button>
            <button
              type="button"
              data-testid="mobile-admin-menu-toggle"
              onClick={() => setIsMobileNavOpen((prev) => !prev)}
              aria-expanded={isMobileNavOpen}
              aria-label="Toggle admin navigation menu"
              className={`${activeTab === 'pos' ? 'flex' : 'hidden'} md:hidden min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-[#FAF8F5] text-[#1C1917] text-xs font-semibold items-center gap-1.5 cursor-pointer`}
            >
              {isMobileNavOpen ? <X size={16} /> : <Menu size={16} />}
              <span>Menu</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav
          data-testid="admin-sidebar-nav"
          className={`${isMobileNavOpen ? 'flex' : 'hidden'} md:flex flex-col p-4 space-y-5 flex-1 overflow-y-auto`}
        >
          <div>
            <button
              onClick={() => {
                setActiveTab('dashboard');
                setIsMobileNavOpen(false);
              }}
              className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <LayoutDashboard size={16} />
                <span>Studio Overview</span>
              </div>
            </button>
          </div>

          {/* Orders Group */}
          <div className="space-y-1">
            <div className="px-3.5 text-[10px] font-mono uppercase tracking-[0.18em] text-stone-400 font-semibold">
              Orders
            </div>
            <button
              onClick={() => {
                setActiveTab('orders');
                setIsMobileNavOpen(false);
              }}
              className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'orders'
                  ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <ShoppingBag size={16} />
                <span>Orders Queue</span>
              </div>
            </button>

            <button
              onClick={() => {
                setActiveTab('kanban');
                setIsMobileNavOpen(false);
              }}
              className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'kanban'
                  ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <Kanban size={16} />
                <span>Production Kanban</span>
              </div>
            </button>

            <button
              onClick={() => {
                setActiveTab('quotes');
                setIsMobileNavOpen(false);
              }}
              data-testid="sidebar-quotes-tab"
              className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'quotes'
                  ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <Calculator size={16} />
                <span>Custom Quotes</span>
              </div>
            </button>
          </div>

          {/* Inventory Group */}
          <div className="space-y-1">
            <div className="px-3.5 text-[10px] font-mono uppercase tracking-[0.18em] text-stone-400 font-semibold">
              Inventory
            </div>
            <button
              onClick={() => {
                setActiveTab('ready-made');
                setIsMobileNavOpen(false);
              }}
              className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'ready-made'
                  ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <Package size={16} />
                <span>Ready-Made Items</span>
              </div>
            </button>

            <button
              onClick={() => {
                setActiveTab('materials');
                setIsMobileNavOpen(false);
              }}
              className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'materials'
                  ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <Layers size={16} />
                <span>Materials &amp; Stock</span>
              </div>
            </button>

            <button
              onClick={() => {
                setActiveTab('recipes');
                setIsMobileNavOpen(false);
              }}
              className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'recipes'
                  ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <Sparkles size={16} />
                <span>Recipe Matrix</span>
              </div>
            </button>
          </div>

          {/* Sales Group */}
          <div className="space-y-1">
            <div className="px-3.5 text-[10px] font-mono uppercase tracking-[0.18em] text-stone-400 font-semibold">
              Sales
            </div>
            <button
              onClick={() => {
                setActiveTab('pos');
                setIsMobileNavOpen(false);
              }}
              className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'pos'
                  ? 'bg-[#7A5D33] text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:bg-emerald-50 hover:text-emerald-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <CreditCard size={16} />
                <span>POS Register</span>
              </div>
              <span className="text-[10px] px-1.5 py-0.5 bg-emerald-600 text-white rounded font-mono font-bold">
                LIVE
              </span>
            </button>

            <button
              onClick={() => {
                setActiveTab('markets');
                setIsMobileNavOpen(false);
              }}
              className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'markets'
                  ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <Compass size={16} />
                <span>Markets &amp; Pop-ups</span>
              </div>
            </button>

            <button
              onClick={() => {
                setActiveTab('reviews');
                setIsMobileNavOpen(false);
              }}
              data-testid="sidebar-reviews-tab"
              className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'reviews'
                  ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <Star size={16} />
                <span>Reviews</span>
              </div>
            </button>

            <button
              onClick={() => {
                setActiveTab('customers');
                setIsMobileNavOpen(false);
              }}
              data-testid="sidebar-customers-tab"
              className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'customers'
                  ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <Users size={16} />
                <span>Customers</span>
              </div>
            </button>
          </div>

          {/* Money Group */}
          <div className="space-y-1">
            <div className="px-3.5 text-[10px] font-mono uppercase tracking-[0.18em] text-stone-400 font-semibold">
              Money
            </div>
            <button
              data-testid="nav-money-dashboard"
              onClick={() => {
                setActiveTab('money');
                setIsMobileNavOpen(false);
              }}
              className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'money'
                  ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <DollarSign size={16} />
                <span>Money Dashboard</span>
              </div>
            </button>

            <button
              onClick={() => {
                setActiveTab('bookkeeping');
                setIsMobileNavOpen(false);
              }}
              className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'bookkeeping'
                  ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <Receipt size={16} />
                <span>Bookkeeping &amp; Tax</span>
              </div>
            </button>
          </div>

          {/* Studio Parameters at the bottom */}
          <div className="pt-2 border-t border-stone-100">
            <button
              onClick={() => {
                setActiveTab('settings');
                setIsMobileNavOpen(false);
              }}
              className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <div className="flex items-center gap-3">
                <Settings size={16} />
                <span>Studio Parameters</span>
              </div>
            </button>
          </div>
        </nav>

        {/* Footer Actions */}
        <div className={`${isMobileNavOpen ? 'block' : 'hidden'} md:block p-4 border-t border-[#1C1917]/10 space-y-2`}>
          <Link
            to="/home"
            className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 border border-[#1C1917]/20 rounded-xl text-xs font-medium hover:border-[#1C1917] transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Public Storefront</span>
          </Link>
          <button
            onClick={handleLogout}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2 text-stone-400 hover:text-rose-600 text-xs transition-colors"
          >
            <LogOut size={14} />
            <span>Lock Studio</span>
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <main className={`flex-1 flex flex-col min-w-0 overflow-x-hidden overflow-y-auto ${activeTab === 'pos' ? '' : 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0'}`}>
        {/* Top Header Bar */}
        <header className="bg-white border-b border-[#1C1917]/10 px-4 sm:px-6 py-3 sm:py-4 flex flex-wrap items-center justify-between gap-2 sticky top-0 z-20">
          <div className="min-w-0">
            <span className="hidden sm:block text-[10px] uppercase tracking-[0.25em] text-[#1C1917]/45 truncate">
              Hook &amp; Chain studio, Dallas
            </span>
            <h2 className="text-[26px] sm:text-[28px] font-serif text-[#1C1917] truncate leading-tight">
              {activeTab === 'dashboard' && 'Overview'}
              {activeTab === 'money' && 'Money'}
              {activeTab === 'orders' && 'Orders'}
              {activeTab === 'quotes' && 'Custom Quotes'}
              {activeTab === 'kanban' && 'Production board'}
              {activeTab === 'materials' && 'Materials & stock'}
              {activeTab === 'recipes' && 'Recipes & margins'}
              {activeTab === 'ready-made' && 'Ready-made bags'}
              {activeTab === 'markets' && 'Markets & pop-ups'}
              {activeTab === 'reviews' && 'Reviews'}
              {activeTab === 'customers' && 'Customers'}
              {activeTab === 'pos' && 'In-person register'}
              {activeTab === 'bookkeeping' && 'Bookkeeping'}
              {activeTab === 'settings' && 'Settings'}
            </h2>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <StudioSearch
              orders={orders}
              bags={readyMadeBags}
              onOpenOrder={(order) => setEditOrderModalTarget(order)}
              onOpenBag={(bag) => {
                setActiveTab('ready-made');
                setEditingReadyMadeBag(bag);
                setIsEditReadyMadeModalOpen(true);
              }}
              onFindCustomer={(name) => {
                setActiveTab('orders');
                setOrdersFilter('all');
                setOrdersSearch(name);
              }}
            />
            {isFirebaseSignedIn ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-mono font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                Studio Connected
              </span>
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono text-stone-500 bg-stone-100 border border-stone-200" title="Changes appear when you refresh. Real-time updates are off.">
                <span className="w-1.5 h-1.5 rounded-full bg-stone-400"></span>
                Live updates off
              </span>
            )}

            <button
              onClick={handleLogout}
              className="hidden md:inline-flex min-h-[44px] items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-mono font-medium bg-stone-100 hover:bg-rose-50 text-stone-600 hover:text-rose-700 border border-stone-200 hover:border-rose-200 transition-colors cursor-pointer"
              title="Lock Admin Workspace"
            >
              <LogOut size={12} />
              <span>Lock Studio</span>
            </button>
          </div>
        </header>

        <AdminErrorBoundary key={activeTab} label={activeTab}>
        {/* Tab 1: STUDIO OVERVIEW (Dashboard) */}
        {activeTab === 'dashboard' && (
          <div className="p-3 sm:p-8 space-y-5 sm:space-y-8 max-w-7xl">
            {/* ONE row of 4 KPI cards: Active orders, Ready-to-ship, Balance due, Shortage alerts */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200/70 flex flex-col justify-between">
                <span className="text-xs font-mono uppercase tracking-wider text-stone-500">Active orders</span>
                <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="text-2xl sm:text-3xl font-serif font-bold text-[#1C1917]">{activeOrders.length}</span>
                  <span className="text-xs text-stone-400 font-mono">in pipeline</span>
                </div>
              </div>

              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200/70 flex flex-col justify-between">
                <span className="text-xs font-mono uppercase tracking-wider text-stone-500">Ready-to-ship</span>
                <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="text-2xl sm:text-3xl font-serif font-bold text-[#1C1917]">{activeReadyMadeBags.length}</span>
                  <span className="text-xs text-stone-400 font-mono">in stock</span>
                </div>
              </div>

              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200/70 flex flex-col justify-between">
                <span className="text-xs font-mono uppercase tracking-wider text-stone-500">Balance due</span>
                <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="text-2xl sm:text-3xl font-serif font-bold text-[#1C1917]">${totalBalanceDue.toFixed(2)}</span>
                  <span className="text-xs text-stone-400 font-mono">{owedOrders.length} owed</span>
                </div>
              </div>

              <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col justify-between ${
                lowStockMaterials.length > 0 ? 'bg-amber-50/70 border-amber-200' : 'bg-white border-stone-200/70'
              }`}>
                <span className="text-xs font-mono uppercase tracking-wider text-stone-500">Shortage alerts</span>
                <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className={`text-2xl sm:text-3xl font-serif font-bold ${lowStockMaterials.length > 0 ? 'text-amber-800' : 'text-emerald-700'}`}>
                    {lowStockMaterials.length}
                  </span>
                  <span className="text-xs text-stone-400 font-mono">
                    {lowStockMaterials.length > 0 ? 'unmet demand' : 'stocked'}
                  </span>
                </div>
              </div>
            </div>

            {/* Needs attention today: late or due orders, balances, shortages, reviews */}
            <StudioTodayPanel
              orders={orders.filter((o) => !isOrderDonation(o))}
              lowStockCount={lowStockMaterials.length}
              onOpenOrder={(order) => setEditOrderModalTarget(order)}
              onNavigate={(tab) => setActiveTab(tab)}
            />

            {/* Anonymous website visitor counts */}
            <VisitorStatsCard />

            {/* Low Stock Reorder Watchlist - Active Order Demand */}
            {lowStockMaterials.length > 0 && (
              <div className="bg-white rounded-2xl border border-amber-200/80 overflow-hidden">
                <div className="bg-amber-50/60 px-6 py-4 border-b border-amber-200/60 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-amber-900 font-serif font-bold text-base">
                    <AlertCircle size={18} className="text-amber-600" />
                    <span>Shortage Alerts ({lowStockMaterials.length})</span>
                  </div>
                  <button
                    onClick={() => setActiveTab('materials')}
                    className="text-xs font-mono uppercase text-amber-800 hover:underline cursor-pointer"
                  >
                    Materials &rarr;
                  </button>
                </div>
                <div className="divide-y divide-stone-100">
                  {lowStockMaterials.slice(0, 5).map(m => (
                    <div key={m.id} className="px-6 py-3.5 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-xs text-stone-900">{m.name}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold bg-rose-100 text-rose-800 border border-rose-200">
                            Short by {m.deficit} {m.unit || 'units'}
                          </span>
                        </div>
                        <span className="text-xs text-stone-600 font-mono">
                          Need {m.requiredForOrders} {m.unit || 'units'} across {m.orderCount} order(s) &bull; On hand: {m.stock || 0}
                        </span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-xs font-mono text-rose-600 font-bold">
                          {m.stock} on hand
                        </span>
                        {m.link && (
                          <a
                            href={m.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-stone-500 hover:text-stone-900 text-xs flex items-center gap-1 font-medium bg-stone-100 px-2.5 py-1 rounded-lg"
                          >
                            <span>Order More</span>
                            <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Compact Pipeline Strip & 5-Row Recent Orders */}
            <OrderStatusDashboard
              orders={orders}
              onSetStatus={updateOrderStatus}
              onPrintLabel={(ord) => setShippingLabelOrder(ord)}
              onNavigate={(tab) => {
                if (tab === 'materials') setActiveTab('materials');
                if (tab === 'orders') setActiveTab('orders');
                if (tab === 'kanban') setActiveTab('kanban');
              }}
              onSelectOrder={(orderId) => {
                const found = orders.find(
                  (o) => String(o.id || o.orderId) === String(orderId)
                );
                if (found) setEditOrderModalTarget(found);
              }}
              onDeleteOrder={(ord) => setOrderToDelete(ord)}
              onOrderPaymentUpdated={(updated) => {
                if (updated && updated.id) {
                  const normalizedUpdated = applyOrderPaymentFields(updated);
                  setOrders((prev) =>
                    prev.map((o) =>
                      o.id === normalizedUpdated.id || o.orderId === normalizedUpdated.id
                        ? applyOrderPaymentFields({ ...o, ...normalizedUpdated })
                        : o
                    )
                  );
                  fetchStudioState();
                }
              }}
            />
          </div>
        )}

        {/* Tab: MONEY DASHBOARD (Live Firestore Deposits, Balances Owed, Weekly/Monthly & Chart) */}
        {activeTab === 'money' && (
          <div className="p-6 sm:p-8 space-y-6 max-w-7xl">
            <MoneyDashboard
              orders={orders}
              isLoading={isLoading}
              onNavigateToOwed={() => {
                setOrdersFilter('owed');
                setActiveTab('orders');
              }}
              onOpenSendBalanceLink={(ord) => setBalanceLinkOrder(ord)}
              onOpenPrintInvoice={(ord) => setPrintInvoiceOrder(ord)}
              onSelectOrder={(ord) => handleOpenEditOrderModal(ord)}
            />
            <SalesReport orders={orders} />
          </div>
        )}

        {/* Tab: CUSTOMERS */}
        {activeTab === 'customers' && (
          <div className="p-3 sm:p-8 space-y-6 max-w-5xl">
            <CustomerList
              orders={orders}
              onShowOrders={(name) => {
                setOrdersFilter('all');
                setOrdersSearch(name);
                setActiveTab('orders');
              }}
            />
          </div>
        )}

        {/* Tab: QUOTES & CUSTOM-ITEM PRICE BUILDER */}
        {activeTab === 'quotes' && (
          <div className="p-6 sm:p-8 space-y-6 max-w-7xl">
            <CustomPriceBuilder
              mode="standalone"
              recipes={recipes}
              materials={materials}
              defaultDepositPercent={Number(appSettings?.depositPercent) || 50}
              onOrderCreated={(createdOrder) => {
                const norm = applyOrderPaymentFields(createdOrder);
                setOrders((prev) => [
                  norm,
                  ...prev.filter((o) => String(o.id) !== String(norm.id)),
                ]);
                fetchStudioState();
                showToast(
                  `✅ Created Order #${String(norm.id).slice(-6)} ($${Number(
                    norm.total
                  ).toFixed(2)})`
                );
              }}
              onQuoteSaved={(savedQuote) => {
                showToast(
                  `✅ Saved Quote #${String(savedQuote.id).slice(-6)} for ${
                    savedQuote.customerName
                  }`
                );
              }}
            />

            <QuotesManagerPanel
              onOrderConverted={(convertedOrder) => {
                const norm = applyOrderPaymentFields(convertedOrder);
                setOrders((prev) => [
                  norm,
                  ...prev.filter((o) => String(o.id) !== String(norm.id)),
                ]);
                fetchStudioState();
                showToast(
                  `✅ Converted Quote to Order #${String(norm.id).slice(
                    -6
                  )} — Deposit link ready!`
                );
              }}
            />
          </div>
        )}

        {/* Tab 2: ORDERS MANAGEMENT QUEUE */}
        {activeTab === 'orders' && (
          <div className="p-3 sm:p-8 space-y-6 max-w-7xl">
            {/* Orders Pipeline Bar */}
            <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div className="hidden sm:block">
                  <h3 className="font-serif font-bold text-xl">All orders</h3>
                  <p className="text-xs text-stone-500 mt-1">Custom and ready-made orders, newest first. Use the next-step button on each order to move it along.</p>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto -mx-1 px-1 pb-1 sm:pb-0 [scrollbar-width:none]">
                  <button
                    onClick={handleOpenManualOrderModal}
                    className="shrink-0 min-h-[44px] px-4 py-2 bg-[#1C1814] hover:bg-[#7A5D33] text-[#F5F0E8] rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>New order</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('quotes')}
                    className="shrink-0 min-h-[44px] px-4 py-2 bg-white hover:bg-stone-100 text-[#1C1917] border border-stone-300 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Calculator size={14} className="text-[#7A5D33]" />
                    <span>Quote a price</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('kanban')}
                    className="shrink-0 min-h-[44px] px-4 py-2 bg-white hover:bg-stone-100 text-[#1C1917] border border-stone-300 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Kanban size={14} className="text-[#7A5D33]" />
                    <span>Production board</span>
                  </button>
                  <button
                    onClick={fetchStudioState}
                    className="shrink-0 hidden sm:flex min-h-[44px] px-4 py-2 bg-stone-100 hover:bg-stone-200 rounded-xl text-xs font-medium items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>

              {/* Order Filtering & Search Controls */}
              <div className="space-y-3 mb-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      onClick={() => setOrdersFilter('all')}
                      className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        ordersFilter === 'all'
                          ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      All ({orders.length})
                    </button>
                    <button
                      onClick={() => setOrdersFilter('active')}
                      className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        ordersFilter === 'active'
                          ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      Active Crafting ({activeOrders.length})
                    </button>
                    <button
                      type="button"
                      data-testid="owed-filter-btn"
                      onClick={() => setOrdersFilter('owed')}
                      className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                        ordersFilter === 'owed'
                          ? 'bg-[#1C1917] text-white shadow-xs font-semibold'
                          : 'bg-rose-50 text-rose-900 hover:bg-rose-100 border border-rose-200'
                      }`}
                    >
                      <span>Owed</span>
                      <span
                        data-testid="owed-filter-count-badge"
                        className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                          ordersFilter === 'owed'
                            ? 'bg-amber-400 text-stone-950'
                            : 'bg-rose-200/80 text-rose-950'
                        }`}
                      >
                        {owedOrders.length}
                      </span>
                    </button>
                    <button
                      onClick={() => setOrdersFilter('completed')}
                      className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        ordersFilter === 'completed'
                          ? 'bg-emerald-800 text-white shadow-xs font-semibold'
                          : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
                      }`}
                    >
                      Completed &amp; Settled ({completedOrders.length})
                    </button>
                    <button
                      onClick={() => setOrdersFilter('delayed')}
                      className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        ordersFilter === 'delayed'
                          ? 'bg-amber-800 text-white shadow-xs font-semibold'
                          : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
                      }`}
                    >
                      Delayed / Hold ({orders.filter(o => (o.status || '').toLowerCase().includes('delay')).length})
                    </button>
                    <button
                      onClick={() => setOrdersFilter('donations')}
                      className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                        ordersFilter === 'donations'
                          ? 'bg-amber-900 text-white shadow-xs font-semibold'
                          : 'bg-amber-50/90 text-amber-900 hover:bg-amber-100 border border-amber-300'
                      }`}
                    >
                      <Gift size={13} className={ordersFilter === 'donations' ? 'text-amber-200' : 'text-amber-700'} />
                      <span>Donations ({donationOrders.length})</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-mono text-stone-500">
                    <span data-testid="orders-result-count">
                      Showing <strong className="text-stone-900">{filteredOrders.length}</strong> of {orders.length} orders
                    </span>
                    {hasActiveOrderFilters && (
                      <button
                        type="button"
                        data-testid="orders-clear-filters-btn"
                        onClick={clearOrderFilters}
                        className="min-h-[44px] px-3 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 font-sans font-medium transition-colors cursor-pointer"
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                </div>

                {/* Search + Status Dropdown + Date Range Filter Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-1">
                  <div className="relative sm:col-span-2 lg:col-span-5">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      data-testid="orders-search-input"
                      value={ordersSearch}
                      onChange={(e) => setOrdersSearch(e.target.value)}
                      placeholder="Search customer name, email, order ID, bag name..."
                      className="w-full min-h-[44px] pl-8 pr-7 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#7A5D33]"
                    />
                    {ordersSearch && (
                      <button
                        type="button"
                        onClick={() => setOrdersSearch('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-700 cursor-pointer p-1"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  <div className="lg:col-span-3">
                    <select
                      data-testid="orders-status-filter-select"
                      value={ordersStatusFilter}
                      onChange={(e) => setOrdersStatusFilter(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-700 focus:outline-none focus:border-[#7A5D33] cursor-pointer"
                    >
                      <option value="all">All Statuses</option>
                      <option value="Placed">Placed</option>
                      <option value="Crocheting">Crocheting</option>
                      <option value="Delayed">Delayed / Hold</option>
                      <option value="Shipped">Shipped</option>
                      <option value="Pickup">Ready for Pickup</option>
                      <option value="Picked Up">Picked Up</option>
                      <option value="Completed">Completed &amp; Paid</option>
                      <option value="Donated">Donated (Charity)</option>
                      <option value="Custom">Custom Orders Only</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5 lg:col-span-2">
                    <span className="text-[10px] font-mono uppercase text-stone-400 shrink-0">From</span>
                    <input
                      type="date"
                      data-testid="orders-date-from-input"
                      value={ordersDateFrom}
                      onChange={(e) => setOrdersDateFrom(e.target.value)}
                      className="w-full min-h-[44px] px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-700 focus:outline-none focus:border-[#7A5D33]"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 lg:col-span-2">
                    <span className="text-[10px] font-mono uppercase text-stone-400 shrink-0">To</span>
                    <input
                      type="date"
                      data-testid="orders-date-to-input"
                      value={ordersDateTo}
                      onChange={(e) => setOrdersDateTo(e.target.value)}
                      className="w-full min-h-[44px] px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-700 focus:outline-none focus:border-[#7A5D33]"
                    />
                  </div>
                </div>
              </div>

              {/* Orders Table (Paginated at 25 rows, with "..." row actions menu) */}
              {ordersFilter === 'owed' ? (
                <div
                  data-testid="owed-orders-table-container"
                  className="overflow-x-auto rounded-2xl border border-stone-200/70 bg-white"
                >
                  <table className="w-full min-w-[960px] text-left border-collapse">
                    <thead>
                      <tr className="border-b border-stone-200/70 text-[11px] font-mono uppercase tracking-wider text-stone-500 font-semibold bg-amber-50/40">
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Bag</th>
                        <th className="py-3 px-4 whitespace-nowrap">Total</th>
                        <th className="py-3 px-4 whitespace-nowrap">Paid</th>
                        <th className="py-3 px-4 whitespace-nowrap">Balance Due</th>
                        <th className="py-3 px-4 whitespace-nowrap">Days Since Order</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 text-xs">
                      {filteredOrders.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-stone-500 font-serif">
                            No orders currently have a remaining balance due.
                          </td>
                        </tr>
                      ) : (
                        paginatedOrders.map((o) => {
                          const paymentNorm = normalizeOrderPayments(o);
                          const baseModel = resolveOrderModel(o);
                          const paletteColor = resolveOrderColor(o);
                          const daysSince = getDaysSinceOrder(o);
                          const orderDate = formatOrderDate(o);
                          const isRowMenuOpen = openOrderMenuId === String(o.id);

                          return (
                            <tr
                              key={o.id}
                              data-testid={`owed-order-row-${o.id}`}
                              className="hover:bg-stone-50/80 transition-colors"
                            >
                              <td className="py-3.5 px-4">
                                <div className="font-semibold text-stone-900">
                                  {o.customerName || 'Anonymous Collector'}
                                </div>
                                <div className="text-[11px] text-stone-500 font-mono">
                                  {o.customerEmail || o.customerContact || `#${o.id}`}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-semibold text-stone-900">{baseModel}</div>
                                <div className="text-[11px] text-[#7A5D33] font-medium">
                                  {paletteColor}
                                </div>
                              </td>
                              <td
                                data-testid="owed-row-total"
                                className="py-3.5 px-4 font-mono font-bold text-stone-900 whitespace-nowrap"
                              >
                                ${paymentNorm.total.toFixed(2)}
                              </td>
                              <td
                                data-testid="owed-row-paid"
                                className="py-3.5 px-4 font-mono font-semibold text-emerald-800 whitespace-nowrap"
                              >
                                ${paymentNorm.amountPaid.toFixed(2)}
                              </td>
                              <td
                                data-testid="owed-row-balance-due"
                                className="py-3.5 px-4 font-mono font-bold text-amber-900 whitespace-nowrap"
                              >
                                <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200">
                                  ${paymentNorm.balanceDue.toFixed(2)}
                                </span>
                              </td>
                              <td
                                data-testid="owed-row-days-since"
                                className="py-3.5 px-4 font-mono text-stone-700 whitespace-nowrap"
                              >
                                <span className="font-bold text-stone-900">
                                  {daysSince} {daysSince === 1 ? 'day' : 'days'}
                                </span>
                                <span className="block text-[10px] text-stone-400">
                                  ({orderDate})
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="relative inline-flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
                                  <button
                                    type="button"
                                    data-testid={`owed-row-menu-btn-${o.id}`}
                                    onClick={() => setOpenOrderMenuId(isRowMenuOpen ? null : String(o.id))}
                                    className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-[#1C1917] hover:bg-stone-100 transition-colors cursor-pointer"
                                    title="Order actions"
                                  >
                                    <MoreHorizontal size={16} />
                                  </button>

                                  {isRowMenuOpen && (
                                    <div className="absolute right-0 top-9 w-48 bg-white rounded-xl border border-stone-200/90 shadow-lg py-1 z-30 text-left text-xs">
                                      <button
                                        type="button"
                                        data-testid="owed-row-edit-order-btn"
                                        onClick={() => {
                                          setOpenOrderMenuId(null);
                                          setEditOrderModalTarget(o);
                                        }}
                                        className="w-full px-3.5 py-2 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                                      >
                                        <Edit3 size={13} className="text-stone-500" />
                                        <span>Edit order</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenOrderMenuId(null);
                                          setRecordPaymentOrder(o);
                                        }}
                                        className="w-full px-3.5 py-2 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                                      >
                                        <DollarSign size={13} className="text-[#7A5D33]" />
                                        <span>Record payment</span>
                                      </button>
                                      <button
                                        type="button"
                                        data-testid="owed-row-send-balance-link-btn"
                                        onClick={() => {
                                          setOpenOrderMenuId(null);
                                          setBalanceLinkOrder(o);
                                        }}
                                        className="w-full px-3.5 py-2 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                                      >
                                        <Link2 size={13} className="text-[#7A5D33]" />
                                        <span>Send balance link</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenOrderMenuId(null);
                                          setPrintInvoiceOrder(o);
                                        }}
                                        className="w-full px-3.5 py-2 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                                      >
                                        <Printer size={13} className="text-stone-500" />
                                        <span>Print invoice</span>
                                      </button>
                                      <button
                                        type="button"
                                        data-testid="owed-row-resend-confirmation-btn"
                                        onClick={() => {
                                          setOpenOrderMenuId(null);
                                          setResendConfirmationOrder(o);
                                        }}
                                        className="w-full px-3.5 py-2 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                                      >
                                        <Mail size={13} className="text-[#7A5D33]" />
                                        <span>Resend confirmation</span>
                                      </button>
                                      <div className="my-1 border-t border-stone-100" />
                                      <button
                                        type="button"
                                        data-testid={`owed-row-delete-order-btn-${o.id}`}
                                        onClick={() => {
                                          setOpenOrderMenuId(null);
                                          setOrderToDelete(o);
                                        }}
                                        className="w-full px-3.5 py-2 text-left text-rose-700 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                                      >
                                        <Trash2 size={13} className="text-rose-600" />
                                        <span>Delete order</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <>
                  {/* Mobile Stacked Order Cards (< md) */}
                  <div
                    data-testid="mobile-orders-card-list"
                    className="md:hidden space-y-3"
                  >
                    {filteredOrders.length === 0 ? (
                      <div className="p-6 text-center text-stone-500 font-serif bg-stone-50/60 rounded-2xl border border-stone-200">
                        No orders matching &quot;{ordersFilter}&quot; filter criteria.
                      </div>
                    ) : (
                      paginatedOrders.map((o) => {
                        const seqNumber = orderNumberMap.get(String(o.id || o.orderId)) ?? 0;
                        const baseModel = resolveOrderModel(o);
                        const paletteColor = resolveOrderColor(o);
                        const orderDate = formatOrderDate(o);
                        const paymentNorm = normalizeOrderPayments(o);
                        const isOrderDonation =
                          String(o.status || '').toLowerCase().includes('donat') ||
                          String(o.orderType || o.tenderType || '').toUpperCase() === 'DONATION' ||
                          String(o.notes || '').toLowerCase().includes('donation') ||
                          String(o.notes || '').toLowerCase().includes('tax write-off') ||
                          String(o.customerName || '').toLowerCase().includes('(donation)');

                        return (
                          <div
                            key={o.id}
                            data-testid={`mobile-order-card-${o.id}`}
                            className="p-4 rounded-2xl border border-stone-200 bg-[#FAF8F5]/70 space-y-3 shadow-2xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono font-bold text-sm text-stone-900">
                                    #{seqNumber}
                                  </span>
                                  <span className="text-[11px] font-mono text-stone-500">
                                    {orderDate}
                                  </span>
                                  {(o.orderType === 'Custom' || o.isCustomOrder || o.category === 'Custom' || o.source === 'quote_conversion') && (
                                    <span className="px-1.5 py-0.5 rounded bg-teal-50 text-[#0D5C63] border border-teal-200 text-[10px] font-mono font-bold uppercase">
                                      Custom
                                    </span>
                                  )}
                                </div>
                                <div className="font-semibold text-sm text-stone-900 mt-0.5">
                                  {o.customerName || 'Anonymous Collector'}
                                </div>
                                <div className="text-xs text-stone-500 font-mono break-all">
                                  {o.customerEmail || o.customerContact || 'No contact email'}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="font-mono font-bold text-sm text-stone-900 block">
                                  ${paymentNorm.total.toFixed(2)}
                                </span>
                                <span className="inline-flex items-center gap-1 font-mono text-[10px] capitalize text-stone-600 mt-0.5">
                                  {isPickupOrder(o) ? <Clock size={11} /> : <Truck size={11} />}
                                  {isPickupOrder(o) ? 'Studio Pickup' : 'Shipping'}
                                </span>
                              </div>
                            </div>

                            <div className="p-2.5 rounded-xl bg-white border border-stone-200/80 text-xs">
                              <div className="font-semibold text-stone-900">{baseModel}</div>
                              <div className="text-[11px] text-[#7A5D33] font-medium mt-0.5">
                                {paletteColor}
                                {o.hardwareColor && o.hardwareColor !== 'None' ? ` • ${o.hardwareColor}` : ''}
                                {o.handleStyle ? ` • ${o.handleStyle}` : ''}
                              </div>
                            </div>

                            {!isOrderDonation && (
                              <OrderQuickActions
                                order={o}
                                onSetStatus={updateOrderStatus}
                                onPrintLabel={(ord) => setShippingLabelOrder(ord)}
                              />
                            )}

                            {!isOrderDonation && (
                              <OrderPaymentSummary
                                order={o}
                                onOpenRecordPayment={(ord) => setRecordPaymentOrder(ord)}
                                onOpenBalanceLink={(ord) => setBalanceLinkOrder(ord)}
                                onOpenPrintInvoice={(ord) => setPrintInvoiceOrder(ord)}
                                onOpenShippingLabel={(ord) => setShippingLabelOrder(ord)}
                                onOpenEditOrder={(ord) => setEditOrderModalTarget(ord)}
                                onOrderUpdated={(updatedOrd) => {
                                  if (updatedOrd && updatedOrd.id) {
                                    const norm = applyOrderPaymentFields(updatedOrd);
                                    setOrders((prev) =>
                                      prev.map((item) =>
                                        String(item.id || item.orderId) === String(norm.id)
                                          ? applyOrderPaymentFields({ ...item, ...norm })
                                          : item
                                      )
                                    );
                                    showToast(`✅ Order #${String(norm.id).slice(-6)} updated (${norm.status || 'Saved'}).`);
                                  }
                                }}
                              />
                            )}

                            <div className="grid grid-cols-1 gap-2 pt-1">
                              {!isOrderDonation && (
                                <select
                                  aria-label={`Order status for ${o.id}`}
                                  value={o.status || 'Placed'}
                                  onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                                  className="w-full min-h-[44px] px-3 py-2 border border-stone-200 rounded-xl text-xs font-medium bg-white text-stone-800 focus:outline-none focus:border-[#7A5D33]"
                                >
                                  <option value="Placed">Placed</option>
                                  <option value="Crocheting">Crocheting</option>
                                  <option value="Delayed">Delayed / Hold</option>
                                  <option value="Shipped">Shipped</option>
                                  <option value="Pickup">Ready for Pickup</option>
                                  <option value="Picked Up">Picked Up</option>
                                  <option value="Completed">Completed &amp; Paid</option>
                                  <option value="Donated">Donated (Charity)</option>
                                </select>
                              )}

                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditOrderModal(o)}
                                  className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-stone-800 text-xs font-mono font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <FileText size={13} />
                                  <span>Details</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setResendConfirmationOrder(o)}
                                  className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-[#7A5D33] text-xs font-mono font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <Mail size={13} />
                                  <span>Resend Email</span>
                                </button>
                                <button
                                  type="button"
                                  data-testid={`mobile-delete-order-btn-${o.id}`}
                                  onClick={() => setOrderToDelete(o)}
                                  className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <Trash2 size={13} />
                                  <span>Delete order</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Desktop Table (>= md) */}
                  <div className="hidden md:block overflow-x-auto rounded-2xl border border-stone-200/70 bg-white">
                    <table className="w-full min-w-[960px] text-left border-collapse">
                      <thead>
                        <tr className="border-b border-stone-200/70 text-[11px] font-mono uppercase tracking-wider text-stone-500 font-semibold bg-stone-50/40">
                          <th className="py-3 px-4 w-[110px] whitespace-nowrap">Order / Date</th>
                          <th className="py-3 px-4 min-w-[170px] max-w-[210px]">Customer</th>
                          <th className="py-3 px-4 min-w-[160px] max-w-[200px]">Model &amp; Palette</th>
                          <th className="py-3 px-4 w-[100px] whitespace-nowrap">Total</th>
                          <th className="py-3 px-4 w-[120px] whitespace-nowrap">Delivery</th>
                          <th className="py-3 px-4 w-[150px] whitespace-nowrap">Current Status</th>
                          <th className="py-3 px-4 w-[90px] text-right whitespace-nowrap">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 text-xs">
                        {filteredOrders.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-stone-500 font-serif">
                              No orders matching &quot;{ordersFilter}&quot; filter criteria.
                            </td>
                          </tr>
                        ) : (
                          paginatedOrders.map((o) => {
                            const seqNumber = orderNumberMap.get(String(o.id || o.orderId)) ?? 0;
                            const baseModel = resolveOrderModel(o);
                            const paletteColor = resolveOrderColor(o);
                            const orderDate = formatOrderDate(o);
                            const isRowMenuOpen = openOrderMenuId === String(o.id);

                            return (
                              <tr key={o.id} className="hover:bg-stone-50/80 transition-colors">
                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  <div className="font-mono font-bold text-sm text-stone-900 tracking-tight" title={`ID: ${o.id || o.orderId}`}>
                                    #{seqNumber}
                                  </div>
                                  <div className="text-[11px] text-stone-500 font-sans font-normal mt-0.5">
                                    {orderDate}
                                  </div>
                                </td>
                                <td className="py-3.5 px-4 min-w-[170px] max-w-[210px] break-words">
                                  <div className="font-medium text-stone-900 break-words">{o.customerName || 'Anonymous Collector'}</div>
                                  <div className="text-xs text-stone-500 font-mono truncate max-w-[190px]" title={o.customerEmail || o.customerContact || ''}>
                                    {o.customerEmail || o.customerContact || 'No contact email'}
                                  </div>
                                </td>
                                <td className="py-3.5 px-4 min-w-[160px] max-w-[200px] break-words">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-semibold text-stone-900 break-words">{baseModel}</span>
                                    {(o.orderType === 'Custom' || o.isCustomOrder || o.category === 'Custom' || o.source === 'quote_conversion') && (
                                      <span className="px-1.5 py-0.5 rounded bg-teal-50 text-[#0D5C63] border border-teal-200 text-[10px] font-mono font-bold uppercase">
                                        Custom
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[#7A5D33] font-medium font-sans mt-0.5 break-words">
                                    {paletteColor}
                                    {o.hardwareColor && o.hardwareColor !== 'None' ? ` • ${o.hardwareColor}` : ''}
                                    {o.handleStyle ? ` • ${o.handleStyle}` : ''}
                                  </div>
                                  {(o.estimatedShipTime || o.estimatedTimeline) && (
                                    <div className="text-[10px] font-mono text-stone-500 mt-0.5">
                                      Est. ship: {o.estimatedShipTime || o.estimatedTimeline}
                                    </div>
                                  )}
                                </td>
                                {/* Order Total / Deposit & Balance Summary / Donation FMV */}
                                <td className="py-3.5 px-4 font-mono text-stone-900">
                                  {(() => {
                                    const isOrderDonation =
                                      String(o.status || '').toLowerCase().includes('donat') ||
                                      String(o.orderType || o.tenderType || '').toUpperCase() === 'DONATION' ||
                                      String(o.notes || '').toLowerCase().includes('donation') ||
                                      String(o.notes || '').toLowerCase().includes('tax write-off') ||
                                      String(o.customerName || '').toLowerCase().includes('(donation)');

                                    const fmvMatch = String(o.notes || '').match(/fmv:\s*\$?([0-9.]+)/i);
                                    const parsedFmv = fmvMatch ? parseFloat(fmvMatch[1]) : undefined;
                                    const donationFmv = Number(o.retailValue) || parsedFmv || 80;

                                    if (isOrderDonation) {
                                      return (
                                        <div>
                                          <span className="text-stone-400 text-xs">$0.00</span>
                                          <span className="block text-[10px] font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded mt-0.5" title="Charitable Tax Deduction Fair Market Value">
                                            ${donationFmv.toFixed(2)} FMV
                                          </span>
                                        </div>
                                      );
                                    }
                                    const paymentNorm = normalizeOrderPayments(o);
                                    return (
                                      <div className="min-w-[230px]">
                                        <div className="font-bold text-stone-900">
                                          ${paymentNorm.total.toFixed(2)}
                                        </div>
                                        <OrderPaymentSummary
                                          order={o}
                                          compact
                                          hideActionButtons
                                          onOpenRecordPayment={(ord) => setRecordPaymentOrder(ord)}
                                          onOpenBalanceLink={(ord) => setBalanceLinkOrder(ord)}
                                          onOpenPrintInvoice={(ord) => setPrintInvoiceOrder(ord)}
                                          onOpenShippingLabel={(ord) => setShippingLabelOrder(ord)}
                                          onOpenEditOrder={(ord) => setEditOrderModalTarget(ord)}
                                          onOrderUpdated={(updatedOrd) => {
                                            if (updatedOrd && updatedOrd.id) {
                                              const norm = applyOrderPaymentFields(updatedOrd);
                                              setOrders((prev) =>
                                                prev.map((item) =>
                                                  String(item.id || item.orderId) === String(norm.id)
                                                    ? applyOrderPaymentFields({ ...item, ...norm })
                                                    : item
                                                )
                                              );
                                              showToast(`✅ Order #${String(norm.id).slice(-6)} updated (${norm.status || 'Saved'}).`);
                                            }
                                          }}
                                        />
                                      </div>
                                    );
                                  })()}
                                </td>
                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  <span className="inline-flex items-center gap-1 font-mono text-[11px] capitalize text-stone-600">
                                    {isPickupOrder(o) ? <Clock size={12} /> : <Truck size={12} />}
                                    {o.deliveryMethod || 'Studio Pickup'}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  {(() => {
                                    const isOrderDonation =
                                      String(o.status || '').toLowerCase().includes('donat') ||
                                      String(o.orderType || o.tenderType || '').toUpperCase() === 'DONATION' ||
                                      String(o.notes || '').toLowerCase().includes('donation') ||
                                      String(o.notes || '').toLowerCase().includes('tax write-off') ||
                                      String(o.customerName || '').toLowerCase().includes('(donation)');

                                    if (isOrderDonation) {
                                      return (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold bg-amber-100 text-amber-900 border border-amber-300">
                                          <Gift size={11} className="text-amber-700" />
                                          <span>Donated (Charity)</span>
                                        </span>
                                      );
                                    }

                                    return (
                                      <select
                                        value={o.status || 'Placed'}
                                        onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                                        className={`min-h-[38px] px-2.5 py-1 border rounded-lg text-xs font-medium focus:outline-none focus:border-[#7A5D33] cursor-pointer ${
                                          o.status === 'Completed' || o.status === 'Paid & Complete' || o.status === 'Picked Up'
                                            ? 'bg-emerald-50 text-emerald-900 border-emerald-300 font-semibold'
                                            : 'bg-stone-100 text-stone-800 border-stone-200'
                                        }`}
                                      >
                                        <option value="Placed">Placed</option>
                                        <option value="Crocheting">Crocheting</option>
                                        <option value="Delayed">Delayed / Hold</option>
                                        <option value="Shipped">Shipped</option>
                                        <option value="Pickup">Ready for Pickup</option>
                                        <option value="Picked Up">Picked Up</option>
                                        <option value="Completed">Completed &amp; Paid</option>
                                        <option value="Donated">Donated (Charity)</option>
                                      </select>
                                    );
                                  })()}
                                </td>
                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                  <div className="relative inline-flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                                    {!isOrderDonation(o) && (
                                      <OrderQuickActions
                                        order={o}
                                        onSetStatus={updateOrderStatus}
                                        onPrintLabel={(ord) => setShippingLabelOrder(ord)}
                                        className="justify-end"
                                      />
                                    )}
                                    <button
                                      type="button"
                                      data-testid={`delete-order-btn-${o.id}`}
                                      onClick={() => setOrderToDelete(o)}
                                      className="w-10 h-10 rounded-lg text-rose-700 hover:bg-rose-50 border border-rose-200/80 flex items-center justify-center transition-colors cursor-pointer"
                                      title="Delete order"
                                      aria-label="Delete order"
                                    >
                                      <Trash2 size={14} className="text-rose-600" />
                                    </button>
                                    <button
                                      type="button"
                                      data-testid={`order-row-menu-btn-${o.id}`}
                                      onClick={() => setOpenOrderMenuId(isRowMenuOpen ? null : String(o.id))}
                                      className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-[#1C1917] hover:bg-stone-100 transition-colors cursor-pointer"
                                      title="Order actions"
                                    >
                                      <MoreHorizontal size={16} />
                                    </button>

                                    {isRowMenuOpen && (
                                      <div className="absolute right-0 top-9 w-48 bg-white rounded-xl border border-stone-200/90 shadow-lg py-1 z-30 text-left text-xs">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenOrderMenuId(null);
                                            setEditOrderModalTarget(o);
                                          }}
                                          className="w-full px-3.5 py-2 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                                        >
                                          <Edit3 size={13} className="text-stone-500" />
                                          <span>Edit order</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenOrderMenuId(null);
                                            setRecordPaymentOrder(o);
                                          }}
                                          className="w-full px-3.5 py-2 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                                        >
                                          <DollarSign size={13} className="text-[#7A5D33]" />
                                          <span>Record payment</span>
                                        </button>
                                        {normalizeOrderPayments(o).balanceDue > 0 && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenOrderMenuId(null);
                                              setBalanceLinkOrder(o);
                                            }}
                                            className="w-full px-3.5 py-2 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                                          >
                                            <Link2 size={13} className="text-[#7A5D33]" />
                                            <span>Send balance link</span>
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenOrderMenuId(null);
                                            setPrintInvoiceOrder(o);
                                          }}
                                          className="w-full px-3.5 py-2 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                                        >
                                          <Printer size={13} className="text-stone-500" />
                                          <span>Print invoice</span>
                                        </button>
                                        {!isPickupOrder(o) && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenOrderMenuId(null);
                                              setShippingLabelOrder(o);
                                            }}
                                            data-testid={`order-row-label-btn-${o.id}`}
                                            className="w-full px-3.5 py-2 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                                          >
                                            <Truck size={13} className="text-stone-500" />
                                            <span>Shipping label</span>
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenOrderMenuId(null);
                                            handleOpenEditOrderModal(o);
                                          }}
                                          className="w-full px-3.5 py-2 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                                        >
                                          <FileText size={13} className="text-stone-500" />
                                          <span>Order details</span>
                                        </button>
                                        {(o.status === 'Completed' || o.status === 'Paid & Complete') && !o.archivedToBookkeeping && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenOrderMenuId(null);
                                              handleMoveOrderToBookkeeping(o.id);
                                            }}
                                            className="w-full px-3.5 py-2 text-left text-emerald-800 hover:bg-emerald-50 flex items-center gap-2 cursor-pointer"
                                          >
                                            <Receipt size={13} className="text-emerald-600" />
                                            <span>Move to Ledger</span>
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          data-testid={`order-row-resend-confirmation-btn-${o.id}`}
                                          onClick={() => {
                                            setOpenOrderMenuId(null);
                                            setResendConfirmationOrder(o);
                                          }}
                                          className="w-full px-3.5 py-2 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                                        >
                                          <Mail size={13} className="text-[#7A5D33]" />
                                          <span>Resend confirmation</span>
                                        </button>
                                        {o.customerEmail && (
                                          <a
                                            href={`mailto:${o.customerEmail}?subject=Hook %26 Chain Order Update (${o.id})`}
                                            onClick={() => setOpenOrderMenuId(null)}
                                            className="w-full px-3.5 py-2 text-left text-stone-700 hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                                          >
                                            <Mail size={13} className="text-stone-500" />
                                            <span>Email customer</span>
                                          </a>
                                        )}
                                        <div className="my-1 border-t border-stone-100" />
                                        <button
                                          type="button"
                                          data-testid={`order-menu-delete-btn-${o.id}`}
                                          onClick={() => {
                                            setOpenOrderMenuId(null);
                                            setOrderToDelete(o);
                                          }}
                                          className="w-full px-3.5 py-2 text-left text-rose-700 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                                        >
                                          <Trash2 size={13} className="text-rose-600" />
                                          <span>Delete order</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* 25-Row Pagination Controls */}
              {filteredOrders.length > ORDERS_PAGE_SIZE && (
                <div className="mt-4 pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                  <span>
                    Showing {(safeOrdersPage - 1) * ORDERS_PAGE_SIZE + 1}&ndash;
                    {Math.min(safeOrdersPage * ORDERS_PAGE_SIZE, filteredOrders.length)} of {filteredOrders.length} orders
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safeOrdersPage <= 1}
                      onClick={() => setOrdersPage((p) => Math.max(1, p - 1))}
                      className="min-h-[44px] px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-mono"
                    >
                      Previous
                    </button>
                    <span className="font-mono text-stone-600 px-1">
                      Page {safeOrdersPage} of {totalOrderPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeOrdersPage >= totalOrderPages}
                      onClick={() => setOrdersPage((p) => Math.min(totalOrderPages, p + 1))}
                      className="min-h-[44px] px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-mono"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab: PRODUCTION KANBAN BOARD */}
        {activeTab === 'kanban' && (
          <div className="p-6 sm:p-8 space-y-6 max-w-7xl">
            <ProductionKanbanBoard
              orders={orders}
              onOrderUpdated={(orderId, newStatus) => {
                updateOrderStatus(orderId, newStatus);
              }}
              onOrderPaymentUpdated={(updated) => {
                if (updated && updated.id) {
                  const normalizedUpdated = applyOrderPaymentFields(updated);
                  setOrders((prev) =>
                    prev.map((o) =>
                      o.id === normalizedUpdated.id || o.orderId === normalizedUpdated.id
                        ? applyOrderPaymentFields({ ...o, ...normalizedUpdated })
                        : o
                    )
                  );
                  fetchStudioState();
                }
              }}
            />
          </div>
        )}

        {/* Tab 3: RAW MATERIALS & HARDWARE CATALOG */}
        {activeTab === 'materials' && (
          <div className="p-6 sm:p-8 space-y-6 max-w-7xl">
            {/* Header & Actions */}
            <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h3 className="font-serif font-bold text-xl">Studio Materials Matrix</h3>
                  <p className="text-xs text-stone-500 mt-1">
                    Manage yarn skeins, T-shirt yarn palettes, metal hardware, and packaging with unit COGS and stock tracking.
                  </p>
                </div>
                <button
                  onClick={() => setIsAddMaterialModalOpen(true)}
                  className="px-4 py-2.5 bg-[#1C1917] hover:bg-[#7A5D33] text-white rounded-xl text-xs font-mono uppercase tracking-wider flex items-center gap-2 self-start sm:self-auto transition-colors"
                >
                  <Plus size={15} />
                  <span>Add New Material</span>
                </button>
              </div>

              {/* Filters & Search */}
              <div className="flex flex-col sm:flex-row gap-3 mb-6">
                <div className="relative flex-1">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={materialSearchQuery}
                    onChange={(e) => setMaterialSearchQuery(e.target.value)}
                    placeholder="Search materials, colors, or brands..."
                    className="w-full pl-9 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#7A5D33]"
                  />
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
                  <Filter size={14} className="text-stone-400 shrink-0" />
                  <div className="flex gap-1.5">
                    {materialCategories.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setMaterialCategoryFilter(cat)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                          materialCategoryFilter === cat
                            ? 'bg-[#1C1917] text-white'
                            : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Materials Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-stone-200 text-xs font-mono uppercase tracking-wider text-stone-700 font-semibold">
                      <th className="py-3 px-4">Material / Color</th>
                      <th className="py-3 px-4">Category &amp; Brand</th>
                      <th className="py-3 px-4">Current Stock</th>
                      <th className="py-3 px-4">Unit COGS</th>
                      <th className="py-3 px-4">Retail Surcharge</th>
                      <th className="py-3 px-4">Bag COGS &amp; Margin</th>
                      <th className="py-3 px-4">Supplier</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-xs">
                    {filteredMaterials.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-stone-600 font-serif font-medium">
                          No matching materials found in this category.
                        </td>
                      </tr>
                    ) : (
                      filteredMaterials.map((m) => {
                        const shortageItem = lowStockMaterials.find(alert => alert.id === m.id);
                        const hasShortage = Boolean(shortageItem);
                        const unitCost = Number(m.unitCost || m.cost || 0);
                        const surcharge = Number(m.retailSurcharge || m.premiumSurcharge || 0);
                        const isYarn = m.category === 'Yarn' || m.unit === 'skein';

                        // Sam Clutch Economics
                        const samYarnCogs = 1.8 * unitCost;
                        const samTotalCogs = samYarnCogs + 5.41;
                        const samRetail = 80 + surcharge;
                        const samProfit = samRetail - samTotalCogs;
                        const samMargin = samRetail > 0 ? (samProfit / samRetail) * 100 : 0;

                        // Chelsea Economics
                        const chelseaYarnCogs = 2.8 * unitCost;
                        const chelseaTotalCogs = chelseaYarnCogs + 8.50;
                        const chelseaRetail = 140 + surcharge;
                        const chelseaProfit = chelseaRetail - chelseaTotalCogs;
                        const chelseaMargin = chelseaRetail > 0 ? (chelseaProfit / chelseaRetail) * 100 : 0;

                        return (
                          <tr key={m.id} className={`transition-colors ${hasShortage ? 'bg-amber-50/40 hover:bg-amber-50/70' : 'hover:bg-stone-50/80'}`}>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                {m.hex && (
                                  <span
                                    className="w-3.5 h-3.5 rounded-full border border-stone-300 shadow-2xs shrink-0"
                                    style={{ backgroundColor: m.hex }}
                                  />
                                )}
                                <span className="font-semibold text-stone-900">{m.name}</span>
                                {hasShortage && (
                                  <span className="text-[9.5px] px-2 py-0.5 rounded-full font-mono font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                    Short by {shortageItem?.deficit}
                                  </span>
                                )}
                              </div>
                              {m.color && <div className="text-xs text-stone-700 font-mono font-medium">Color: {m.color}</div>}
                              {hasShortage && (
                                <div className="text-[10px] text-amber-800 font-mono mt-0.5">
                                  Need {shortageItem?.requiredForOrders} for {shortageItem?.orderCount} active order(s)
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <span className="inline-block px-2 py-0.5 rounded bg-stone-100 text-stone-700 text-[11px] font-mono">
                                {m.category || 'General'}
                              </span>
                              {m.brand && <div className="text-[10px] text-stone-400 font-mono mt-0.5">{m.brand}</div>}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <input
                                  type="number"
                                  min={0}
                                  value={m.stock ?? 0}
                                  onChange={(e) => handleUpdateMaterialStock(m.id, Number(e.target.value))}
                                  className={`w-16 px-2 py-1 text-center font-mono border rounded-lg text-xs font-bold ${
                                    hasShortage
                                      ? 'border-rose-400 bg-rose-50 text-rose-700'
                                      : 'border-stone-200 bg-white text-stone-900'
                                  }`}
                                />
                                <span className="text-xs text-stone-700 font-mono font-medium">{m.unit || 'pcs'}</span>
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono font-medium text-stone-700">
                              ${unitCost.toFixed(2)}
                            </td>
                            <td className="py-3 px-4 font-mono font-bold text-[#7A5D33]">
                              +${surcharge.toFixed(2)}
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px]">
                              {isYarn ? (
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-stone-500 font-sans">Sam:</span>
                                    <span className="font-bold text-stone-800">${samTotalCogs.toFixed(2)} COG</span>
                                    <span className={`px-1.5 py-0.5 rounded font-bold ${samMargin >= 70 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                                      {Math.round(samMargin)}%
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-stone-500 font-sans">Chelsea:</span>
                                    <span className="font-bold text-stone-800">${chelseaTotalCogs.toFixed(2)} COG</span>
                                    <span className={`px-1.5 py-0.5 rounded font-bold ${chelseaMargin >= 70 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                                      {Math.round(chelseaMargin)}%
                                    </span>
                                  </div>
                                </div>
                              ) : (
                                <span className="text-stone-700 font-sans italic text-xs font-medium">Hardware / Notion</span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              {m.link ? (
                                <a
                                  href={m.link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-stone-500 hover:text-stone-900 flex items-center gap-1 text-[11px]"
                                >
                                  <span>Order Link</span>
                                  <ExternalLink size={12} />
                                </a>
                              ) : (
                                <span className="text-stone-300">&mdash;</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditMaterial(m)}
                                  className="p-1.5 text-stone-400 hover:text-[#7A5D33] rounded-lg hover:bg-emerald-50 transition-colors cursor-pointer"
                                  title="Edit Material Specs"
                                >
                                  <Edit3 size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMaterial(m.id, m.name)}
                                  className="p-1.5 text-stone-300 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                                  title="Delete Material"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Edit Raw Material Modal */}
            <EditMaterialModal
              isOpen={isEditMaterialModalOpen}
              onClose={() => {
                setIsEditMaterialModalOpen(false);
                setEditingMaterial(null);
              }}
              material={editingMaterial}
              onSave={handleSaveEditedMaterial}
            />
          </div>
        )}

        {/* Tab 4: RECIPES MATRIX & COSTING */}
        {activeTab === 'recipes' && (
          <div className="p-6 sm:p-8 max-w-7xl">
            <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs">
              <RecipeBuilderMatrix
                recipes={recipes}
                materials={materials}
                onUpdateRecipe={async (id, data) => {
                  setRecipes(prev => {
                    const exists = prev.some(r => r.id === id);
                    if (exists) {
                      return prev.map(r => r.id === id ? { ...r, ...data } : r);
                    }
                    return [...prev, { ...data, id }];
                  });
                  await updateFirestoreRecipe(id, data).catch(console.warn);
                  await syncServerEntity('recipes', id, data);
                  showToast('Master Recipe specifications updated.');
                }}
                onAddRecipe={async (newRecipe) => {
                  const id = newRecipe.id || `recipe-custom-${Date.now()}`;
                  const payload = { ...newRecipe, id };
                  setRecipes(prev => [...prev.filter(r => r.id !== id), payload]);
                  await updateFirestoreRecipe(id, payload).catch(console.warn);
                  await syncServerEntity('recipes', id, payload);
                  showToast(`Master Recipe "${payload.name}" created.`);
                }}
                onDeleteRecipe={async (id) => {
                  setRecipes(prev => prev.filter(r => r.id !== id));
                  await deleteFirestoreRecipe(id).catch(console.warn);
                  await syncServerEntity('recipes', id, null, 'delete');
                  showToast('Master Recipe permanently deleted.');
                }}
              />
            </div>
          </div>
        )}

        {/* Tab 5: READY-MADE BAGS INVENTORY */}
        {activeTab === 'ready-made' && (
          <div className="p-6 sm:p-8 space-y-6 max-w-7xl">
            <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                <div>
                  <h3 className="font-serif font-bold text-xl">Ready-To-Ship Studio Catalog</h3>
                  <p className="text-xs text-stone-500 mt-1">
                    Finished artisan bags available for immediate dispatch or in-person market acquisition.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    data-testid="open-quick-add-bag"
                    onClick={() => setIsQuickAddOpen(true)}
                    className="min-h-[44px] px-4 py-2.5 bg-[#1C1814] hover:bg-[#7A5D33] text-[#F5F0E8] rounded-xl text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Camera size={15} />
                    <span>Add a bag</span>
                  </button>
                  <button
                    onClick={() => setIsReadyMadeModalOpen(true)}
                    className="min-h-[44px] px-4 py-2.5 bg-white hover:bg-stone-100 text-[#1C1814] border border-stone-300 rounded-xl text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Plus size={15} />
                    <span>Full builder (materials &amp; cost)</span>
                  </button>
                </div>
              </div>

              {/* Ready-Made Production & Live Inventory Callout */}
              <div className="mb-6 p-4 bg-[#FAF8F5] border border-stone-200/90 rounded-2xl flex items-start gap-3.5 shadow-2xs">
                <div className="w-9 h-9 rounded-xl bg-white border border-stone-200 flex items-center justify-center text-[#7A5D33] shrink-0 mt-0.5 shadow-2xs">
                  <Package size={18} />
                </div>
                <div className="space-y-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif font-bold text-stone-900 text-sm">
                      Ready-Made Production &amp; Live Inventory Hub
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      Synchronized to Boutique &amp; POS
                    </span>
                  </div>
                  <p className="text-stone-600 leading-relaxed">
                    To craft a new ready-to-ship bag, click <strong className="text-stone-900">"Build Ready-Made Item"</strong> above. Formulate the piece by selecting your silhouette recipe, fiber colorway, and hardware.
                  </p>
                  <p className="text-stone-500 text-[11px] font-mono">
                    &bull; <strong>Inventory Location:</strong> Finished bag stock is tracked directly in this catalog and automatically syncs to your online <strong>Boutique</strong> and <strong>POS Register</strong>.<br />
                    &bull; <strong>Raw Materials:</strong> Fiber skeins and metal rings consumed are automatically deducted from your <strong>Materials &amp; Stock</strong> matrix.
                  </p>
                </div>
              </div>

              {/* Ready-Made Filter Controls */}
              <div className="flex flex-wrap items-center gap-2 mb-6 p-1.5 bg-stone-50 border border-stone-200/80 rounded-xl">
                <button
                  type="button"
                  onClick={() => setReadyMadeFilter('all')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-medium transition-all cursor-pointer flex items-center gap-2 ${
                    readyMadeFilter === 'all'
                      ? 'bg-stone-900 text-white shadow-2xs'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
                  }`}
                >
                  <span>All Pieces</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${readyMadeFilter === 'all' ? 'bg-stone-700 text-stone-200' : 'bg-stone-200/80 text-stone-600'}`}>
                    {readyMadeBags.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setReadyMadeFilter('active')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-medium transition-all cursor-pointer flex items-center gap-2 ${
                    readyMadeFilter === 'active'
                      ? 'bg-emerald-800 text-white shadow-2xs'
                      : 'text-stone-600 hover:text-emerald-900 hover:bg-emerald-50'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                  <span>Active &amp; In Stock</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${readyMadeFilter === 'active' ? 'bg-emerald-950 text-emerald-200' : 'bg-emerald-100 text-emerald-800'}`}>
                    {activeReadyMadeBags.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setReadyMadeFilter('donated')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-medium transition-all cursor-pointer flex items-center gap-2 ${
                    readyMadeFilter === 'donated'
                      ? 'bg-amber-900 text-white shadow-2xs'
                      : 'text-amber-900 hover:text-amber-950 hover:bg-amber-50'
                  }`}
                >
                  <Gift size={13} className={readyMadeFilter === 'donated' ? 'text-amber-200' : 'text-amber-700'} />
                  <span>Donated Pieces</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${readyMadeFilter === 'donated' ? 'bg-amber-950 text-amber-200' : 'bg-amber-100 text-amber-900'}`}>
                    {donatedReadyMadeBags.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setReadyMadeFilter('phased-out')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-medium transition-all cursor-pointer flex items-center gap-2 ${
                    readyMadeFilter === 'phased-out'
                      ? 'bg-stone-800 text-white shadow-2xs'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-stone-400"></span>
                  <span>Phased Out / Vault Archive</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${readyMadeFilter === 'phased-out' ? 'bg-stone-900 text-stone-200' : 'bg-stone-100 text-stone-700'}`}>
                    {phasedOutReadyMadeBags.length}
                  </span>
                </button>
              </div>

              {/* Ready-Made Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredReadyMadeBags.length === 0 ? (
                  <div className="col-span-full py-16 text-center bg-stone-50/60 rounded-2xl border border-stone-200/80">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-white border border-stone-200 flex items-center justify-center text-xl mb-3">
                      👜
                    </div>
                    <h4 className="font-serif font-bold text-stone-900">
                      {readyMadeFilter === 'phased-out'
                        ? 'No phased out bags in the studio archive.'
                        : readyMadeFilter === 'active'
                        ? 'No active ready-made bags in inventory.'
                        : 'No ready-made bags cataloged.'}
                    </h4>
                    <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1 mb-4 font-sans">
                      {readyMadeFilter === 'phased-out'
                        ? 'Items that reach 0 stock or are phased out will appear in this archive vault.'
                        : 'Click "Build Ready-Made Item" to formulate a 1-of-1 handcrafted piece.'}
                    </p>
                    {readyMadeFilter !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setReadyMadeFilter('all')}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-mono text-stone-700 bg-white border border-stone-200 hover:bg-stone-50 cursor-pointer"
                      >
                        View All Pieces ({readyMadeBags.length})
                      </button>
                    )}
                  </div>
                ) : (
                  filteredReadyMadeBags.map((bag) => {
                    const isPhased = isBagPhasedOut(bag);
                    const stock = Number(bag.stock ?? bag.Current_Stock ?? 0);
                    const photoSrc = bag.photoUrl || bag.imageUrl || (Array.isArray((bag as any).photos) ? (bag as any).photos[0] : undefined) || bag.galleryImages?.[0];

                    return (
                      <div
                        key={bag.id}
                        className={`bg-stone-50/70 border rounded-2xl p-4 flex flex-col justify-between transition-all ${
                          isPhased
                            ? 'border-stone-200/70 opacity-90 hover:opacity-100 bg-stone-100/50'
                            : 'border-stone-200 hover:border-stone-300 shadow-2xs'
                        }`}
                      >
                        <div>
                          {/* Image Presentation */}
                          <div className="relative aspect-square rounded-xl overflow-hidden bg-stone-100 mb-3 border border-stone-200">
                            {photoSrc ? (
                              <img
                                src={photoSrc}
                                alt={bag.name}
                                className={`w-full h-full object-cover transition-transform duration-300 ${
                                  isPhased ? 'filter grayscale-20 opacity-85' : ''
                                }`}
                                onError={(e) => {
                                  const img = e.currentTarget;
                                  if (!img.dataset.fallback) {
                                    img.dataset.fallback = 'true';
                                    img.src = FALLBACK_BAG_IMAGE;
                                    img.className = 'w-full h-full object-contain p-8 opacity-40 bg-stone-100';
                                  }
                                }}
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-stone-400 text-xs font-mono">
                                No photo attached
                              </div>
                            )}

                            {/* Status Badge Tag */}
                            <div className="absolute top-2.5 left-2.5 z-10">
                              {(() => {
                                const donInfo = getBagDonationInfo(bag);
                                const isDonated = isBagDonated(bag);
                                const isDraftBag = !isItemPublished(bag);

                                if (isDraftBag) {
                                  return (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold bg-stone-800/90 text-stone-200 border border-white/20 backdrop-blur-xs shadow-2xs">
                                      <span className="w-1.5 h-1.5 rounded-full bg-stone-400"></span>
                                      <span>Draft &bull; Hidden</span>
                                    </span>
                                  );
                                }

                                if (isDonated) {
                                  return (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold bg-amber-950/95 text-amber-200 border border-amber-300/50 backdrop-blur-xs shadow-2xs">
                                      <Gift size={11} className="text-amber-300" />
                                      <span>Donated Piece • Tax Write-Off</span>
                                    </span>
                                  );
                                }

                                if (isPhased) {
                                  return (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold bg-stone-900/90 text-amber-200 border border-white/20 backdrop-blur-xs shadow-2xs">
                                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                                      <span>Phased Out &bull; Vault</span>
                                    </span>
                                  );
                                }

                                return (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold bg-emerald-900/90 text-emerald-100 border border-white/20 backdrop-blur-xs shadow-2xs">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                                    <span>Active &bull; {stock} in Studio</span>
                                  </span>
                                );
                              })()}
                            </div>
                            {/* Quick Trash Icon Delete Button on Every Ready-Made Item */}
                            <button
                              type="button"
                              onClick={() => handleDeleteReadyMadePiece(bag.id, bag.name)}
                              className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-white/95 hover:bg-rose-50 text-stone-600 hover:text-rose-700 border border-stone-200/90 hover:border-rose-300 flex items-center justify-center shadow-2xs transition-colors cursor-pointer"
                              title="Delete this bag permanently"
                              aria-label={`Delete ${bag.name}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>

                          <div className="flex items-start justify-between gap-2">
                            <div className="w-full">
                              <h4 className="font-serif font-bold text-base text-stone-900 leading-snug">
                                {bag.name}
                              </h4>
                              <p className="text-xs text-stone-500 font-mono mt-0.5">
                                Base: {bag.baseModel || 'Sam Clutch'} &bull; Handle: {bag.handleStyle || 'Standard'}
                              </p>

                              {(() => {
                                const donInfo = getBagDonationInfo(bag);
                                const isDonated = isBagDonated(bag);
                                if (!isDonated) return null;
                                return (
                                  <div className="mt-2 p-2.5 rounded-xl bg-amber-50/90 border border-amber-200/80 text-[11px] text-amber-950 font-mono space-y-2">
                                    <div>
                                      <div className="font-semibold flex items-center gap-1.5 text-amber-900">
                                        <Gift size={12} className="text-amber-700 shrink-0" />
                                        <span className="truncate">
                                          Donated to: {donInfo?.eventName || bag.donatedTo || bag.donationEvent || 'Charitable Beneficiary'}
                                        </span>
                                      </div>
                                      <div className="text-stone-500 text-[10px] mt-0.5 flex items-center justify-between">
                                        <span>{donInfo?.date || (bag.donatedAt ? String(bag.donatedAt).split('T')[0] : 'Recorded')}</span>
                                        <span className="font-semibold text-amber-900">
                                          ${Number(donInfo?.amount ?? bag.writeOffAmount ?? bag.retailPrice ?? bag.price ?? 0).toFixed(2)} FMV
                                        </span>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setBagToUndoDonation(bag)}
                                        className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono font-semibold text-amber-950 bg-white border border-amber-300 hover:bg-amber-100/80 hover:border-amber-400 transition-colors cursor-pointer shadow-2xs"
                                        title="Undo donation and return this bag to normal Active stock"
                                      >
                                        <RotateCcw size={12} className="text-amber-800" />
                                        <span>Undo donation</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteReadyMadePiece(bag.id, bag.name)}
                                        className="min-h-[36px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-semibold text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 hover:border-rose-300 transition-colors cursor-pointer shadow-2xs"
                                        title="Delete this bag permanently"
                                      >
                                        <Trash2 size={12} className="text-rose-600" />
                                        <span>Delete</span>
                                      </button>
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-stone-200 flex flex-col gap-3">
                          {/* Price & Stock Adjustment Controls */}
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              {(() => {
                                const donInfo = getBagDonationInfo(bag);
                                const isDonated = isBagDonated(bag);
                                return (
                                  <div>
                                    <span className="text-[10px] text-stone-400 font-mono uppercase">
                                      {isDonated ? 'FMV / Retail: ' : 'Retail: '}
                                    </span>
                                    <span className="font-serif font-bold text-lg text-stone-900">
                                      ${Number(bag.retailPrice || bag.price || donInfo?.amount || 0).toFixed(2)}
                                    </span>
                                    {isDonated && (
                                      <span className="block text-[10px] font-mono text-amber-800 font-semibold">
                                        Tax Write-Off
                                      </span>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>

                            {/* Quick Stock Stepper */}
                            <div className="flex items-center gap-1.5 bg-white border border-stone-200 rounded-xl px-2 py-1 shadow-2xs">
                              <button
                                type="button"
                                onClick={() => handleQuickAdjustBagStock(bag, -1)}
                                disabled={stock <= 0}
                                className="w-5 h-5 rounded flex items-center justify-center text-stone-600 hover:bg-stone-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                title="Decrease stock"
                              >
                                <Minus size={11} />
                              </button>
                              <span className="text-xs font-mono font-bold text-stone-800 min-w-4 text-center">
                                {stock}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleQuickAdjustBagStock(bag, 1)}
                                className="w-5 h-5 rounded flex items-center justify-center text-stone-600 hover:bg-stone-100 cursor-pointer"
                                title="Increase stock"
                              >
                                <Plus size={11} />
                              </button>
                            </div>
                          </div>

                          {/* Admin Action Buttons: Edit, Live/Draft Toggle, Phase Out / Reactivate, Donate, Delete */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {/* Edit Button */}
                              <button
                                type="button"
                                onClick={() => handleOpenEditReadyMadeBag(bag)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-mono font-semibold text-stone-800 bg-white border border-stone-200 hover:bg-[#7A5D33] hover:text-white hover:border-[#7A5D33] transition-colors shadow-2xs cursor-pointer"
                                title="Edit Bag Name, Retail Price & Details"
                              >
                                <Edit3 size={12} />
                                <span>Edit</span>
                              </button>

                              {/* Live / Draft Toggle */}
                              <button
                                type="button"
                                onClick={() => handleToggleDraftReadyMade(bag)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-mono font-semibold transition-colors cursor-pointer shadow-2xs ${
                                  isItemPublished(bag)
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-stone-100 text-stone-600 border border-stone-300 hover:bg-stone-200'
                                }`}
                                title={isItemPublished(bag) ? 'Live on storefront. Click to set as Draft.' : 'Draft (hidden from public). Click to make Live.'}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${isItemPublished(bag) ? 'bg-emerald-500' : 'bg-stone-400'}`} />
                                <span>{isItemPublished(bag) ? 'Live' : 'Draft'}</span>
                              </button>

                              {/* Phase Out / Reactivate Toggle */}
                              <button
                                type="button"
                                onClick={() => handleTogglePhaseOutReadyMade(bag)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-mono font-medium transition-colors cursor-pointer shadow-2xs ${
                                  isPhased
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-white text-stone-700 border border-stone-200 hover:bg-amber-50 hover:text-amber-900 hover:border-amber-200'
                                }`}
                                title={isPhased ? 'Reactivate piece to Active In-Stock catalog' : 'Phase out piece and archive to Studio Vault'}
                              >
                                {isPhased ? (
                                  <>
                                    <RotateCcw size={12} className="text-emerald-700" />
                                    <span>Reactivate</span>
                                  </>
                                ) : (
                                  <>
                                    <Archive size={12} className="text-stone-500" />
                                    <span>Phase Out</span>
                                  </>
                                )}
                              </button>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {/* Donate Button */}
                              <button
                                type="button"
                                onClick={() => handleOpenDonateModal(bag)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-mono font-semibold text-amber-900 bg-amber-50/80 border border-amber-200 hover:bg-amber-100 hover:border-amber-300 transition-colors shadow-2xs cursor-pointer"
                                title={stock <= 0 ? "Log Historical Donation of Piece to Charity" : "Donate Piece to Charity (Atomic Transaction)"}
                              >
                                <Gift size={12} className="text-amber-700" />
                                <span>{stock <= 0 ? "Log Donation" : "Donate"}</span>
                              </button>

                              {/* Delete Button */}
                              <button
                                type="button"
                                onClick={() => handleDeleteReadyMadePiece(bag.id, bag.name)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-mono font-semibold text-rose-700 bg-white border border-stone-200 hover:bg-rose-50 hover:border-rose-200 transition-colors shadow-2xs cursor-pointer"
                                title="Permanently Delete Piece from Firestore"
                              >
                                <Trash2 size={12} className="text-rose-600" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Ready-Made Builder Modal */}
            <ReadyMadeBuilderModal
              isOpen={isReadyMadeModalOpen}
              onClose={() => setIsReadyMadeModalOpen(false)}
              inventory={materials}
              onAddBag={saveNewReadyMadeBag}
            />

            {/* Ready-Made Donation Modal */}
            <ReadyMadeDonationModal
              isOpen={isDonateModalOpen}
              onClose={() => {
                setIsDonateModalOpen(false);
                setDonateBag(null);
              }}
              bag={donateBag}
              onDonated={(bagId, qty, eventName) => {
                setMaterials(prev => prev.map(m => {
                  if (m.id === bagId) {
                    const newStock = Math.max(0, (Number(m.stock ?? m.Current_Stock ?? 1)) - qty);
                    return {
                      ...m,
                      stock: newStock,
                      Current_Stock: newStock,
                      isDonated: true,
                      status: 'Donated',
                      donationCleared: false
                    };
                  }
                  return m;
                }));
                showToast(`🎁 Donated ${qty}x piece(s) to ${eventName}. Ledger updated & zero-revenue order recorded.`);
                fetchStudioState();
              }}
            />

            {/* Edit Ready-Made Bag Modal */}
            <EditReadyMadeBagModal
              isOpen={isEditReadyMadeModalOpen}
              onClose={() => {
                setIsEditReadyMadeModalOpen(false);
                setEditingReadyMadeBag(null);
              }}
              bag={editingReadyMadeBag}
              onSave={handleSaveEditedReadyMadeBag}
            />
          </div>
        )}

        {/* Tab: MARKETS & POP-UP EVENTS */}
        {activeTab === 'markets' && (
          <div className="p-6 sm:p-8 max-w-7xl">
            <StudioMarketsHub
              orders={orders}
              onOpenPosWithMarket={(marketId, marketName) => {
                setActiveTab('pos');
              }}
              showToast={showToast}
            />
          </div>
        )}

        {/* Tab: REVIEWS (Sales -> Reviews) */}
        {activeTab === 'reviews' && (
          <div className="p-6 sm:p-8 max-w-7xl">
            <StudioReviewsManager
              readyMadeBags={readyMadeBags}
              recipes={recipes}
              initialReviews={studioReviews}
              onReviewsChange={setStudioReviews}
              showToast={showToast}
            />
          </div>
        )}

        {/* Tab 6: POS REGISTER (Market & Studio Sales) */}
        {activeTab === 'pos' && (
          <div className="p-4 sm:p-6 flex-1 flex flex-col min-h-[600px]">
            <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 shadow-xs flex-1 flex flex-col">
              <MarketsRegisterManager
                onExit={() => setActiveTab('dashboard')}
                catalogMaterials={materials}
                activeReadyMadeBags={activeReadyMadeBags}
              />
            </div>
          </div>
        )}

        {/* Tab 7: BOOKKEEPING & FISCAL TAX LEDGER (Firestore Single Source of Truth) */}
        {activeTab === 'bookkeeping' && (
          <div className="p-6 sm:p-8 max-w-7xl">
            <BookkeepingLedger
              records={bookkeepingRecords}
              orders={orders}
              materials={materials}
              recipes={recipes}
              onDeleteRecord={handleDeleteBookkeepingRecord}
              onAddRecord={handleAddBookkeepingRecord}
              onUpdateRecord={handleUpdateBookkeepingRecord}
              onReopenOrder={handleReopenOrder}
              onRefresh={fetchStudioState}
              showToast={showToast}
            />
          </div>
        )}

        {/* Tab 8: STUDIO SETTINGS HUB */}
        {activeTab === 'settings' && (
          <div className="p-6 sm:p-8 max-w-7xl">
            <div className="bg-white rounded-2xl border border-stone-200/70 p-6">
              <StudioSettingsHub onClose={() => setActiveTab('dashboard')} />
            </div>
          </div>
        )}
        </AdminErrorBoundary>
      </main>

      <QuickAddBagSheet
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        onCreate={saveNewReadyMadeBag}
      />

      {/* Phone tab bar: the four screens used most, plus the full menu */}
      {activeTab !== 'pos' && (
        <nav
          aria-label="Studio sections"
          data-testid="admin-phone-tabbar"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#FCFAF6]/95 backdrop-blur border-t border-[#1C1814]/10 pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-5">
            {([
              { id: 'dashboard', label: 'Today', Icon: LayoutDashboard },
              { id: 'orders', label: 'Orders', Icon: ShoppingBag },
              { id: 'ready-made', label: 'Bags', Icon: Package },
              { id: 'money', label: 'Money', Icon: DollarSign },
            ] as const).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  setIsMobileNavOpen(false);
                  window.scrollTo({ top: 0 });
                }}
                aria-current={activeTab === id ? 'page' : undefined}
                className={`min-h-[60px] flex flex-col items-center justify-center gap-1 text-[11px] cursor-pointer ${
                  activeTab === id ? 'text-[#1C1814] font-semibold' : 'text-[#6B5D4F]'
                }`}
              >
                <Icon size={20} strokeWidth={activeTab === id ? 2.2 : 1.6} />
                <span>{label}</span>
                <span className={`h-0.5 w-5 rounded-full ${activeTab === id ? 'bg-[#7A5D33]' : 'bg-transparent'}`} />
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setIsMobileNavOpen((open) => !open);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              aria-expanded={isMobileNavOpen}
              className={`min-h-[60px] flex flex-col items-center justify-center gap-1 text-[11px] cursor-pointer ${isMobileNavOpen ? 'text-[#1C1814] font-semibold' : 'text-[#6B5D4F]'}`}
            >
              <Menu size={20} strokeWidth={1.6} />
              <span>More</span>
              <span className={`h-0.5 w-5 rounded-full ${isMobileNavOpen ? 'bg-[#7A5D33]' : 'bg-transparent'}`} />
            </button>
          </div>
        </nav>
      )}

      {/* MODAL: ADD MATERIAL */}
      {isAddMaterialModalOpen && (
        <div className="fixed inset-0 z-[99999] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="font-serif font-bold text-lg text-stone-900">Add Raw Material to Matrix</h3>
              <button
                onClick={() => setIsAddMaterialModalOpen(false)}
                className="text-stone-400 hover:text-stone-800 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateMaterial} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">Material Name *</label>
                <input
                  type="text"
                  required
                  value={newMaterial.name}
                  onChange={e => setNewMaterial({ ...newMaterial, name: e.target.value })}
                  placeholder="e.g. Denim Blue T-Shirt Yarn"
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">Category</label>
                  <select
                    value={newMaterial.category}
                    onChange={e => setNewMaterial({ ...newMaterial, category: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33]"
                  >
                    <option value="Yarn">Yarn</option>
                    <option value="Hardware">Hardware</option>
                    <option value="Chains & Straps">Chains &amp; Straps</option>
                    <option value="Lining & Fabric">Lining &amp; Fabric</option>
                    <option value="Packaging">Packaging</option>
                    <option value="Accessories">Accessories</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">Unit of Measure</label>
                  <input
                    type="text"
                    value={newMaterial.unit}
                    onChange={e => setNewMaterial({ ...newMaterial, unit: e.target.value })}
                    placeholder="skein, pcs, yards"
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33]"
                  >
                  </input>
                </div>
              </div>

              {newMaterial.category === 'Yarn' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-stone-50/80 rounded-xl border border-stone-200">
                  <div>
                    <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">Yarn Brand / Mill</label>
                    <input
                      type="text"
                      value={newMaterial.brand}
                      onChange={e => setNewMaterial({ ...newMaterial, brand: e.target.value })}
                      placeholder="e.g. Mooaske, YARFOFUN"
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">Color Swatch &amp; Hex</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={newMaterial.hex || '#7A5D33'}
                        onChange={e => setNewMaterial({ ...newMaterial, hex: e.target.value })}
                        className="w-9 h-9 p-0.5 rounded-lg border border-stone-300 cursor-pointer shrink-0"
                      />
                      <input
                        type="text"
                        value={newMaterial.hex || '#7A5D33'}
                        onChange={e => setNewMaterial({ ...newMaterial, hex: e.target.value })}
                        placeholder="#7A5D33"
                        className="w-full px-2.5 py-2 bg-white border border-stone-200 rounded-xl font-mono text-xs focus:outline-none focus:border-[#7A5D33]"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">Stock</label>
                  <input
                    type="number"
                    min={0}
                    value={newMaterial.stock}
                    onChange={e => setNewMaterial({ ...newMaterial, stock: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono focus:outline-none focus:border-[#7A5D33]"
                  />
                </div>

                <div>
                  <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">Unit Cost ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={newMaterial.unitCost}
                    onChange={e => setNewMaterial({ ...newMaterial, unitCost: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono focus:outline-none focus:border-[#7A5D33]"
                  />
                </div>

                <div>
                  <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">Surcharge ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={newMaterial.retailSurcharge}
                    onChange={e => setNewMaterial({ ...newMaterial, retailSurcharge: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono focus:outline-none focus:border-[#7A5D33]"
                  />
                </div>
              </div>

              {/* LIVE BAG ECONOMICS & MARGIN CALCULATOR */}
              {newMaterial.category === 'Yarn' && (
                <div className="p-3 bg-stone-100/70 rounded-xl border border-stone-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-stone-600 font-bold">
                      Bag Economics &amp; Margin Simulator
                    </span>
                    <span className="text-[10px] font-mono text-[#7A5D33] font-bold">
                      ${Number(newMaterial.unitCost || 0).toFixed(2)}/skein &bull; +${Number(newMaterial.retailSurcharge || 0).toFixed(2)} tier
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    {/* Sam Clutch */}
                    {(() => {
                      const uCost = Number(newMaterial.unitCost) || 0;
                      const surch = Number(newMaterial.retailSurcharge) || 0;
                      const yarnCogs = 1.8 * uCost;
                      const totalCogs = yarnCogs + 5.41;
                      const retail = 80 + surch;
                      const profit = retail - totalCogs;
                      const margin = retail > 0 ? (profit / retail) * 100 : 0;
                      return (
                        <div className="bg-white p-2.5 rounded-lg border border-stone-200 shadow-2xs space-y-1">
                          <div className="flex justify-between font-serif font-bold text-stone-900">
                            <span>Sam Clutch</span>
                            <span>${retail.toFixed(0)}</span>
                          </div>
                          <div className="flex justify-between text-stone-500 font-mono text-[10px]">
                            <span>Yarn (1.8 sk):</span>
                            <span>${yarnCogs.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-stone-500 font-mono text-[10px]">
                            <span>Hardware (Frame):</span>
                            <span>$5.41</span>
                          </div>
                          <div className="flex justify-between font-mono font-bold text-stone-800 text-[10px] pt-1 border-t border-stone-100">
                            <span>Total COG:</span>
                            <span>${totalCogs.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between font-mono font-bold text-[10px] pt-0.5">
                            <span>Profit:</span>
                            <span className={margin >= 70 ? 'text-emerald-700' : 'text-amber-700'}>
                              ${profit.toFixed(2)} ({margin.toFixed(0)}%)
                            </span>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Chelsea */}
                    {(() => {
                      const uCost = Number(newMaterial.unitCost) || 0;
                      const surch = Number(newMaterial.retailSurcharge) || 0;
                      const yarnCogs = 2.8 * uCost;
                      const totalCogs = yarnCogs + 8.50;
                      const retail = 140 + surch;
                      const profit = retail - totalCogs;
                      const margin = retail > 0 ? (profit / retail) * 100 : 0;
                      return (
                        <div className="bg-white p-2.5 rounded-lg border border-stone-200 shadow-2xs space-y-1">
                          <div className="flex justify-between font-serif font-bold text-stone-900">
                            <span>Chelsea</span>
                            <span>${retail.toFixed(0)}</span>
                          </div>
                          <div className="flex justify-between text-stone-500 font-mono text-[10px]">
                            <span>Yarn (2.8 sk):</span>
                            <span>${yarnCogs.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-stone-500 font-mono text-[10px]">
                            <span>Hardware:</span>
                            <span>$8.50</span>
                          </div>
                          <div className="flex justify-between font-mono font-bold text-stone-800 text-[10px] pt-1 border-t border-stone-100">
                            <span>Total COG:</span>
                            <span>${totalCogs.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between font-mono font-bold text-[10px] pt-0.5">
                            <span>Profit:</span>
                            <span className={margin >= 70 ? 'text-emerald-700' : 'text-amber-700'}>
                              ${profit.toFixed(2)} ({margin.toFixed(0)}%)
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              <div>
                <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">Supplier Re-Order URL</label>
                <input
                  type="url"
                  value={newMaterial.link}
                  onChange={e => setNewMaterial({ ...newMaterial, link: e.target.value })}
                  placeholder="https://amazon.com/dp/... or supplier shop link"
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33]"
                />
              </div>

              <div className="sticky bottom-0 z-20 bg-white pt-3 pb-1 border-t border-stone-100 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsAddMaterialModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 border border-stone-200 rounded-xl text-stone-600 font-medium hover:bg-stone-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 bg-[#1C1917] hover:bg-[#7A5D33] text-white rounded-xl font-medium transition-colors cursor-pointer"
                >
                  Save Material
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Deletion Confirmation Modal */}
      {orderToDelete && (
        <div
          data-testid="delete-order-confirm-dialog"
          className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-fadeIn">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2 text-red-700">
                <AlertCircle size={20} />
                <h3 className="font-serif font-bold text-lg text-stone-900">Delete Order</h3>
              </div>
              <button
                type="button"
                onClick={() => setOrderToDelete(null)}
                className="text-stone-400 hover:text-stone-600 p-1 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="py-4 space-y-3 text-xs text-stone-600">
              <p className="text-sm font-semibold text-stone-900">
                Delete this order and its bookkeeping entry? This can't be undone.
              </p>
              <p>
                Order{' '}
                <span className="font-mono font-bold text-stone-900">
                  #{orderToDelete.id || orderToDelete.orderId}
                </span>{' '}
                ({orderToDelete.customerName || 'Patron'} &mdash; {orderToDelete.recipeName || orderToDelete.bagName || 'Heirloom Piece'})
              </p>

              {(orderToDelete.bagId || orderToDelete.materialId || orderToDelete.tenderType === 'STUDIO_RESERVATION') && (
                <div className="mt-3 p-3 bg-stone-50 border border-stone-200 rounded-xl">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={restoreInventoryOnDelete}
                      onChange={(e) => setRestoreInventoryOnDelete(e.target.checked)}
                      className="mt-0.5 rounded text-[#7A5D33] focus:ring-[#7A5D33]"
                    />
                    <div>
                      <span className="font-semibold text-stone-800 block">
                        Restore Ready-Made Bag Inventory (+1 Stock)
                      </span>
                      <span className="text-[11px] text-stone-500 block mt-0.5">
                        Release the 1-of-1 piece ({orderToDelete.bagName || 'Reserved Bag'}) back to "Available" status in the boutique catalogue.
                      </span>
                    </div>
                  </label>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-stone-100 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setOrderToDelete(null)}
                disabled={isDeletingOrder}
                className="min-h-[44px] px-4 py-2 border border-stone-200 rounded-xl text-stone-600 font-medium hover:bg-stone-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="confirm-delete-order-btn"
                onClick={handleConfirmDeleteOrder}
                disabled={isDeletingOrder}
                className="min-h-[44px] px-5 py-2 bg-red-700 hover:bg-red-800 text-white rounded-xl font-medium transition-colors cursor-pointer flex items-center gap-2"
              >
                {isDeletingOrder ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    <span>Delete order</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ready-Made Piece Deletion Confirmation Modal */}
      {pieceToDelete && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-fadeIn">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2 text-red-700">
                <AlertCircle size={20} />
                <h3 className="font-serif font-bold text-lg text-stone-900">Delete bag</h3>
              </div>
              <button
                type="button"
                onClick={() => setPieceToDelete(null)}
                className="text-stone-400 hover:text-stone-600 p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="py-4 space-y-2.5 text-xs text-stone-700">
              <p className="font-medium text-sm text-stone-900">
                Delete this bag permanently? This can't be undone.
              </p>
              <p className="text-stone-500">
                Piece: <span className="font-semibold text-stone-800">"{pieceToDelete.name}"</span>. Any orders or bookkeeping/donation records tied to it will be kept for tax records.
              </p>
            </div>

            <div className="pt-3 border-t border-stone-100 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPieceToDelete(null)}
                disabled={isDeletingPiece}
                className="px-4 py-2 border border-stone-200 rounded-xl text-stone-600 font-medium hover:bg-stone-50 transition-colors cursor-pointer text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteReadyMadePiece}
                disabled={isDeletingPiece}
                className="px-5 py-2 bg-red-700 hover:bg-red-800 text-white rounded-xl font-medium transition-colors cursor-pointer flex items-center gap-2 text-xs"
              >
                {isDeletingPiece ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    <span>Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ready-Made Piece Undo Donation Confirmation Modal */}
      {bagToUndoDonation && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-fadeIn">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2 text-amber-800">
                <RotateCcw size={20} />
                <h3 className="font-serif font-bold text-lg text-stone-900">Undo Donation</h3>
              </div>
              <button
                type="button"
                onClick={() => setBagToUndoDonation(null)}
                disabled={isUndoingDonation}
                className="text-stone-400 hover:text-stone-600 p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="py-4 space-y-3 text-xs text-stone-600">
              <p>
                Are you sure you want to undo the donation status for{' '}
                <span className="font-bold text-stone-900 font-serif">
                  "{bagToUndoDonation.name}"
                </span>
                ?
              </p>
              <p className="text-stone-500">
                This will clear the bag&apos;s donated and tax write-off fields so it returns to normal{' '}
                <strong className="text-stone-800">Active</strong> stock (and shows in the public boutique if stock &gt; 0).
              </p>
              <p className="text-stone-500">
                Any matching donation entry in the tax write-off log linked to this exact bag ID (
                <span className="font-mono text-stone-700">{bagToUndoDonation.id}</span>) will also be removed. Orders, prices, photos, and other bags will not be changed.
              </p>
            </div>

            <div className="pt-3 border-t border-stone-100 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setBagToUndoDonation(null)}
                disabled={isUndoingDonation}
                className="px-4 py-2 border border-stone-200 rounded-xl text-stone-600 font-medium hover:bg-stone-50 transition-colors cursor-pointer text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmUndoDonation}
                disabled={isUndoingDonation}
                className="px-5 py-2 bg-[#1C1917] hover:bg-[#7A5D33] text-white rounded-xl font-medium transition-colors cursor-pointer flex items-center gap-2 text-xs"
              >
                {isUndoingDonation ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Restoring...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw size={14} />
                    <span>Confirm Undo Donation</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Raw Material Deletion Confirmation Modal */}
      {materialToDelete && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-fadeIn">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2 text-red-700">
                <AlertCircle size={20} />
                <h3 className="font-serif font-bold text-lg text-stone-900">Delete Material</h3>
              </div>
              <button
                type="button"
                onClick={() => setMaterialToDelete(null)}
                className="text-stone-400 hover:text-stone-600 p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="py-4 space-y-3 text-xs text-stone-600">
              <p>
                Are you sure you want to permanently delete material{' '}
                <span className="font-bold text-stone-900">
                  "{materialToDelete.name}"
                </span>{' '}
                from Firestore inventory?
              </p>
              <p className="text-stone-500">
                This will delete the item from the studio materials registry. This action cannot be undone.
              </p>
            </div>

            <div className="pt-3 border-t border-stone-100 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setMaterialToDelete(null)}
                disabled={isDeletingMaterial}
                className="px-4 py-2 border border-stone-200 rounded-xl text-stone-600 font-medium hover:bg-stone-50 transition-colors cursor-pointer text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteMaterial}
                disabled={isDeletingMaterial}
                className="px-5 py-2 bg-red-700 hover:bg-red-800 text-white rounded-xl font-medium transition-colors cursor-pointer flex items-center gap-2 text-xs"
              >
                {isDeletingMaterial ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Removing...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    <span>Permanently Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Editing Minimal Modal */}
      {isEditOrderModalOpen && editingOrder && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 animate-fadeIn max-h-[90vh] overflow-y-auto font-sans">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2 text-stone-900">
                <Edit3 size={18} className="text-[#7A5D33]" />
                <h3 className="font-serif font-bold text-lg">
                  Edit Order #{editingOrder.id || editingOrder.orderId}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsEditOrderModalOpen(false);
                  setEditingOrder(null);
                }}
                className="text-stone-400 hover:text-stone-600 p-1 rounded-lg hover:bg-stone-100 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveOrderEdit} className="py-4 space-y-4 text-xs">
              {/* Order Status & Delivery */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-stone-800 font-bold mb-1">
                    Order Status
                  </label>
                  <select
                    value={editOrderForm.status}
                    onChange={(e) => setEditOrderForm({ ...editOrderForm, status: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium focus:outline-none focus:border-[#7A5D33]"
                  >
                    <option value="Placed">Placed</option>
                    <option value="Crocheting">Crocheting</option>
                    <option value="Delayed">Delayed / Hold</option>
                    <option value="Shipped">Shipped</option>
                    <option value="Pickup">Ready for Pickup</option>
                    <option value="Picked Up">Picked Up</option>
                    <option value="Completed">Completed &amp; Paid</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-stone-800 font-bold mb-1">
                    Delivery Method
                  </label>
                  <select
                    value={editOrderForm.deliveryMethod}
                    onChange={(e) => setEditOrderForm({ ...editOrderForm, deliveryMethod: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium focus:outline-none focus:border-[#7A5D33]"
                  >
                    <option value="shipping">Standard Shipping</option>
                    <option value="pickup">Studio Pickup (Oak Lawn 75219)</option>
                  </select>
                </div>
              </div>

              {/* Shipping Details vs Dallas Studio Pickup */}
              {isPickupOrder({ deliveryMethod: editOrderForm.deliveryMethod }) ? (
                <OrderTrackingAndPickupControl
                  order={{ ...editingOrder, deliveryMethod: editOrderForm.deliveryMethod, status: editOrderForm.status }}
                  onOrderUpdated={(updatedOrd) => {
                    if (updatedOrd && updatedOrd.id) {
                      const norm = applyOrderPaymentFields(updatedOrd);
                      setOrders((prev) =>
                        prev.map((item) =>
                          String(item.id || item.orderId) === String(norm.id)
                            ? applyOrderPaymentFields({ ...item, ...norm })
                            : item
                        )
                      );
                      setEditingOrder(norm);
                      setEditOrderForm((prev) => ({
                        ...prev,
                        status: norm.status || prev.status,
                      }));
                      showToast(`✅ Order #${String(norm.id).slice(-6)} marked as Picked Up.`);
                    }
                  }}
                />
              ) : (
                <div className="bg-stone-50/70 p-3.5 rounded-xl border border-stone-200 space-y-3">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-stone-600 font-bold flex items-center gap-1.5">
                    <Truck size={13} className="text-[#7A5D33]" />
                    <span>Shipping &amp; Tracking Details</span>
                  </div>
                  <div>
                    <label className="block text-xs text-stone-800 font-semibold mb-1">Delivery Address</label>
                    <textarea
                      rows={2}
                      value={editOrderForm.shippingAddress}
                      onChange={(e) => setEditOrderForm({ ...editOrderForm, shippingAddress: e.target.value })}
                      placeholder="Street address, City, State, ZIP..."
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs focus:outline-none focus:border-[#7A5D33]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs text-stone-800 font-semibold mb-1">Carrier</label>
                      <select
                        aria-label="Carrier"
                        value={editOrderForm.carrier}
                        onChange={(e) => setEditOrderForm({ ...editOrderForm, carrier: normalizeShippingCarrier(e.target.value) })}
                        className="w-full min-h-[44px] px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-mono focus:outline-none focus:border-[#7A5D33]"
                      >
                        {SHIPPING_CARRIERS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-stone-800 font-semibold mb-1">Tracking number</label>
                      <input
                        type="text"
                        aria-label="Tracking number"
                        value={editOrderForm.trackingNumber}
                        onChange={(e) => setEditOrderForm({ ...editOrderForm, trackingNumber: e.target.value })}
                        placeholder="e.g. 9400100000000000000000"
                        className="w-full min-h-[44px] px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-mono focus:outline-none focus:border-[#7A5D33]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-stone-800 font-semibold mb-1">Shipping Fee ($)</label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={editOrderForm.shippingFee}
                        onChange={(e) => setEditOrderForm({ ...editOrderForm, shippingFee: parseFloat(e.target.value) || 0 })}
                        className="w-full min-h-[44px] px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-mono focus:outline-none focus:border-[#7A5D33]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Customer Contact */}
              <div className="bg-stone-50/70 p-3.5 rounded-xl border border-stone-200 space-y-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-stone-600 font-bold flex items-center gap-1.5">
                  <Mail size={13} className="text-[#7A5D33]" />
                  <span>Customer &amp; Patron Information</span>
                </div>
                <div>
                  <label className="block text-xs text-stone-800 font-semibold mb-1">Patron Name</label>
                  <input
                    type="text"
                    value={editOrderForm.customerName}
                    onChange={(e) => setEditOrderForm({ ...editOrderForm, customerName: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs focus:outline-none focus:border-[#7A5D33]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-stone-800 font-semibold mb-1">Email</label>
                    <input
                      type="email"
                      value={editOrderForm.customerEmail}
                      onChange={(e) => setEditOrderForm({ ...editOrderForm, customerEmail: e.target.value })}
                      className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-mono focus:outline-none focus:border-[#7A5D33]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-800 font-semibold mb-1">Phone</label>
                    <input
                      type="tel"
                      value={editOrderForm.customerPhone}
                      onChange={(e) => setEditOrderForm({ ...editOrderForm, customerPhone: e.target.value })}
                      className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-mono focus:outline-none focus:border-[#7A5D33]"
                    />
                  </div>
                </div>
              </div>

              {/* Model & Custom Pricing */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-stone-800 font-bold mb-1">
                    Total Amount ($)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={editOrderForm.customPrice}
                    onChange={(e) => setEditOrderForm({ ...editOrderForm, customPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-mono font-bold focus:outline-none focus:border-[#7A5D33]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-stone-800 font-bold mb-1">
                    Colorway / Yarn
                  </label>
                  <input
                    type="text"
                    value={editOrderForm.yarnColorName}
                    onChange={(e) => setEditOrderForm({ ...editOrderForm, yarnColorName: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#7A5D33]"
                  />
                </div>
              </div>

              {/* Live Order Payment & Deposit Breakdown (Worked out from payments list) */}
              {(() => {
                const liveEditingOrder =
                  orders.find(
                    (o) =>
                      String(o.id || o.orderId) ===
                      String(editingOrder.id || editingOrder.orderId)
                  ) || editingOrder;
                const liveTotal = roundCurrency(
                  Number(editOrderForm.customPrice) ||
                    normalizeOrderPayments(liveEditingOrder).total
                );
                const liveNorm = normalizeOrderPayments({
                  ...liveEditingOrder,
                  total: liveTotal,
                });

                return (
                  <div
                    data-testid="order-detail-payment-summary"
                    className="bg-[#FAF8F5] p-3.5 rounded-xl border border-stone-200 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono uppercase tracking-wider text-stone-600 font-bold text-[11px]">
                        Payment &amp; Deposit Ledger
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#7A5D33]">
                        {liveNorm.paymentStatus === 'paid_in_full'
                          ? 'Paid in full'
                          : liveNorm.paymentStatus === 'deposit_paid'
                          ? 'Deposit paid'
                          : 'Unpaid'}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                      <div className="bg-white p-2 rounded-lg border border-stone-200/80">
                        <span className="block text-[10px] text-stone-500">Order Total</span>
                        <span className="font-mono font-bold text-stone-900">
                          ${liveNorm.total.toFixed(2)}
                        </span>
                      </div>
                      <div className="bg-white p-2 rounded-lg border border-stone-200/80">
                        <span className="block text-[10px] text-stone-500">Total deposit paid</span>
                        <span
                          data-testid="detail-total-deposit-paid"
                          className="font-mono font-bold text-emerald-800"
                        >
                          ${liveNorm.amountPaid.toFixed(2)}
                        </span>
                      </div>
                      <div className="bg-white p-2 rounded-lg border border-stone-200/80">
                        <span className="block text-[10px] text-stone-500">Balance due</span>
                        <span
                          data-testid="detail-balance-due"
                          className="font-mono font-bold text-amber-900"
                        >
                          ${liveNorm.balanceDue.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <OrderPaymentSummary
                      order={{ ...liveEditingOrder, total: liveTotal }}
                      onOpenRecordPayment={(ord) => setRecordPaymentOrder(ord)}
                      onOpenBalanceLink={(ord) => setBalanceLinkOrder(ord)}
                      onOpenPrintInvoice={(ord) => setPrintInvoiceOrder(ord)}
                      onOpenShippingLabel={(ord) => setShippingLabelOrder(ord)}
                      onOpenEditOrder={(ord) => setEditOrderModalTarget(ord)}
                    />
                  </div>
                );
              })()}

              {/* Notes */}
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-stone-800 font-bold mb-1">
                  Studio Notes / Instructions
                </label>
                <textarea
                  rows={3}
                  value={editOrderForm.notes}
                  onChange={(e) => setEditOrderForm({ ...editOrderForm, notes: e.target.value })}
                  placeholder="Special customization instructions, packaging requests..."
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#7A5D33]"
                />
              </div>

              {/* Admin-Only Read-Only Activity Log Timeline */}
              <OrderActivityTimeline
                order={
                  orders.find(
                    (o) =>
                      String(o.id || o.orderId) ===
                      String(editingOrder.id || editingOrder.orderId)
                  ) || editingOrder
                }
              />

              <div className="sticky bottom-0 z-20 bg-white pt-3 pb-1 border-t border-stone-100 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditOrderModalOpen(false);
                    setEditingOrder(null);
                  }}
                  className="min-h-[44px] px-4 py-2 border border-stone-200 rounded-xl text-stone-600 font-medium hover:bg-stone-50 transition-colors cursor-pointer text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingOrderEdit}
                  className="min-h-[44px] px-5 py-2 bg-[#1C1917] hover:bg-[#7A5D33] text-white rounded-xl text-xs font-medium transition-colors shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSavingOrderEdit ? 'Saving to Firestore...' : 'Save Changes to Firestore'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual / Bespoke Order Creation Modal */}
      {isManualOrderModalOpen && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-6 sm:p-7 shadow-2xl border border-stone-200 animate-fadeIn max-h-[92vh] overflow-y-auto font-sans">
            <div className="flex items-center justify-between pb-3.5 border-b border-stone-100">
              <div className="flex items-center gap-2.5 text-stone-900">
                <div className="p-2 rounded-xl bg-teal-50 text-[#7A5D33] border border-teal-100">
                  <ShoppingBag size={18} />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-lg text-stone-900">
                    Log Bespoke Client Order &amp; Custom-Item Price Builder
                  </h3>
                  <p className="text-[11px] text-stone-500">Build an itemized custom bag price, save as a quote, or log a bespoke commission order.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsManualOrderModalOpen(false)}
                className="text-stone-400 hover:text-stone-600 p-1.5 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Integrated Custom-Item Price Builder inside Manual Order Modal */}
            <div className="pt-4 pb-6 border-b border-stone-200 mb-4">
              <CustomPriceBuilder
                mode="manual-order"
                recipes={recipes}
                materials={materials}
                defaultDepositPercent={Number(appSettings?.depositPercent) || 50}
                onOrderCreated={(createdOrder) => {
                  const norm = applyOrderPaymentFields(createdOrder);
                  setOrders((prev) => [
                    norm,
                    ...prev.filter((o) => String(o.id) !== String(norm.id)),
                  ]);
                  fetchStudioState();
                  showToast(
                    `✅ Order #${String(norm.id).slice(-6)} created ($${Number(
                      norm.total
                    ).toFixed(2)})`
                  );
                }}
                onQuoteSaved={(savedQuote) => {
                  showToast(
                    `✅ Quote #${String(savedQuote.id).slice(-6)} saved ($${Number(
                      savedQuote.breakdown?.finalTotal || 0
                    ).toFixed(2)})`
                  );
                }}
                onCloseModal={() => setIsManualOrderModalOpen(false)}
              />
            </div>

            <details className="group">
              <summary className="cursor-pointer text-xs font-mono uppercase tracking-wider text-stone-500 hover:text-stone-800 py-2 flex items-center justify-between">
                <span>Classic Manual Order Form (Direct Material Inventory Link)</span>
                <span className="text-[11px] underline">Expand / Collapse</span>
              </summary>
            <form onSubmit={handleCreateManualOrder} className="py-4 space-y-4 text-xs">
              {/* Section 1: Customer Contact */}
              <div className="bg-stone-50/70 p-4 rounded-xl border border-stone-200 space-y-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-stone-700 font-bold flex items-center gap-1.5">
                  <Mail size={13} className="text-[#7A5D33]" />
                  <span>1. Client Contact Details</span>
                </div>
                <div>
                  <label className="block text-xs text-stone-800 font-semibold mb-1">
                    Client Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={manualOrderForm.customerName}
                    onChange={(e) => setManualOrderForm({ ...manualOrderForm, customerName: e.target.value })}
                    placeholder="e.g. Maya Lin"
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs focus:outline-none focus:border-[#7A5D33]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-stone-800 font-semibold mb-1">Email Address</label>
                    <input
                      type="email"
                      value={manualOrderForm.customerEmail}
                      onChange={(e) => setManualOrderForm({ ...manualOrderForm, customerEmail: e.target.value })}
                      placeholder="e.g. maya@example.com"
                      className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs focus:outline-none focus:border-[#7A5D33]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-800 font-semibold mb-1">Phone Number</label>
                    <input
                      type="tel"
                      value={manualOrderForm.customerPhone}
                      onChange={(e) => setManualOrderForm({ ...manualOrderForm, customerPhone: e.target.value })}
                      placeholder="e.g. (214) 555-0142"
                      className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-mono focus:outline-none focus:border-[#7A5D33]"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Delivery Method */}
              <div className="bg-stone-50/70 p-4 rounded-xl border border-stone-200 space-y-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-stone-700 font-bold flex items-center gap-1.5">
                  <Truck size={13} className="text-[#7A5D33]" />
                  <span>2. Delivery &amp; Fulfillment</span>
                </div>
                <div>
                  <label className="block text-xs text-stone-800 font-semibold mb-1">Delivery Choice</label>
                  <select
                    value={manualOrderForm.deliveryMethod}
                    onChange={(e) => setManualOrderForm({ ...manualOrderForm, deliveryMethod: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs font-medium focus:outline-none focus:border-[#7A5D33]"
                  >
                    <option value="pickup">Studio Pickup (Oak Lawn 75219)</option>
                    <option value="shipping">Standard Shipping (Direct Carrier)</option>
                  </select>
                </div>
                {manualOrderForm.deliveryMethod === 'shipping' && (
                  <div>
                    <label className="block text-xs text-stone-800 font-semibold mb-1">Shipping Destination</label>
                    <textarea
                      rows={2}
                      value={manualOrderForm.shippingAddress}
                      onChange={(e) => setManualOrderForm({ ...manualOrderForm, shippingAddress: e.target.value })}
                      placeholder="Full street address, Apartment/Suite, City, State, ZIP..."
                      className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs focus:outline-none focus:border-[#7A5D33]"
                    />
                  </div>
                )}
              </div>

              {/* Section 3: Bag Specifications */}
              <div className="bg-stone-50/70 p-4 rounded-xl border border-stone-200 space-y-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-stone-700 font-bold flex items-center gap-1.5">
                  <Layers size={13} className="text-[#7A5D33]" />
                  <span>3. Bespoke Bag Specifications</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-stone-800 font-semibold mb-1">Base Silhouette</label>
                    <select
                      value={manualOrderForm.recipeName}
                      onChange={(e) => {
                        const sel = e.target.value;
                        const match = recipes.find(r => r.name.toLowerCase() === sel.toLowerCase());
                        const basePrice = match?.retailPrice || match?.yarnVariants?.[0]?.retailPrice || 80;
                        const defVar = match?.yarnVariants?.[0]?.name || 'Regular';
                        setManualOrderForm(prev => ({
                          ...prev,
                          recipeName: sel,
                          customPrice: basePrice,
                          variationName: defVar
                        }));
                      }}
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs font-medium focus:outline-none focus:border-[#7A5D33]"
                    >
                      {recipes.map((r) => (
                        <option key={r.id || r.name} value={r.name}>
                          {r.name} {r.retailPrice ? `($${r.retailPrice})` : ''}
                        </option>
                      ))}
                      <option value="Custom Bespoke Bag">Custom Bespoke Bag</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-stone-800 font-semibold mb-1">
                      Proportion / Variation <span className="text-stone-400 font-normal">({currentRecipeVariants.length} from Recipe)</span>
                    </label>
                    <select
                      value={manualOrderForm.variationName}
                      onChange={(e) => {
                        const varName = e.target.value;
                        const currentRec = recipes.find(r => (r.name || '').toLowerCase() === (manualOrderForm.recipeName || '').toLowerCase());
                        const matchedVar = currentRec?.yarnVariants?.find((v: any) => (v.name || '').toLowerCase() === varName.toLowerCase());
                        const price = matchedVar?.retailPrice || currentRec?.retailPrice || manualOrderForm.customPrice;
                        setManualOrderForm(prev => ({
                          ...prev,
                          variationName: varName,
                          customPrice: price
                        }));
                      }}
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs font-medium focus:outline-none focus:border-[#7A5D33]"
                    >
                      {currentRecipeVariants.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                      <option value="Custom Proportion">Custom Proportion</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-stone-800 font-semibold mb-1">
                      Fiber Colorway / Yarn <span className="text-stone-400 font-normal">({yarnMaterials.length} in Studio Catalog)</span>
                    </label>
                    <select
                      value={manualOrderForm.yarnMaterialId || (yarnMaterials.find(y => (y.name || '').toLowerCase() === (manualOrderForm.yarnColorName || '').toLowerCase())?.id ?? '')}
                      onChange={(e) => {
                        const selectedId = e.target.value;
                        const matchedYarn = yarnMaterials.find(y => String(y.id) === String(selectedId));
                        setManualOrderForm(prev => ({
                          ...prev,
                          yarnMaterialId: selectedId,
                          yarnColorName: matchedYarn ? (matchedYarn.color || matchedYarn.name) : prev.yarnColorName
                        }));
                      }}
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs font-medium focus:outline-none focus:border-[#7A5D33]"
                    >
                      {yarnMaterials.length === 0 ? (
                        <option value="">No yarn available in materials catalog</option>
                      ) : (
                        yarnMaterials.map((y) => (
                          <option key={y.id} value={y.id}>
                            {y.name}{y.color && y.color !== y.name ? ` (${y.color})` : ''} {y.brand ? `• ${y.brand}` : ''} {y.stock !== undefined ? `• ${y.stock} ${y.unit || 'skeins'} in stock` : ''}
                          </option>
                        ))
                      )}
                    </select>
                    {(() => {
                      const selectedY = yarnMaterials.find(y => String(y.id) === String(manualOrderForm.yarnMaterialId)) ||
                                        yarnMaterials.find(y => (y.name || '').toLowerCase() === (manualOrderForm.yarnColorName || '').toLowerCase());
                      if (!selectedY) return null;
                      return (
                        <div className="mt-1 flex items-center justify-between text-[11px] font-mono text-stone-500">
                          <span>Material ID: #{String(selectedY.id).slice(-6)}</span>
                          <span className={Number(selectedY.stock || 0) > 0 ? 'text-emerald-700 font-bold' : 'text-amber-700 font-medium'}>
                            {Number(selectedY.stock || 0) > 0 ? `✅ In Stock: ${selectedY.stock} ${selectedY.unit || 'skeins'}` : '⚠️ Low / 0 Stock'}
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  <div>
                    <label className="block text-xs text-stone-800 font-semibold mb-1">
                      Artisan Hardware <span className="text-stone-400 font-normal">({hardwareMaterials.length} in Studio Catalog)</span>
                    </label>
                    <select
                      value={manualOrderForm.hardwareMaterialId || (manualOrderForm.hardwareColor === 'None' ? 'none' : (hardwareMaterials.find(h => (h.name || '').toLowerCase() === (manualOrderForm.hardwareColor || '').toLowerCase())?.id ?? 'none'))}
                      onChange={(e) => {
                        const selectedId = e.target.value;
                        if (selectedId === 'none') {
                          setManualOrderForm(prev => ({
                            ...prev,
                            hardwareMaterialId: 'none',
                            hardwareColor: 'None'
                          }));
                        } else {
                          const matchedHw = hardwareMaterials.find(h => String(h.id) === String(selectedId));
                          setManualOrderForm(prev => ({
                            ...prev,
                            hardwareMaterialId: selectedId,
                            hardwareColor: matchedHw ? matchedHw.name : prev.hardwareColor
                          }));
                        }
                      }}
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs font-medium focus:outline-none focus:border-[#7A5D33]"
                    >
                      <option value="none">None (All-Fiber Construction)</option>
                      {hardwareMaterials.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} {h.stock !== undefined ? `• Stock: ${h.stock}` : ''} {h.cost || h.unitCost ? `($${Number(h.cost || h.unitCost).toFixed(2)})` : ''}
                        </option>
                      ))}
                    </select>
                    {(() => {
                      if (manualOrderForm.hardwareMaterialId === 'none' || manualOrderForm.hardwareColor === 'None') {
                        return (
                          <div className="mt-1 text-[11px] font-mono text-stone-500">
                            <span>Pure crochet structure (no metal accents)</span>
                          </div>
                        );
                      }
                      const selectedH = hardwareMaterials.find(h => String(h.id) === String(manualOrderForm.hardwareMaterialId)) ||
                                        hardwareMaterials.find(h => (h.name || '').toLowerCase() === (manualOrderForm.hardwareColor || '').toLowerCase());
                      if (!selectedH) return null;
                      return (
                        <div className="mt-1 flex items-center justify-between text-[11px] font-mono text-stone-500">
                          <span>Material ID: #{String(selectedH.id).slice(-6)}</span>
                          <span className={Number(selectedH.stock || 0) > 0 ? 'text-emerald-700 font-bold' : 'text-amber-700 font-medium'}>
                            {Number(selectedH.stock || 0) > 0 ? `✅ In Stock: ${selectedH.stock}` : '⚠️ Low / 0 Stock'}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* Section 4: Financials & Workflow Stage */}
              <div className="bg-stone-50/70 p-4 rounded-xl border border-stone-200 space-y-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-stone-700 font-bold flex items-center gap-1.5">
                  <CreditCard size={13} className="text-[#7A5D33]" />
                  <span>4. Financials &amp; Stage</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-stone-800 font-semibold mb-1">Total Price ($)</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={manualOrderForm.customPrice}
                      onChange={(e) => setManualOrderForm({ ...manualOrderForm, customPrice: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs font-mono font-bold focus:outline-none focus:border-[#7A5D33]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-stone-800 font-semibold mb-1">Deposit Paid ($)</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      placeholder="0.00 (blank = $0)"
                      value={manualOrderForm.depositAmount}
                      onChange={(e) => setManualOrderForm({ ...manualOrderForm, depositAmount: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs font-mono font-medium focus:outline-none focus:border-[#7A5D33]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-stone-800 font-semibold mb-1">Initial Stage</label>
                    <select
                      value={manualOrderForm.status}
                      onChange={(e) => setManualOrderForm({ ...manualOrderForm, status: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs font-medium focus:outline-none focus:border-[#7A5D33]"
                    >
                      <option value="Placed">Placed (New Order)</option>
                      <option value="Crocheting">Crocheting (In Crafting)</option>
                      <option value="Completed">Completed &amp; Paid</option>
                      <option value="Pickup">Ready for Pickup</option>
                      <option value="Shipped">Shipped</option>
                      <option value="Delayed">Delayed / Hold</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-stone-800 font-semibold mb-1">
                    Studio Notes / Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={manualOrderForm.notes}
                    onChange={(e) => setManualOrderForm({ ...manualOrderForm, notes: e.target.value })}
                    placeholder="Custom strap measurements, gift tags, client notes..."
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs focus:outline-none focus:border-[#7A5D33]"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="sticky bottom-0 z-20 bg-white pt-3 pb-1 border-t border-stone-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsManualOrderModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 border border-stone-200 rounded-xl text-stone-600 font-medium hover:bg-stone-50 transition-colors cursor-pointer text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingManualOrder}
                  className="min-h-[44px] px-5 py-2 bg-[#7A5D33] hover:bg-[#006666] text-white rounded-xl text-xs font-medium transition-colors shadow-xs cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isCreatingManualOrder ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Saving to Queue...</span>
                    </>
                  ) : (
                    <>
                      <Plus size={14} />
                      <span>Log Order to Queue</span>
                    </>
                  )}
                </button>
              </div>
            </form>
            </details>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      <RecordPaymentModal
        order={recordPaymentOrder}
        onClose={() => setRecordPaymentOrder(null)}
        onPaymentRecorded={(updatedOrder) => {
          if (updatedOrder && updatedOrder.id) {
            const normalizedUpdated = applyOrderPaymentFields(updatedOrder);
            setOrders((prev) =>
              prev.map((o) =>
                o.id === normalizedUpdated.id || o.orderId === normalizedUpdated.id
                  ? applyOrderPaymentFields({ ...o, ...normalizedUpdated })
                  : o
              )
            );
            setEditingOrder((prev: any) =>
              prev &&
              (String(prev.id || prev.orderId) === String(normalizedUpdated.id))
                ? applyOrderPaymentFields({ ...prev, ...normalizedUpdated })
                : prev
            );
            fetchStudioState();
            showToast(
              `✅ Payment updated for Order #${normalizedUpdated.id}. Total deposit paid: $${Number(
                normalizedUpdated.amountPaid || 0
              ).toFixed(2)} · Balance due: $${Number(
                normalizedUpdated.balanceDue || 0
              ).toFixed(2)}`
            );
          }
        }}
      />

      {/* Send Balance Link Modal */}
      <SendBalanceLinkModal
        order={balanceLinkOrder}
        onClose={() => setBalanceLinkOrder(null)}
        onLinkCreated={(updatedOrder) => {
          if (updatedOrder && updatedOrder.id) {
            const normalizedUpdated = applyOrderPaymentFields(updatedOrder);
            setOrders((prev) =>
              prev.map((o) =>
                o.id === normalizedUpdated.id || o.orderId === normalizedUpdated.id
                  ? applyOrderPaymentFields({ ...o, ...normalizedUpdated })
                  : o
              )
            );
            setEditingOrder((prev: any) =>
              prev &&
              (String(prev.id || prev.orderId) === String(normalizedUpdated.id))
                ? applyOrderPaymentFields({ ...prev, ...normalizedUpdated })
                : prev
            );
            fetchStudioState();
          }
        }}
      />

      {/* Printable Invoice / Receipt Modal */}
      <PrintableOrderInvoiceModal
        order={printInvoiceOrder}
        onClose={() => setPrintInvoiceOrder(null)}
      />

      {/* Printable Shipping (Address) Label */}
      <ShippingLabelModal
        order={shippingLabelOrder}
        onClose={() => setShippingLabelOrder(null)}
      />

      {/* Full Edit Order & Adjust Final Price Modal */}
      <EditOrderModal
        order={editOrderModalTarget}
        onClose={() => setEditOrderModalTarget(null)}
        onOrderUpdated={(updatedOrder) => {
          if (updatedOrder && updatedOrder.id) {
            const normalizedUpdated = applyOrderPaymentFields(updatedOrder);
            setOrders((prev) =>
              prev.map((o) =>
                o.id === normalizedUpdated.id || o.orderId === normalizedUpdated.id
                  ? applyOrderPaymentFields({ ...o, ...normalizedUpdated })
                  : o
              )
            );
            setEditingOrder((prev: any) =>
              prev &&
              String(prev.id || prev.orderId) === String(normalizedUpdated.id)
                ? applyOrderPaymentFields({ ...prev, ...normalizedUpdated })
                : prev
            );
            fetchStudioState();
            showToast(
              `✅ Order #${String(normalizedUpdated.id).slice(-6)} updated · Final price: $${Number(
                normalizedUpdated.total || 0
              ).toFixed(2)} · Balance due: $${Number(
                normalizedUpdated.balanceDue || 0
              ).toFixed(2)}`
            );
          }
        }}
      />

      {/* Resend Order Confirmation Email Modal */}
      <ResendConfirmationEmailModal
        order={resendConfirmationOrder}
        onClose={() => setResendConfirmationOrder(null)}
        onResent={(updatedOrder, msg) => {
          if (updatedOrder && updatedOrder.id) {
            const normalizedUpdated = applyOrderPaymentFields(updatedOrder);
            setOrders((prev) =>
              prev.map((o) =>
                o.id === normalizedUpdated.id || o.orderId === normalizedUpdated.id
                  ? applyOrderPaymentFields({ ...o, ...normalizedUpdated })
                  : o
              )
            );
            setEditingOrder((prev: any) =>
              prev &&
              String(prev.id || prev.orderId) === String(normalizedUpdated.id)
                ? applyOrderPaymentFields({ ...prev, ...normalizedUpdated })
                : prev
            );
            fetchStudioState();
          }
          showToast(`✅ ${msg}`);
        }}
      />
    </div>
  );
}

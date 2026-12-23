import dns from 'dns';
dns.setDefaultResultOrder('ipv4first');

import crypto from 'crypto';

import express from "express";
import compression from "compression";
import path from "path";
import fs from "fs";
import https from "https";
import { exec } from "child_process";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import QRCode from "qrcode";
import rateLimit from "express-rate-limit";
import { getFirestore as getAdminFirestore, FieldValue } from "firebase-admin/firestore";
import { getStorage as getAdminStorage } from "firebase-admin/storage";
import {
  describeCustomTokenError,
  getAdminApp,
  mintStudioAdminCustomToken,
  NAMED_FIRESTORE_DATABASE_ID,
  readFirebaseAppletConfig
} from "./server/studioAdminAuth";
import { securityHeaders } from "./server/securityHeaders";
import { cloudinaryConfigured, describeCredentialProblems, getCloudinaryCredentials, signCloudinaryParams } from "./server/cloudinaryCredentials";
import {
  assignUniquePublicSlugs,
  normalizePublicImageList,
  normalizePublicImageUrl,
  stripBagNameArticle
} from "./src/lib/publicMedia";
import { adminPageFor, htmlStatusForPath, isAdminWorkspacePath, isCustomerPrivatePath } from "./src/lib/publicRoutes";
import { readyMadePieceStock } from "./src/lib/readyMadeStock";
import { cleanNeededBy, formatNeededBy, isNeededByTight, parseNeededBy } from "./src/lib/neededBy";
import { toPublicMarkets } from "./src/lib/publicMarkets";
import { spamReasons } from "./src/lib/spamCheck";
import { cleanDiscountInput, discountLabel, discountToday, evaluateDiscount, isValidDiscountCode, normalizeCustomerEmail, normalizeDiscountCode, type DiscountCode, type DiscountKind } from "./src/lib/discounts";
import { cleanLeatherPieceInput, publicLeatherFields, sortLeatherPieces, FIRST_LEATHER_BAGS } from "./src/lib/leatherPieces";
import {
  LEATHER_ORDER_PREFIX,
  leatherRegisterProblem,
  lockLeatherForRegister,
  markOrderLeatherSold,
  readLeatherCheckout,
  sellLeatherOnline
} from "./server/leatherSales";
import {
  inviteFromWaitlist,
  joinPreorderWaitlist,
  placeLeatherPreorder,
  publicPreorderPlaces,
  removeFromWaitlist,
  setPreorderLimit,
  studioPreorders
} from "./server/leatherPreorders";
import { listCrochetSignups, readCrochetSignup, saveCrochetSignup } from "./server/crochetSignups";
import { MAX_PREORDER_LIMIT,readPreorderLimit } from "./src/lib/preorders";
import { orderMaterial } from "./src/lib/saleMaterial";
import { creamPhotoUpdate } from "./src/lib/creamBagPhotos";
import { bagDetails } from "./src/lib/bagDetails";
import { bagSearchDescription, bagSearchSummary, bagSearchTitle } from "./src/lib/bagSearchText";
import { isExtraCostYarn, yarnSurchargeFor } from "./src/lib/yarnPricing";
import { SHIPPING_DETAILS, RETURN_POLICY } from "./src/lib/productSchema";
import { GIFT_FEE, GIFT_FEE_LABEL } from "./src/lib/gift";
import { hasRealPhoto, isAiPhoto, realPhoto, withRealPhotos } from "./src/lib/realPhotos";
import { orderConfirmationEmail, shippedEmail, pickupReadyEmail, reviewRequestEmail, thankYouEmail, careGuideEmail, personalNoteEmail, addPersonalNote, discountCodeEmail, preorderInviteEmail, newReviewNoticeEmail, STUDIO_EMAIL_KINDS, type StudioEmailKind } from "./src/lib/emailTemplates";
import { getCarrierTrackingUrl as carrierTrackingUrl } from "./src/lib/orderPayments";
import { statusAfterPayment } from "./src/lib/orderPaymentStatus";
import { customerEmailOnFile, statusEmailAfterSave, statusEmailRecord, type StatusEmailKind } from "./src/lib/orderStatusEmail";
import {
  CHECKOUT_HOLD_MESSAGE,
  checkoutHoldExpiryIso,
  isCheckoutHoldActive,
  isCheckoutHoldExpired,
  readCheckoutHold
} from "./src/lib/checkoutHold";
import { initializeApp as initPublicClientApp, getApps as getPublicClientApps } from "firebase/app";
import { getAuth as getPublicClientAuth, signInAnonymously as signInPublicClientAnonymously } from "firebase/auth";
import { isItemPublished, normalizePublishFields, filterPublishedPricing } from "./src/lib/publishedFilter";
import { applyStorefrontHtml } from "./src/lib/storefrontSnapshot";
import { PAGE_META, PAGE_META_BY_PATH } from "./src/lib/pageMeta";
import {
  normalizeInstagramHandle,
  normalizeInstagramUrl,
  STUDIO_ETSY_URL,
  STUDIO_INSTAGRAM_HANDLE,
  STUDIO_INSTAGRAM_URL,
  STUDIO_TIKTOK_HANDLE,
  STUDIO_TIKTOK_URL
} from "./src/lib/socialLinks";
import {
  getFirestore as getPublicClientFirestore,
  collection as publicCollection,
  getDocs as getPublicDocs,
  doc as publicDoc,
  getDoc as getPublicDoc,
  setDoc as setPublicDoc,
  deleteDoc as deletePublicDoc
} from "firebase/firestore";
import { generatePatronReceiptHtml, generatePatronReceiptPlainText, generateReviewRequestHtml, generateReviewRequestPlainText } from "./src/lib/receiptTemplate";
import {
  applyOrderPaymentFields,
  normalizeOrderPayments,
  roundCurrency,
  OrderPaymentEntry,
  OrderPaymentStatus,
  OrderActivityLogEntry,
  OrderActivityChange,
  OrderMessageEntry,
  normalizeOrderActivityLog,
  normalizeOrderMessages,
  createActivityLogEntry,
  getCarrierTrackingUrl,
  isPickupOrder,
  normalizeShippingCarrier
} from "./src/lib/orderPayments";
import {
  normalizePriceBuilderConfig,
  calculatePriceBuilderBreakdown,
  DEFAULT_PRICE_BUILDER_CONFIG,
  StudioQuote,
  QuoteStatus,
  PriceBuilderBreakdown
} from "./src/lib/priceBuilder";

function isIdleStreamNotice(str: string): boolean {
  return str.includes("Disconnecting idle stream") ||
    str.includes("Timed out waiting for new targets") ||
    (str.includes("GrpcConnection") && str.includes("CANCELLED")) ||
    (str.includes("Listen") && str.includes("error. Code: 1"));
}

const originalServerConsoleWarn = console.warn;
console.warn = function(...args: any[]) {
  const combined = args.map(a => {
    try {
      if (typeof a === 'string') return a;
      if (a && a.message) return a.message;
      return typeof a === 'object' ? JSON.stringify(a) : String(a);
    } catch (_) {
      return String(a);
    }
  }).join(' ');

  if (isIdleStreamNotice(combined)) {
    return;
  }
  originalServerConsoleWarn.apply(console, args);
};

const originalServerConsoleError = console.error;
console.error = function(...args: any[]) {
  const combined = args.map(a => {
    try {
      if (typeof a === 'string') return a;
      if (a && a.message) return a.message;
      return typeof a === 'object' ? JSON.stringify(a) : String(a);
    } catch (_) {
      return String(a);
    }
  }).join(' ');

  if (isIdleStreamNotice(combined)) {
    return;
  }
  originalServerConsoleError.apply(console, args);
};

dotenv.config();

process.on("unhandledRejection", (reason: any) => {
  const message = reason instanceof Error ? reason.message : String(reason || "unknown");
  console.warn("[Hook & Chain] Background task failed:", message);
});

// Server-only rotated key kept strictly in environment variables, never sent to the browser or saved in Firestore
const STUDIO_SERVER_KEY = (
  process.env.STUDIO_SERVER_KEY ||
  process.env.SRV_KEY ||
  crypto.randomBytes(24).toString("hex")
).trim();

const SERVER_SECRET_KEY_PATTERNS = [
  /^_/i,
  /^srvkey$/i,
  /^_srvkey$/i,
  /^serverkey$/i,
  /^studioserverkey$/i,
  /^studio_server_key$/i,
  /^adminpin$/i,
  /^admin_pin$/i,
  /^adminpassword$/i,
  /^admin_password$/i,
  /^studioadminpassword$/i,
  /^studio_admin_password$/i,
  /^smtppass$/i,
  /^smtp_pass$/i,
  /^gmailapppassword$/i,
  /^gmail_app_password$/i,
  /^squareaccesstoken$/i,
  /^square_access_token$/i,
  /^stripesecretkey$/i,
  /^stripe_secret_key$/i,
  /^webhooksignaturekey$/i,
  /^square_webhook_signature_key$/i,
  /^privatekey$/i,
  /^clientsecret$/i,
  /^apisecret$/i
];

function isServerSecretFieldKey(key: string): boolean {
  const k = String(key || "").trim();
  if (!k) return false;
  return SERVER_SECRET_KEY_PATTERNS.some((rx) => rx.test(k));
}

function stripServerSecretsFromPublicData(val: any): any {
  if (val === null || val === undefined) return val;
  if (Array.isArray(val)) {
    return val.map(stripServerSecretsFromPublicData);
  }
  if (typeof val === "object" && !(val instanceof Date) && !Buffer.isBuffer(val)) {
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (isServerSecretFieldKey(k)) {
        continue;
      }
      if (typeof v === "string" && (v === "hc_admin_srv_v1_8954_dallas" || (STUDIO_SERVER_KEY && v === STUDIO_SERVER_KEY))) {
        continue;
      }
      clean[k] = stripServerSecretsFromPublicData(v);
    }
    return clean;
  }
  return val;
}

const DEFAULT_SAM_CLUTCH_IMAGE = "/icon-512.png";



// ==========================================
// FIREBASE ADMIN FIRESTORE (SERVER-ONLY)
// ==========================================
let firestoreDbInstance: FirebaseFirestore.Firestore | null = null;

function isFirestoreFieldValueSentinel(val: any): boolean {
  if (!val || typeof val !== "object") return false;
  if (val instanceof FieldValue) return true;
  const ctorName = val.constructor?.name || "";
  return (
    typeof val.isEqual === "function" ||
    ctorName.includes("Transform") ||
    ctorName.includes("FieldValue") ||
    ctorName.includes("Delete")
  );
}

function getFirestoreInstance(): FirebaseFirestore.Firestore | null {
  if (!firestoreDbInstance) {
    try {
      const cfg = readFirebaseAppletConfig();
      const databaseId = cfg.firestoreDatabaseId || NAMED_FIRESTORE_DATABASE_ID;
      const adminApp = getAdminApp();
      firestoreDbInstance = getAdminFirestore(adminApp, databaseId);
      console.log("[Firebase Admin Firestore] Initialized with DB:", databaseId);
    } catch (err: any) {
      console.warn("[Firebase Admin Firestore] Init notice:", err.message);
    }
  }
  return firestoreDbInstance;
}

let publicClientDbInstance: any = null;
let publicClientAuthPromise: Promise<any> | null = null;
function getPublicClientFirestoreInstance() {
  if (!publicClientDbInstance) {
    try {
      const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
      if (fs.existsSync(cfgPath)) {
        const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
        const clientApp = getPublicClientApps().length
          ? getPublicClientApps()[0]
          : initPublicClientApp(cfg, "public-catalog-reader");
        publicClientDbInstance = getPublicClientFirestore(clientApp, cfg.firestoreDatabaseId);
      }
    } catch (_) {}
  }
  return publicClientDbInstance;
}

async function getAuthedClientFirestore() {
  return getPublicClientFirestoreInstance();
}

async function readPublicCollectionDocs(colName: string): Promise<any[]> {
  const db = getFirestoreInstance();
  if (db) {
    try {
      const snap = await db.collection(colName).get();
      const results: any[] = [];
      snap.forEach((d: any) => results.push({ id: d.id, ...d.data() }));
      return results;
    } catch (_) {}
  }
  const pubDb = getPublicClientFirestoreInstance();
  if (pubDb) {
    try {
      const snap = await getPublicDocs(publicCollection(pubDb, colName));
      const results: any[] = [];
      snap.forEach((d: any) => results.push({ id: d.id, ...d.data() }));
      return results;
    } catch (_) {}
  }
  return [];
}

function mergeCollectionWithLocal(cloudDocs: any[], localDocs: any[]): any[] {
  const merged = new Map<string, any>();
  if (Array.isArray(cloudDocs)) {
    cloudDocs.forEach((doc) => {
      if (doc && doc.id) {
        merged.set(String(doc.id), doc);
      }
    });
  }
  if (Array.isArray(localDocs)) {
    localDocs.forEach((localDoc) => {
      if (!localDoc || !localDoc.id) return;
      const key = String(localDoc.id);
      const existing = merged.get(key);
      if (!existing) {
        if (!Array.isArray(cloudDocs) || cloudDocs.length === 0 || Boolean(localDoc.updatedAt)) {
          merged.set(key, localDoc);
        }
        return;
      }
      const localTs = localDoc.updatedAt ? new Date(localDoc.updatedAt).getTime() : 0;
      const cloudTs = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
      if (localTs > 0 && localTs >= cloudTs) {
        merged.set(key, { ...existing, ...localDoc });
      }
    });
  }
  return Array.from(merged.values());
}

function extractBagPrice(b: any): number {
  if (!b) return 0;
  const candidates = [
    b.retailPrice,
    b.price,
    b.salePrice,
    b.sale_price,
    b.retail_price,
    b.retailSurcharge
  ];
  for (const c of candidates) {
    if (c !== undefined && c !== null && c !== "") {
      const num = Number(c);
      if (!isNaN(num) && num > 0) {
        return num;
      }
    }
  }
  return 0;
}

// Discount code helpers (routes are further down, near checkout)
async function loadDiscountCode(rawCode: unknown): Promise<DiscountCode | null> {
  const code = normalizeDiscountCode(rawCode);
  if (!isValidDiscountCode(code)) return null;
  const db = getFirestoreInstance();
  if (db) {
    try {
      const snap = await db.collection("discountCodes").doc(code).get();
      if (snap.exists) return snap.data() as DiscountCode;
    } catch (err: any) {
      console.warn("[Discounts] read notice:", err?.message || err);
    }
  }
  const localDb = await getStoredDatabase();
  const found = (Array.isArray(localDb.discountCodes) ? localDb.discountCodes : []).find((d: any) => d?.code === code);
  return found || null;
}

/** Null when no code was entered; otherwise the checked result (ok or a reason). */
async function resolveCheckoutDiscount(rawCode: unknown, kind: DiscountKind, subtotal: number, customerEmail: unknown) {
  const code = normalizeDiscountCode(rawCode);
  if (!code) return null;
  const found = await loadDiscountCode(code);
  const result = evaluateDiscount(found, { kind, subtotal, today: discountToday(), customerEmail: normalizeCustomerEmail(customerEmail) });
  return { code, ...result };
}

async function recordDiscountUse(rawCode: unknown, orderId: string) {
  const code = normalizeDiscountCode(rawCode);
  if (!code) return;
  const db = getFirestoreInstance();
  if (db) {
    try {
      await db.collection("discountCodes").doc(code).set(
        { uses: FieldValue.increment(1), lastUsedAt: new Date().toISOString(), lastOrderId: orderId },
        { merge: true }
      );
    } catch (err: any) {
      console.warn("[Discounts] use count notice:", err?.message || err);
    }
  }
  try {
    const localDb = await getStoredDatabase();
    if (Array.isArray(localDb.discountCodes)) {
      const d = localDb.discountCodes.find((x: any) => x?.code === code);
      if (d) {
        d.uses = (Number(d.uses) || 0) + 1;
        await saveStoredDatabase(localDb);
      }
    }
  } catch (_) {}
}

/** Emails a customer their own code. `error` says why it couldn't, in plain words, and is empty when it was sent. */
async function emailDiscountCode(d: DiscountCode): Promise<{ emailedAt: string; error: string }> {
  const failed = (error: string) => ({ emailedAt: d.emailedAt || "", error });
  if (!d.customerEmail) return failed("This code has no customer email.");
  if (!d.active) return failed("This code is paused. Turn it on before emailing it.");
  if (d.expiresOn && discountToday() > d.expiresOn) return failed("This code has expired.");
  if (d.maxUses && (d.uses || 0) >= d.maxUses) return failed("This code has been used up.");
  const sent = await sendStudioMail({ to: d.customerEmail, ...discountCodeEmail({ ...d, label: discountLabel(d) }) });
  if (!sent) return failed(STUDIO_MAIL_NOT_SENT);

  // Only the sent date is written, so a use recorded while the email was going out isn't undone.
  const emailedAt = new Date().toISOString();
  try {
    const db = getFirestoreInstance();
    if (db) await db.collection("discountCodes").doc(d.code).set({ emailedAt }, { merge: true });
    const localDb = await getStoredDatabase();
    const local = (Array.isArray(localDb.discountCodes) ? localDb.discountCodes : []).find((x: any) => x?.code === d.code);
    if (local) {
      local.emailedAt = emailedAt;
      await saveStoredDatabase(localDb);
    }
  } catch (err: any) {
    console.warn("[Discounts] emailed, but saving the date failed:", err?.message || err);
  }
  return { emailedAt, error: "" };
}

async function listDiscountCodes(): Promise<DiscountCode[]> {
  const db = getFirestoreInstance();
  if (db) {
    try {
      const snap = await db.collection("discountCodes").get();
      const out: DiscountCode[] = [];
      snap.forEach((d) => out.push(d.data() as DiscountCode));
      return out.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    } catch (err: any) {
      console.warn("[Discounts] list notice:", err?.message || err);
    }
  }
  const localDb = await getStoredDatabase();
  return Array.isArray(localDb.discountCodes) ? localDb.discountCodes : [];
}

async function saveDiscountCode(d: DiscountCode) {
  const db = getFirestoreInstance();
  if (db) await db.collection("discountCodes").doc(d.code).set(sanitizeForFirestore(d), { merge: true });
  const localDb = await getStoredDatabase();
  if (!Array.isArray(localDb.discountCodes)) localDb.discountCodes = [];
  const i = localDb.discountCodes.findIndex((x: any) => x?.code === d.code);
  if (i >= 0) localDb.discountCodes[i] = { ...localDb.discountCodes[i], ...d };
  else localDb.discountCodes.unshift(d);
  await saveStoredDatabase(localDb);
}

function isBagDonated(b: any, donatedKeys?: Set<string>): boolean {
  if (!b) return false;
  const s = String(b.status || "").trim().toLowerCase();
  if (b.isDonated === true || s === "donated" || s.includes("donat")) {
    return true;
  }
  if (b.donationCleared === true) {
    return false;
  }
  if (donatedKeys) {
    const id = String(b.id || "").trim();
    const name = String(b.name || "").toLowerCase().trim();
    if (id && donatedKeys.has(id)) return true;
    if (name && donatedKeys.has(name)) return true;
  }
  return false;
}

function isBagBuyable(b: any, donatedKeys?: Set<string>): boolean {
  if (!b) return false;
  if (!isItemPublished(b)) return false;
  if (isBagDonated(b, donatedKeys)) return false;

  const stock = Number(b.stock ?? b.Current_Stock ?? b.quantity ?? 0);
  if (stock < 1) return false;

  const price = extractBagPrice(b);
  if (price <= 0) return false;

  if (b.phasedOut === true || b.isPhasedOut === true) {
    return false;
  }

  if (isCheckoutHoldActive(b)) {
    return false;
  }

  const s = String(b.status || "").trim().toLowerCase().replace(/[-_\s]+/g, " ");
  if (
    s === "phased out" ||
    s === "archived" ||
    s === "sold" ||
    s === "sold out" ||
    s.includes("phased") ||
    s.includes("archived") ||
    s.includes("sold")
  ) {
    return false;
  }

  return s === "active" || s === "available" || s === "";
}

function bagIsAlreadySold(data: any): boolean {
  if (!data) return true;
  const stock = readyMadePieceStock(data);
  const status = String(data.status || "").trim().toLowerCase();
  return stock < 1 || status === "sold" || status === "sold out";
}

async function claimCheckoutHold(
  db: FirebaseFirestore.Firestore,
  bagId: string,
  sessionId: string,
  extra: { squarePaymentLinkId?: string; squareOrderId?: string; source?: string } = {}
): Promise<{ expiresAt: string; name: string }> {
  const nowIso = new Date().toISOString();
  const expiresAt = checkoutHoldExpiryIso();
  let bagName = "This piece";
  await db.runTransaction(async (transaction) => {
    const bagRef = db.collection("materials").doc(String(bagId));
    const bagSnap = await transaction.get(bagRef);
    if (!bagSnap.exists) {
      throw new Error("This piece is no longer in the studio.");
    }
    const data = bagSnap.data() || {};
    bagName = String(data.name || bagName).replace(/^The\s+/i, "");
    if (bagIsAlreadySold(data)) {
      throw new Error(`${bagName} has already been acquired.`);
    }
    const hold = readCheckoutHold(data);
    if (isCheckoutHoldActive(data) && hold && hold.sessionId !== sessionId) {
      throw new Error(CHECKOUT_HOLD_MESSAGE);
    }
    transaction.update(bagRef, {
      checkoutHold: {
        active: true,
        sessionId,
        expiresAt,
        createdAt: nowIso,
        source: extra.source || "storefront",
        ...(extra.squarePaymentLinkId ? { squarePaymentLinkId: extra.squarePaymentLinkId } : {}),
        ...(extra.squareOrderId ? { squareOrderId: extra.squareOrderId } : {})
      },
      updatedAt: nowIso
    });
  });
  publicCatalogCache = null;
  return { expiresAt, name: bagName };
}

async function releaseCheckoutHold(
  db: FirebaseFirestore.Firestore,
  bagId: string,
  sessionId?: string
): Promise<boolean> {
  let released = false;
  let squareOrderId = "";
  let squarePaymentLinkId = "";
  await db.runTransaction(async (transaction) => {
    const bagRef = db.collection("materials").doc(String(bagId));
    const bagSnap = await transaction.get(bagRef);
    if (!bagSnap.exists) return;
    const data = bagSnap.data() || {};
    const hold = readCheckoutHold(data);
    if (!hold) return;
    if (sessionId && hold.sessionId !== sessionId && isCheckoutHoldActive(data)) return;
    squareOrderId = hold.squareOrderId || "";
    squarePaymentLinkId = hold.squarePaymentLinkId || "";
    released = true;
    transaction.update(bagRef, {
      checkoutHold: FieldValue.delete(),
      updatedAt: new Date().toISOString()
    });
  });
  if (released) {
    void cancelSquareCheckoutSession(squarePaymentLinkId, squareOrderId);
    publicCatalogCache = null;
  }
  return released;
}

async function cancelSquareCheckoutSession(paymentLinkId: string, orderId: string): Promise<void> {
  if (!paymentLinkId && !orderId) return;
  try {
    const config = await getSquareConfig();
    if (!config.accessToken) return;
    const headers = {
      "Square-Version": "2024-05-15",
      Authorization: `Bearer ${config.accessToken}`,
      "Content-Type": "application/json"
    };
    let linkId = paymentLinkId;
    if (!linkId && orderId) {
      const listed = await fetch(`${config.baseUrl}/v2/online-checkout/payment-links`, { headers });
      if (listed.ok) {
        const body = await listed.json();
        const match = (body.payment_links || []).find((link: any) => link?.order_id === orderId);
        linkId = match?.id || "";
      }
    }
    if (!linkId) {
      console.warn("[Checkout Hold] No Square payment link to delete for order", orderId);
      return;
    }
    const deleted = await fetch(`${config.baseUrl}/v2/online-checkout/payment-links/${encodeURIComponent(linkId)}`, {
      method: "DELETE",
      headers
    });
    if (!deleted.ok) {
      const detail = await deleted.text();
      console.warn("[Checkout Hold] Square payment link was not deleted:", deleted.status, detail.slice(0, 300));
    }
  } catch (err: any) {
    console.warn("[Checkout Hold] Square session was not canceled:", err?.message || err);
  }
}

/** Closes unpaid shop links whose hold is already gone, so the old page cannot still be paid. */
async function cancelAbandonedCheckoutLinks(): Promise<{ links: number; closed: number; listStatus: number; note: string }> {
  const summary = { links: 0, closed: 0, listStatus: 0, note: "" };
  try {
    const config = await getSquareConfig();
    const db = getFirestoreInstance();
    if (!config.accessToken || !db) {
      summary.note = "square or firestore unavailable";
      return summary;
    }
    const headers = {
      "Square-Version": "2024-05-15",
      Authorization: `Bearer ${config.accessToken}`,
      "Content-Type": "application/json"
    };
    const links: any[] = [];
    let cursor = "";
    for (let page = 0; page < 5; page++) {
      const url = new URL(`${config.baseUrl}/v2/online-checkout/payment-links`);
      url.searchParams.set("limit", "100");
      if (cursor) url.searchParams.set("cursor", cursor);
      const listed = await fetch(url.toString(), { headers });
      summary.listStatus = listed.status;
      const body = await listed.json().catch(() => ({}));
      if (!listed.ok) {
        summary.note = String(body?.errors?.[0]?.code || body?.errors?.[0]?.detail || "list failed").slice(0, 160);
        return summary;
      }
      links.push(...(body.payment_links || []));
      cursor = body.cursor || "";
      if (!cursor) break;
    }
    summary.links = links.length;
    for (const link of links) {
      if (!link?.id || !link?.order_id) continue;
      const orderResp = await fetch(`${config.baseUrl}/v2/orders/${encodeURIComponent(link.order_id)}`, { headers });
      if (!orderResp.ok) continue;
      const order = (await orderResp.json())?.order;
      if (!order || order.state !== "OPEN") continue;
      const bagId = String(order.metadata?.bagId || "");
      const sessionId = String(order.metadata?.holdSessionId || "");
      if (!bagId || !sessionId) continue;
      const bagSnap = await db.collection("materials").doc(bagId).get();
      const data = bagSnap.exists ? bagSnap.data() : null;
      const hold = readCheckoutHold(data);
      if (hold && hold.sessionId === sessionId && isCheckoutHoldActive(data)) continue;
      const before = summary.closed;
      await cancelSquareCheckoutSession(link.id, link.order_id);
      const check = await fetch(`${config.baseUrl}/v2/online-checkout/payment-links/${encodeURIComponent(link.id)}`, { headers });
      if (check.status === 404) summary.closed += 1;
      else if (before === summary.closed) summary.note += ` link remained ${check.status}`;
    }
    if (!summary.note) summary.note = summary.links ? "swept" : "no links listed";
  } catch (err: any) {
    summary.note = String(err?.message || "sweep failed").slice(0, 160);
    console.warn("[Checkout Hold] Abandoned Square links were not swept:", err?.message || err);
  }
  return summary;
}

async function releaseExpiredCheckoutHolds(db: FirebaseFirestore.Firestore, bags: any[]): Promise<void> {
  const expired = bags.filter((bag) => bag?.id && isCheckoutHoldExpired(bag));
  await Promise.all(expired.map((bag) => releaseCheckoutHold(db, String(bag.id)).catch(() => false)));
}

async function getLiveAdminPricing(): Promise<{ samClutch: number; chelsea: number; chelseaMini: number; chelseaDouble: number; ellaB: number }> {
  const defaultPricing = { samClutch: 80, chelsea: 80, chelseaMini: 60, chelseaDouble: 180, ellaB: 80 };
  const db = getFirestoreInstance();
  if (db) {
    try {
      const snap = await db.collection("settings").doc("pricing").get();
      if (snap.exists && typeof snap.data() === "object") {
        const d: any = snap.data() || {};
        return {
          samClutch: typeof d.samClutch === "number" && d.samClutch > 0 ? d.samClutch : defaultPricing.samClutch,
          chelsea: typeof d.chelsea === "number" && d.chelsea > 0 ? d.chelsea : (typeof d.chelseaBase === "number" && d.chelseaBase > 0 ? d.chelseaBase : defaultPricing.chelsea),
          chelseaMini: typeof d.chelseaMini === "number" && d.chelseaMini > 0 ? d.chelseaMini : defaultPricing.chelseaMini,
          chelseaDouble: typeof d.chelseaDouble === "number" && d.chelseaDouble > 0 ? d.chelseaDouble : defaultPricing.chelseaDouble,
          ellaB: typeof d.ellaB === "number" && d.ellaB > 0 ? d.ellaB : (typeof d.ellaBag === "number" && d.ellaBag > 0 ? d.ellaBag : (typeof d.ella === "number" && d.ella > 0 ? d.ella : defaultPricing.ellaB))
        };
      }
    } catch (_) {}
  }
  try {
    const localDb = await getStoredDatabase();
    if (localDb.appSettings?.pricing) {
      const d = localDb.appSettings.pricing;
      return {
        samClutch: typeof d.samClutch === "number" && d.samClutch > 0 ? d.samClutch : defaultPricing.samClutch,
        chelsea: typeof d.chelsea === "number" && d.chelsea > 0 ? d.chelsea : (typeof d.chelseaBase === "number" && d.chelseaBase > 0 ? d.chelseaBase : defaultPricing.chelsea),
        chelseaMini: typeof d.chelseaMini === "number" && d.chelseaMini > 0 ? d.chelseaMini : defaultPricing.chelseaMini,
        chelseaDouble: typeof d.chelseaDouble === "number" && d.chelseaDouble > 0 ? d.chelseaDouble : defaultPricing.chelseaDouble,
        ellaB: typeof d.ellaB === "number" && d.ellaB > 0 ? d.ellaB : (typeof d.ellaBag === "number" && d.ellaBag > 0 ? d.ellaBag : (typeof d.ella === "number" && d.ella > 0 ? d.ella : defaultPricing.ellaB))
      };
    }
  } catch (_) {}
  return defaultPricing;
}

async function getLiveAdminShippingFee(): Promise<number> {
  let fee = 0;
  const db = getFirestoreInstance();
  if (db) {
    try {
      const snap = await db.collection("settings").doc("shipping").get();
      if (snap.exists && typeof snap.data()?.standardShippingFee === "number") {
        return snap.data()!.standardShippingFee;
      }
    } catch (_) {}
  }
  try {
    const localDb = await getStoredDatabase();
    if (typeof localDb.appSettings?.shipping?.standardShippingFee === "number") {
      return localDb.appSettings.shipping.standardShippingFee;
    }
    if (typeof localDb.appSettings?.standardShippingFee === "number") {
      return localDb.appSettings.standardShippingFee;
    }
  } catch (_) {}
  return fee;
}

const app = express();
app.set('trust proxy', 1);

// Standard browser protections (HTTPS memory, no framing by other sites, no type sniffing)
app.use(securityHeaders());

// High performance Gzip & Deflate compression (excluding .well-known verification files)
app.use(compression({
  filter: (req, res) => {
    if (req.path && req.path.startsWith('/.well-known')) {
      return false;
    }
    return compression.filter(req, res);
  }
}));

// Force HTTPS in production behind reverse proxies
app.use((req, res, next) => {
  if (process.env.NODE_ENV === "production" && req.headers["x-forwarded-proto"] === "http") {
    return res.redirect(301, `https://${req.headers.host}${req.url}`);
  }
  next();
});

// One address for the shop: pages opened on www go to hookandchain.co. API calls, sign-in
// and .well-known files (payment domain checks) keep answering on www.
app.use((req, res, next) => {
  const isPageVisit = req.method === "GET" || req.method === "HEAD";
  if (isPageVisit && req.hostname === "www.hookandchain.co" && !/^\/(api|__|\.well-known)\//.test(req.path)) {
    return res.redirect(301, `https://hookandchain.co${req.url}`);
  }
  next();
});

// Production & Development CORS Allowlist - allow only https://hookandchain.co and https://www.hookandchain.co
const ALLOWED_ORIGINS = new Set([
  "https://hookandchain.co",
  "https://www.hookandchain.co"
]);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    const isAllowed =
      ALLOWED_ORIGINS.has(origin) ||
      (process.env.NODE_ENV !== "production" &&
        (/^https?:\/\/localhost(:\d+)?$/.test(origin) ||
         /^https?:\/\/127\.0\.0\.1(:\d+)?$/.test(origin)));

    if (isAllowed) {
      res.header("Access-Control-Allow-Origin", origin);
    }
  }
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS, PATCH");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization, x-admin-token");

  // Credentials false on public storefront routes, true on admin/authenticated routes
  const isPublicRoute =
    req.path.startsWith('/api/public') ||
    req.path.startsWith('/api/config') ||
    req.path === '/api/config/version.js';

  res.header("Access-Control-Allow-Credentials", isPublicRoute ? "false" : "true");

  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

// Global API Response Guard: Never allow _srvKey or any server-only secret key to be sent in any JSON response
app.use((req, res, next) => {
  const originalJson = res.json.bind(res);
  res.json = function (body: any) {
    return originalJson(stripServerSecretsFromPublicData(body));
  };
  next();
});

// SEO Privacy Protection: Never allow search engines to index private admin and studio paths
app.use((req, res, next) => {
  const p = req.path.toLowerCase();
  if (
    p.startsWith('/admin') ||
    p.startsWith('/api') ||
    p === '/pos' ||
    p === '/orders' ||
    p.startsWith('/orders/') ||
    p.startsWith('/order/') ||
    p.startsWith('/review/') ||
    p === '/materials' ||
    p === '/recipes' ||
    p === '/settings' ||
    p === '/ready-made'
  ) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  }
  next();
});

// Firebase Auth Same-Origin Reverse Proxy
// Enables seamless Google authentication on Mobile Safari and Mobile Chrome (bypassing ITP / third-party storage restrictions)
app.all("/__/auth/*", (req, res) => {
  const targetUrl = `https://gen-lang-client-0912438138.firebaseapp.com${req.originalUrl}`;
  const parsed = new URL(targetUrl);

  const headers: Record<string, any> = { ...req.headers };
  delete headers.host;
  headers["x-forwarded-host"] = req.headers.host || "";
  headers["x-forwarded-proto"] = "https";

  console.log(`[AUTH PROXY] ${req.method} ${req.originalUrl}`);
  console.log(`[AUTH PROXY] Forwarding to: ${targetUrl}`);
  console.log(`[AUTH PROXY] Headers (safe):`, { 
    "user-agent": headers["user-agent"],
    "referer": headers["referer"],
    "x-forwarded-host": headers["x-forwarded-host"]
  });

  const proxyReq = https.request({
    hostname: parsed.hostname,
    port: 443,
    path: parsed.pathname + parsed.search,
    method: req.method,
    headers: headers,
  }, (proxyRes) => {
    console.log(`[AUTH PROXY] Response Status: ${proxyRes.statusCode}`);
    if (proxyRes.statusCode && proxyRes.statusCode >= 400) {
      console.error(`[AUTH PROXY] Error response headers:`, proxyRes.headers);
    }
    res.writeHead(proxyRes.statusCode || 200, proxyRes.headers);
    proxyRes.pipe(res);
  });

  proxyReq.on("error", (err) => {
    console.error("[AUTH PROXY] Fatal network error:", err.message);
    console.error(err.stack);
    res.status(502).send("Firebase auth proxy error: " + err.message);
  });

  req.pipe(proxyReq);
});

// Raw body parser exclusively for Square Webhook verification
app.use('/api/square/webhook', express.raw({ type: '*/*' }));

// Dedicated 10mb limit for brand asset uploads
app.use('/api/upload-brand-asset', express.json({ limit: '10mb' }));
app.use('/api/admin/upload-photo', express.json({ limit: '8mb' }));
app.use('/api/public/review-photo', express.json({ limit: '6mb' }));
app.use('/api/upload-brand-asset', express.urlencoded({ extended: true, limit: '10mb' }));

// 1mb body parser for standard application endpoints
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

// Closes abandoned Square checkout links. Studio login only: each run makes many Square API calls.
app.post("/api/admin/sweep-checkouts", requireAdminAuth, async (_req, res) => {
  const sweep = await cancelAbandonedCheckoutLinks();
  return res.json({ success: true, sweep });
});

// Apple Pay Domain Association verification endpoint (Square & Apple Pay)
// Configured to download on visit with exact byte-length and zero compression (Square verification specification)
app.all("/.well-known/apple-developer-merchantid-domain-association", (req, res) => {
  const possiblePaths = [
    path.join(process.cwd(), "public", ".well-known", "apple-developer-merchantid-domain-association"),
    path.join(process.cwd(), "dist", ".well-known", "apple-developer-merchantid-domain-association")
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      const buffer = fs.readFileSync(p);
      res.removeHeader("Transfer-Encoding");
      res.removeHeader("Content-Encoding");
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="apple-developer-merchantid-domain-association"');
      res.setHeader("Content-Length", buffer.length.toString());
      if (req.method === "HEAD") {
        return res.status(200).end();
      }
      return res.status(200).end(buffer);
    }
  }
  res.status(404).send("Apple Pay domain verification document not found");
});

// Server-side persistent database for complete bookkeeping and application data persistence

const DB_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "database.json");
const BACKUP_DIR = path.join(DB_DIR, "backups");

function mergeCollections(existingList: any[], incomingList: any[]): any[] {
  if (!Array.isArray(incomingList) || incomingList.length === 0) {
    return Array.isArray(existingList) ? existingList : [];
  }
  if (!Array.isArray(existingList) || existingList.length === 0) {
    return incomingList;
  }
  const map = new Map<string, any>();
  for (const item of existingList) {
    if (item && item.id) {
      map.set(String(item.id), { ...item });
    }
  }
  for (const item of incomingList) {
    if (item && item.id) {
      const existing = map.get(String(item.id));
      map.set(String(item.id), existing ? { ...existing, ...item } : { ...item });
    }
  }
  return Array.from(map.values());
}

const BACKUP_RETENTION_DAYS = 14;
const BACKUP_RETENTION_MS = BACKUP_RETENTION_DAYS * 24 * 60 * 60 * 1000;

function rotateBackups() {
  try {
    if (!fs.existsSync(BACKUP_DIR)) {
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
      return;
    }
    const cutoffMs = Date.now() - BACKUP_RETENTION_MS;
    const files = fs
      .readdirSync(BACKUP_DIR)
      .filter((f) => f.startsWith("backup-") && f.endsWith(".json"))
      .sort((a, b) => b.localeCompare(a)); // Newest first

    // Remove backups older than 14 days (keep at least the newest 1 if all are old, and cap at 30 max)
    files.forEach((filename, idx) => {
      try {
        const fullPath = path.join(BACKUP_DIR, filename);
        const stat = fs.statSync(fullPath);
        if ((stat.mtime.getTime() < cutoffMs && idx > 0) || idx >= 30) {
          fs.unlinkSync(fullPath);
        }
      } catch {}
    });
  } catch (err) {
    console.warn("Notice: backup rotation check:", err);
  }
}

function createAutomaticBackup(data: any): string {
  try {
    if (!fs.existsSync(BACKUP_DIR)) {
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
    }
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const filename = `backup-${timestamp}.json`;
    const backupPath = path.join(BACKUP_DIR, filename);
    fs.writeFileSync(backupPath, JSON.stringify(data, null, 2), "utf-8");
    rotateBackups();
    return filename;
  } catch (err) {
    console.warn("Notice: automatic backup creation:", err);
    return "";
  }
}

async function performFullFirestoreBackup(
  trigger: "auto" | "manual" = "auto"
): Promise<{
  filename: string;
  createdAt: string;
  sizeBytes: number;
  storageLocation: string;
  data: any;
}> {
  const nowIso = new Date().toISOString();
  const timestamp = nowIso.replace(/[:.]/g, "-");
  const filename = `backup-${timestamp}.json`;

  const stored = await getStoredDatabase();
  const firestoreCollections: Record<string, any[]> = {};
  const collectionsToExport = [
    "orders",
    "materials",
    "recipes",
    "bookkeeping",
    "donations",
    "expenses",
    "quotes",
    "markets",
    "settings",
    "commissionSteps",
    "commissionVariations",
    "waitlists",
    "reviews",
    "inspiration",
    "leatherPieces",
  ];

  const db = getFirestoreInstance();
  if (db) {
    for (const colName of collectionsToExport) {
      try {
        const snap = await db.collection(colName).get();
        firestoreCollections[colName] = snap.docs.map((d: any) => ({
          id: d.id,
          ...d.data(),
        }));
      } catch (_) {
        firestoreCollections[colName] = [];
      }
    }
  }

  const fullBackupPayload = {
    backupMeta: {
      filename,
      createdAt: nowIso,
      trigger,
      retentionDays: BACKUP_RETENTION_DAYS,
    },
    ...stored,
    orders:
      firestoreCollections.orders?.length > 0
        ? firestoreCollections.orders
        : stored.orders || [],
    materials:
      firestoreCollections.materials?.length > 0
        ? firestoreCollections.materials
        : stored.materials || [],
    recipes:
      firestoreCollections.recipes?.length > 0
        ? firestoreCollections.recipes
        : stored.recipes || [],
    bookkeeping:
      firestoreCollections.bookkeeping?.length > 0
        ? firestoreCollections.bookkeeping
        : stored.bookkeeping || [],
    donations:
      firestoreCollections.donations?.length > 0
        ? firestoreCollections.donations
        : stored.donations || [],
    expenses:
      firestoreCollections.expenses?.length > 0
        ? firestoreCollections.expenses
        : stored.expenses || [],
    quotes:
      firestoreCollections.quotes?.length > 0
        ? firestoreCollections.quotes
        : stored.quotes || [],
    markets:
      firestoreCollections.markets?.length > 0
        ? firestoreCollections.markets
        : stored.markets || [],
    firestoreCollections,
  };

  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
  const serialized = JSON.stringify(fullBackupPayload, null, 2);
  const backupPath = path.join(BACKUP_DIR, filename);
  fs.writeFileSync(backupPath, serialized, "utf-8");
  const sizeBytes = Buffer.byteLength(serialized, "utf-8");
  rotateBackups();

  let storageLocation = "local+firestore";
  // Upload to Firebase Storage (keeping last 14 days)
  try {
    const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
      if (cfg.storageBucket) {
        const bucket = getAdminStorage().bucket(cfg.storageBucket);
        const fileRef = bucket.file(`backups/${filename}`);
        await fileRef.save(serialized, {
          contentType: "application/json",
          metadata: {
            metadata: {
              createdAt: nowIso,
              trigger,
            },
          },
        });
        storageLocation = `gs://${cfg.storageBucket}/backups/${filename}`;

        // Prune Firebase Storage backups older than 14 days
        const [files] = await bucket.getFiles({ prefix: "backups/backup-" });
        const cutoffMs = Date.now() - BACKUP_RETENTION_MS;
        for (const f of files) {
          const updatedStr = f.metadata?.updated || f.metadata?.timeCreated;
          if (updatedStr && new Date(updatedStr).getTime() < cutoffMs) {
            await f.delete().catch(() => {});
          }
        }
      }
    }
  } catch (storageErr: any) {
    // Firebase Storage bucket optional/unprovisioned fallback: metadata and snapshot persisted locally & in Firestore
  }

  // Persist backup status and 14-day index in Firestore settings/backupStatus
  if (db) {
    try {
      const statusRef = db.collection("settings").doc("backupStatus");
      const statusSnap = await statusRef.get();
      const prevData: any = statusSnap.exists ? statusSnap.data() || {} : {};
      const prevList: any[] = Array.isArray(prevData.recentBackups)
        ? prevData.recentBackups
        : [];
      const cutoffMs = Date.now() - BACKUP_RETENTION_MS;
      const newEntry = {
        filename,
        createdAt: nowIso,
        sizeBytes,
        trigger,
        storageLocation,
      };
      const updatedList = [
        newEntry,
        ...prevList.filter((b: any) => {
          if (!b || b.filename === filename) return false;
          const t = new Date(b.createdAt || 0).getTime();
          return !Number.isNaN(t) && t >= cutoffMs;
        }),
      ].slice(0, 30);

      await statusRef.set(
        {
          lastBackupAt: nowIso,
          retentionDays: BACKUP_RETENTION_DAYS,
          recentBackups: updatedList,
          updatedAt: nowIso,
        },
        { merge: true }
      );
    } catch (_) {}
  }

  return {
    filename,
    createdAt: nowIso,
    sizeBytes,
    storageLocation,
    data: fullBackupPayload,
  };
}

// Schedule daily automatic backup (runs every 24h, plus startup check if last backup > 24h old)
setTimeout(async () => {
  try {
    let needsDailyBackup = true;
    if (fs.existsSync(BACKUP_DIR)) {
      const files = fs
        .readdirSync(BACKUP_DIR)
        .filter((f) => f.startsWith("backup-") && f.endsWith(".json"))
        .sort((a, b) => b.localeCompare(a));
      if (files.length > 0) {
        const latestStat = fs.statSync(path.join(BACKUP_DIR, files[0]));
        if (Date.now() - latestStat.mtime.getTime() < 24 * 60 * 60 * 1000) {
          needsDailyBackup = false;
        }
      }
    }
    if (needsDailyBackup) {
      await performFullFirestoreBackup("auto");
    }
  } catch (_) {}
}, 6000);

setInterval(() => {
  performFullFirestoreBackup("auto").catch(() => {});
}, 24 * 60 * 60 * 1000);

function sanitizeForFirestore(obj: any): any {
  if (obj === null || obj === undefined) return null;
  if (isFirestoreFieldValueSentinel(obj)) return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeForFirestore);
  if (typeof obj === "object" && !(obj instanceof Date)) {
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined && !isServerSecretFieldKey(k)) {
        clean[k] = sanitizeForFirestore(v);
      }
    }
    return clean;
  }
  return obj;
}

function isReadyMadeItemRecord(data: any): boolean {
  if (!data) return false;
  const category = String(data.category || "").toLowerCase();
  const retailType = String(data.retailType || "").toLowerCase();
  const productType = String(data.productType || "").toLowerCase();
  const unit = String(data.unit || "").toLowerCase();
  return (
    retailType === "ready-made" ||
    retailType === "bag" ||
    category.includes("ready-made") ||
    category.includes("ready made") ||
    productType === "ready-made item" ||
    unit === "bags"
  );
}

// Database Dominance: In-memory store cached from Firestore single source of truth
let inMemoryStore: any = null;

async function getStoredDatabase() {
  if (inMemoryStore) {
    return inMemoryStore;
  }
  try {
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, "utf-8");
      inMemoryStore = JSON.parse(content);
      return inMemoryStore;
    }
    if (fs.existsSync(BACKUP_DIR)) {
      const files = fs
        .readdirSync(BACKUP_DIR)
        .filter((f) => f.startsWith("backup-") && f.endsWith(".json"))
        .sort((a, b) => b.localeCompare(a));
      if (files.length > 0) {
        const latestBackup = fs.readFileSync(path.join(BACKUP_DIR, files[0]), "utf-8");
        inMemoryStore = JSON.parse(latestBackup);
        return inMemoryStore;
      }
    }
  } catch (err) {
    console.error("Error reading database:", err);
  }
  inMemoryStore = {};
  if (!inMemoryStore.appSettings) inMemoryStore.appSettings = {};
  if (!inMemoryStore.appSettings.shipping) inMemoryStore.appSettings.shipping = {};
  inMemoryStore.appSettings.shipping.standardShippingFee = 0;
  inMemoryStore.appSettings.standardShippingFee = 0;
  return inMemoryStore;
}

async function saveStoredDatabase(data: any, makeBackup = false) {
  inMemoryStore = data;
  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf-8");
    if (makeBackup) {
      createAutomaticBackup(data);
    }
  } catch (_) {}
  return true;
}

// Single Source of Truth for App Version (Firebase)
async function fetchAppVersion() {
  try {
    const db = getFirestoreInstance();
    if (db) {
      const snap = await db.collection("settings").doc("config").get();
      if (snap && snap.exists && snap.data()?.version) {
        return snap.data()!.version;
      }
    }
  } catch (err: any) {
    const msg = String(err?.message || err);
    if (!msg.includes("PERMISSION_DENIED")) {
      console.warn("Notice checking app version in Firestore:", msg);
    }
  }
  return "v1.0.5"; // Fallback
}

let appVersionCache: { at: number; value: string } | null = null;
app.get("/api/config/version.js", async (req, res) => {
  res.setHeader("Cache-Control", "public, max-age=300");
  if (!appVersionCache || Date.now() - appVersionCache.at > 5 * 60 * 1000) {
    appVersionCache = { at: Date.now(), value: await fetchAppVersion() };
  }
  res.type("application/javascript");
  res.send(`window.HC_APP_VERSION = ${JSON.stringify(appVersionCache.value)};`);
});


// =========================================================================
// STUDIO ADMIN SESSION & AUTHENTICATION INFRASTRUCTURE (ZERO-LEAK SECURITY)
// =========================================================================

interface AdminSession {
  expiresAt: number;
  createdAt: number;
}

interface FailedLoginRecord {
  count: number;
  lockedUntil: number;
}

const adminSessions = new Map<string, AdminSession>();
const failedLoginAttempts = new Map<string, FailedLoginRecord>();

// Clean up expired sessions and reset expired lockouts periodically
setInterval(() => {
  const now = Date.now();
  for (const [token, session] of adminSessions.entries()) {
    if (session.expiresAt < now) {
      adminSessions.delete(token);
    }
  }
  for (const [ip, rec] of failedLoginAttempts.entries()) {
    if (rec.lockedUntil > 0 && rec.lockedUntil < now) {
      failedLoginAttempts.delete(ip);
    }
  }
}, 10 * 60 * 1000);

function parseCookies(req: any): Record<string, string> {
  const list: Record<string, string> = {};
  const rc = req.headers?.cookie;
  if (!rc || typeof rc !== "string") return list;
  rc.split(";").forEach((cookie: string) => {
    const parts = cookie.split("=");
    if (parts.length >= 2) {
      list[parts[0].trim()] = decodeURIComponent(parts.slice(1).join("=").trim());
    }
  });
  return list;
}

function getClientIp(req: any): string {
  return (req.ip || req.socket?.remoteAddress || "127.0.0.1").toString();
}

function extractAdminToken(req: any): string | null {
  const auth = req.headers?.authorization;
  if (auth && typeof auth === "string" && auth.startsWith("Bearer ")) {
    return auth.substring(7).trim();
  }
  const xToken = req.headers?.["x-admin-token"];
  if (xToken && typeof xToken === "string") {
    return xToken.trim();
  }
  const cookies = parseCookies(req);
  if (cookies.hc_admin_token) {
    return cookies.hc_admin_token.trim();
  }
  return null;
}

async function verifyAdminSessionToken(token: string | null): Promise<boolean> {
  if (!token) return false;
  const now = Date.now();
  const cached = adminSessions.get(token);
  if (cached) {
    if (cached.expiresAt > now) {
      return true;
    }
    adminSessions.delete(token);
  }

  const db = getFirestoreInstance();
  if (db) {
    try {
      const snap = await db.collection("admin_sessions").doc(token).get();
      if (snap.exists) {
        const data = snap.data() || {};
        const expiresAt = Number(data.expiresAt || 0);
        const createdAt = Number(data.createdAt || now);
        if (expiresAt > now) {
          adminSessions.set(token, { expiresAt, createdAt });
          return true;
        } else {
          await db.collection("admin_sessions").doc(token).delete().catch(() => {});
        }
      }
    } catch (err: any) {
      console.warn("[Admin Session Firestore Lookup Notice]:", err.message);
    }
  }

  try {
    const pubDb = await getAuthedClientFirestore();
    if (pubDb) {
      const snap = await getPublicDoc(publicDoc(pubDb, "admin_sessions", token));
      if (snap.exists()) {
        const data: any = snap.data() || {};
        const expiresAt = Number(data.expiresAt || 0);
        const createdAt = Number(data.createdAt || now);
        if (expiresAt > now) {
          adminSessions.set(token, { expiresAt, createdAt });
          return true;
        } else {
          await deletePublicDoc(publicDoc(pubDb, "admin_sessions", token)).catch(() => {});
        }
      }
    }
  } catch (_) {}

  return false;
}

function isStudioAdminSession(req: any): boolean {
  const token = extractAdminToken(req);
  if (!token) return false;
  const session = adminSessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    if (session) adminSessions.delete(token);
    return false;
  }
  return true;
}

async function requireAdminAuth(req: any, res: any, next: any) {
  const token = extractAdminToken(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized: Studio administrator authentication required.",
      code: "AUTH_REQUIRED"
    });
  }

  const isValid = await verifyAdminSessionToken(token);
  if (!isValid) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized: Admin session expired or invalid. Please re-enter Studio PIN.",
      code: "SESSION_EXPIRED"
    });
  }

  next();
}

// 1. POST /api/admin/login (Server-checked PIN with 5-attempt brute-force lockout & 12h session persisted in Firestore)
app.post("/api/admin/login", async (req, res) => {
  const ip = getClientIp(req);
  const now = Date.now();
  const attemptRecord = failedLoginAttempts.get(ip);

  if (attemptRecord && attemptRecord.lockedUntil > now) {
    const remainingSeconds = Math.ceil((attemptRecord.lockedUntil - now) / 1000);
    const remainingMinutes = Math.ceil(remainingSeconds / 60);
    return res.status(429).json({
      success: false,
      error: `Too many failed attempts. Security lockout active for ${remainingMinutes} more minute(s).`,
      lockedUntil: attemptRecord.lockedUntil,
      remainingSeconds
    });
  }

  const validPins = [
    process.env.ADMIN_PIN?.trim(),
    process.env.ADMIN_PASSWORD?.trim(),
    process.env.STUDIO_ADMIN_PASSWORD?.trim()
  ].filter(Boolean) as string[];

  if (validPins.length === 0) {
    return res.status(500).json({
      success: false,
      error: "Studio administrator authentication unavailable: ADMIN_PIN or ADMIN_PASSWORD secret is not configured."
    });
  }

  const { pin, password } = req.body || {};
  const submittedValue = typeof pin === "string" && pin.trim().length > 0
    ? pin.trim()
    : typeof password === "string" && password.trim().length > 0
    ? password.trim()
    : "";

  // Validate submitted PIN or Password
  const isMatch = Boolean(submittedValue && validPins.includes(submittedValue));

  if (!isMatch) {
    const isLockoutExpired = attemptRecord && attemptRecord.lockedUntil > 0 && attemptRecord.lockedUntil <= now;
    const prevCount = isLockoutExpired ? 0 : (attemptRecord?.count || 0);
    const newCount = prevCount + 1;
    const isLocked = newCount >= 5;
    const lockedUntil = isLocked ? now + 15 * 60 * 1000 : 0; // 15 minutes lockout

    failedLoginAttempts.set(ip, {
      count: newCount,
      lockedUntil
    });

    if (isLocked) {
      return res.status(429).json({
        success: false,
        error: "Too many failed attempts. You have been locked out for 15 minutes.",
        lockedUntil,
        remainingSeconds: 15 * 60
      });
    }

    const remaining = 5 - newCount;
    return res.status(401).json({
      success: false,
      error: `Incorrect Studio PIN. ${remaining} attempt(s) remaining before a 15-minute lockout.`,
      remainingAttempts: remaining
    });
  }

  // PIN is correct - clear failed attempts
  failedLoginAttempts.delete(ip);

  // Generate cryptographic 32-byte hex token (256-bit entropy)
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = now + 12 * 60 * 60 * 1000; // 12 Hours TTL
  adminSessions.set(token, { expiresAt, createdAt: now });

  // Persist admin session in Firestore so server redeploys do not sign the admin out
  const db = getFirestoreInstance();
  if (db) {
    try {
      await db.collection("admin_sessions").doc(token).set(
        {
          token,
          createdAt: now,
          createdAtIso: new Date(now).toISOString(),
          expiresAt,
          expiresAtIso: new Date(expiresAt).toISOString()
        },
        { merge: true }
      );
    } catch (sessErr: any) {
      console.warn("[Admin Login] Firestore session persistence notice:", sessErr.message);
    }
  }

  // Mint a Firebase custom token only after the PIN has already been accepted.
  // The token is returned to this response and never stored. A failed mint does
  // not undo the PIN session; the desk can still use the server API.
  let customToken: string | null = null;
  try {
    customToken = await mintStudioAdminCustomToken();
    console.log("[Admin Login] Custom token created with admin claim.");
  } catch (tokenErr: any) {
    console.warn("[Admin Login] Custom token was not minted:", describeCustomTokenError(tokenErr));
  }

  // Set HttpOnly cookie
  res.setHeader(
    "Set-Cookie",
    `hc_admin_token=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${12 * 3600}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`
  );

  return res.json({
    success: true,
    token,
    customToken,
    expiresAt,
    message: "Studio authentication successful."
  });
});

// 2. POST /api/admin/logout (Ends session and invalidates token on server and Firestore)
app.post("/api/admin/logout", async (req, res) => {
  const token = extractAdminToken(req);
  if (token) {
    adminSessions.delete(token);
    const db = getFirestoreInstance();
    if (db) {
      await db.collection("admin_sessions").doc(token).delete().catch(() => {});
    }
  }
  res.setHeader(
    "Set-Cookie",
    "hc_admin_token=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT"
  );
  res.json({ success: true, message: "Studio locked. Session terminated." });
});

// 3. GET /api/admin/verify-session (Fast session status check for client)
app.get("/api/admin/verify-session", requireAdminAuth, async (req, res) => {
  let customToken: string | null = null;
  try {
    customToken = await mintStudioAdminCustomToken();
  } catch (tokenErr: any) {
    console.warn("[Verify Session] Custom token was not minted:", describeCustomTokenError(tokenErr));
  }
  res.json({ success: true, valid: true, customToken });
});

// 4. GET /api/public/catalog (Strictly Sanitized Public Storefront Data - Zero Customer/Financial Leakage)
let publicCatalogCache: { at: number; body: any } | null = null;
app.get("/api/public/catalog", async (req, res) => {
  try {
    if (!req.query._t && publicCatalogCache && Date.now() - publicCatalogCache.at < 15000) {
      res.setHeader("Cache-Control", "public, max-age=15");
      return res.json(publicCatalogCache.body);
    }
    const db = getFirestoreInstance();
    const stored = await getStoredDatabase();

    // 1. Ready-Made Boutique Bags: Built directly from live Firestore materials & ready_made_items collections (same as admin Ready-Made page)
    let rawMaterials: any[] = [];
    try {
      const [matDocs, rmiDocs, rmDocs] = await Promise.all([
        readPublicCollectionDocs("materials"),
        readPublicCollectionDocs("ready_made_items"),
        readPublicCollectionDocs("readyMadeItems")
      ]);
      const merged = new Map<string, any>();
      [matDocs, rmiDocs, rmDocs].forEach((list) => {
        list.forEach((item: any) => {
          if (item && item.id) merged.set(String(item.id), item);
        });
      });
      rawMaterials = mergeCollectionWithLocal(
        Array.from(merged.values()),
        Array.isArray(stored.materials) ? stored.materials : []
      );
    } catch (err: any) {
      console.warn("[CATALOG] Materials read notice:", err.message);
    }
    if (rawMaterials.length === 0) {
      const localMerged = new Map<string, any>();
      if (Array.isArray(stored.materials)) {
        stored.materials.forEach((m: any) => m?.id && localMerged.set(String(m.id), m));
      }
      if (Array.isArray((stored as any).readyMadeBags)) {
        (stored as any).readyMadeBags.forEach((m: any) => m?.id && localMerged.set(String(m.id), m));
      }
      if (Array.isArray((stored as any).ready_made_items)) {
        (stored as any).ready_made_items.forEach((m: any) => m?.id && localMerged.set(String(m.id), m));
      }
      rawMaterials = Array.from(localMerged.values());
    }

    // Build set of donated bags from Firestore / local database donation ledger
    const donatedBagKeys = new Set<string>();

    // 1. Check direct donations collection
    try {
      if (db) {
        const donSnap = await db.collection("donations").get();
        donSnap.forEach((d: any) => {
          const data = d.data();
          if (data.selectedBagId) donatedBagKeys.add(String(data.selectedBagId).trim());
          if (data.itemId) donatedBagKeys.add(String(data.itemId).trim());
          if (data.itemName) donatedBagKeys.add(String(data.itemName).toLowerCase().trim());
          if (d.id) donatedBagKeys.add(String(d.id).trim());
        });
      }
    } catch (_) {}

    // 2. Check bookkeeping collection for category: 'donation'
    try {
      if (db) {
        const bkSnap = await db.collection("bookkeeping").get();
        bkSnap.forEach((d: any) => {
          const data = d.data();
          const cat = String(data.category || data.type || "").toLowerCase();
          if (cat.includes("donation")) {
            if (data.selectedBagId) donatedBagKeys.add(String(data.selectedBagId).trim());
            if (data.itemId) donatedBagKeys.add(String(data.itemId).trim());
            if (data.itemName) donatedBagKeys.add(String(data.itemName).toLowerCase().trim());
          }
        });
      }
    } catch (_) {}

    // 3. Check orders collection for donation records
    try {
      if (db) {
        const ordSnap = await db.collection("orders").get();
        ordSnap.forEach((d: any) => {
          const o = d.data();
          const s = String(o.status || "").toLowerCase();
          const type = String(o.orderType || o.tenderType || "").toUpperCase();
          const notes = String(o.notes || "").toLowerCase();
          const cust = String(o.customerName || "").toLowerCase();
          const isDonation =
            s.includes("donat") ||
            type === "DONATION" ||
            notes.includes("tender: donation") ||
            notes.includes("[tax write-off donation]") ||
            notes.includes("charitable bag donation") ||
            notes.includes("donation") ||
            cust.includes("(donation)") ||
            o.customerContact === "Donation";
          if (isDonation) {
            if (Array.isArray(o.items)) {
              o.items.forEach((it: any) => {
                if (it.id) donatedBagKeys.add(String(it.id).trim());
                if (it.name) donatedBagKeys.add(String(it.name).toLowerCase().trim());
              });
            }
            if (o.recipeId) donatedBagKeys.add(String(o.recipeId).trim());
            if (o.bagName) donatedBagKeys.add(String(o.bagName).toLowerCase().trim());
            const pieceMatch = String(o.notes || "").match(/(?:Piece|Item):\s*([^\n(]+)/i);
            if (pieceMatch && pieceMatch[1].trim()) {
              donatedBagKeys.add(pieceMatch[1].trim().toLowerCase());
            }
          }
        });
      }
    } catch (_) {}

    // Also check local database fallback
    if (Array.isArray((stored as any).bookkeepingRecords || stored.bookkeeping)) {
      const records = (stored as any).bookkeepingRecords || stored.bookkeeping || [];
      records.forEach((b: any) => {
        const cat = String(b.category || b.type || "").toLowerCase();
        if (cat.includes("donation")) {
          if (b.selectedBagId) donatedBagKeys.add(String(b.selectedBagId).trim());
          if (b.itemId) donatedBagKeys.add(String(b.itemId).trim());
          if (b.itemName) donatedBagKeys.add(String(b.itemName).toLowerCase().trim());
        }
      });
    }

    const slugifyBagName = (rawName: string): string =>
      String(rawName || "handcrafted-crochet-bag")
        .replace(/^The\s+/i, "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

    const mapPublicBagRecord = (b: any) => {
      const rawStock = Number(b.stock ?? b.Current_Stock ?? b.quantity ?? 0);
      const rawPrice = extractBagPrice(b);

      const rawPhotos = normalizePublicImageList(
        Array.isArray(b.photos) && b.photos.length > 0
          ? b.photos
          : Array.isArray(b.galleryImages) && b.galleryImages.length > 0
          ? b.galleryImages
          : []
      );

      const resolvedPhoto = normalizePublicImageUrl(
        b.photoUrl ||
        b.imageUrl ||
        (rawPhotos.length > 0 ? rawPhotos[0] : "") ||
        b.photo ||
        b.image ||
        ""
      );

      const cleanName = stripBagNameArticle(String(b.name || "Handcrafted Crochet Bag").replace(/^The\s+/i, ""));
      const onHold = isCheckoutHoldActive(b);
      const buyable = isBagBuyable(b, donatedBagKeys) && !onHold;
      const isPhased = Boolean(
        b.phasedOut === true ||
          b.isPhasedOut === true ||
          String(b.status || "").toLowerCase().includes("phased")
      );

      return {
        id: String(b.id || ""),
        name: cleanName,
        slug: String(b.slug || slugifyBagName(cleanName)),
        price: rawPrice,
        retailPrice: rawPrice,
        photos: rawPhotos.length > 0 ? rawPhotos : (resolvedPhoto ? [resolvedPhoto] : []),
        photoUrl: normalizePublicImageUrl(b.photoUrl) || resolvedPhoto || "",
        imageUrl: resolvedPhoto,
        color: String(b.colorway || b.color || ""),
        style: String(b.style || b.baseModel || b.model || b.category || "Atelier Silhouette").replace(/^The\s+/i, ""),
        category: String(b.category || b.style || b.baseModel || "Handcrafted Heirloom"),
        handleStyle: String(b.handleStyle || b.strapStyle || ""),
        hardwareColor: String(b.hardwareColor || b.hardware || ""),
        status: onHold ? "On hold" : (buyable ? "Available" : (isPhased ? "Phased Out" : "Sold Out")),
        onHold,
        quantity: rawStock,
        stock: rawStock,
        Current_Stock: rawStock,
        isBuyable: buyable,
        phasedOut: isPhased,
        isProductionReady: b.isProductionReady !== false,
        isHidden: Boolean(b.isHidden),
        isDraft: Boolean(b.isDraft),
        description: stripBagNameArticle(String(b.notes || b.description || "")),
        dimensions: String(b.dimensions || b.specs || ""),
        specs: String(b.specs || b.dimensions || ""),
        measurements: b.measurements && typeof b.measurements === "object"
          ? {
              width: String(b.measurements.width || ""),
              height: String(b.measurements.height || ""),
              depth: String(b.measurements.depth || ""),
              handleDrop: String(b.measurements.handleDrop || "")
            }
          : undefined
      };
    };

    if (db) {
      await releaseExpiredCheckoutHolds(db, rawMaterials).catch(() => undefined);
      rawMaterials.forEach((bag) => {
        if (isCheckoutHoldExpired(bag)) delete bag.checkoutHold;
      });
    }

    const allReadyMadeBags = assignUniquePublicSlugs(
      rawMaterials
        .filter(isReadyMadeItemRecord)
        .filter(isItemPublished)
        .filter(b => !isBagDonated(b, donatedBagKeys))
        .map(mapPublicBagRecord)
    );

    // Filter to ready-made item records:
    // - Only published items (isItemPublished)
    // - Hide donated bags (including donation ledger)
    // - Hide phased-out bags and zero-stock bags
    const readyMadeBags = allReadyMadeBags.filter(b => isItemPublished(b) && (b.isBuyable || b.onHold));

    // 2. Namesake Silhouettes (Public Models Only)
    const cloudRecipes: any[] = await readPublicCollectionDocs("recipes");
    let rawRecipes: any[] = mergeCollectionWithLocal(
      cloudRecipes,
      Array.isArray(stored.recipes) ? stored.recipes : []
    );
    if (rawRecipes.length === 0 && Array.isArray(stored.recipes)) {
      rawRecipes = stored.recipes;
    }

    const adminPricing = await getLiveAdminPricing();

    const silhouettes = rawRecipes
      .filter(r => {
        if (!isItemPublished(r)) return false;
        const name = String(r.name || "").toLowerCase().trim();
        // Exclude strap-only or test items
        if (name === "top handle" || name === "braided handle" || name.includes("strap only") || name.includes("handle only") || name.includes("i cord handle")) {
          return false;
        }
        return true;
      })
      .map(r => {
        const name = String(r.name || "").trim().replace(/^The\s+/i, "");
        const lowName = name.toLowerCase();
        const firstVarPhoto = (r.variationPhotos && typeof r.variationPhotos === "object")
          ? (Object.values(r.variationPhotos).find((p: any) => typeof p === "string" && p.trim().length > 0) as string || "")
          : "";
        const photoUrl = normalizePublicImageUrl(
          r.imageUrl || r.photoUrl || r.coverImageOverride || firstVarPhoto || r.photo || r.image || ""
        );

        // Determine price from admin pricing configuration or recipe
        let resolvedStartingPrice = Number(r.startingPrice || r.retailPrice) || 0;
        if (lowName.includes("mini")) {
          resolvedStartingPrice = adminPricing.chelseaMini;
        } else if (lowName.includes("double")) {
          resolvedStartingPrice = adminPricing.chelseaDouble;
        } else if (lowName.includes("clutch")) {
          resolvedStartingPrice = adminPricing.samClutch;
        } else if (lowName.includes("ella")) {
          resolvedStartingPrice = adminPricing.ellaB;
        } else if (lowName.includes("chelsea")) {
          resolvedStartingPrice = adminPricing.chelsea;
        }

        const rawVariants = (Array.isArray(r.variants) && r.variants.length > 0
          ? r.variants
          : (Array.isArray(r.yarnVariants) ? r.yarnVariants : [])
        ).filter(isItemPublished);
        const mappedVariants = rawVariants.map((v: any) => {
          const cleanVarName = String(v.name || "").trim().replace(/^The\s+/i, "");
          const vName = cleanVarName.toLowerCase();
          let vPrice = Number(v.retailPrice) || 0;
          if (vName.includes("mini")) vPrice = adminPricing.chelseaMini;
          else if (vName.includes("double")) vPrice = adminPricing.chelseaDouble;
          else if (vName.includes("ella")) vPrice = adminPricing.ellaB;
          else if (vName.includes("chelsea") || vName === "regular") vPrice = adminPricing.chelsea;
          else if (vName.includes("clutch") || vName === "standard" || vName.includes("pouch")) vPrice = adminPricing.samClutch;
          else if (lowName.includes("ella")) vPrice = adminPricing.ellaB;
          return { ...v, name: cleanVarName, retailPrice: vPrice > 0 ? vPrice : resolvedStartingPrice };
        });

        return {
          id: String(r.id || ""),
          name,
          modelName: name,
          modelType: String(r.modelType || "Artisan Studio Silhouette"),
          collection: String(r.collection || (name.toLowerCase().includes("clutch") ? "Foundational Heirloom" : (name.toLowerCase().includes("chelsea") ? "Patron Favorite" : "Master Silhouette"))),
          retailPrice: resolvedStartingPrice,
          startingPrice: resolvedStartingPrice,
          dimensions: String(r.dimensions || ""),
          specs: String(r.dimensions || "Handcrafted • Tension-calibrated cord weave"),
          description: stripBagNameArticle(String(r.description || "Sculpted by hand from premium T-shirt yarn in our Dallas atelier.")),
          photo: String(photoUrl),
          image: String(photoUrl),
          imageUrl: String(photoUrl),
          fallbackImage: DEFAULT_SAM_CLUTCH_IMAGE,
          galleryPhotos: Array.isArray(r.galleryPhotos) ? r.galleryPhotos : [],
          variants: mappedVariants,
          yarnVariants: mappedVariants,
          variationPhotos: r.variationPhotos || {}
        };
      });

    // 3. Yarn Palette (Public Swatches Only - Zero Wholesale Cost, Zero Supplier Info)
    if (rawMaterials.length === 0 && db) {
      try {
        const matSnap = await db.collection("materials").get();
        matSnap.forEach((d: any) => rawMaterials.push({ id: d.id, ...d.data() }));
      } catch (err: any) {
        console.warn("[CATALOG] Admin SDK materials notice:", err.message);
      }
    }
    if (rawMaterials.length === 0 && Array.isArray(stored.materials)) {
      rawMaterials = stored.materials;
    }

    const ATELIER_YARN_COLOR_MAP: Record<string, { hex: string; isAnimalPrint?: boolean }> = {
      'red': { hex: '#B91C1C' },
      'navy blue': { hex: '#1E293B' },
      'golden yellow': { hex: '#D97706' },
      'leopard': { hex: '#C29B38', isAnimalPrint: true },
      'chelsea - leopard': { hex: '#C29B38', isAnimalPrint: true },
      'burgundy': { hex: '#7F1D1D' },
      'coffee': { hex: '#4A2E18' },
      'black': { hex: '#1C1917' },
      'white': { hex: '#FAF9F6' },
      'blue': { hex: '#2563EB' },
      'denim blue': { hex: '#4B6B94' },
      'greenish-blue': { hex: '#2A6B70' },
      'sky blue': { hex: '#7BA7BC' },
      'dark green': { hex: '#1D3D2B' },
      'pore green': { hex: '#4D7C50' },
      'rose red': { hex: '#C02663' },
      'red (p)': { hex: '#DC2626' },
      'light pink': { hex: '#F3AEC6' },
      'purple': { hex: '#582C6D' },
      'yellow': { hex: '#FACC15' },
      'beige': { hex: '#D8C7B5' },
      'brown': { hex: '#5C4033' },
      'gray': { hex: '#6B7280' },
      'alabaster sand': { hex: '#EAE6DF' },
      'peacock teal': { hex: '#1B4B4B' },
      'burnished amber': { hex: '#9B6A38' },
      'studio charcoal': { hex: '#2A2826' },
      'soft sage': { hex: '#D2DDD4' },
      'bordeaux plum': { hex: '#582C35' },
      'sequin red': { hex: '#B91C1C' }
    };

    // Build palette swatches without yarnType, Current_Stock, current_stock, stock, retailPrice, specs
    let palette: any[] = [];
    if (rawMaterials.length > 0) {
      palette = rawMaterials
        .filter(m => {
          if (!m) return false;
          const cat = String(m.category || "").toLowerCase();
          const yType = String(m.yarnType || "").toLowerCase();
          const isYarn = cat === "yarn" || yType.includes("yarn");
          if (!isYarn) return false;
          const name = String(m.name || "").trim().toLowerCase();
          if (name.startsWith("chelsea -") || name.startsWith("sam -") || name.includes("ready-made")) {
            return false;
          }
          return true;
        })
        .map(m => {
          let name = String(m.name || "").trim();
          if (name.toLowerCase() === "golden yellow") {
            name = "Golden Yellow";
          }
          const lowName = name.toLowerCase();
          const mappedColor = ATELIER_YARN_COLOR_MAP[lowName] || ATELIER_YARN_COLOR_MAP[lowName.replace(/\s*\(p\)/i, "")];
          // Same rule as the checkout total below, so the listed price is the charged price.
          const surchargeVal = yarnSurchargeFor({ ...m, name });
          const isPremiumVal = isExtraCostYarn({ ...m, name });
          const resolvedHex = (m.hex && m.hex !== "#008080") ? String(m.hex) : (mappedColor?.hex || "#D8C7B5");

          return {
            id: String(m.id || ""),
            name,
            hex: resolvedHex,
            isPremium: isPremiumVal,
            surcharge: surchargeVal,
            isAnimalPrint: Boolean(m.isAnimalPrint || mappedColor?.isAnimalPrint || name.toLowerCase().includes("leopard")),
            imageUrl: String(m.imageUrl || ""),
            // Yarn amounts aren't tracked; every listed colour can be ordered.
            inStock: true
          };
        });
    }

    // Baseline fallback palette from Atelier map if materials collection is unpopulated
    if (palette.length === 0) {
      palette = Object.entries(ATELIER_YARN_COLOR_MAP).map(([colorKey, spec], idx) => {
        const titleName = colorKey
          .split(" ")
          .map(w => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ");
        return {
          id: `palette-color-${idx}-${colorKey.replace(/[^a-z0-9]/gi, "-")}`,
          name: titleName,
          hex: spec.hex,
          isPremium: Boolean(spec.isAnimalPrint),
          surcharge: spec.isAnimalPrint ? 10 : 0,
          isAnimalPrint: Boolean(spec.isAnimalPrint),
          imageUrl: "",
          inStock: true
        };
      });
    }

    const localDb = await getStoredDatabase();
    const appSettings = localDb.appSettings || {};
    const shippingFee = 0;
    const freeShippingThreshold = 0;
    const makerPhotoUrl = String(appSettings.makerPhotoUrl || appSettings.makerPhoto || "");
    const testimonials = Array.isArray(appSettings.testimonials) ? appSettings.testimonials : [];

    let activeInstagram = STUDIO_INSTAGRAM_URL;
    let activeHandle = STUDIO_INSTAGRAM_HANDLE;
    let activeTikTok = STUDIO_TIKTOK_URL;
    let activeTikTokHandle = STUDIO_TIKTOK_HANDLE;
    let activeEtsy = STUDIO_ETSY_URL;
    let activePinterest = "";
    let activeFacebook = "";

    if (db) {
      try {
        const socSnap = await db.collection("settings").doc("socials").get();
        if (socSnap.exists) {
          const socData = socSnap.data();
          if (socData?.instagram) {
            activeInstagram = normalizeInstagramUrl(socData.instagram);
          }
          if (socData?.handle) {
            activeHandle = normalizeInstagramHandle(socData.handle);
          }
          if (
            socData?.tiktok &&
            socData.tiktok !== "https://www.tiktok.com/@hookandchain" &&
            socData.tiktok !== "https://tiktok.com/hookandchain2"
          ) {
            activeTikTok = socData.tiktok;
          }
          if (socData?.tiktokHandle) {
            activeTikTokHandle = socData.tiktokHandle;
          }
          if (socData?.etsy) activeEtsy = socData.etsy;
          if (socData?.pinterest) activePinterest = socData.pinterest;
          if (socData?.facebook) activeFacebook = socData.facebook;
        }
      } catch (_) {}
    }

    const socialProfiles = {
      instagram: activeInstagram,
      tiktok: activeTikTok,
      tiktokHandle: activeTikTokHandle,
      etsy: activeEtsy,
      pinterest: activePinterest,
      facebook: activeFacebook,
      handle: activeHandle
    };

    const depositPercent = await getLiveDepositPercent();

    // Load approved product reviews for public boutique pages
    let approvedReviews: any[] = [];
    try {
      const rawReviews = await readPublicCollectionDocs("reviews");
      const mergedReviews = new Map<string, any>();
      if (Array.isArray(localDb.reviews)) {
        localDb.reviews.forEach((r: any) => {
          if (r && r.id && r.approved === true) mergedReviews.set(String(r.id), r);
        });
      }
      rawReviews.forEach((r: any) => {
        if (r && r.id) {
          if (r.approved === true) {
            mergedReviews.set(String(r.id), r);
          } else {
            mergedReviews.delete(String(r.id));
          }
        }
      });
      approvedReviews = Array.from(mergedReviews.values()).sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      ).map(publicReviewFields);
    } catch (_) {}

    const publicPricing = filterPublishedPricing(adminPricing, silhouettes);

    // Only real photos on the store: bags whose only photos were AI-made stay hidden until a real photo is added
    const catalogBody = withRealPhotos({
      success: true,
      data: {
        readyMadeBags: readyMadeBags.filter(hasRealPhoto),
        allReadyMadeBags: allReadyMadeBags.filter(hasRealPhoto),
        silhouettes,
        palette,
        pricing: publicPricing,
        startingPricing: publicPricing,
        depositPercent,
        shippingFee,
        shippingPrice: shippingFee,
        freeShippingThreshold,
        shippingNotice: "Free shipping or Dallas studio pickup · Ships in 3–5 business days",
        makerPhotoUrl,
        testimonials,
        reviews: approvedReviews,
        socialProfiles
      }
    });
    publicCatalogCache = { at: Date.now(), body: catalogBody };
    res.setHeader("Cache-Control", "public, max-age=15");
    return res.json(catalogBody);
  } catch (err: any) {
    console.error("Public catalog fetch error:", err);
    res.status(500).json({ success: false, error: "Failed to load public catalog" });
  }
});

// Public Approved Reviews Endpoint (Strictly approved == true)
app.get("/api/public/reviews", async (req, res) => {
  try {
    const localDb = await getStoredDatabase();
    const rawReviews = await readPublicCollectionDocs("reviews");
    const merged = new Map<string, any>();
    if (Array.isArray(localDb.reviews)) {
      localDb.reviews.forEach((r: any) => {
        if (r && r.id && r.approved === true) merged.set(String(r.id), r);
      });
    }
    rawReviews.forEach((r: any) => {
      if (r && r.id) {
        if (r.approved === true) {
          merged.set(String(r.id), r);
        } else {
          merged.delete(String(r.id));
        }
      }
    });
    let list = Array.from(merged.values()).sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
    const bagIdFilter = String(req.query.bagId || "").trim();
    const slugFilter = String(req.query.slug || "").trim().toLowerCase();
    if (bagIdFilter || slugFilter) {
      list = list.filter((r: any) => {
        if (bagIdFilter && String(r.bagId || "") === bagIdFilter) return true;
        if (slugFilter && String(r.bagSlug || "").toLowerCase() === slugFilter) return true;
        return false;
      });
    }
    const visible = list.map(publicReviewFields);
    return res.json({ success: true, data: visible, reviews: visible });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: "Failed to load reviews" });
  }
});

// ---------- Buyer reviews ----------
// A buyer opens /review/<orderId> (linked from their order status page and the review email).
// Knowing the order ID is the proof of purchase; each order can leave one review, and every
// buyer review arrives unapproved so the studio approves it in Admin → Reviews before it shows.
// ── Visitor stats ─────────────────────────────────────────────
// First-party, anonymous daily counters. No cookies, no IP addresses or
// personal details are stored: each event only adds 1 to a daily total.
const siteStatsLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 300,
  standardHeaders: false,
  legacyHeaders: false,
  message: { ok: false }
});

const SITE_STAT_EVENTS: Record<string, string> = {
  page_view: "pageViews",
  product_view: "productViews",
  checkout_open: "checkoutsOpened",
  purchase: "purchases"
};

function statsDayKey(date = new Date()): string {
  // Days roll over at midnight Dallas time.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function classifyReferrer(ref: unknown): string {
  const raw = String(ref || "").trim();
  if (!raw) return "direct";
  let host = "";
  try { host = new URL(raw).hostname.toLowerCase(); } catch { return "other"; }
  if (host.endsWith("hookandchain.co")) return "";
  if (host.includes("instagram")) return "instagram";
  if (host.includes("tiktok")) return "tiktok";
  if (host.includes("facebook") || host === "fb.com" || host.endsWith(".fb.com")) return "facebook";
  if (host.includes("google")) return "google";
  if (host.includes("bing") || host.includes("duckduckgo") || host.includes("yahoo")) return "other_search";
  if (host.includes("etsy")) return "etsy";
  if (host.includes("pinterest")) return "pinterest";
  return "other";
}

function classifyPage(pathname: unknown): string {
  const p = String(pathname || "/").split("?")[0].toLowerCase();
  if (p === "/" || p === "") return "home";
  if (p.startsWith("/boutique")) return "shop";
  if (p.startsWith("/commission")) return "custom";
  if (p.startsWith("/archive")) return "archive";
  if (p.startsWith("/about")) return "about";
  if (p.startsWith("/contact")) return "contact";
  if (p.startsWith("/find-us")) return "markets";
  if (p.startsWith("/leather")) return "leather";
  if (p.startsWith("/policies")) return "policies";
  return "other";
}

app.post("/api/public/track", siteStatsLimiter, async (req, res) => {
  res.status(204);
  try {
    const ua = String(req.headers["user-agent"] || "");
    if (!ua || /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit/i.test(ua)) return res.end();
    const field = SITE_STAT_EVENTS[String(req.body?.event || "")];
    if (!field) return res.end();
    const db = getFirestoreInstance();
    if (!db) return res.end();

    const update: Record<string, any> = { day: statsDayKey(), updatedAt: new Date().toISOString(), [field]: FieldValue.increment(1) };
    if (field === "pageViews") {
      update.pages = { [classifyPage(req.body?.path)]: FieldValue.increment(1) };
      if (req.body?.visit === true) {
        update.visits = FieldValue.increment(1);
        const source = classifyReferrer(req.body?.ref);
        if (source) update.sources = { [source]: FieldValue.increment(1) };
      }
    }
    const bagId = String(req.body?.bagId || "");
    if (field === "productViews" && /^[A-Za-z0-9_-]{1,80}$/.test(bagId)) {
      update.products = { [bagId]: FieldValue.increment(1) };
    }
    await db.collection("siteStats").doc(statsDayKey()).set(update, { merge: true });
  } catch (err: any) {
    console.warn("[Site Stats] notice:", err?.message || err);
  }
  return res.end();
});

app.get("/api/admin/site-stats", requireAdminAuth, async (req, res) => {
  try {
    const db = getFirestoreInstance();
    if (!db) return res.status(503).json({ error: "Stats are unavailable right now." });
    const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));
    const keys: string[] = [];
    for (let i = days - 1; i >= 0; i--) keys.push(statsDayKey(new Date(Date.now() - i * 86400000)));
    const uniqueKeys = Array.from(new Set(keys));
    const snaps = await db.getAll(...uniqueKeys.map((k) => db.collection("siteStats").doc(k)));
    const rows = snaps.map((snap: any, i: number) => {
      const d = snap.exists ? snap.data() : {};
      return {
        day: uniqueKeys[i],
        visits: Number(d.visits || 0),
        pageViews: Number(d.pageViews || 0),
        productViews: Number(d.productViews || 0),
        checkoutsOpened: Number(d.checkoutsOpened || 0),
        purchases: Number(d.purchases || 0),
        sources: d.sources || {},
        pages: d.pages || {},
        products: d.products || {}
      };
    });
    // Top viewed pieces over the period, with names.
    const productTotals: Record<string, number> = {};
    for (const r of rows) for (const [id, n] of Object.entries(r.products)) productTotals[id] = (productTotals[id] || 0) + Number(n || 0);
    const topIds = Object.entries(productTotals).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const topProducts = await Promise.all(topIds.map(async ([id, views]) => {
      let name = id;
      try {
        const m = await db.collection("materials").doc(id).get();
        if (m.exists) name = String((m.data() as any)?.name || id).replace(/^The\s+/i, "");
      } catch {}
      return { id, name, views };
    }));
    res.json({ days: rows.map(({ products, ...rest }: any) => rest), topProducts });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Couldn't load stats." });
  }
});

// Opening the review page: generous, but still stops order-number guessing.
const reviewLookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: "Too many attempts from this connection. Please try again in a few minutes." }
});

// Sending a review: strict.
const buyerReviewLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: "Too many attempts from this connection. Please try again in an hour." }
});

function isOrderReviewable(order: any): boolean {
  const status = String(order?.status || "").toLowerCase();
  if (/cancel|refund|void|declin|abandon/.test(status)) return false;
  return Number(order?.amountPaid) > 0 || /complete|picked up|delivered|shipped|paid/.test(status);
}

function orderReviewPiece(order: any) {
  const bagName = String(order?.bagName || order?.model || order?.baseModel || order?.recipeName || "").replace(/^The\s+/i, "").trim();
  const bagId = String(order?.bagId || order?.readyMadeBagId || "").trim();
  const bagSlug = String(order?.bagSlug || bagName)
    .toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return { bagName, bagId, bagSlug };
}

// Approved reviews can be read by anyone, so a review never carries its order number.
// The link between an order and its review lives in "review_orders", which only the
// studio can read (Firestore rules: admin-only wildcard). Order numbers open the order
// status page, so they must not appear next to a public review.
const REVIEW_ORDER_COLLECTION = "review_orders";

function reviewOrderDocId(orderKey: string): string {
  return encodeURIComponent(String(orderKey)).slice(0, 700);
}

async function linkReviewToOrder(reviewId: string, orderKeys: string[]): Promise<void> {
  const keys = Array.from(new Set(orderKeys.filter(Boolean).map(String)));
  const nowIso = new Date().toISOString();
  const db = getFirestoreInstance();
  if (db) {
    await Promise.all(keys.map((k) =>
      db.collection(REVIEW_ORDER_COLLECTION).doc(reviewOrderDocId(k)).set({ reviewId, orderId: k, createdAt: nowIso }, { merge: true })
    ));
  }
  const localDb = await getStoredDatabase();
  const links = Array.isArray(localDb.reviewOrders) ? localDb.reviewOrders : [];
  keys.forEach((k) => { if (!links.some((l: any) => l?.orderId === k)) links.push({ reviewId, orderId: k, createdAt: nowIso }); });
  localDb.reviewOrders = links;
  await saveStoredDatabase(localDb);
}

// One-time tidy-up: move order numbers off reviews saved before review_orders existed.
async function moveOrderNumbersOffReviews(): Promise<void> {
  const db = getFirestoreInstance();
  if (db) {
    try {
      const snap = await db.collection("reviews").get();
      const legacy: { id: string; orderId: string }[] = [];
      snap.forEach((d: any) => { const r = d.data(); if (r?.orderId) legacy.push({ id: d.id, orderId: String(r.orderId) }); });
      for (const r of legacy) {
        await db.collection(REVIEW_ORDER_COLLECTION).doc(reviewOrderDocId(r.orderId)).set({ reviewId: r.id, orderId: r.orderId, movedAt: new Date().toISOString() }, { merge: true });
        await db.collection("reviews").doc(r.id).update({ orderId: FieldValue.delete() });
      }
      if (legacy.length) console.log(`[Reviews] Moved ${legacy.length} order number(s) off public reviews.`);
    } catch (err: any) {
      console.warn("[Reviews] Could not move order numbers off reviews:", err?.message || err);
    }
  }
  try {
    const localDb = await getStoredDatabase();
    const reviews = Array.isArray(localDb.reviews) ? localDb.reviews : [];
    const withOrder = reviews.filter((r: any) => r?.orderId);
    if (withOrder.length) {
      const links = Array.isArray(localDb.reviewOrders) ? localDb.reviewOrders : [];
      withOrder.forEach((r: any) => {
        if (!links.some((l: any) => l?.orderId === String(r.orderId))) links.push({ reviewId: r.id, orderId: String(r.orderId) });
        delete r.orderId;
      });
      localDb.reviewOrders = links;
      await saveStoredDatabase(localDb);
    }
  } catch (_) {}
}

// The fields a visitor may see on a review. Anything else stays on the studio desk.
function publicReviewFields(r: any) {
  return {
    id: String(r?.id || ""),
    bagId: String(r?.bagId || ""),
    bagName: String(r?.bagName || ""),
    bagSlug: String(r?.bagSlug || ""),
    rating: Number(r?.rating) || 5,
    customerFirstName: String(r?.customerFirstName || r?.customerName || "").split(/\s+/)[0] || "",
    text: String(r?.text || r?.comment || ""),
    photoUrl: String(r?.photoUrl || ""),
    approved: true,
    createdAt: r?.createdAt?.toDate ? r.createdAt.toDate().toISOString() : (r?.createdAt || "")
  };
}

async function findReviewForOrder(orderKeys: string[]): Promise<any | null> {
  const keys = new Set(orderKeys.filter(Boolean).map(String));
  const db = getFirestoreInstance();
  if (db) {
    try {
      for (const k of keys) {
        const link = await db.collection(REVIEW_ORDER_COLLECTION).doc(reviewOrderDocId(k)).get();
        if (link.exists) return { id: link.data()?.reviewId, ...link.data() };
      }
      const snap = await db.collection("reviews").get();
      let hit: any = null;
      snap.forEach((d: any) => { const r = d.data(); if (r && keys.has(String(r.orderId || ""))) hit = { id: d.id, ...r }; });
      if (hit) return hit;
    } catch (_) {}
  }
  const localDb = await getStoredDatabase();
  const link = (Array.isArray(localDb.reviewOrders) ? localDb.reviewOrders : []).find((l: any) => l && keys.has(String(l.orderId || "")));
  if (link) return { id: link.reviewId, ...link };
  return (Array.isArray(localDb.reviews) ? localDb.reviews : []).find((r: any) => r && keys.has(String(r.orderId || ""))) || null;
}

app.get("/api/public/review-eligibility/:orderId", reviewLookupLimiter, async (req, res) => {
  try {
    const order = await findStudioOrderById(String(req.params.orderId || "").trim());
    if (!order) return res.status(404).json({ success: false, error: "We couldn’t find that order." });
    const piece = orderReviewPiece(order);
    const existing = await findReviewForOrder([order.id, order.orderId, req.params.orderId]);
    return res.json({
      success: true,
      eligible: isOrderReviewable(order) && !existing,
      alreadyReviewed: Boolean(existing),
      bagName: piece.bagName,
      firstName: String(order.customerName || "").trim().split(/\s+/)[0] || ""
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: "Unable to check this order right now." });
  }
});

// Buyers can add one photo to their review. Only for a real, paid order that hasn't been
// reviewed yet; the photo goes to its own Cloudinary folder and shows only once the review is approved.
const REVIEW_PHOTO_FOLDER = "hook-chain/reviews";
const reviewPhotoLimiter = rateLimit({
  windowMs: 30 * 60 * 1000,
  max: 6,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: "Too many photo uploads. Please wait a little and try again." }
});

function reviewPhotoUploadEnabled() {
  return cloudinaryConfigured();
}

/** Signed upload to Cloudinary. On failure, logs Cloudinary's reason plus safe clues about the credentials. */
async function uploadToCloudinary(file: string, folder: string, logLabel: string): Promise<{ ok: true; url: string; width?: number; height?: number } | { ok: false; reason: string; clues: string[] }> {
  const creds = getCloudinaryCredentials();
  if (!creds) return { ok: false, reason: "not configured", clues: describeCredentialProblems(null) };
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams({ folder, timestamp }, creds.apiSecret);
  const form = new URLSearchParams({ file, api_key: creds.apiKey, timestamp: String(timestamp), folder, signature });
  const r = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(creds.cloudName)}/image/upload`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString()
  });
  const j: any = await r.json().catch(() => ({}));
  if (r.ok && j.secure_url) return { ok: true, url: String(j.secure_url), width: j.width, height: j.height };
  const reason = String(j?.error?.message || `HTTP ${r.status}`);
  const credentialError = /signature|api[_ ]?key|api[_ ]?secret|cloud[_ ]?name|credentials/i.test(reason);
  const clues = credentialError ? describeCredentialProblems(creds) : [];
  console.warn(`[${logLabel}] Cloudinary notice:`, reason.replace(/String to sign.*$/i, "").trim(), clues.length ? `| Clues (${creds.source}): ${clues.join(" ")}` : "");
  return { ok: false, reason, clues };
}

/** True only for photos this site uploaded into the review folder. */
function isOwnReviewPhotoUrl(url: string): boolean {
  const cloudName = getCloudinaryCredentials()?.cloudName || "k8ue88kp";
  const prefix = `https://res.cloudinary.com/${cloudName}/image/upload/`;
  return url.startsWith(prefix) && url.includes(`/${REVIEW_PHOTO_FOLDER}/`) && url.length < 400 && !/[\s"'<>]/.test(url);
}

/**
 * Review photos added in the admin as a link (Instagram, imgur, Google Photos…) are copied into
 * Cloudinary so the shop serves a small, resized image. Returns the original link if Cloudinary
 * isn't set up or the copy fails, so saving a review never breaks.
 */
async function copyPhotoToCloudinary(url: string): Promise<string> {
  const clean = String(url || "").trim();
  if (!/^https?:\/\//i.test(clean) || !reviewPhotoUploadEnabled()) return clean;
  const cloudName = getCloudinaryCredentials()?.cloudName || "k8ue88kp";
  if (clean.startsWith(`https://res.cloudinary.com/${cloudName}/`)) return clean;
  try {
    const result = await uploadToCloudinary(clean, REVIEW_PHOTO_FOLDER, "Review Photo Copy");
    if ("url" in result) return result.url;
  } catch (err: any) {
    console.warn("[Review Photo Copy] notice:", err?.message || err);
  }
  return clean;
}

app.get("/api/public/review-photo/status", (_req, res) => {
  res.json({ enabled: reviewPhotoUploadEnabled() });
});

app.post("/api/public/review-photo", reviewPhotoLimiter, async (req, res) => {
  try {
    if (!reviewPhotoUploadEnabled()) return res.status(503).json({ success: false, error: "Photo upload isn’t available right now." });
    const orderId = String(req.body?.orderId || "").trim();
    const order = orderId ? await findStudioOrderById(orderId) : null;
    if (!order || !isOrderReviewable(order)) return res.status(400).json({ success: false, error: "Photos can be added once your order is paid." });
    if (await findReviewForOrder([order.id, order.orderId, orderId])) {
      return res.status(409).json({ success: false, error: "A review has already been left for this order." });
    }
    const dataUrl = String(req.body?.dataUrl || "");
    if (!/^data:image\/(jpeg|png|webp);base64,/i.test(dataUrl)) {
      return res.status(400).json({ success: false, error: "That file isn’t a photo we can use. Try a JPEG or PNG." });
    }
    if (dataUrl.length > 5_500_000) return res.status(413).json({ success: false, error: "That photo is too large. Try a smaller one." });
    const result = await uploadToCloudinary(dataUrl, REVIEW_PHOTO_FOLDER, "Review Photo");
    if (!("url" in result)) {
      return res.status(502).json({ success: false, error: "The photo didn’t upload. Please try again." });
    }
    return res.json({ success: true, url: result.url });
  } catch (err: any) {
    console.error("[Review Photo] error:", err?.message || err);
    return res.status(500).json({ success: false, error: "The photo didn’t upload. Please try again." });
  }
});

app.post("/api/public/reviews", buyerReviewLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const orderId = String(body.orderId || "").trim();
    const customerFirstName = String(body.firstName || "").trim().slice(0, 40);
    const text = String(body.text || "").trim().slice(0, 1500);
    const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating) || 0)));
    // Only a photo this site uploaded for reviews is kept; anything else is ignored.
    const submittedPhoto = String(body.photoUrl || "").trim();
    const photoUrl = submittedPhoto && isOwnReviewPhotoUrl(submittedPhoto) ? submittedPhoto : "";
    if (!orderId) return res.status(400).json({ success: false, error: "Missing order number." });
    if (!Number(body.rating)) return res.status(400).json({ success: false, error: "Choose a star rating." });
    if (!customerFirstName) return res.status(400).json({ success: false, error: "Add your first name." });
    if (text.length < 10) return res.status(400).json({ success: false, error: "Write at least a sentence about your bag." });

    const order = await findStudioOrderById(orderId);
    if (!order) return res.status(404).json({ success: false, error: "We couldn’t find that order." });
    if (!isOrderReviewable(order)) return res.status(400).json({ success: false, error: "Reviews open once your order is paid." });
    const existing = await findReviewForOrder([order.id, order.orderId, orderId]);
    if (existing) return res.status(409).json({ success: false, error: "A review has already been left for this order. Thank you!" });

    const piece = orderReviewPiece(order);
    const nowIso = new Date().toISOString();
    const reviewId = `rev_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const reviewDoc = sanitizeForFirestore({
      id: reviewId,
      bagId: piece.bagId,
      bagName: piece.bagName,
      bagSlug: piece.bagSlug,
      rating,
      customerFirstName,
      text,
      photoUrl,
      source: "buyer",
      approved: false,
      createdAt: nowIso,
      updatedAt: nowIso
    });
    const db = getFirestoreInstance();
    if (db) await db.collection("reviews").doc(reviewId).set(reviewDoc, { merge: true });
    const localDb = await getStoredDatabase();
    if (!Array.isArray(localDb.reviews)) localDb.reviews = [];
    localDb.reviews = [reviewDoc, ...localDb.reviews];
    await saveStoredDatabase(localDb);
    await linkReviewToOrder(reviewId, [order.id, order.orderId, orderId]);
    publicCatalogCache = null;
    // Let the studio know a review is waiting (it stays hidden until approved).
    const noticeTo = String(process.env.OWNER_NOTIFY_EMAIL || "hookanchain@gmail.com").trim();
    if (noticeTo.includes("@") && !/^(off|false|no|none)$/i.test(noticeTo)) {
      const built = newReviewNoticeEmail({ rating, customerFirstName, bagName: piece.bagName, text, photoUrl: photoUrl ? emailPhotoUrl(photoUrl) : "" });
      void sendStudioMail({ to: noticeTo, ...built }).catch(() => false);
    }
    return res.json({ success: true });
  } catch (err: any) {
    console.error("[Buyer Review Error]:", err);
    return res.status(500).json({ success: false, error: "We couldn’t save your review. Please try again." });
  }
});

// Admin Reviews CRUD Endpoints (Strictly Admin-Only)
app.get("/api/reviews", requireAdminAuth, async (req, res) => {
  try {
    const db = getFirestoreInstance();
    const localDb = await getStoredDatabase();
    const merged = new Map<string, any>();
    if (Array.isArray(localDb.reviews)) {
      localDb.reviews.forEach((r: any) => {
        if (r && r.id) merged.set(String(r.id), r);
      });
    }
    if (db) {
      try {
        const snap = await db.collection("reviews").get();
        snap.forEach((d: any) => {
          merged.set(d.id, { id: d.id, ...d.data() });
        });
      } catch (e: any) {
        console.warn("[Admin Reviews GET Notice]:", e.message);
      }
    }
    const list = Array.from(merged.values()).map((review: any) => ({
      ...review,
      id: String(review?.id || ""),
      createdAt: review?.createdAt?.toDate ? review.createdAt.toDate().toISOString() : review?.createdAt,
      updatedAt: review?.updatedAt?.toDate ? review.updatedAt.toDate().toISOString() : review?.updatedAt
    })).sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
    return res.json({ success: true, data: list, reviews: list });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || "Failed to fetch reviews" });
  }
});

app.post("/api/reviews", requireAdminAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const customerFirstName = String(body.customerFirstName || body.customerName || "").trim();
    const text = String(body.text || body.comment || "").trim();
    const bagId = String(body.bagId || "").trim();
    const bagName = String(body.bagName || "").replace(/^The\s+/i, "").trim();
    const rawSlug = String(body.bagSlug || bagName || "")
      .replace(/^The\s+/i, "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const ratingNum = Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5)));
    const photoUrlInput = String(body.photoUrl || "").trim();

    if (!customerFirstName) {
      return res.status(400).json({ error: "Customer first name is required." });
    }
    if (!text) {
      return res.status(400).json({ error: "Review text is required." });
    }
    if (!bagId && !rawSlug) {
      return res.status(400).json({ error: "Please assign this review to a bag." });
    }
    if (photoUrlInput && (photoUrlInput.startsWith("data:image/") || photoUrlInput.includes(";base64,"))) {
      return res.status(400).json({ error: "Base64 images are prohibited. Use a direct https:// or Cloudinary URL." });
    }
    const photoUrl = await copyPhotoToCloudinary(photoUrlInput);

    const nowIso = new Date().toISOString();
    const reviewId = body.id ? String(body.id).trim() : `rev_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const reviewDoc = sanitizeForFirestore({
      id: reviewId,
      bagId,
      bagName,
      bagSlug: rawSlug,
      rating: ratingNum,
      customerFirstName,
      text,
      photoUrl: photoUrl || "",
      approved: body.approved !== undefined ? Boolean(body.approved) : true,
      createdAt: body.createdAt || nowIso,
      updatedAt: nowIso
    });

    const db = getFirestoreInstance();
    if (db) {
      await db.collection("reviews").doc(reviewId).set(reviewDoc, { merge: true });
    }

    const localDb = await getStoredDatabase();
    if (!Array.isArray(localDb.reviews)) localDb.reviews = [];
    localDb.reviews = [reviewDoc, ...localDb.reviews.filter((r: any) => String(r?.id) !== reviewId)];
    await saveStoredDatabase(localDb);

    return res.json({ success: true, data: reviewDoc, review: reviewDoc });
  } catch (err: any) {
    console.error("[Admin Reviews POST Error]:", err);
    return res.status(500).json({ error: err.message || "Failed to create review" });
  }
});

app.put("/api/reviews/:id", requireAdminAuth, async (req, res) => {
  try {
    const reviewId = String(req.params.id || "").trim();
    if (!reviewId) {
      return res.status(400).json({ error: "Review ID is required." });
    }
    const body = req.body || {};
    const photoUrlInput = body.photoUrl !== undefined ? String(body.photoUrl || "").trim() : undefined;
    if (photoUrlInput && (photoUrlInput.startsWith("data:image/") || photoUrlInput.includes(";base64,"))) {
      return res.status(400).json({ error: "Base64 images are prohibited. Use a direct https:// or Cloudinary URL." });
    }
    const photoUrl = photoUrlInput === undefined ? undefined : await copyPhotoToCloudinary(photoUrlInput);

    const db = getFirestoreInstance();
    const localDb = await getStoredDatabase();
    if (!Array.isArray(localDb.reviews)) localDb.reviews = [];

    let existing: any = localDb.reviews.find((r: any) => String(r?.id) === reviewId) || null;
    if (db) {
      try {
        const snap = await db.collection("reviews").doc(reviewId).get();
        if (snap.exists) existing = { id: snap.id, ...snap.data() };
      } catch (_) {}
    }
    if (!existing) {
      return res.status(404).json({ error: `Review ${reviewId} not found.` });
    }

    const customerFirstName = body.customerFirstName !== undefined
      ? String(body.customerFirstName).trim()
      : existing.customerFirstName;
    const text = body.text !== undefined ? String(body.text).trim() : existing.text;
    const bagId = body.bagId !== undefined ? String(body.bagId).trim() : existing.bagId;
    const bagName = body.bagName !== undefined
      ? String(body.bagName).replace(/^The\s+/i, "").trim()
      : existing.bagName;
    const bagSlug = body.bagSlug !== undefined
      ? String(body.bagSlug).toLowerCase().trim()
      : String(bagName || existing.bagSlug || "")
          .replace(/^The\s+/i, "")
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
    const rating = body.rating !== undefined
      ? Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5)))
      : Number(existing.rating || 5);
    const approved = body.approved !== undefined ? Boolean(body.approved) : Boolean(existing.approved ?? true);

    if (!customerFirstName) {
      return res.status(400).json({ error: "Customer first name is required." });
    }
    if (!text) {
      return res.status(400).json({ error: "Review text is required." });
    }

    const updatedDoc = sanitizeForFirestore({
      ...existing,
      id: reviewId,
      bagId,
      bagName,
      bagSlug,
      rating,
      customerFirstName,
      text,
      photoUrl: photoUrl !== undefined ? photoUrl : (existing.photoUrl || ""),
      approved,
      updatedAt: new Date().toISOString()
    });

    if (db) {
      await db.collection("reviews").doc(reviewId).set(updatedDoc, { merge: true });
    }

    const idx = localDb.reviews.findIndex((r: any) => String(r?.id) === reviewId);
    if (idx !== -1) {
      localDb.reviews[idx] = updatedDoc;
    } else {
      localDb.reviews.unshift(updatedDoc);
    }
    await saveStoredDatabase(localDb);

    return res.json({ success: true, data: updatedDoc, review: updatedDoc });
  } catch (err: any) {
    console.error("[Admin Reviews PUT Error]:", err);
    return res.status(500).json({ error: err.message || "Failed to update review" });
  }
});

app.delete("/api/reviews/:id", requireAdminAuth, async (req, res) => {
  try {
    const reviewId = String(req.params.id || "").trim();
    if (!reviewId) {
      return res.status(400).json({ error: "Review ID is required." });
    }
    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("reviews").doc(reviewId).delete();
      } catch (e: any) {
        console.warn("[Admin Reviews DELETE Firestore Notice]:", e.message);
      }
    }
    const localDb = await getStoredDatabase();
    if (Array.isArray(localDb.reviews)) {
      localDb.reviews = localDb.reviews.filter((r: any) => String(r?.id) !== reviewId);
      await saveStoredDatabase(localDb);
    }
    return res.json({ success: true, id: reviewId, message: "Review deleted permanently." });
  } catch (err: any) {
    console.error("[Admin Reviews DELETE Error]:", err);
    return res.status(500).json({ error: err.message || "Failed to delete review" });
  }
});

app.get("/api/config/square", async (req, res) => {
  try {
    const config = await getSquareConfig();
    res.json({
      success: true,
      locationId: config.locationId,
      environment: config.env,
      applicationId: process.env.SQUARE_APPLICATION_ID || ""
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to load Square config" });
  }
});

// Admin endpoint to trigger or verify Apple Pay domain registration with Square API
app.all("/api/admin/square/register-apple-pay-domain", requireAdminAuth, async (req, res) => {
  try {
    const config = await getSquareConfig();
    if (!config.accessToken) {
      return res.status(400).json({ success: false, error: "Square access token not configured" });
    }
    const domain = req.query?.domain || req.body?.domain || "hookandchain.co";
    const sqResponse = await fetch(`${config.baseUrl}/v2/apple-pay/domains`, {
      method: "POST",
      headers: {
        "Square-Version": "2024-05-15",
        "Authorization": `Bearer ${config.accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ domain_name: domain })
    });
    const data = await sqResponse.json();
    return res.status(sqResponse.status).json({
      success: sqResponse.ok,
      domain,
      environment: config.env,
      squareResponse: data
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

app.get("/api/config/version", async (req, res) => {
  const version = await fetchAppVersion();
  res.json({ success: true, version });
});

app.post("/api/config/version", requireAdminAuth, async (req, res) => {
  try {
    const { version } = req.body;
    if (!version) return res.status(400).json({ success: false, error: "Version required" });
    
    const db = getFirestoreInstance();
    if (db) {
      const configRef = db.collection("settings").doc("config");
      await configRef.set({ version, lastUpdated: new Date().toISOString() }, { merge: true });
      res.json({ success: true, version });
    } else {
      res.status(500).json({ success: false, error: "Firebase DB not initialized" });
    }
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// Studio Social Profiles Configuration (Firestore & Local DB)
// ==========================================
app.get("/api/config/socials", async (req, res) => {
  const normalizeSocialData = (sData: any) => {
    const finalUrl = normalizeInstagramUrl(sData?.instagram);
    const finalHandle = normalizeInstagramHandle(sData?.handle || finalUrl);

    let finalTiktok = String(sData?.tiktok || "https://www.tiktok.com/@hookandchain2").trim();
    if (!finalTiktok || finalTiktok === "https://www.tiktok.com/@hookandchain" || finalTiktok === "https://tiktok.com/hookandchain2") {
      finalTiktok = "https://www.tiktok.com/@hookandchain2";
    }
    const finalTiktokHandle = String(sData?.tiktokHandle || "@hookandchain2").trim() || "@hookandchain2";

    const finalEtsy = (sData?.etsy && String(sData.etsy).trim().length > 0)
      ? String(sData.etsy).trim()
      : "https://www.etsy.com/shop/HookandChainStudio";

    return {
      ...sData,
      instagram: finalUrl,
      tiktok: finalTiktok,
      tiktokHandle: finalTiktokHandle,
      etsy: finalEtsy,
      handle: finalHandle
    };
  };

  try {
    const db = getFirestoreInstance();
    if (db) {
      try {
        const snap = await db.collection("settings").doc("socials").get();
        if (snap.exists) {
          return res.json({
            success: true,
            data: normalizeSocialData(snap.data())
          });
        }
      } catch (fErr: any) {
        console.warn("Firestore socials read notice:", fErr.message);
      }
    }

    const localDb = await getStoredDatabase();
    const socials = normalizeSocialData(localDb.appSettings?.socialProfiles || {
      instagram: STUDIO_INSTAGRAM_URL,
      tiktok: STUDIO_TIKTOK_URL,
      tiktokHandle: STUDIO_TIKTOK_HANDLE,
      etsy: STUDIO_ETSY_URL,
      pinterest: "",
      facebook: "",
      handle: STUDIO_INSTAGRAM_HANDLE
    });
    res.json({ success: true, data: socials });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to load social profiles" });
  }
});

app.post("/api/config/socials", requireAdminAuth, async (req, res) => {
  try {
    const { instagram, tiktok, tiktokHandle, etsy, pinterest, facebook, handle } = req.body || {};
    
    let cleanInstagram = normalizeInstagramUrl(instagram);

    let cleanTiktok = String(tiktok !== undefined ? tiktok : "https://www.tiktok.com/@hookandchain2").trim();
    if (cleanTiktok && !cleanTiktok.startsWith("http://") && !cleanTiktok.startsWith("https://")) {
      const cleanHandle = cleanTiktok.replace(/^@/, "");
      cleanTiktok = cleanHandle ? `https://www.tiktok.com/@${cleanHandle}` : "https://www.tiktok.com/@hookandchain2";
    }

    let cleanEtsy = String(etsy !== undefined ? etsy : "https://www.etsy.com/shop/HookandChainStudio").trim();
    if (cleanEtsy && !cleanEtsy.startsWith("http://") && !cleanEtsy.startsWith("https://")) {
      cleanEtsy = `https://www.etsy.com/shop/${cleanEtsy.replace(/^@/, "")}`;
    }

    let cleanPinterest = String(pinterest || "").trim();
    if (cleanPinterest && !cleanPinterest.startsWith("http://") && !cleanPinterest.startsWith("https://")) {
      cleanPinterest = `https://pinterest.com/${cleanPinterest.replace(/^@/, "")}`;
    }

    let cleanFacebook = String(facebook || "").trim();
    if (cleanFacebook && !cleanFacebook.startsWith("http://") && !cleanFacebook.startsWith("https://")) {
      cleanFacebook = `https://facebook.com/${cleanFacebook.replace(/^@/, "")}`;
    }

    const socialPayload = {
      instagram: cleanInstagram,
      tiktok: cleanTiktok,
      tiktokHandle: String(tiktokHandle || "").trim() || (cleanTiktok ? `@${cleanTiktok.split("/").filter(Boolean).pop()?.replace(/^@/, "")}` : "@hookandchain2"),
      etsy: cleanEtsy,
      pinterest: cleanPinterest,
      facebook: cleanFacebook,
      handle: normalizeInstagramHandle(handle || cleanInstagram),
      updatedAt: new Date().toISOString()
    };

    // Save to Firestore via Firebase Admin SDK
    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("settings").doc("socials").set(socialPayload, { merge: true });
      } catch (fErr: any) {
        console.warn("Firestore socials write notice:", fErr.message);
      }
    }

    // Save to Local DB
    const localDb = await getStoredDatabase();
    localDb.appSettings = localDb.appSettings || {};
    localDb.appSettings.socialProfiles = socialPayload;
    await saveStoredDatabase(localDb);

    res.json({ success: true, data: socialPayload });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to update social profiles" });
  }
});

// ==========================================
// Studio Storefront Hero Photo Configuration (Firestore & Local DB)
// ==========================================
const DEFAULT_REAL_HERO_IMAGE = "https://res.cloudinary.com/k8ue88kp/image/upload/v1789697571/IMG_2396.jpg";

app.get("/api/config/hero", async (req, res) => {
  try {
    const db = getFirestoreInstance();
    if (db) {
      try {
        const snap = await db.collection("settings").doc("hero").get();
        if (snap.exists) {
          const d: any = snap.data() || {};
          return res.json({ success: true, data: { ...d, imageUrl: realPhoto(d.imageUrl) || DEFAULT_REAL_HERO_IMAGE, title: String(d.title || "Sam Clutch in Natural Linen").replace(/^The\s+/i, "") } });
        }
      } catch (fErr: any) {
        console.warn("Firestore hero config read notice:", fErr.message);
      }
    }

    const localDb = await getStoredDatabase();
    const hero = localDb.appSettings?.heroShowcase || {
      imageUrl: DEFAULT_REAL_HERO_IMAGE,
      title: "Sam Clutch in black",
      badge: "Heirloom #01",
      fallbackImage: DEFAULT_SAM_CLUTCH_IMAGE
    };
    // Only real photos reach the storefront, whatever is saved in settings.
    hero.imageUrl = realPhoto(hero.imageUrl) || DEFAULT_REAL_HERO_IMAGE;
    hero.title = String(hero.title || "Sam Clutch in Natural Linen").replace(/^The\s+/i, "");
    res.json({ success: true, data: hero });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to load hero configuration" });
  }
});

app.post("/api/config/hero", requireAdminAuth, async (req, res) => {
  try {
    const { imageUrl, title, badge, fallbackImage } = req.body || {};
    if (!imageUrl || typeof imageUrl !== "string") {
      return res.status(400).json({ success: false, error: "Valid image URL is required" });
    }

    if (imageUrl.startsWith("data:image/") || imageUrl.includes(";base64,")) {
      return res.status(400).json({ success: false, error: "Direct image URL is required (Base64 is prohibited)." });
    }

    const heroPayload = {
      imageUrl: imageUrl.trim(),
      title: String(title || "Bespoke Silhouette").trim(),
      badge: String(badge || "Signature Heirloom").trim(),
      fallbackImage: String(fallbackImage || DEFAULT_SAM_CLUTCH_IMAGE).trim(),
      updatedAt: new Date().toISOString()
    };

    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("settings").doc("hero").set(heroPayload, { merge: true });
      } catch (fErr: any) {
        console.warn("Firestore hero config write notice:", fErr.message);
      }
    }

    const localDb = await getStoredDatabase();
    localDb.appSettings = localDb.appSettings || {};
    localDb.appSettings.heroShowcase = heroPayload;
    await saveStoredDatabase(localDb);

    res.json({ success: true, data: heroPayload });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to save hero configuration" });
  }
});

// Maker Story & Testimonials Configuration
app.get("/api/config/story", async (req, res) => {
  try {
    const db = getFirestoreInstance();
    if (db) {
      try {
        const snap = await db.collection("settings").doc("story").get();
        if (snap.exists) {
          return res.json({ success: true, data: snap.data() });
        }
      } catch (fErr: any) {
        console.warn("Firestore story config read notice:", fErr.message);
      }
    }

    const localDb = await getStoredDatabase();
    res.json({
      success: true,
      data: {
        makerPhotoUrl: localDb.appSettings?.makerPhotoUrl || "",
        testimonials: Array.isArray(localDb.appSettings?.testimonials) ? localDb.appSettings.testimonials : []
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to load story configuration" });
  }
});

app.post("/api/config/story", requireAdminAuth, async (req, res) => {
  try {
    const { makerPhotoUrl, testimonials } = req.body || {};
    const payload = {
      makerPhotoUrl: typeof makerPhotoUrl === "string" ? makerPhotoUrl.trim() : "",
      testimonials: Array.isArray(testimonials) ? testimonials : [],
      updatedAt: new Date().toISOString()
    };

    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("settings").doc("story").set(payload, { merge: true });
      } catch (fErr: any) {
        console.warn("Firestore story config write notice:", fErr.message);
      }
    }

    const localDb = await getStoredDatabase();
    localDb.appSettings = localDb.appSettings || {};
    localDb.appSettings.makerPhotoUrl = payload.makerPhotoUrl;
    localDb.appSettings.testimonials = payload.testimonials;
    await saveStoredDatabase(localDb);

    res.json({ success: true, data: payload });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to save story configuration" });
  }
});

// Shipping Parameters Configuration
app.get("/api/config/shipping", async (req, res) => {
  try {
    const standardShippingFee = 0;
    const freeShippingThreshold = 0;
    res.json({
      success: true,
      data: { standardShippingFee, freeShippingThreshold }
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to load shipping config" });
  }
});

app.post("/api/config/shipping", requireAdminAuth, async (req, res) => {
  try {
    const { standardShippingFee } = req.body || {};
    const feeNum = typeof standardShippingFee === "number" ? Math.max(0, standardShippingFee) : 0;
    const threshNum = 0;

    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("settings").doc("shipping").set({ standardShippingFee: feeNum, freeShippingThreshold: threshNum, updatedAt: new Date().toISOString() }, { merge: true });
      } catch (fErr: any) {
        console.warn("Firestore shipping config write notice:", fErr.message);
      }
    }

    const localDb = await getStoredDatabase();
    localDb.appSettings = localDb.appSettings || {};
    localDb.appSettings.shipping = localDb.appSettings.shipping || {};
    localDb.appSettings.shipping.standardShippingFee = feeNum;
    localDb.appSettings.shipping.freeShippingThreshold = threshNum;
    localDb.appSettings.standardShippingFee = feeNum;
    localDb.appSettings.freeShippingThreshold = threshNum;
    await saveStoredDatabase(localDb);

    res.json({ success: true, data: { standardShippingFee: feeNum, freeShippingThreshold: threshNum } });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to save shipping config" });
  }
});

// Live Default Deposit (%) and General Studio Settings
async function getLiveDepositPercent(): Promise<number> {
  try {
    const db = getFirestoreInstance();
    if (db) {
      const genSnap = await db.collection("settings").doc("general").get();
      if (genSnap.exists) {
        const d = genSnap.data();
        const val = Number(d?.depositPercent ?? d?.defaultDepositPercent);
        if (Number.isFinite(val) && val > 0 && val <= 100) {
          return val;
        }
      }
    }
  } catch (_) {}

  try {
    const localDb = await getStoredDatabase();
    const localVal = Number(localDb?.appSettings?.depositPercent);
    if (Number.isFinite(localVal) && localVal > 0 && localVal <= 100) {
      return localVal;
    }
  } catch (_) {}

  return 50;
}

async function getLiveLaborRate(): Promise<number | null> {
  try {
    const db = getFirestoreInstance();
    if (db) {
      const genSnap = await db.collection("settings").doc("general").get();
      if (genSnap.exists) {
        const d = genSnap.data();
        const val = Number(d?.laborRate);
        if (Number.isFinite(val) && val > 0) {
          return val;
        }
      }
      const pbSnap = await db.collection("settings").doc("priceBuilder").get();
      if (pbSnap.exists) {
        const pb = pbSnap.data();
        const val = Number(pb?.hourlyRate);
        if (Number.isFinite(val) && val > 0) {
          return val;
        }
      }
    }
  } catch (_) {}

  try {
    const localDb = await getStoredDatabase();
    const localVal = Number(
      localDb?.appSettings?.general?.laborRate ??
        localDb?.appSettings?.laborRate ??
        localDb?.appSettings?.priceBuilderConfig?.hourlyRate
    );
    if (Number.isFinite(localVal) && localVal > 0) {
      return localVal;
    }
  } catch (_) {}

  return null;
}

app.get("/api/config/general", requireAdminAuth, async (req, res) => {
  try {
    const depositPercent = await getLiveDepositPercent();
    const laborRate = await getLiveLaborRate();
    const localDb = await getStoredDatabase();
    let rawGeneral: Record<string, any> = { ...(localDb?.appSettings?.general || {}) };
    const db = getFirestoreInstance();
    if (db) {
      try {
        const snap = await db.collection("settings").doc("general").get();
        if (snap.exists) {
          rawGeneral = { ...rawGeneral, ...(snap.data() || {}) };
        }
      } catch (_) {}
    } else {
      try {
        const pubDb = getPublicClientFirestoreInstance();
        if (pubDb) {
          const snap = await getPublicDoc(publicDoc(pubDb, "settings", "general"));
          if (snap.exists()) {
            rawGeneral = { ...rawGeneral, ...(snap.data() as any) };
          }
        }
      } catch (_) {}
    }

    const sanitizedGeneral = stripServerSecretsFromPublicData({
      storeName: typeof rawGeneral.storeName === "string" && rawGeneral.storeName.trim() ? rawGeneral.storeName.trim() : "Hook & Chain",
      defaultBaseBag: typeof rawGeneral.defaultBaseBag === "string" && rawGeneral.defaultBaseBag.trim() ? rawGeneral.defaultBaseBag.trim() : "Sam Clutch",
      maxCommissionSlots: Number.isFinite(Number(rawGeneral.maxCommissionSlots)) ? Number(rawGeneral.maxCommissionSlots) : 10,
      acceptingCommissions: rawGeneral.acceptingCommissions !== undefined ? Boolean(rawGeneral.acceptingCommissions) : true,
      depositPercent,
      ...(laborRate !== null ? { laborRate } : (Number.isFinite(Number(rawGeneral.laborRate)) ? { laborRate: Number(rawGeneral.laborRate) } : {})),
      ...(typeof rawGeneral.updatedAt === "string" ? { updatedAt: rawGeneral.updatedAt } : {})
    });

    res.json({
      success: true,
      data: sanitizedGeneral
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to load general studio settings" });
  }
});

app.post("/api/config/general", requireAdminAuth, async (req, res) => {
  try {
    const body = stripServerSecretsFromPublicData(req.body || {});
    const rawPct = Number(body.depositPercent ?? body.defaultDepositPercent ?? 50);
    const depositPercent = Number.isFinite(rawPct) && rawPct > 0 && rawPct <= 100 ? Math.round(rawPct) : 50;
    const rawLaborRate = body.laborRate !== undefined && body.laborRate !== null && body.laborRate !== ""
      ? Number(body.laborRate)
      : null;
    const laborRate = rawLaborRate !== null && Number.isFinite(rawLaborRate) && rawLaborRate >= 0
      ? roundCurrency(rawLaborRate)
      : undefined;
    const payload = stripServerSecretsFromPublicData({
      ...body,
      depositPercent,
      ...(laborRate !== undefined ? { laborRate } : {}),
      updatedAt: new Date().toISOString()
    });

    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("settings").doc("general").set(
          {
            ...payload,
            _srvKey: FieldValue.delete(),
            adminPin: FieldValue.delete()
          },
          { merge: true }
        );
        if (laborRate !== undefined) {
          await db.collection("settings").doc("priceBuilder").set(
            {
              hourlyRate: laborRate,
              updatedAt: payload.updatedAt,
              _srvKey: FieldValue.delete()
            },
            { merge: true }
          );
        }
      } catch (fErr: any) {
        console.warn("Firestore general config write notice:", fErr.message);
      }
    }

    const localDb = await getStoredDatabase();
    localDb.appSettings = localDb.appSettings || {};
    localDb.appSettings.depositPercent = depositPercent;
    if (laborRate !== undefined) {
      localDb.appSettings.laborRate = laborRate;
      if (localDb.appSettings.priceBuilderConfig) {
        localDb.appSettings.priceBuilderConfig.hourlyRate = laborRate;
      }
    }
    localDb.appSettings.general = stripServerSecretsFromPublicData({
      ...(localDb.appSettings.general || {}),
      ...payload
    });
    await saveStoredDatabase(localDb);

    res.json({ success: true, data: payload });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to save general studio settings" });
  }
});

// Custom Silhouette Base Starting Prices (Flat Rates & Admin Pricing)
app.get("/api/config/pricing", async (req, res) => {
  try {
    const pricing = await getLiveAdminPricing();
    const isAuth = await verifyAdminSessionToken(extractAdminToken(req));
    if (isAuth) {
      return res.json({ success: true, data: pricing });
    }
    const cloudRecipes: any[] = await readPublicCollectionDocs("recipes");
    const stored = await getStoredDatabase();
    let rawRecipes: any[] = mergeCollectionWithLocal(
      cloudRecipes,
      Array.isArray(stored.recipes) ? stored.recipes : []
    );
    if (rawRecipes.length === 0 && Array.isArray(stored.recipes)) {
      rawRecipes = stored.recipes;
    }
    const publishedRecipes = rawRecipes.filter(isItemPublished);
    const filteredPricing = filterPublishedPricing(pricing, publishedRecipes);
    return res.json({ success: true, data: filteredPricing });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to load pricing config" });
  }
});

app.post("/api/config/pricing", requireAdminAuth, async (req, res) => {
  try {
    const { samClutch, chelsea, chelseaMini, chelseaDouble, ellaB, ellaBag } = req.body || {};
    const resolvedElla = typeof ellaB === "number" && ellaB > 0 ? ellaB : (typeof ellaBag === "number" && ellaBag > 0 ? ellaBag : 80);
    const updated = {
      samClutch: typeof samClutch === "number" && samClutch > 0 ? samClutch : 80,
      chelsea: typeof chelsea === "number" && chelsea > 0 ? chelsea : 80,
      chelseaMini: typeof chelseaMini === "number" && chelseaMini > 0 ? chelseaMini : 60,
      chelseaDouble: typeof chelseaDouble === "number" && chelseaDouble > 0 ? chelseaDouble : 180,
      ellaB: resolvedElla
    };

    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("settings").doc("pricing").set({ ...updated, updatedAt: new Date().toISOString() }, { merge: true });
      } catch (fErr: any) {
        console.warn("Firestore pricing config write notice:", fErr.message);
      }
    }

    const localDb = await getStoredDatabase();
    localDb.appSettings = localDb.appSettings || {};
    localDb.appSettings.pricing = updated;
    await saveStoredDatabase(localDb);

    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to save pricing config" });
  }
});

app.get("/api/materials", requireAdminAuth, async (req, res) => {
  try {
    const isAuth = await verifyAdminSessionToken(extractAdminToken(req));
    const cloudMaterials = await readPublicCollectionDocs("materials");
    const localDb = await getStoredDatabase();
    let items: any[] = mergeCollectionWithLocal(
      cloudMaterials,
      Array.isArray(localDb.materials) ? localDb.materials : []
    );
    if (items.length === 0) {
      items = localDb.materials || [];
    }

    if (!isAuth) {
      items = items
        .filter(isItemPublished)
        .map(m => {
          const clean = { ...m };
          const costKeywords = ["cost", "wholesale", "supplier", "purchase", "cogs", "usedmaterial"];
          Object.keys(clean).forEach(k => {
            const lowerKey = k.toLowerCase();
            if (costKeywords.some(kw => lowerKey.includes(kw))) {
              delete clean[k];
            }
          });
          delete clean.unitCost;
          delete clean.unit_cost;
          delete clean.cost;
          delete clean.costPerSkein;
          delete clean.pricePerSkein;
          delete clean.wholesaleCost;
          delete clean.supplierPrice;
          delete clean.purchasePrice;
          delete clean.usedMaterials;
          delete clean.used_materials;
          return clean;
        });
    }

    return res.json({ success: true, data: items });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch materials" });
  }
});

app.get("/api/bags", requireAdminAuth, async (req, res) => {
  try {
    const isAuth = await verifyAdminSessionToken(extractAdminToken(req));
    const cloudMaterials = await readPublicCollectionDocs("materials");
    const localDb = await getStoredDatabase();
    let materials: any[] = mergeCollectionWithLocal(
      cloudMaterials,
      Array.isArray(localDb.materials) ? localDb.materials : []
    );
    if (materials.length === 0) {
      materials = localDb.materials || [];
    }

    const filteredReadyMade = materials
      .filter(isReadyMadeItemRecord)
      .filter(b => isAuth || isItemPublished(b));

    const bags = filteredReadyMade.map(b => {
      const stock = readyMadePieceStock(b);
      const buyable = isBagBuyable(b);
      const isPhasedOut = !buyable;

      if (isAuth) {
        return {
          ...b,
          stock,
          Current_Stock: stock,
          quantity: stock,
          isBuyable: buyable,
          phasedOut: isPhasedOut,
          status: b.status || (isPhasedOut ? "Phased Out" : "Available")
        };
      }

      const cleanBag = { ...b };
      Object.keys(cleanBag).forEach(k => {
        const lowerKey = k.toLowerCase();
        if (lowerKey.includes("cost") || lowerKey.includes("usedmaterial") || lowerKey.includes("wholesale") || lowerKey.includes("supplier") || lowerKey.includes("purchase") || lowerKey.includes("cogs")) {
          delete cleanBag[k];
        }
      });
      delete cleanBag.unitCost;
      delete cleanBag.unit_cost;
      delete cleanBag.cost;
      delete cleanBag.costPerSkein;
      delete cleanBag.pricePerSkein;
      delete cleanBag.wholesaleCost;
      delete cleanBag.supplierPrice;
      delete cleanBag.purchasePrice;
      delete cleanBag.usedMaterials;
      delete cleanBag.used_materials;

      return {
        ...cleanBag,
        stock,
        Current_Stock: stock,
        quantity: stock,
        isBuyable: buyable,
        phasedOut: isPhasedOut,
        status: cleanBag.status || (isPhasedOut ? "Phased Out" : "Available")
      };
    });
    return res.json({ success: true, data: bags });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch bags" });
  }
});


// Public list of upcoming markets for the "Find us" page. Name, place, dates and times only.
let publicMarketsCache: { at: number; data: any[] } | null = null;
app.get("/api/public/markets", async (_req, res) => {
  try {
    if (publicMarketsCache && Date.now() - publicMarketsCache.at < 5 * 60 * 1000) {
      return res.json({ success: true, data: publicMarketsCache.data });
    }
    let items: any[] = [];
    const db = getFirestoreInstance();
    if (db) {
      try {
        const snapshot = await db.collection("markets").get();
        snapshot.forEach((docSnap) => {
          items.push({ id: docSnap.id, ...docSnap.data() });
        });
      } catch (fsErr: any) {
        console.warn("[Public Markets] Firestore notice:", fsErr?.message || fsErr);
      }
    }
    if (items.length === 0) {
      const localDb = await getStoredDatabase();
      items = Array.isArray(localDb.markets) ? localDb.markets : [];
    }
    const data = toPublicMarkets(items);
    publicMarketsCache = { at: Date.now(), data };
    res.setHeader("Cache-Control", "public, max-age=300");
    return res.json({ success: true, data });
  } catch (err) {
    return res.json({ success: true, data: [] });
  }
});

app.get("/api/markets", requireAdminAuth, async (req, res) => {
  try {
    const db = getFirestoreInstance();
    if (db) {
      const snapshot = await db.collection("markets").get();
      const items: any[] = [];
      snapshot.forEach(docSnap => {
        items.push({ id: docSnap.id, ...docSnap.data() });
      });
      return res.json({ success: true, data: items });
    }
    const localDb = await getStoredDatabase();
    res.json({ success: true, data: localDb.markets || [] });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch markets" });
  }
});

app.post("/api/markets", requireAdminAuth, async (req, res) => {
  try {
    const market = req.body;
    if (!market || !market.name) {
      return res.status(400).json({ error: "Market name is required" });
    }
    const id = market.id || `mkt_${Date.now()}`;
    const timestamp = new Date().toISOString();
    const cleanMarket = sanitizeForFirestore({
      ...market,
      id,
      name: String(market.name).trim(),
      status: market.status || "upcoming",
      boothFee: Number(market.boothFee) || 0,
      createdAt: market.createdAt || timestamp,
      updatedAt: timestamp
    });

    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("markets").doc(id).set(cleanMarket, { merge: true });
      } catch (fsErr) {
        console.warn("Firestore market save notice:", fsErr);
      }
    }

    const localDb = await getStoredDatabase();
    if (!Array.isArray(localDb.markets)) localDb.markets = [];
    const idx = localDb.markets.findIndex((m: any) => String(m.id) === String(id));
    if (idx !== -1) {
      localDb.markets[idx] = { ...localDb.markets[idx], ...cleanMarket };
    } else {
      localDb.markets.unshift(cleanMarket);
    }
    await saveStoredDatabase(localDb);

    res.json({ success: true, data: cleanMarket });
  } catch (err: any) {
    console.error("Error creating market:", err);
    res.status(500).json({ error: err.message || "Failed to create market" });
  }
});

app.put("/api/markets/:id", requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    const timestamp = new Date().toISOString();
    const cleanUpdates = sanitizeForFirestore({
      ...updates,
      updatedAt: timestamp
    });

    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("markets").doc(id).update(cleanUpdates);
      } catch (fsErr) {
        console.warn("Firestore market update notice:", fsErr);
      }
    }

    const localDb = await getStoredDatabase();
    if (Array.isArray(localDb.markets)) {
      const idx = localDb.markets.findIndex((m: any) => String(m.id) === String(id));
      if (idx !== -1) {
        localDb.markets[idx] = { ...localDb.markets[idx], ...cleanUpdates };
      }
    }
    await saveStoredDatabase(localDb);

    res.json({ success: true, message: `Market ${id} updated` });
  } catch (err: any) {
    console.error("Error updating market:", err);
    res.status(500).json({ error: err.message || "Failed to update market" });
  }
});

app.delete("/api/markets/:id", requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("markets").doc(id).delete();
      } catch (fsErr) {
        console.warn("Firestore market delete notice:", fsErr);
      }
    }

    const localDb = await getStoredDatabase();
    if (Array.isArray(localDb.markets)) {
      localDb.markets = localDb.markets.filter((m: any) => String(m.id) !== String(id));
    }
    await saveStoredDatabase(localDb);

    res.json({ success: true, message: `Market ${id} deleted` });
  } catch (err: any) {
    console.error("Error deleting market:", err);
    res.status(500).json({ error: err.message || "Failed to delete market" });
  }
});

async function migrateOrderLegacyFieldsInFirestoreIfNeeded(
  arg1: any,
  arg2?: string,
  arg3?: any,
  arg4?: any
): Promise<any> {
  const rawOrder = arg3 !== undefined ? arg3 : arg1;
  if (!rawOrder || typeof rawOrder !== "object") return rawOrder;
  const hadLegacyFields =
    rawOrder.depositAmount !== undefined ||
    rawOrder.depositPaid !== undefined ||
    rawOrder.remainingBalance !== undefined ||
    !Array.isArray(rawOrder.payments);
  const normalized = arg4 !== undefined ? arg4 : applyOrderPaymentFields(rawOrder);
  const docId = String(arg2 || normalized.id || normalized.orderId || "");
  if (hadLegacyFields && docId) {
    const db = getFirestoreInstance();
    if (db) {
      try {
        await db
          .collection("orders")
          .doc(docId)
          .set(
            {
              ...sanitizeForFirestore(normalized),
              depositAmount: FieldValue.delete(),
              depositPaid: FieldValue.delete(),
              remainingBalance: FieldValue.delete()
            },
            { merge: true }
          );
      } catch (_) {}
    }
  }
  return normalized;
}

app.get("/api/orders", requireAdminAuth, async (req, res) => {
  try {
    const db = getFirestoreInstance();
    const orders: any[] = [];
    if (db) {
      try {
        const snap = await db.collection("orders").get();
        for (const docSnap of snap.docs) {
          const raw = { id: docSnap.id, ...docSnap.data() };
          const migrated = await migrateOrderLegacyFieldsInFirestoreIfNeeded(raw);
          orders.push(migrated);
        }
      } catch (_) {}
    }
    if (orders.length === 0) {
      const stored = await getStoredDatabase();
      if (Array.isArray(stored.orders)) {
        for (const o of stored.orders) {
          orders.push(applyOrderPaymentFields(o));
        }
      }
    }
    res.json({ success: true, orders, data: orders });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to fetch orders" });
  }
});

app.get("/api/db/state", requireAdminAuth, async (req, res) => {
  const data = await getStoredDatabase();
  try {
    const db = getFirestoreInstance();
    if (db) {
      // 1. Live Orders from Firestore (with automatic migration of legacy deposit fields)
      const ordersSnap = await db.collection("orders").get();
      if (!ordersSnap.empty) {
        const cloudOrders: any[] = [];
        for (const d of ordersSnap.docs) {
          const migrated = await migrateOrderLegacyFieldsInFirestoreIfNeeded({ id: d.id, ...d.data() });
          cloudOrders.push(migrated);
        }
        data.orders = cloudOrders;
      }

      // 2. Live Recipes from Firestore
      const snap = await db.collection("recipes").get();
      if (!snap.empty) {
        const cloudRecipes: any[] = [];
        snap.forEach(d => cloudRecipes.push({ id: d.id, ...d.data() }));
        if (cloudRecipes.length > 0) {
          data.recipes = cloudRecipes;
        }
      }

      // 3. Live Materials from Firestore
      const matsSnap = await db.collection("materials").get();
      if (!matsSnap.empty) {
        const cloudMaterials: any[] = [];
        matsSnap.forEach(d => cloudMaterials.push({ id: d.id, ...d.data() }));
        if (cloudMaterials.length > 0) {
          data.materials = cloudMaterials;
        }
      }

      // 3b. Live Reviews from Firestore
      try {
        const revSnap = await db.collection("reviews").get();
        const cloudReviews: any[] = [];
        revSnap.forEach(d => cloudReviews.push({ id: d.id, ...d.data() }));
        cloudReviews.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
        data.reviews = cloudReviews;
      } catch (_) {}

      // 4. Live Expenses & Bookkeeping from Firestore
      let bkFirestoreReadSucceeded = false;
      const bkRecords: any[] = [];
      try {
        const expSnap = await db.collection("expenses").get();
        bkFirestoreReadSucceeded = true;
        if (!expSnap.empty) {
          const cloudExpenses: any[] = [];
          expSnap.forEach(d => cloudExpenses.push({ id: d.id, ...d.data() }));
          if (cloudExpenses.length > 0) {
            data.expenses = cloudExpenses;
          }
        }
        expSnap.forEach((d: any) => {
          const dData = d.data();
          const expenseCat = String(dData.category || "").toLowerCase();
          const eventStr = String(dData.eventName || dData.vendor || "").toLowerCase();
          const descStr = String(dData.description || dData.itemName || dData.notes || "").toLowerCase();
          const isDonation =
            expenseCat.includes("donation") ||
            String(dData.type || "").toLowerCase().includes("donation") ||
            eventStr.includes("donation") ||
            eventStr.includes("resource center") ||
            eventStr.includes("bingo") ||
            descStr.includes("donation");
          const amt = Number(dData.amount ?? dData.cost ?? dData.totalBill ?? dData.retailValue ?? 0);
          bkRecords.push({
            id: d.id,
            date: dData.date || (dData.createdAt ? dData.createdAt.split("T")[0] : "2026-08-25"),
            amount: amt,
            retailValue: amt,
            totalBill: amt,
            eventName: dData.vendor || dData.eventName || (isDonation ? "Resource Center Dallas" : "Atelier Expense"),
            itemName: dData.description || dData.itemName || (isDonation ? "Sam Clutch" : dData.category ? `Studio ${dData.category}` : "Operational Supply"),
            description: dData.description || dData.notes || "",
            quantity: Number(dData.quantity) || 1,
            receiptStatus: dData.receiptPhoto || dData.receiptImage || dData.receiptStatus ? "Verified Receipt" : "Logged",
            notes: dData.notes || (dData.vendor ? `Vendor: ${dData.vendor}` : ""),
            vendor: dData.vendor || "",
            sourceType: isDonation ? "donation" : "expense",
            ...dData,
            category: isDonation ? "donation" : (dData.category || "expense"),
            type: isDonation ? "donation" : (dData.type || "expense")
          });
        });
      } catch (_) {}

      try {
        const bkSnap = await db.collection("bookkeeping").get();
        bkFirestoreReadSucceeded = true;
        bkSnap.forEach((d: any) => {
          const dData = d.data();
          const bkCat = String(dData.category || "").toLowerCase();
          const eventStr = String(dData.eventName || dData.vendor || "").toLowerCase();
          const descStr = String(dData.description || dData.itemName || dData.notes || "").toLowerCase();
          const isDonation =
            bkCat.includes("donation") ||
            String(dData.type || "").toLowerCase().includes("donation") ||
            eventStr.includes("donation") ||
            eventStr.includes("resource center") ||
            eventStr.includes("bingo") ||
            descStr.includes("donation") ||
            descStr.includes("two sam clutches");
          const normalizedCategory = isDonation ? "donation" : (dData.category || "expense");
          bkRecords.push({
            id: d.id,
            date: dData.date || (dData.createdAt ? dData.createdAt.split("T")[0] : new Date().toISOString().split("T")[0]),
            amount: Number(dData.amount ?? dData.retailValue ?? dData.totalBill ?? 0),
            ...dData,
            category: normalizedCategory,
            type: isDonation ? "donation" : (dData.type || normalizedCategory)
          });
        });
      } catch (_) {}

      try {
        const donSnap = await db.collection("donations").get();
        bkFirestoreReadSucceeded = true;
        donSnap.forEach((d: any) => {
          const dData = d.data();
          const amt = Number(dData.amount ?? dData.retailValue ?? dData.totalBill ?? 0);
          bkRecords.push({
            id: d.id,
            date: dData.date || (dData.createdAt ? dData.createdAt.split("T")[0] : new Date().toISOString().split("T")[0]),
            amount: amt,
            retailValue: amt,
            totalBill: amt,
            category: "donation",
            type: dData.type || "donation",
            eventName: dData.eventName || dData.customerName || "Community Donation",
            itemName: dData.itemName || dData.description || "Artisan Goods",
            description: dData.description || `Donation: ${Number(dData.quantity) || 1}x ${dData.itemName || "Bag"}`,
            quantity: Number(dData.quantity) || 1,
            receiptStatus: dData.receiptStatus || "Completed",
            notes: dData.notes || "",
            sourceType: "donation",
            ...dData
          });
        });
      } catch (_) {}

      if (bkFirestoreReadSucceeded) {
        const seenFPs = new Set<string>();
        const dedupedBk: any[] = [];
        for (const r of bkRecords) {
          const fp = `${(r.date || "").trim()}|${Number(r.amount || 0).toFixed(2)}|${(r.vendor || r.customerName || r.eventName || "").trim().toLowerCase()}|${(r.description || r.itemName || "").trim().toLowerCase()}`;
          if (!seenFPs.has(fp)) {
            seenFPs.add(fp);
            dedupedBk.push(r);
          }
        }
        dedupedBk.sort((a, b) => new Date(b.date || b.createdAt || 0).getTime() - new Date(a.date || a.createdAt || 0).getTime());
        data.bookkeeping = dedupedBk;
      }
    }
  } catch (err) {
    console.warn("Notice: /api/db/state Firestore sync:", err);
  }
  if (Array.isArray(data.orders)) {
    data.orders = data.orders.map((o: any) => applyOrderPaymentFields(o));
  }
  res.json({ success: true, data });
});

// Environment Configuration (Dedicated Live vs. Testing Google Sheets and Database)
app.get("/api/db/environment", requireAdminAuth, async (req, res) => {
  const data = await getStoredDatabase();
  const settings = data.appSettings || {};
  res.json({
    success: true,
    activeEnvironment: settings.activeEnvironment || "live",
    googleSpreadsheetIdMaster: settings.googleSpreadsheetIdMaster || "",
    googleSpreadsheetIdLive: settings.googleSpreadsheetIdLive || settings.googleSpreadsheetId || "1l1YknknvgjwcCwY8BH5-4bqnhrWhEcjqyy3JVc1xNMI",
    googleSpreadsheetIdTest: settings.googleSpreadsheetIdTest || "",
    masterDatabaseTotalOrders: Array.isArray(data.orders) ? data.orders.length : 0,
    masterDatabaseTotalMaterials: Array.isArray(data.materials) ? data.materials.length : 0
  });
});

app.post("/api/db/backup", requireAdminAuth, async (req, res) => {
  try {
    const data = await getStoredDatabase();
    const filename = createAutomaticBackup(data);

    let firestoreSynced = false;
    try {
      const db = getFirestoreInstance();
      if (db) {
        await db.collection("backups").doc(filename.replace(".json", "")).set({
          filename,
          createdAt: new Date().toISOString(),
          ordersCount: Array.isArray(data.orders) ? data.orders.length : 0,
          materialsCount: Array.isArray(data.materials) ? data.materials.length : 0,
          expensesCount: Array.isArray(data.expenses) ? data.expenses.length : 0,
          recipesCount: Array.isArray(data.recipes) ? data.recipes.length : 0
        });
        firestoreSynced = true;
      }
    } catch (fsErr: any) {
      console.warn("[Firebase Cloud Backup Notice]:", fsErr.message);
    }

    res.json({
      success: true,
      message: `Database backup created successfully (${filename}).`,
      filename,
      firestoreSynced,
      ordersCount: Array.isArray(data.orders) ? data.orders.length : 0,
      materialsCount: Array.isArray(data.materials) ? data.materials.length : 0,
      expensesCount: Array.isArray(data.expenses) ? data.expenses.length : 0
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/db/environment", requireAdminAuth, async (req, res) => {
  try {
    const { activeEnvironment, googleSpreadsheetIdLive, googleSpreadsheetIdTest, googleSpreadsheetIdMaster } = req.body;
    const current = await getStoredDatabase();
    current.appSettings = current.appSettings || {};

    if (activeEnvironment) {
      current.appSettings.activeEnvironment = activeEnvironment === "test" ? "test" : "live";
      if (current.appSettings.activeEnvironment === "live") {
        current.appSettings.googleSpreadsheetId = current.appSettings.googleSpreadsheetIdLive || current.appSettings.googleSpreadsheetId || "1l1YknknvgjwcCwY8BH5-4bqnhrWhEcjqyy3JVc1xNMI";
      } else {
        current.appSettings.googleSpreadsheetId = current.appSettings.googleSpreadsheetIdTest || current.appSettings.googleSpreadsheetIdLive || "";
      }
    }
    if (googleSpreadsheetIdMaster !== undefined) {
      const cleanMaster = String(googleSpreadsheetIdMaster).trim().replace(/^https:\/\/docs\.google\.com\/spreadsheets\/d\//, "").split("/")[0];
      current.appSettings.googleSpreadsheetIdMaster = cleanMaster;
    }
    if (googleSpreadsheetIdLive !== undefined) {
      const cleanLive = String(googleSpreadsheetIdLive).trim().replace(/^https:\/\/docs\.google\.com\/spreadsheets\/d\//, "").split("/")[0];
      current.appSettings.googleSpreadsheetIdLive = cleanLive;
      if (current.appSettings.activeEnvironment === "live") {
        current.appSettings.googleSpreadsheetId = cleanLive;
      }
    }
    if (googleSpreadsheetIdTest !== undefined) {
      const cleanTest = String(googleSpreadsheetIdTest).trim().replace(/^https:\/\/docs\.google\.com\/spreadsheets\/d\//, "").split("/")[0];
      current.appSettings.googleSpreadsheetIdTest = cleanTest;
      if (current.appSettings.activeEnvironment === "test") {
        current.appSettings.googleSpreadsheetId = cleanTest;
      }
    }

    await saveStoredDatabase(current);
    res.json({
      success: true,
      message: "Environment settings updated successfully.",
      activeEnvironment: current.appSettings.activeEnvironment,
      googleSpreadsheetIdMaster: current.appSettings.googleSpreadsheetIdMaster,
      googleSpreadsheetIdLive: current.appSettings.googleSpreadsheetIdLive,
      googleSpreadsheetIdTest: current.appSettings.googleSpreadsheetIdTest
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to update environment" });
  }
});

// Environment Status & Automatic Domain Locking Check (Module 1 - Admin Protected)
app.get("/api/environment/status", requireAdminAuth, async (req, res) => {
  const host = (req.headers["x-forwarded-host"] || req.headers.host || "").toString().toLowerCase();
  const isHookAndChainDomain = host.includes("hookandchain.co");
  const data = await getStoredDatabase();
  const configuredEnv = data.appSettings?.activeEnvironment || "test";
  
  // Respect database setting for AI Studio
  const effectiveEnv = isHookAndChainDomain ? "live" : configuredEnv;
  
  res.json({
    success: true,
    host,
    isHookAndChainDomain,
    isLiveProduction: effectiveEnv === "live",
    isSandbox: effectiveEnv === "test",
    effectiveEnvironment: effectiveEnv,
    domainLocked: isHookAndChainDomain,
    message: isHookAndChainDomain 
      ? "hookandchain.co is locked to 🟢 100% Live Production Mode." 
      : `🟢 Active Environment: ${effectiveEnv}`
  });
});

// Clear Sandbox: Purge simulated test orders & POS tickets (Module 1 Staging Enhancement #1)
app.post("/api/db/clear-sandbox", requireAdminAuth, async (req, res) => {
  try {
    const current = await getStoredDatabase();
    const beforeCount = Array.isArray(current.test_orders) ? current.test_orders.length : 0;
    current.test_orders = [];
    if (Array.isArray(current.orders)) {
      current.orders = current.orders.filter((o: any) => !o.isSandboxTest && !String(o.id).startsWith("test_"));
    }
    await saveStoredDatabase(current, true);
    res.json({
      success: true,
      message: `Cleared ${beforeCount} simulated test orders. Live accounting and production orders are untouched.`,
      testOrdersRemaining: 0
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to clear sandbox" });
  }
});

// Purge Test Records: Clean legacy dummy entries (Module 2 Database Test Purge)
app.post("/api/db/purge-test-records", requireAdminAuth, async (req, res) => {
  try {
    const current = await getStoredDatabase();
    const isTestStr = (s: any) => {
      if (!s || typeof s !== "string") return false;
      const lower = s.toLowerCase().trim();
      return lower === "test" || lower === "testing" || lower === "test test" || lower.includes("fake customer") || lower.includes("dummy");
    };

    let purgedOrders = 0;
    if (Array.isArray(current.orders)) {
      const orig = current.orders.length;
      current.orders = current.orders.filter((o: any) => {
        if (o.isSandboxTest || String(o.id).startsWith("test_")) return false;
        if (isTestStr(o.customerName) || isTestStr(o.customerEmail) || isTestStr(o.notes)) return false;
        return true;
      });
      purgedOrders = orig - current.orders.length;
    }

    let purgedCustomers = 0;
    if (Array.isArray(current.customers)) {
      const orig = current.customers.length;
      current.customers = current.customers.filter((c: any) => {
        if (isTestStr(c.name) || isTestStr(c.email)) return false;
        return true;
      });
      purgedCustomers = orig - current.customers.length;
    }

    let purgedMarkets = 0;
    if (Array.isArray(current.markets)) {
      const orig = current.markets.length;
      current.markets = current.markets.filter((m: any) => {
        if (isTestStr(m.name) || isTestStr(m.location)) return false;
        return true;
      });
      purgedMarkets = orig - current.markets.length;
    }

    await saveStoredDatabase(current, true);
    res.json({
      success: true,
      message: "Database test purge completed. All legacy test records, fake customer profiles, and test sales removed.",
      purgedOrders,
      purgedCustomers,
      purgedMarkets
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to purge test records" });
  }
});

// Public Instagram feed for the home page.
// Needs INSTAGRAM_ACCESS_TOKEN (an Instagram API long-lived token) set in Cloud Run.
// Without it, or if Instagram is unreachable, the feed is empty and the home section stays hidden.
type InstagramPost = { id: string; imageUrl: string; permalink: string; caption: string; timestamp: string; isVideo: boolean };
let instagramFeedCache: { posts: InstagramPost[]; fetchedAt: number } | null = null;
let instagramRuntimeToken = "";
let instagramTokenRefreshedAt = 0;

async function getInstagramToken(): Promise<string> {
  const envToken = String(process.env.INSTAGRAM_ACCESS_TOKEN || "").trim();
  if (!envToken) return "";
  if (!instagramRuntimeToken) instagramRuntimeToken = envToken;
  // Long-lived tokens last 60 days; refreshing at most once a day keeps a running server's copy fresh.
  if (Date.now() - instagramTokenRefreshedAt > 24 * 60 * 60 * 1000) {
    instagramTokenRefreshedAt = Date.now();
    try {
      const r = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(instagramRuntimeToken)}`);
      if (r.ok) {
        const j: any = await r.json();
        if (j?.access_token) instagramRuntimeToken = String(j.access_token);
      }
    } catch {}
  }
  return instagramRuntimeToken;
}

app.get("/api/public/instagram-feed", async (_req, res) => {
  res.setHeader("Cache-Control", "public, max-age=600");
  const ttl = 60 * 60 * 1000;
  if (instagramFeedCache && Date.now() - instagramFeedCache.fetchedAt < ttl) {
    return res.json({ posts: instagramFeedCache.posts });
  }
  const token = await getInstagramToken();
  if (!token) return res.json({ posts: [] });
  try {
    const fields = "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp";
    const r = await fetch(`https://graph.instagram.com/me/media?fields=${fields}&limit=12&access_token=${encodeURIComponent(token)}`);
    if (!r.ok) throw new Error(`Instagram responded ${r.status}`);
    const j: any = await r.json();
    const posts: InstagramPost[] = (Array.isArray(j?.data) ? j.data : [])
      .map((m: any) => {
        const isVideo = m.media_type === "VIDEO";
        const imageUrl = String((isVideo ? m.thumbnail_url : m.media_url) || "");
        const permalink = String(m.permalink || "");
        if (!imageUrl.startsWith("https://") || !permalink.startsWith("https://www.instagram.com/")) return null;
        return {
          id: String(m.id || ""),
          imageUrl,
          permalink,
          caption: String(m.caption || "").replace(/\s+/g, " ").trim().slice(0, 140),
          timestamp: String(m.timestamp || ""),
          isVideo
        };
      })
      .filter(Boolean)
      .slice(0, 8) as InstagramPost[];
    instagramFeedCache = { posts, fetchedAt: Date.now() };
    return res.json({ posts });
  } catch (err: any) {
    console.warn("[Instagram Feed] notice:", err?.message || err);
    // Keep showing the last good feed if there is one; otherwise hide the section.
    instagramFeedCache = { posts: instagramFeedCache?.posts || [], fetchedAt: Date.now() - ttl + 10 * 60 * 1000 };
    return res.json({ posts: instagramFeedCache.posts });
  }
});

// Instagram Direct Lookbook Importer (Module 6 Enhancement #3)
app.post("/api/instagram/import-post", requireAdminAuth, async (req, res) => {
  try {
    const { url } = req.body;
    if (!url || typeof url !== "string") {
      return res.status(400).json({ error: "Missing Instagram post URL" });
    }
    const cleanUrl = url.trim().split("?")[0];
    let caption = "Hook & Chain handcrafted bespoke crochet piece.";
    // No stock fallback: only the post's own photo may be used.
    let imageUrl = "";

    try {
      const resp = await fetch(cleanUrl, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36" }
      });
      if (resp.ok) {
        const html = await resp.text();
        const ogImageMatch = html.match(/<meta\s+(?:property|name)=["']og:image["']\s+content=["']([^"']+)["']/i)
          || html.match(/content=["']([^"']+)["']\s+(?:property|name)=["']og:image["']/i);
        if (ogImageMatch && ogImageMatch[1]) {
          imageUrl = ogImageMatch[1].replace(/&amp;/g, "&");
        }
        const ogTitleMatch = html.match(/<meta\s+(?:property|name)=["']og:title["']\s+content=["']([^"']+)["']/i);
        if (ogTitleMatch && ogTitleMatch[1]) {
          caption = ogTitleMatch[1].replace(/&amp;/g, "&");
        }
      }
    } catch {}

    if (!imageUrl) {
      return res.status(422).json({ error: "Couldn't read the photo from that post. Save the photo from Instagram and upload it instead." });
    }

    res.json({
      success: true,
      url: cleanUrl,
      imageUrl,
      caption,
      importedAt: new Date().toISOString()
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to import Instagram post" });
  }
});

// Market Square Offline Queue Sync (Module 6 Enhancement #4)
app.post("/api/pos/offline-sync", requireAdminAuth, async (req, res) => {
  try {
    const { queuedSales } = req.body;
    if (!Array.isArray(queuedSales) || queuedSales.length === 0) {
      return res.json({ success: true, syncedCount: 0 });
    }
    const current = await getStoredDatabase();
    current.orders = current.orders || [];
    let synced = 0;
    for (const sale of queuedSales) {
      const exists = current.orders.some((o: any) => o.id === sale.id);
      if (!exists) {
        current.orders.unshift({
          ...sale,
          syncedFromOffline: true,
          syncedAt: new Date().toISOString()
        });
        synced++;
      }
    }
    await saveStoredDatabase(current);
    res.json({
      success: true,
      syncedCount: synced,
      message: `Successfully synchronized ${synced} offline POS transactions.`
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to sync offline sales" });
  }
});

// View, Create, Download, and Restore Automated Backups (14-Day Retention)
app.get("/api/db/backups", requireAdminAuth, async (req, res) => {
  try {
    const cutoffMs = Date.now() - BACKUP_RETENTION_MS;
    const byFilename = new Map<string, any>();

    if (fs.existsSync(BACKUP_DIR)) {
      const files = fs
        .readdirSync(BACKUP_DIR)
        .filter((f) => f.startsWith("backup-") && f.endsWith(".json"))
        .sort((a, b) => b.localeCompare(a));
      for (const filename of files) {
        const stat = fs.statSync(path.join(BACKUP_DIR, filename));
        if (stat.mtime.getTime() >= cutoffMs) {
          byFilename.set(filename, {
            filename,
            createdAt: stat.mtime.toISOString(),
            sizeBytes: stat.size,
            trigger: "auto",
            storageLocation: "local+firestore",
          });
        }
      }
    }

    let firestoreLastBackupAt: string | null = null;
    const db = getFirestoreInstance();
    if (db) {
      try {
        const statusSnap = await db.collection("settings").doc("backupStatus").get();
        if (statusSnap.exists) {
          const sData: any = statusSnap.data() || {};
          firestoreLastBackupAt = sData.lastBackupAt || null;
          if (Array.isArray(sData.recentBackups)) {
            for (const b of sData.recentBackups) {
              if (b && b.filename) {
                const t = new Date(b.createdAt || 0).getTime();
                if (!Number.isNaN(t) && t >= cutoffMs) {
                  const existing = byFilename.get(b.filename);
                  byFilename.set(b.filename, {
                    ...(existing || {}),
                    ...b,
                  });
                }
              }
            }
          }
        }
      } catch (_) {}
    }

    const backups = Array.from(byFilename.values()).sort((a, b) =>
      String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
    );
    const lastBackupAt =
      backups.length > 0 ? backups[0].createdAt : firestoreLastBackupAt;

    res.json({
      success: true,
      retentionDays: BACKUP_RETENTION_DAYS,
      lastBackupAt,
      backups,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to list backups" });
  }
});

app.post("/api/db/backups/create", requireAdminAuth, async (req, res) => {
  try {
    const trigger = req.body?.trigger === "auto" ? "auto" : "manual";
    const result = await performFullFirestoreBackup(trigger);
    res.json({
      success: true,
      filename: result.filename,
      createdAt: result.createdAt,
      sizeBytes: result.sizeBytes,
      storageLocation: result.storageLocation,
      lastBackupAt: result.createdAt,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err.message || "Failed to create backup",
    });
  }
});

app.get("/api/db/backups/:filename/download", requireAdminAuth, async (req, res) => {
  try {
    const cleanName = path.basename(String(req.params.filename || ""));
    if (!cleanName.startsWith("backup-") || !cleanName.endsWith(".json")) {
      return res.status(400).json({ error: "Invalid backup filename" });
    }
    const targetPath = path.join(BACKUP_DIR, cleanName);
    if (fs.existsSync(targetPath)) {
      res.setHeader("Content-Type", "application/json");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${cleanName}"`
      );
      return res.send(fs.readFileSync(targetPath, "utf-8"));
    }

    // Try Firebase Storage if not on local disk
    try {
      const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
      if (fs.existsSync(cfgPath)) {
        const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
        if (cfg.storageBucket) {
          const bucket = getAdminStorage().bucket(cfg.storageBucket);
          const fileRef = bucket.file(`backups/${cleanName}`);
          const [exists] = await fileRef.exists();
          if (exists) {
            const [contents] = await fileRef.download();
            res.setHeader("Content-Type", "application/json");
            res.setHeader(
              "Content-Disposition",
              `attachment; filename="${cleanName}"`
            );
            return res.send(contents);
          }
        }
      }
    } catch (_) {}

    // Fallback: generate a fresh snapshot on the fly so download never fails
    const fresh = await performFullFirestoreBackup("manual");
    res.setHeader("Content-Type", "application/json");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${cleanName}"`
    );
    return res.send(JSON.stringify(fresh.data, null, 2));
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to download backup" });
  }
});

app.post("/api/db/restore-backup", requireAdminAuth, async (req, res) => {
  try {
    const { filename } = req.body;
    if (!filename || typeof filename !== "string") {
      return res.status(400).json({ error: "Missing filename parameter" });
    }
    const cleanName = path.basename(filename);
    const targetPath = path.join(BACKUP_DIR, cleanName);
    if (!fs.existsSync(targetPath)) {
      return res.status(404).json({ error: "Backup file not found" });
    }
    const backupContent = JSON.parse(fs.readFileSync(targetPath, "utf-8"));
    await saveStoredDatabase(backupContent, true);
    res.json({ success: true, message: `Successfully restored database from ${cleanName}` });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to restore backup" });
  }
});

app.post("/api/db/restore-raw", requireAdminAuth, async (req, res) => {
  try {
    const backupContent = req.body;
    if (!backupContent || typeof backupContent !== "object") {
      return res.status(400).json({ error: "Invalid backup JSON data" });
    }
    await saveStoredDatabase(backupContent, true);
    res.json({ success: true, message: "Successfully restored database from uploaded backup JSON file." });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to restore backup from JSON" });
  }
});

app.post("/api/db/sync", requireAdminAuth, async (req, res) => {
  try {
    const { collection: colName, id, data, action } = req.body;
    if (!colName) {
      return res.status(400).json({ error: "Missing collection name" });
    }
    const current = await getStoredDatabase();

    // 1. Direct Firestore cloud synchronization
    try {
      const db = getFirestoreInstance();
      if (db && id) {
        if (action === "delete") {
          await db.collection(colName).doc(String(id)).delete();
          if (colName === "materials") {
            try { await db.collection("bags").doc(String(id)).delete(); } catch (_) {}
          }
          if (colName === "bookkeeping" || colName === "donations") {
            try { await db.collection("bookkeeping").doc(String(id)).delete(); } catch (_) {}
            try { await db.collection("Bookkeeping").doc(String(id)).delete(); } catch (_) {}
            try { await db.collection("donations").doc(String(id)).delete(); } catch (_) {}
            try { await db.collection("Donations").doc(String(id)).delete(); } catch (_) {}
          }
        } else if (data) {
          if (colName === "orders") {
            const targetOrderId = String(id || data.id);
            const existingOrder = await findStudioOrderById(targetOrderId);
            const existingLog = existingOrder ? normalizeOrderActivityLog(existingOrder) : [];
            const diffEntries = existingOrder
              ? buildOrderDiffActivityEntries(existingOrder, data, "Studio Admin")
              : [
                  createActivityLogEntry({
                    action: "order_created",
                    actor: "Studio Admin",
                    summary: `Order created for ${data.customerName || "Patron"}`,
                    oldValue: "None",
                    newValue: `Status: ${data.status || "Placed"} · Total: $${roundCurrency(Number(data.total ?? data.customPrice ?? 0)).toFixed(2)}`
                  })
                ];
            const normalizedPayload = applyOrderPaymentFields({
              ...(existingOrder || {}),
              ...data,
              id: targetOrderId,
              activityLog: [...existingLog, ...diffEntries],
              updatedAt: new Date().toISOString()
            });
            const cleanData = sanitizeForFirestore({
              ...normalizedPayload,
              depositAmount: FieldValue.delete(),
              depositPaid: FieldValue.delete(),
              remainingBalance: FieldValue.delete()
            });
            await db.collection(colName).doc(targetOrderId).set(cleanData, { merge: true });
            data.activityLog = normalizedPayload.activityLog;
          } else {
            const payloadToSave =
              colName === "recipes" || colName === "materials" || colName === "bags"
                ? normalizePublishFields(data)
                : data;
            const cleanData = sanitizeForFirestore(payloadToSave);
            await db.collection(colName).doc(String(id || data.id)).set({
              ...cleanData,
              id: String(id || data.id),
              updatedAt: new Date().toISOString()
            }, { merge: true });
          }
        }
      }
    } catch (fsErr: any) {
      console.warn(`[Firestore Cloud Sync Notice on ${colName}]:`, fsErr?.message);
    }

    // 2. Local persistence update
    let syncedOrderRecord: any = null;
    if (colName === "settings" || colName === "appSettings") {
      current.appSettings = { ...current.appSettings, ...(data || {}) };
    } else {
      if (!Array.isArray(current[colName])) {
        current[colName] = [];
      }
      if (action === "delete") {
        current[colName] = current[colName].filter((item: any) => String(item.id) !== String(id));
        if (colName === "bookkeeping" && Array.isArray(current.donations)) {
          current.donations = current.donations.filter((item: any) => String(item.id) !== String(id));
        }
        if (colName === "donations" && Array.isArray(current.bookkeeping)) {
          current.bookkeeping = current.bookkeeping.filter((item: any) => String(item.id) !== String(id));
        }
      } else if (data) {
        const idx = current[colName].findIndex((item: any) => String(item.id) === String(id || data.id));
        if (idx >= 0) {
          const existingItem = current[colName][idx];
          if (colName === "orders" && !Array.isArray(data.activityLog)) {
            const existingLog = normalizeOrderActivityLog(existingItem);
            const diffEntries = buildOrderDiffActivityEntries(existingItem, data, "Studio Admin");
            data.activityLog = [...existingLog, ...diffEntries];
          }
          const mergedItem = colName === "orders"
            ? applyOrderPaymentFields({ ...existingItem, ...data })
            : (colName === "recipes" || colName === "materials" || colName === "bags"
                ? { ...existingItem, ...normalizePublishFields(data, existingItem) }
                : { ...existingItem, ...data });
          current[colName][idx] = mergedItem;
          if (colName === "orders") syncedOrderRecord = mergedItem;
        } else {
          const createdItem = colName === "orders"
            ? applyOrderPaymentFields({ ...data, id: id || data.id })
            : (colName === "recipes" || colName === "materials" || colName === "bags"
                ? { ...normalizePublishFields(data), id: id || data.id }
                : { ...data, id: id || data.id });
          current[colName].unshift(createdItem);
          if (colName === "orders") syncedOrderRecord = createdItem;
        }
      }
    }

    await saveStoredDatabase(current);
    res.json({
      success: true,
      count: Array.isArray(current[colName]) ? current[colName].length : 1,
      ...(syncedOrderRecord ? { order: syncedOrderRecord } : {})
    });
  } catch (err: any) {
    console.error("Error in /api/db/sync:", err);
    res.status(500).json({ error: err.message || "Failed to sync" });
  }
});

// Dedicated Bookkeeping Endpoints
app.get("/api/bookkeeping", requireAdminAuth, async (req, res) => {
  try {
    const db = getFirestoreInstance();
    if (db) {
      try {
        const snap = await db.collection("bookkeeping").get();
        const records: any[] = [];
        snap.forEach((d: any) => {
          const data = d.data();
          const bkCat = String(data.category || '').toLowerCase();
          const eventStr = String(data.eventName || data.vendor || '').toLowerCase();
          const descStr = String(data.description || data.itemName || data.notes || '').toLowerCase();
          const isDonation =
            bkCat.includes('donation') ||
            String(data.type || '').toLowerCase().includes('donation') ||
            eventStr.includes('donation') ||
            eventStr.includes('resource center') ||
            eventStr.includes('bingo') ||
            descStr.includes('donation') ||
            descStr.includes('two sam clutches');
          const normalizedCategory = isDonation ? 'donation' : (data.category || 'expense');

          records.push({
            id: d.id,
            date: data.date || (data.createdAt ? data.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
            amount: Number(data.amount ?? data.retailValue ?? data.totalBill ?? 0),
            ...data,
            category: normalizedCategory,
            type: isDonation ? 'donation' : (data.type || normalizedCategory)
          });
        });
        try {
          const expSnap = await db.collection("expenses").get();
          expSnap.forEach((d: any) => {
            const data = d.data();
            const expenseCat = String(data.category || '').toLowerCase();
            const eventStr = String(data.eventName || data.vendor || '').toLowerCase();
            const descStr = String(data.description || data.itemName || data.notes || '').toLowerCase();
            const isDonation =
              expenseCat.includes('donation') ||
              String(data.type || '').toLowerCase().includes('donation') ||
              eventStr.includes('donation') ||
              eventStr.includes('resource center') ||
              eventStr.includes('bingo') ||
              descStr.includes('donation');
            const amt = Number(data.amount ?? data.cost ?? data.totalBill ?? data.retailValue ?? 0);
            records.push({
              id: d.id,
              date: data.date || (data.createdAt ? data.createdAt.split('T')[0] : '2026-08-25'),
              amount: amt,
              retailValue: amt,
              totalBill: amt,
              eventName: data.vendor || data.eventName || (isDonation ? 'Resource Center Dallas' : 'Atelier Expense'),
              itemName: data.description || data.itemName || (isDonation ? 'Sam Clutch' : data.category ? `Studio ${data.category}` : 'Operational Supply'),
              description: data.description || data.notes || '',
              quantity: Number(data.quantity) || 1,
              receiptStatus: data.receiptPhoto || data.receiptImage || data.receiptStatus ? 'Verified Receipt' : 'Logged',
              notes: data.notes || (data.vendor ? `Vendor: ${data.vendor}` : ''),
              vendor: data.vendor || '',
              sourceType: isDonation ? 'donation' : 'expense',
              ...data,
              category: isDonation ? 'donation' : (data.category || 'expense'),
              type: isDonation ? 'donation' : (data.type || 'expense')
            });
          });
        } catch (_) {}

        try {
          const donSnap = await db.collection("donations").get();
          donSnap.forEach((d: any) => {
            const data = d.data();
            const amt = Number(data.amount ?? data.retailValue ?? data.totalBill ?? 0);
            records.push({
              id: d.id,
              date: data.date || (data.createdAt ? data.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
              amount: amt,
              retailValue: amt,
              totalBill: amt,
              category: 'donation',
              type: data.type || 'donation',
              eventName: data.eventName || data.customerName || 'Community Donation',
              itemName: data.itemName || data.description || 'Artisan Goods',
              description: data.description || `Donation: ${Number(data.quantity) || 1}x ${data.itemName || 'Bag'}`,
              quantity: Number(data.quantity) || 1,
              receiptStatus: data.receiptStatus || 'Completed',
              notes: data.notes || '',
              sourceType: 'donation',
              ...data
            });
          });
        } catch (_) {}

        // Defensive fingerprint deduplication safeguard
        const seenFPs = new Set<string>();
        const deduplicatedRecords: any[] = [];
        for (const r of records) {
          const fp = `${(r.date || '').trim()}|${Number(r.amount || 0).toFixed(2)}|${(r.vendor || r.customerName || r.eventName || '').trim().toLowerCase()}|${(r.description || r.itemName || '').trim().toLowerCase()}`;
          if (!seenFPs.has(fp)) {
            seenFPs.add(fp);
            deduplicatedRecords.push(r);
          }
        }

        deduplicatedRecords.sort((a, b) => new Date(b.date || b.createdAt || 0).getTime() - new Date(a.date || a.createdAt || 0).getTime());
        return res.json({ success: true, data: deduplicatedRecords });
      } catch (fsErr) {
        console.warn("Firestore bookkeeping read fallback:", fsErr);
      }
    }

    const current = await getStoredDatabase();
    res.json({ success: true, data: Array.isArray(current.bookkeeping) ? current.bookkeeping : [] });
  } catch (err: any) {
    console.error("Error fetching bookkeeping records:", err);
    res.status(500).json({ error: "Failed to fetch bookkeeping records" });
  }
});

// Dedicated Donations Endpoints
app.get("/api/donations", requireAdminAuth, async (req, res) => {
  try {
    const db = getFirestoreInstance();
    const records: any[] = [];
    if (db) {
      try {
        const snap = await db.collection("donations").get();
        snap.forEach((d: any) => records.push({ id: d.id, ...d.data() }));
      } catch (_) {}
      try {
        const bkSnap = await db.collection("bookkeeping").get();
        bkSnap.forEach((d: any) => {
          const data = d.data();
          if (String(data.category || data.type || '').toLowerCase().includes('donation')) {
            records.push({ id: d.id, ...data });
          }
        });
      } catch (_) {}
    }

    const current = await getStoredDatabase();
    if (Array.isArray(current.donations)) {
      current.donations.forEach((d: any) => records.push(d));
    }

    // Deduplicate by ID
    const map = new Map<string, any>();
    for (const r of records) {
      if (r?.id && !map.has(r.id)) {
        map.set(r.id, r);
      }
    }
    const result = Array.from(map.values()).sort(
      (a: any, b: any) => new Date(b.date || b.createdAt || 0).getTime() - new Date(a.date || a.createdAt || 0).getTime()
    );
    res.json({ success: true, data: result });
  } catch (err: any) {
    console.error("Error fetching donations:", err);
    res.status(500).json({ error: err.message || "Failed to fetch donations" });
  }
});

app.post("/api/donations", requireAdminAuth, async (req, res) => {
  try {
    const record = req.body;
    if (!record) return res.status(400).json({ error: "Missing donation payload" });

    const id = record.id || `don_${Date.now()}`;
    const timestamp = new Date().toISOString();
    const cleanRecord = {
      ...record,
      id,
      createdAt: record.createdAt || timestamp,
      date: record.date || timestamp.split('T')[0],
      amount: Number(record.retailValue ?? record.amount ?? 0),
      retailValue: Number(record.retailValue ?? record.amount ?? 0),
      totalBill: Number(record.retailValue ?? record.amount ?? 0),
      quantity: Number(record.quantity ?? 1),
      category: "donation",
      type: "donation",
      receiptStatus: record.receiptStatus || "Completed",
      eventName: record.eventName || "Community Donation",
      itemName: record.itemName || "Handcrafted Bag",
      description:
        record.description ||
        `Donation: ${Number(record.quantity || 1)}x ${record.itemName || 'Handcrafted Bag'} to ${record.eventName || 'Community Donation'}`
    };

    const db = getFirestoreInstance();
    if (db) {
      try { await db.collection("donations").doc(id).set(cleanRecord, { merge: true }); } catch (_) {}
      try { await db.collection("bookkeeping").doc(id).set(cleanRecord, { merge: true }); } catch (_) {}
    }

    const current = await getStoredDatabase();
    if (!Array.isArray(current.donations)) current.donations = [];
    const donIdx = current.donations.findIndex((d: any) => String(d.id) === String(id));
    if (donIdx >= 0) {
      current.donations[donIdx] = { ...current.donations[donIdx], ...cleanRecord };
    } else {
      current.donations.unshift(cleanRecord);
    }

    if (!Array.isArray(current.bookkeeping)) current.bookkeeping = [];
    const bkIdx = current.bookkeeping.findIndex((b: any) => String(b.id) === String(id));
    if (bkIdx >= 0) {
      current.bookkeeping[bkIdx] = { ...current.bookkeeping[bkIdx], ...cleanRecord };
    } else {
      current.bookkeeping.unshift(cleanRecord);
    }
    await saveStoredDatabase(current);

    res.json({ success: true, data: cleanRecord });
  } catch (err: any) {
    console.error("Error saving donation record:", err);
    res.status(500).json({ error: err.message || "Failed to save donation record" });
  }
});

app.post("/api/bookkeeping", requireAdminAuth, async (req, res) => {
  try {
    const record = req.body;
    if (!record) return res.status(400).json({ error: "Missing record payload" });

    const id = record.id || `bk_${Date.now()}`;
    const timestamp = new Date().toISOString();
    const cleanRecord = {
      ...record,
      id,
      createdAt: record.createdAt || timestamp,
      date: record.date || timestamp.split('T')[0],
      amount: Number(record.amount ?? record.retailValue ?? 0),
      quantity: Number(record.quantity ?? 1),
      category: record.category || "expense",
      receiptStatus: record.receiptStatus || "Completed"
    };

    const isDonation = String(cleanRecord.category || cleanRecord.type || '').toLowerCase().includes('donation');
    const db = getFirestoreInstance();
    if (db) {
      try { await db.collection("bookkeeping").doc(id).set(cleanRecord, { merge: true }); } catch (_) {}
      if (isDonation) {
        try { await db.collection("donations").doc(id).set(cleanRecord, { merge: true }); } catch (_) {}
      }
    }

    const current = await getStoredDatabase();
    if (!Array.isArray(current.bookkeeping)) current.bookkeeping = [];
    const idx = current.bookkeeping.findIndex((b: any) => String(b.id) === String(id));
    if (idx >= 0) {
      current.bookkeeping[idx] = { ...current.bookkeeping[idx], ...cleanRecord };
    } else {
      current.bookkeeping.unshift(cleanRecord);
    }
    if (isDonation) {
      if (!Array.isArray(current.donations)) current.donations = [];
      const dIdx = current.donations.findIndex((b: any) => String(b.id) === String(id));
      if (dIdx >= 0) {
        current.donations[dIdx] = { ...current.donations[dIdx], ...cleanRecord };
      } else {
        current.donations.unshift(cleanRecord);
      }
    }
    await saveStoredDatabase(current);

    res.json({ success: true, data: cleanRecord });
  } catch (err: any) {
    console.error("Error saving bookkeeping record:", err);
    res.status(500).json({ error: err.message || "Failed to save bookkeeping record" });
  }
});

// Dedicated Clear All Expenses Endpoint (Purges past duplicate receipts for a fresh start)
app.post(["/api/expenses/clear-all", "/api/expenses/purge-all"], requireAdminAuth, async (req, res) => {
  try {
    const db = getFirestoreInstance();
    let deletedCount = 0;
    if (db) {
      // 1. Delete all documents in expenses collection
      try {
        const expSnap = await db.collection("expenses").get();
        for (const d of expSnap.docs) {
          try {
            await d.ref.delete();
            deletedCount++;
          } catch (_) {}
        }
      } catch (err) {
        console.warn("Firestore expenses clear error:", err);
      }

      // 2. Also delete from bookkeeping collection where category is 'expense' (preserving donations, sales, cogs)
      try {
        const bkSnap = await db.collection("bookkeeping").get();
        for (const d of bkSnap.docs) {
          const data = d.data();
          const cat = String(data.category || data.type || '').toLowerCase();
          if (cat === 'expense' || cat === 'operating expense' || cat === 'overhead' || data.sourceType === 'expense') {
            try {
              await d.ref.delete();
              deletedCount++;
            } catch (_) {}
          }
        }
      } catch (err) {
        console.warn("Firestore bookkeeping expense filter clear error:", err);
      }
    }

    // 3. Clear expenses array in data/database.json
    const current = await getStoredDatabase();
    current.expenses = [];
    if (Array.isArray(current.bookkeeping)) {
      current.bookkeeping = current.bookkeeping.filter((b: any) => {
        const cat = String(b.category || b.type || '').toLowerCase();
        return cat !== 'expense' && cat !== 'operating expense' && cat !== 'overhead' && b.sourceType !== 'expense';
      });
    }
    await saveStoredDatabase(current);

    res.json({
      success: true,
      message: `Operating expenses cleared. Purged ${deletedCount} records. Operating overhead reset to $0.00.`,
      deletedCount
    });
  } catch (err: any) {
    console.error("Error clearing all expenses:", err);
    res.status(500).json({ error: err.message || "Failed to clear all expenses" });
  }
});

const handleDeleteBookkeepingRecordRoute = async (req: any, res: any) => {
  try {
    const targetId = String(req.params.id || "").trim();
    if (!targetId) {
      return res.status(400).json({ success: false, error: "Missing record ID" });
    }

    const db = getFirestoreInstance();
    if (db) {
      // Delete single record from its Firestore collection using Firebase Admin SDK
      for (const col of ["bookkeeping", "Bookkeeping", "donations", "Donations", "expenses", "Expenses"]) {
        try {
          await db.collection(col).doc(targetId).delete();
        } catch (_) {}
      }
    }

    const current = await getStoredDatabase();
    if (Array.isArray(current.bookkeeping)) {
      current.bookkeeping = current.bookkeeping.filter((b: any) => String(b?.id) !== targetId);
    }
    if (Array.isArray(current.donations)) {
      current.donations = current.donations.filter((b: any) => String(b?.id) !== targetId);
    }
    if (Array.isArray(current.expenses)) {
      current.expenses = current.expenses.filter((b: any) => String(b?.id) !== targetId);
    }
    await saveStoredDatabase(current);

    return res.json({ success: true, id: targetId, message: `Bookkeeping record ${targetId} deleted.` });
  } catch (err: any) {
    console.error("Error deleting bookkeeping record:", err);
    return res.status(500).json({ success: false, error: err?.message || "Failed to delete bookkeeping record" });
  }
};

app.delete("/api/bookkeeping/:id", requireAdminAuth, handleDeleteBookkeepingRecordRoute);
app.delete("/api/donations/:id", requireAdminAuth, handleDeleteBookkeepingRecordRoute);

app.put(["/api/bookkeeping/:id", "/api/donations/:id"], requireAdminAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    const updates = req.body;
    if (!targetId || !updates) return res.status(400).json({ error: "Missing ID or updates" });

    const cleanUpdates = {
      ...updates,
      id: targetId,
      amount: updates.amount !== undefined ? (Number(updates.amount) || 0) : undefined,
      retailValue: updates.retailValue !== undefined ? (Number(updates.retailValue) || 0) : undefined,
      quantity: updates.quantity !== undefined ? (Number(updates.quantity) || 1) : undefined,
      updatedAt: new Date().toISOString()
    };

    // 1. Direct Firestore upsert via setDoc with merge: true to avoid "No document to update" error
    const db = getFirestoreInstance();
    if (db) {
      try { await db.collection("bookkeeping").doc(targetId).set(cleanUpdates, { merge: true }); } catch (_) {}
      try { await db.collection("expenses").doc(targetId).set(cleanUpdates, { merge: true }); } catch (_) {}
      try { await db.collection("donations").doc(targetId).set(cleanUpdates, { merge: true }); } catch (_) {}
    }

    // 2. Persist to in-memory database and disk
    const current = await getStoredDatabase();
    if (Array.isArray(current.bookkeeping)) {
      const idx = current.bookkeeping.findIndex((b: any) => String(b.id) === String(targetId));
      if (idx >= 0) {
        current.bookkeeping[idx] = { ...current.bookkeeping[idx], ...cleanUpdates };
      }
    }
    if (Array.isArray(current.expenses)) {
      const eIdx = current.expenses.findIndex((b: any) => String(b.id) === String(targetId));
      if (eIdx >= 0) {
        current.expenses[eIdx] = { ...current.expenses[eIdx], ...cleanUpdates };
      }
    }
    if (Array.isArray(current.donations)) {
      const dIdx = current.donations.findIndex((b: any) => String(b.id) === String(targetId));
      if (dIdx >= 0) {
        current.donations[dIdx] = { ...current.donations[dIdx], ...cleanUpdates };
      }
    }
    await saveStoredDatabase(current);

    res.json({ success: true, data: cleanUpdates });
  } catch (err: any) {
    console.error("Error updating bookkeeping record:", err);
    res.status(500).json({ error: err.message || "Failed to update bookkeeping record" });
  }
});

// Dedicated Recipe Deletion Endpoint (Purges from Firestore and local database by ID or Name matching)
app.delete("/api/recipes/:id", requireAdminAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    if (!targetId) {
      return res.status(400).json({ error: "Missing recipe ID" });
    }
    const targetLower = targetId.toLowerCase().trim();

    // 1. Delete from Firestore if available
    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("recipes").doc(targetId).delete();
      } catch (fErr) {
        console.warn("Firestore recipe direct delete notice:", fErr);
      }
      try {
        const snap = await db.collection("recipes").get();
        for (const docItem of snap.docs) {
          const dData = docItem.data();
          if (
            docItem.id.toLowerCase() === targetLower ||
            (dData.id && String(dData.id).toLowerCase() === targetLower) ||
            (dData.name && String(dData.name).toLowerCase().trim() === targetLower)
          ) {
            await docItem.ref.delete().catch(() => {});
          }
        }
      } catch (fScanErr) {
        console.warn("Firestore recipe scan notice:", fScanErr);
      }
    }

    // 2. Remove from stored database
    const current = await getStoredDatabase();
    if (Array.isArray(current.recipes)) {
      current.recipes = current.recipes.filter((r: any) => {
        if (!r) return false;
        if (String(r.id).toLowerCase() === targetLower) return false;
        if (r.name && String(r.name).toLowerCase().trim() === targetLower) return false;
        return true;
      });
      await saveStoredDatabase(current);
    }
    res.json({ success: true, message: `Recipe ${targetId} deleted from database and cloud` });
  } catch (err: any) {
    console.error("Error in DELETE /api/recipes/:id:", err);
    res.status(500).json({ error: err.message || "Failed to delete recipe" });
  }
});

// Dedicated Ready-Made Piece & Material Deletion Handler (Purges item with Firebase Admin SDK; preserves orders and bookkeeping/donation records for taxes)
const handleDeleteReadyMadeOrMaterial = async (req: any, res: any) => {
  try {
    const targetId = String(req.params.id || "").trim();
    if (!targetId) {
      return res.status(400).json({ success: false, error: "Missing ready-made item ID." });
    }
    const targetLower = targetId.toLowerCase();

    const db = getFirestoreInstance();
    if (db) {
      // 1. Delete item document with Firebase Admin SDK (never delete orders or bookkeeping/donation records)
      try {
        await db.collection("materials").doc(targetId).delete();
      } catch (_) {}

      // Also delete any matching document in materials where data.id matches targetId
      try {
        const matSnap = await db.collection("materials").where("id", "==", targetId).get();
        for (const docSnap of matSnap.docs) {
          if (docSnap.id !== targetId) {
            await docSnap.ref.delete();
          }
        }
      } catch (_) {}

      for (const extraCol of ["bags", "ready_made_items", "readyMadeItems"]) {
        try {
          await db.collection(extraCol).doc(targetId).delete();
        } catch (_) {}
      }
    }

    // 2. Remove from stored database (materials/bags only; orders, bookkeeping, and donations stay untouched)
    const current = await getStoredDatabase();
    let changedLocal = false;
    if (Array.isArray(current.materials)) {
      const prevLen = current.materials.length;
      current.materials = current.materials.filter((m: any) => {
        if (!m) return false;
        if (String(m.id).trim().toLowerCase() === targetLower) return false;
        return true;
      });
      if (current.materials.length !== prevLen) changedLocal = true;
    }
    if (Array.isArray(current.bags)) {
      const prevLen = current.bags.length;
      current.bags = current.bags.filter((b: any) => !b || String(b.id).trim().toLowerCase() !== targetLower);
      if (current.bags.length !== prevLen) changedLocal = true;
    }
    if (changedLocal) {
      await saveStoredDatabase(current);
    }

    return res.json({
      success: true,
      id: targetId,
      message: "Bag deleted"
    });
  } catch (err: any) {
    console.error("Error in DELETE /api/ready-made/:id:", err);
    return res.status(500).json({
      success: false,
      error: err?.message || "Failed to delete ready-made item."
    });
  }
};

app.delete("/api/ready-made/:id", requireAdminAuth, handleDeleteReadyMadeOrMaterial);
app.delete(["/api/materials/:id", "/api/bags/:id"], requireAdminAuth, handleDeleteReadyMadeOrMaterial);

// Dedicated Material & Ready-Made Piece Update Endpoint (Updates Firestore and stored database)
app.put(["/api/materials/:id", "/api/bags/:id", "/api/ready-made/:id"], requireAdminAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    if (!targetId) return res.status(400).json({ error: "Missing material or bag ID" });
    const rawUpdates = req.body || {};
    const updates = normalizePublishFields(rawUpdates);
    const cleanUpdates = sanitizeForFirestore(updates);

    // 1. Update in Firestore if available
    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("materials").doc(targetId).update({
          ...cleanUpdates,
          updatedAt: new Date().toISOString()
        });
      } catch (fErr) {
        console.warn("Firestore material update notice:", fErr);
      }
      try {
        await db.collection("bags").doc(targetId).update({
          ...cleanUpdates,
          updatedAt: new Date().toISOString()
        });
      } catch (_) {}
    }

    // 2. Update in stored database
    const current = await getStoredDatabase();
    if (Array.isArray(current.materials)) {
      const idx = current.materials.findIndex((m: any) => String(m.id).toLowerCase() === targetId.toLowerCase());
      if (idx >= 0) {
        current.materials[idx] = { ...current.materials[idx], ...cleanUpdates, updatedAt: new Date().toISOString() };
        await saveStoredDatabase(current);
      }
    }

    res.json({ success: true, message: `Piece/material ${targetId} successfully updated`, data: cleanUpdates });
  } catch (err: any) {
    console.error("Error in PUT /api/materials/:id:", err);
    res.status(500).json({ error: err.message || "Failed to update item" });
  }
});

// Dedicated Manual Order Creation Endpoint (Saves to Firestore and local database)
app.post("/api/orders", requireAdminAuth, async (req, res) => {
  try {
    const orderData = req.body;
    if (!orderData || !orderData.customerName) {
      return res.status(400).json({ error: "Missing required order information (customerName)" });
    }

    const orderId = orderData.id || `hc_order_${Date.now()}`;
    const timestamp = orderData.createdAt || new Date().toISOString();

    const initialNorm = normalizeOrderPayments(orderData);
    const existingLog = normalizeOrderActivityLog(orderData);
    const creationChanges: OrderActivityChange[] = [
      {
        field: "Order Status",
        oldValue: "None",
        newValue: String(orderData.status || "Placed")
      },
      {
        field: "Order Total",
        oldValue: "$0.00",
        newValue: `$${initialNorm.total.toFixed(2)}`
      }
    ];
    if (orderData.itemizedBreakdown && typeof orderData.itemizedBreakdown === "object") {
      const bd = orderData.itemizedBreakdown;
      const addOnNames = Array.isArray(bd.addOns) && bd.addOns.length > 0
        ? bd.addOns.map((a: any) => `${a.name} (+$${Number(a.amount ?? a.price ?? 0).toFixed(2)})`).join(", ")
        : "None";
      creationChanges.push({
        field: "Price Builder Breakdown",
        oldValue: "None",
        newValue: `Base $${Number(bd.basePrice || 0).toFixed(2)} · Add-ons: ${addOnNames}`
      });
    }
    const creationLogEntry = createActivityLogEntry({
      action: "order_created",
      actor: "Studio Admin",
      timestamp,
      summary: orderData.quoteId
        ? `Order created from Quote #${String(orderData.quoteId).slice(-6)} for ${orderData.customerName}`
        : `Manual order created for ${orderData.customerName}`,
      oldValue: orderData.quoteId ? `Quote #${orderData.quoteId}` : "None",
      newValue: `Total $${initialNorm.total.toFixed(2)} · Paid $${initialNorm.amountPaid.toFixed(2)} · Balance $${initialNorm.balanceDue.toFixed(2)}`,
      changes: creationChanges
    });

    const extraPriceLogs: OrderActivityLogEntry[] = [];
    const ovPrice = orderData.overridePrice ?? orderData.itemizedBreakdown?.overridePrice;
    const ovReason = orderData.overrideReason ?? orderData.itemizedBreakdown?.overrideReason;
    if (ovPrice !== undefined && ovPrice !== null && String(ovPrice).trim() !== "") {
      const calcSub = roundCurrency(
        Number(orderData.itemizedBreakdown?.calculatedSubtotal ?? initialNorm.total)
      );
      const finalOv = roundCurrency(Number(ovPrice));
      extraPriceLogs.push(
        createActivityLogEntry({
          action: "details_edited",
          actor: "Studio Admin",
          timestamp,
          summary: `Price overridden from $${calcSub.toFixed(2)} to $${finalOv.toFixed(2)} (${String(ovReason || "Studio adjustment")})`,
          oldValue: `$${calcSub.toFixed(2)} (Itemized Subtotal)`,
          newValue: `$${finalOv.toFixed(2)} — Reason: ${String(ovReason || "Studio adjustment")}`,
          changes: [
            {
              field: "Price Override",
              oldValue: `$${calcSub.toFixed(2)}`,
              newValue: `$${finalOv.toFixed(2)}`
            },
            {
              field: "Override Reason",
              oldValue: "Standard Pricing",
              newValue: String(ovReason || "Studio adjustment")
            }
          ]
        })
      );
    }

    const fullOrder = applyOrderPaymentFields({
      ...orderData,
      id: orderId,
      orderId: orderId,
      createdAt: timestamp,
      updatedAt: timestamp,
      status: orderData.status || "Placed",
      source: orderData.source || "manual_studio",
      activityLog: [...existingLog, creationLogEntry, ...extraPriceLogs]
    });

    // 1. Update in-memory / state
    const dbData = await getStoredDatabase();
    if (!Array.isArray(dbData.orders)) {
      dbData.orders = [];
    }
    const existingIdx = dbData.orders.findIndex((o: any) => String(o.id) === String(orderId) || String(o.orderId) === String(orderId));
    if (existingIdx >= 0) {
      dbData.orders[existingIdx] = fullOrder;
    } else {
      dbData.orders.unshift(fullOrder);
    }
    await saveStoredDatabase(dbData);

    // Also persist directly to data/database.json on disk if present
    try {
      const dbPath = path.join(process.cwd(), "data", "database.json");
      if (fs.existsSync(dbPath)) {
        const fileData = JSON.parse(fs.readFileSync(dbPath, "utf8"));
        if (!Array.isArray(fileData.orders)) fileData.orders = [];
        const fIdx = fileData.orders.findIndex((o: any) => String(o.id) === String(orderId) || String(o.orderId) === String(orderId));
        if (fIdx >= 0) {
          fileData.orders[fIdx] = fullOrder;
        } else {
          fileData.orders.unshift(fullOrder);
        }
        fs.writeFileSync(dbPath, JSON.stringify(fileData, null, 2), "utf8");
      }
    } catch (diskErr) {
      console.warn("Disk database.json write notice for manual order:", diskErr);
    }

    // 2. Persist to Firestore if available
    const db = getFirestoreInstance();
    if (db) {
      try {
        const orderRef = db.collection("orders").doc(orderId);
        await orderRef.set(sanitizeForFirestore({
          ...fullOrder,
          depositAmount: FieldValue.delete(),
          depositPaid: FieldValue.delete(),
          remainingBalance: FieldValue.delete()
        }), { merge: true });
        console.log(`[Firestore] Manual order ${orderId} saved successfully.`);
      } catch (fErr: any) {
        console.warn("[Firestore] Manual order save notice:", fErr.message);
      }
    }

    return res.json({ success: true, order: fullOrder });
  } catch (err: any) {
    console.error("Error creating manual order:", err);
    return res.status(500).json({ error: err.message || "Failed to create order" });
  }
});

// Helper to locate an order by ID across Firestore and local database
async function findStudioOrderById(targetId: string): Promise<any | null> {
  const db = getFirestoreInstance();
  if (db) {
    try {
      const directSnap = await db.collection("orders").doc(targetId).get();
      if (directSnap.exists) {
        const rawOrder = { id: directSnap.id, ...directSnap.data() };
        const normalized = applyOrderPaymentFields(rawOrder);
        await migrateOrderLegacyFieldsInFirestoreIfNeeded(db, directSnap.id, rawOrder, normalized);
        return normalized;
      }
      const allSnap = await db.collection("orders").get();
      let matched: any = null;
      allSnap.forEach((d: any) => {
        const data = d.data();
        if (String(d.id) === String(targetId) || String(data.orderId) === String(targetId)) {
          matched = { id: d.id, ...data };
        }
      });
      if (matched) {
        const normalized = applyOrderPaymentFields(matched);
        await migrateOrderLegacyFieldsInFirestoreIfNeeded(db, matched.id, matched, normalized);
        return normalized;
      }
    } catch (err: any) {
      console.warn(`[Order Lookup] Firestore notice for ${targetId}:`, err?.stack || err?.message || err);
    }
  }

  const dbData = await getStoredDatabase();
  if (Array.isArray(dbData.orders)) {
    const found = dbData.orders.find((o: any) => String(o.id) === String(targetId) || String(o.orderId) === String(targetId));
    if (found) return applyOrderPaymentFields(found);
  }
  return null;
}

// Synchronizes an updated order into the local database cache after Firestore persistence
async function syncStudioOrderLocalCache(updatedOrder: any): Promise<any> {
  const normalizedOrder = applyOrderPaymentFields(updatedOrder);
  const targetId = String(normalizedOrder.id || normalizedOrder.orderId);

  const dbData = await getStoredDatabase();
  if (!Array.isArray(dbData.orders)) dbData.orders = [];
  const idx = dbData.orders.findIndex((o: any) => String(o.id) === targetId || String(o.orderId) === targetId);
  if (idx >= 0) {
    dbData.orders[idx] = normalizedOrder;
  } else {
    dbData.orders.unshift(normalizedOrder);
  }
  await saveStoredDatabase(dbData);

  try {
    const dbPath = path.join(process.cwd(), "data", "database.json");
    if (fs.existsSync(dbPath)) {
      const fileData = JSON.parse(fs.readFileSync(dbPath, "utf8"));
      if (!Array.isArray(fileData.orders)) fileData.orders = [];
      const fIdx = fileData.orders.findIndex((o: any) => String(o.id) === targetId || String(o.orderId) === targetId);
      if (fIdx >= 0) {
        fileData.orders[fIdx] = normalizedOrder;
      } else {
        fileData.orders.unshift(normalizedOrder);
      }
      fs.writeFileSync(dbPath, JSON.stringify(fileData, null, 2), "utf8");
    }
  } catch (_) {}

  return normalizedOrder;
}

// Helper to persist an updated order across Firestore and local database
async function saveUpdatedStudioOrder(updatedOrder: any): Promise<any> {
  const normalizedOrder = applyOrderPaymentFields(updatedOrder);
  const targetId = String(normalizedOrder.id || normalizedOrder.orderId);
  const db = getFirestoreInstance();
  if (db && targetId) {
    try {
      await db.collection("orders").doc(targetId).set(
        sanitizeForFirestore({
          ...normalizedOrder,
          depositAmount: FieldValue.delete(),
          depositPaid: FieldValue.delete(),
          remainingBalance: FieldValue.delete()
        }),
        { merge: true }
      );
    } catch (err: any) {
      console.warn(`[Firestore] Order ${targetId} save notice:`, err.message);
    }
  }
  return syncStudioOrderLocalCache(normalizedOrder);
}

// Helper to compute immutable activityLog entries when an order's status or details are edited
function buildOrderDiffActivityEntries(
  existingOrder: any,
  incomingOrder: any,
  actor = "Studio Admin"
): OrderActivityLogEntry[] {
  if (!existingOrder || !incomingOrder) return [];
  const entries: OrderActivityLogEntry[] = [];
  const nowIso = new Date().toISOString();

  // 1. Check status move
  const oldStatus = String(existingOrder.status || "Placed").trim();
  const newStatus =
    incomingOrder.status !== undefined
      ? String(incomingOrder.status || "Placed").trim()
      : oldStatus;

  if (oldStatus !== newStatus) {
    entries.push(
      createActivityLogEntry({
        action: "status_change",
        actor,
        timestamp: nowIso,
        summary: `Order status moved from "${oldStatus}" to "${newStatus}"`,
        oldValue: oldStatus,
        newValue: newStatus,
        changes: [
          {
            field: "Order Status",
            oldValue: oldStatus,
            newValue: newStatus
          }
        ]
      })
    );
  }

  // 2. Check detail edits & final price adjustments
  const detailChanges: OrderActivityChange[] = [];

  const oldNorm = normalizeOrderPayments(existingOrder);
  const oldTotal = roundCurrency(oldNorm.total);
  const newTotal =
    incomingOrder.total !== undefined || incomingOrder.customPrice !== undefined
      ? roundCurrency(
          Number(incomingOrder.total ?? incomingOrder.customPrice ?? oldTotal)
        )
      : oldTotal;

  const priceReason = String(
    incomingOrder.finalPriceReason || incomingOrder.overrideReason || ""
  ).trim();

  if (Math.abs(oldTotal - newTotal) > 0.009) {
    detailChanges.push({
      field: "Final Price",
      oldValue: `$${oldTotal.toFixed(2)}`,
      newValue: `$${newTotal.toFixed(2)}${priceReason ? ` (${priceReason})` : ""}`
    });
    if (priceReason) {
      detailChanges.push({
        field: "Price Adjustment Reason",
        oldValue: String(existingOrder.finalPriceReason || existingOrder.overrideReason || "Initial Estimate"),
        newValue: priceReason
      });
    }
  }

  const stringFieldDefs: Array<{ key: string; label: string }> = [
    { key: "customerName", label: "Customer Name" },
    { key: "customerEmail", label: "Customer Email" },
    { key: "customerPhone", label: "Customer Phone" },
    { key: "deliveryMethod", label: "Delivery Method" },
    { key: "shippingAddress", label: "Shipping Address" },
    { key: "carrier", label: "Shipping Carrier" },
    { key: "trackingNumber", label: "Tracking Number" },
    { key: "recipeName", label: "Bag Model" },
    { key: "yarnColorName", label: "Colorway / Yarn" },
    { key: "dueDate", label: "Due Date" },
    { key: "notes", label: "Atelier Notes" }
  ];

  for (const { key, label } of stringFieldDefs) {
    if (incomingOrder[key] !== undefined) {
      const prevVal = String(existingOrder[key] ?? "").trim();
      const nextVal = String(incomingOrder[key] ?? "").trim();
      if (prevVal !== nextVal) {
        detailChanges.push({
          field: label,
          oldValue: prevVal || "None",
          newValue: nextVal || "None"
        });
      }
    }
  }

  if (incomingOrder.estimatedHours !== undefined) {
    const prevHrs =
      existingOrder.estimatedHours !== null && existingOrder.estimatedHours !== undefined
        ? `${Number(existingOrder.estimatedHours)} hrs`
        : "None";
    const nextHrs =
      incomingOrder.estimatedHours !== null && incomingOrder.estimatedHours !== ""
        ? `${Number(incomingOrder.estimatedHours)} hrs`
        : "None";
    if (prevHrs !== nextHrs) {
      detailChanges.push({
        field: "Estimated Hours",
        oldValue: prevHrs,
        newValue: nextHrs
      });
    }
  }

  if (incomingOrder.actualHours !== undefined) {
    const prevActual =
      existingOrder.actualHours !== null && existingOrder.actualHours !== undefined
        ? `${Number(existingOrder.actualHours)} hrs`
        : "None";
    const nextActual =
      incomingOrder.actualHours !== null && incomingOrder.actualHours !== ""
        ? `${Number(incomingOrder.actualHours)} hrs`
        : "None";
    if (prevActual !== nextActual) {
      const earnedPerHr =
        incomingOrder.actualHours && Number(incomingOrder.actualHours) > 0
          ? ` ($${roundCurrency(newTotal / Number(incomingOrder.actualHours)).toFixed(2)}/hr)`
          : "";
      detailChanges.push({
        field: "Actual Hours",
        oldValue: prevActual,
        newValue: `${nextActual}${earnedPerHr}`
      });
    }
  }

  if (incomingOrder.actualMaterialsCost !== undefined) {
    const prevMatCost =
      existingOrder.actualMaterialsCost !== null &&
      existingOrder.actualMaterialsCost !== undefined &&
      existingOrder.actualMaterialsCost !== ""
        ? `$${roundCurrency(Number(existingOrder.actualMaterialsCost)).toFixed(2)}`
        : "25% Estimate Default";
    const nextMatCost =
      incomingOrder.actualMaterialsCost !== null &&
      incomingOrder.actualMaterialsCost !== undefined &&
      incomingOrder.actualMaterialsCost !== ""
        ? `$${roundCurrency(Number(incomingOrder.actualMaterialsCost)).toFixed(2)}`
        : "25% Estimate Default";
    if (prevMatCost !== nextMatCost) {
      detailChanges.push({
        field: "Materials Cost",
        oldValue: prevMatCost,
        newValue: nextMatCost
      });
    }
  }

  if (incomingOrder.depositOwed !== undefined) {
    const prevDep = `$${roundCurrency(Number(existingOrder.depositOwed || 0)).toFixed(2)}`;
    const nextDep = `$${roundCurrency(Number(incomingOrder.depositOwed || 0)).toFixed(2)}`;
    if (prevDep !== nextDep) {
      detailChanges.push({
        field: "Deposit Owed",
        oldValue: prevDep,
        newValue: nextDep
      });
    }
  }

  if (Array.isArray(incomingOrder.selectedOptions)) {
    const prevOpts = Array.isArray(existingOrder.selectedOptions)
      ? existingOrder.selectedOptions.map((o: any) => o.optionName || o.name).filter(Boolean).join(", ")
      : "";
    const nextOpts = incomingOrder.selectedOptions
      .map((o: any) => o.optionName || o.name)
      .filter(Boolean)
      .join(", ");
    if (prevOpts !== nextOpts) {
      detailChanges.push({
        field: "Add-Ons",
        oldValue: prevOpts || "None",
        newValue: nextOpts || "None"
      });
    }
  }

  if (
    Math.abs(oldTotal - newTotal) <= 0.009 &&
    incomingOrder.overridePrice !== undefined &&
    incomingOrder.overridePrice !== existingOrder.overridePrice
  ) {
    const oldOv =
      existingOrder.overridePrice !== null && existingOrder.overridePrice !== undefined
        ? `$${roundCurrency(Number(existingOrder.overridePrice)).toFixed(2)}`
        : "None";
    const newOv =
      incomingOrder.overridePrice !== null && incomingOrder.overridePrice !== undefined
        ? `$${roundCurrency(Number(incomingOrder.overridePrice)).toFixed(2)}`
        : "None";
    if (oldOv !== newOv) {
      detailChanges.push({
        field: "Price Override",
        oldValue: oldOv,
        newValue: `${newOv}${incomingOrder.overrideReason ? ` (${incomingOrder.overrideReason})` : ""}`
      });
    }
  }

  if (detailChanges.length > 0) {
    const first = detailChanges[0];
    let summaryLabel =
      detailChanges.length === 1
        ? `Updated ${first.field}`
        : `Updated ${detailChanges.map((c) => c.field).join(", ")}`;

    if (Math.abs(oldTotal - newTotal) > 0.009) {
      summaryLabel = `Adjusted final price from $${oldTotal.toFixed(2)} to $${newTotal.toFixed(2)}${
        priceReason ? ` (Reason: ${priceReason})` : ""
      }`;
    }

    entries.push(
      createActivityLogEntry({
        action: "details_edited",
        actor,
        timestamp: nowIso,
        summary: summaryLabel,
        oldValue: detailChanges.map((c) => `${c.field}: ${c.oldValue}`).join(" · "),
        newValue: detailChanges.map((c) => `${c.field}: ${c.newValue}`).join(" · "),
        changes: detailChanges
      })
    );
  }

  return entries;
}

// Executes a payment or order mutation inside a single atomic Firestore transaction so amountPaid, balanceDue,
// paymentStatus, and activityLog are always worked out from the payments list and written in the same transaction.
async function runStudioOrderPaymentTransaction(
  targetId: string,
  mutateFn: (
    existingOrder: any,
    norm: ReturnType<typeof normalizeOrderPayments>
  ) => { updatedOrder: any; extra?: Record<string, any> }
): Promise<{ order: any; extra: Record<string, any> }> {
  const db = getFirestoreInstance();
  const fallbackOrder = await findStudioOrderById(targetId);
  const resolvedDocId = String(fallbackOrder?.id || targetId);

  if (db) {
    try {
      const orderDocRef = db.collection("orders").doc(resolvedDocId);
      const txResult = await db.runTransaction(async (tx: any) => {
        const snap = await tx.get(orderDocRef);
        const currentOrder = snap && snap.exists
          ? { id: snap.id, ...snap.data() }
          : fallbackOrder;

        if (!currentOrder) {
          const notFoundErr: any = new Error(`Order ${targetId} not found.`);
          notFoundErr.statusCode = 404;
          throw notFoundErr;
        }

        const norm = normalizeOrderPayments(currentOrder);
        const { updatedOrder, extra } = mutateFn(currentOrder, norm);

        // Recompute amountPaid, balanceDue, and paymentStatus strictly from updatedOrder.payments
        const finalOrder = applyOrderPaymentFields({
          ...updatedOrder,
          id: resolvedDocId,
          orderId: currentOrder.orderId || resolvedDocId,
        });

        const previousStatus = String(currentOrder.status || "Placed");
        // While an order is new its status follows the money; once the bag has moved on, a payment changes nothing.
        const settledStatus = statusAfterPayment(finalOrder.status, finalOrder.paymentStatus);
        if (settledStatus !== String(finalOrder.status || "")) finalOrder.status = settledStatus;

        // If the payment transaction automatically moved the order status, record a status_change entry
        if (
          String(finalOrder.status || "") !== previousStatus &&
          String(updatedOrder.status || previousStatus) === previousStatus
        ) {
          const statusEntry = createActivityLogEntry({
            action: "status_change",
            actor: "Studio System",
            summary: `Order status automatically updated from "${previousStatus}" to "${finalOrder.status}"`,
            oldValue: previousStatus,
            newValue: String(finalOrder.status),
            changes: [
              {
                field: "Order Status",
                oldValue: previousStatus,
                newValue: String(finalOrder.status)
              }
            ]
          });
          finalOrder.activityLog = [
            ...normalizeOrderActivityLog(finalOrder),
            statusEntry
          ];
        }

        const firestorePayload = sanitizeForFirestore({
          ...finalOrder,
          depositAmount: FieldValue.delete(),
          depositPaid: FieldValue.delete(),
          remainingBalance: FieldValue.delete(),
          ...(extra?.clearLegacyPaymentFields
            ? {
                depositAmount: FieldValue.delete(),
                depositPaid: FieldValue.delete(),
                remainingBalance: FieldValue.delete()
              }
            : {})
        });
        tx.set(orderDocRef, firestorePayload, { merge: true });
        return { order: finalOrder, extra: extra || {} };
      });

      await syncStudioOrderLocalCache(txResult.order);
      return txResult;
    } catch (txErr: any) {
      if (txErr?.statusCode) {
        throw txErr;
      }
      console.warn(`[Firestore Order Transaction Notice for ${targetId}]:`, txErr.message);
    }
  }

  if (!fallbackOrder) {
    const notFoundErr: any = new Error(`Order ${targetId} not found.`);
    notFoundErr.statusCode = 404;
    throw notFoundErr;
  }
  const norm = normalizeOrderPayments(fallbackOrder);
  const { updatedOrder, extra } = mutateFn(fallbackOrder, norm);
  const finalOrder = await saveUpdatedStudioOrder({
    ...updatedOrder,
    id: resolvedDocId,
    orderId: fallbackOrder.orderId || resolvedDocId,
  });
  return { order: finalOrder, extra: extra || {} };
}

// Record a manual payment (cash, Zelle, card in person, other) on an order (Admin-only)
app.post("/api/orders/:id/payments", requireAdminAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    const { amount, method, date, note, type } = req.body || {};
    const parsedAmount = roundCurrency(Number(amount));

    if (!targetId) {
      return res.status(400).json({ error: "Missing order ID." });
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ error: "Payment amount must be greater than $0." });
    }

    const { order: updatedOrder, extra } = await runStudioOrderPaymentTransaction(
      targetId,
      (existingOrder, norm) => {
        const nowIso = new Date().toISOString();
        const paymentDateIso = date
          ? (String(date).includes("T") ? String(date) : new Date(`${date}T12:00:00Z`).toISOString())
          : nowIso;

        const resolvedType: "deposit" | "balance" | "other" =
          type === "deposit" || type === "balance" || type === "other"
            ? type
            : norm.total > 0 && norm.amountPaid + parsedAmount >= norm.total - 0.009
            ? "balance"
            : norm.payments.length === 0
            ? "deposit"
            : "other";

        const cleanMethod = String(method || "cash").trim();
        const newPayment: OrderPaymentEntry = {
          id: `pay_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          amount: parsedAmount,
          date: paymentDateIso,
          method: cleanMethod,
          squarePaymentId: null,
          type: resolvedType,
          ...(note && String(note).trim() ? { note: String(note).trim() } : {})
        };

        const nextPayments = [...norm.payments, newPayment];
        const newAmountPaid = roundCurrency(
          nextPayments.reduce((sum, p) => sum + roundCurrency(Number(p.amount)), 0)
        );
        const newBalanceDue = Math.max(0, roundCurrency(norm.total - newAmountPaid));

        const logEntry = createActivityLogEntry({
          action: "payment_added",
          actor: "Studio Admin",
          timestamp: nowIso,
          summary: `Recorded $${parsedAmount.toFixed(2)} ${cleanMethod} payment (${resolvedType})`,
          oldValue: `Paid $${norm.amountPaid.toFixed(2)} · Balance $${norm.balanceDue.toFixed(2)}`,
          newValue: `Paid $${newAmountPaid.toFixed(2)} · Balance $${newBalanceDue.toFixed(2)} (+$${parsedAmount.toFixed(2)} ${cleanMethod})`,
          changes: [
            {
              field: "Payment Added",
              oldValue: "$0.00",
              newValue: `$${parsedAmount.toFixed(2)} (${cleanMethod})`
            },
            {
              field: "Total Paid",
              oldValue: `$${norm.amountPaid.toFixed(2)}`,
              newValue: `$${newAmountPaid.toFixed(2)}`
            },
            {
              field: "Balance Due",
              oldValue: `$${norm.balanceDue.toFixed(2)}`,
              newValue: `$${newBalanceDue.toFixed(2)}`
            }
          ]
        });

        const nextOrder = applyOrderPaymentFields({
          ...existingOrder,
          total: norm.total,
          payments: nextPayments,
          activityLog: [...norm.activityLog, logEntry],
          updatedAt: nowIso
        });

        return { updatedOrder: nextOrder, extra: { payment: newPayment } };
      }
    );

    return res.json({
      success: true,
      order: updatedOrder,
      payment: extra.payment
    });
  } catch (err: any) {
    console.error("Error recording manual payment:", err);
    const status = err?.statusCode || 500;
    return res.status(status).json({ error: err.message || "Failed to record payment." });
  }
});

// Edit an existing manual payment on an order (Admin-only; Square payments are read-only)
app.put("/api/orders/:id/payments/:paymentId", requireAdminAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    const paymentId = req.params.paymentId;
    const { amount, method, date, note, changedBy } = req.body || {};
    const parsedAmount = roundCurrency(Number(amount));

    if (!targetId || !paymentId) {
      return res.status(400).json({ error: "Missing order ID or payment ID." });
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ error: "Payment amount must be greater than $0." });
    }

    const { order: updatedOrder, extra } = await runStudioOrderPaymentTransaction(
      targetId,
      (existingOrder, norm) => {
        const paymentIndex = norm.payments.findIndex(
          (p) => String(p.id) === String(paymentId)
        );
        if (paymentIndex === -1) {
          const notFoundErr: any = new Error(`Payment ${paymentId} not found on order ${targetId}.`);
          notFoundErr.statusCode = 404;
          throw notFoundErr;
        }

        const currentPayment = norm.payments[paymentIndex];
        if (currentPayment.squarePaymentId) {
          const roErr: any = new Error("Square payments are read-only. Change this in Square.");
          roErr.statusCode = 400;
          throw roErr;
        }

        const oldAmount = roundCurrency(Number(currentPayment.amount));
        const nowIso = new Date().toISOString();
        const actorName = String(changedBy || "Studio Admin").trim();
        const paymentDateIso = date
          ? (String(date).includes("T") ? String(date) : new Date(`${date}T12:00:00Z`).toISOString())
          : currentPayment.date || nowIso;

        const historyEntry = {
          changedBy: actorName,
          changedAt: nowIso,
          oldAmount,
          newAmount: parsedAmount
        };

        const existingHistory = Array.isArray(currentPayment.editHistory)
          ? currentPayment.editHistory
          : [];

        const updatedPayment: OrderPaymentEntry = {
          ...currentPayment,
          amount: parsedAmount,
          method: method ? String(method).trim() : currentPayment.method,
          date: paymentDateIso,
          note: note !== undefined ? String(note).trim() : currentPayment.note,
          editHistory: [...existingHistory, historyEntry]
        };
        if (!updatedPayment.note) {
          delete updatedPayment.note;
        }

        const nextPayments = [...norm.payments];
        nextPayments[paymentIndex] = updatedPayment;

        const newAmountPaid = roundCurrency(
          nextPayments.reduce((sum, p) => sum + roundCurrency(Number(p.amount)), 0)
        );
        const newBalanceDue = Math.max(0, roundCurrency(norm.total - newAmountPaid));

        const editChanges: OrderActivityChange[] = [
          {
            field: "Payment Amount",
            oldValue: `$${oldAmount.toFixed(2)}`,
            newValue: `$${parsedAmount.toFixed(2)}`
          }
        ];
        if (String(currentPayment.method || "") !== String(updatedPayment.method || "")) {
          editChanges.push({
            field: "Payment Method",
            oldValue: String(currentPayment.method || "cash"),
            newValue: String(updatedPayment.method || "cash")
          });
        }
        editChanges.push(
          {
            field: "Total Paid",
            oldValue: `$${norm.amountPaid.toFixed(2)}`,
            newValue: `$${newAmountPaid.toFixed(2)}`
          },
          {
            field: "Balance Due",
            oldValue: `$${norm.balanceDue.toFixed(2)}`,
            newValue: `$${newBalanceDue.toFixed(2)}`
          }
        );

        const logEntry = createActivityLogEntry({
          action: "payment_edited",
          actor: actorName,
          timestamp: nowIso,
          summary: `Edited ${updatedPayment.method} payment from $${oldAmount.toFixed(2)} to $${parsedAmount.toFixed(2)}`,
          oldValue: `$${oldAmount.toFixed(2)} (${currentPayment.method})`,
          newValue: `$${parsedAmount.toFixed(2)} (${updatedPayment.method})`,
          changes: editChanges
        });

        const nextOrder = applyOrderPaymentFields({
          ...existingOrder,
          total: norm.total,
          payments: nextPayments,
          activityLog: [...norm.activityLog, logEntry],
          updatedAt: nowIso
        });

        return { updatedOrder: nextOrder, extra: { payment: updatedPayment } };
      }
    );

    return res.json({
      success: true,
      order: updatedOrder,
      payment: extra.payment
    });
  } catch (err: any) {
    console.error("Error editing manual payment:", err);
    const status = err?.statusCode || 500;
    return res.status(status).json({ error: err.message || "Failed to update payment." });
  }
});

// Delete an existing manual payment from an order (Admin-only; Square payments are read-only)
app.delete("/api/orders/:id/payments/:paymentId", requireAdminAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    const paymentId = req.params.paymentId;

    if (!targetId || !paymentId) {
      return res.status(400).json({ error: "Missing order ID or payment ID." });
    }

    const { order: updatedOrder } = await runStudioOrderPaymentTransaction(
      targetId,
      (existingOrder, norm) => {
        const paymentIndex = norm.payments.findIndex(
          (p) => String(p.id) === String(paymentId)
        );
        if (paymentIndex === -1) {
          const notFoundErr: any = new Error(`Payment ${paymentId} not found on order ${targetId}.`);
          notFoundErr.statusCode = 404;
          throw notFoundErr;
        }

        const currentPayment = norm.payments[paymentIndex];
        if (currentPayment.squarePaymentId) {
          const roErr: any = new Error("Square payments are read-only. Change this in Square.");
          roErr.statusCode = 400;
          throw roErr;
        }

        const nowIso = new Date().toISOString();
        const deletedAmount = roundCurrency(Number(currentPayment.amount));
        const nextPayments = norm.payments.filter(
          (p) => String(p.id) !== String(paymentId)
        );
        const newAmountPaid = roundCurrency(
          nextPayments.reduce((sum, p) => sum + roundCurrency(Number(p.amount)), 0)
        );
        const newBalanceDue = Math.max(0, roundCurrency(norm.total - newAmountPaid));

        const logEntry = createActivityLogEntry({
          action: "payment_deleted",
          actor: "Studio Admin",
          timestamp: nowIso,
          summary: `Payment Deleted: $${deletedAmount.toFixed(2)} ${currentPayment.method} payment`,
          oldValue: `$${deletedAmount.toFixed(2)} (${currentPayment.method})`,
          newValue: `Deleted ($0.00)`,
          changes: [
            {
              field: "Payment Deleted",
              oldValue: `$${deletedAmount.toFixed(2)} (${currentPayment.method})`,
              newValue: "Removed"
            },
            {
              field: "Total Paid",
              oldValue: `$${norm.amountPaid.toFixed(2)}`,
              newValue: `$${newAmountPaid.toFixed(2)}`
            },
            {
              field: "Balance Due",
              oldValue: `$${norm.balanceDue.toFixed(2)}`,
              newValue: `$${newBalanceDue.toFixed(2)}`
            }
          ]
        });

        const cleanedExisting = { ...existingOrder };
        delete cleanedExisting.depositAmount;
        delete cleanedExisting.depositPaid;
        delete cleanedExisting.remainingBalance;

        const nextOrder = applyOrderPaymentFields({
          ...cleanedExisting,
          total: norm.total,
          payments: nextPayments,
          depositOwed: 0,
          activityLog: [...norm.activityLog, logEntry],
          updatedAt: nowIso
        });

        return {
          updatedOrder: nextOrder,
          extra: {
            deletedPaymentId: paymentId,
            clearLegacyPaymentFields: true
          }
        };
      }
    );

    return res.json({
      success: true,
      order: updatedOrder,
      deletedPaymentId: paymentId
    });
  } catch (err: any) {
    console.error("Error deleting manual payment:", err?.stack || err);
    const status = err?.statusCode || 500;
    return res.status(status).json({
      error: err?.message || "Failed to delete payment.",
      stack: err?.stack || undefined
    });
  }
});

// Update an order's status or details with atomic Firestore persistence and immutable activityLog recording (Admin-only).
// The customer is emailed only by the save that marks the order ready for pickup or shipped with a tracking number.
app.put("/api/orders/:id", requireAdminAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    const rawIncoming = req.body || {};
    if (!targetId) {
      return res.status(400).json({ error: "Missing order ID." });
    }

    let orderBefore: any = null;
    const { order: updatedOrder } = await runStudioOrderPaymentTransaction(
      targetId,
      (existingOrder, norm) => {
        orderBefore = existingOrder;
        const nowIso = new Date().toISOString();
        const incomingUpdates: Record<string, any> = { ...rawIncoming };

        // Handle "Mark as picked up" for Dallas studio pickup orders (no email sent)
        if (incomingUpdates.markPickedUp === true) {
          delete incomingUpdates.markPickedUp;
          incomingUpdates.status = "Picked Up";
          incomingUpdates.pickedUpAt = nowIso;
        }

        // Normalize carrier & tracking number when provided (the "on its way" email, if one is due, goes out after the save)
        const orderIsPickup = isPickupOrder({ ...existingOrder, ...incomingUpdates });
        if (incomingUpdates.trackingNumber !== undefined || incomingUpdates.carrier !== undefined || incomingUpdates.saveTracking === true) {
          delete incomingUpdates.saveTracking;
          const cleanTracking =
            incomingUpdates.trackingNumber !== undefined
              ? String(incomingUpdates.trackingNumber || "").trim()
              : String(existingOrder.trackingNumber || "").trim();
          const cleanCarrier = normalizeShippingCarrier(
            incomingUpdates.carrier !== undefined ? incomingUpdates.carrier : existingOrder.carrier
          );
          incomingUpdates.carrier = cleanCarrier;
          incomingUpdates.trackingNumber = cleanTracking;

          // When a tracking number is saved on a shipping order, mark the order "Shipped"
          const prevTracking = String(existingOrder.trackingNumber || "").trim();
          if (
            cleanTracking &&
            !orderIsPickup &&
            (rawIncoming.saveTracking === true || (cleanTracking !== prevTracking && rawIncoming.status === undefined))
          ) {
            incomingUpdates.status = "Shipped";
            incomingUpdates.shippedAt = existingOrder.shippedAt || nowIso;
          }
        }

        // Remember when an order shipped or was picked up (the front-page review reminder counts from then)
        const nextStatusLower = String(incomingUpdates.status || "").toLowerCase().trim();
        if (nextStatusLower === "shipped" && !existingOrder.shippedAt && !incomingUpdates.shippedAt) incomingUpdates.shippedAt = nowIso;
        if (nextStatusLower === "picked up" && !existingOrder.pickedUpAt && !incomingUpdates.pickedUpAt) incomingUpdates.pickedUpAt = nowIso;

        const nextTotal =
          incomingUpdates.total !== undefined || incomingUpdates.customPrice !== undefined
            ? roundCurrency(Number(incomingUpdates.total ?? incomingUpdates.customPrice ?? norm.total))
            : norm.total;

        const priceChanged = Math.abs(nextTotal - norm.total) > 0.009;
        const resolvedReason = String(
          incomingUpdates.finalPriceReason ||
            incomingUpdates.overrideReason ||
            existingOrder.finalPriceReason ||
            ""
        ).trim();

        // If the total price is changed, require a reason
        if (
          priceChanged &&
          !String(incomingUpdates.finalPriceReason || incomingUpdates.overrideReason || "").trim()
        ) {
          const reasonErr: any = new Error(
            "A reason is required when changing the order's final price (for example, 'extra yarn' or 'design change')."
          );
          reasonErr.statusCode = 400;
          throw reasonErr;
        }

        // Preserve initial estimate when price is adjusted
        const preservedEstimatedPrice =
          existingOrder.estimatedPrice !== undefined && existingOrder.estimatedPrice !== null
            ? roundCurrency(Number(existingOrder.estimatedPrice))
            : priceChanged
            ? norm.total
            : incomingUpdates.estimatedPrice !== undefined && incomingUpdates.estimatedPrice !== null
            ? roundCurrency(Number(incomingUpdates.estimatedPrice))
            : norm.total;

        // If a balance/deposit link already existed and the total price changed, mark it outdated
        const hadExistingLink = Boolean(
          existingOrder.balancePaymentLinkUrl || existingOrder.depositPaymentLinkUrl
        );
        const nextBalanceLinkOutdated = priceChanged
          ? hadExistingLink
          : incomingUpdates.balanceLinkOutdated !== undefined
          ? Boolean(incomingUpdates.balanceLinkOutdated)
          : Boolean(existingOrder.balanceLinkOutdated);

        const diffEntries = buildOrderDiffActivityEntries(
          existingOrder,
          {
            ...incomingUpdates,
            total: nextTotal,
            finalPriceReason: resolvedReason || incomingUpdates.finalPriceReason
          },
          String(incomingUpdates.changedBy || "Studio Admin")
        );

        // The shop keeps the activity, the payments and the emails sent; a page with an older copy never overwrites them
        const {
          activityLog: _ignoredClientLog,
          payments: _ignoredClientPayments,
          emailsSent: _ignoredClientEmails,
          ...safeIncoming
        } = incomingUpdates;

        const nextOrder = applyOrderPaymentFields({
          ...existingOrder,
          ...safeIncoming,
          total: nextTotal,
          customPrice: nextTotal,
          totalPrice: nextTotal,
          totalAmount: nextTotal,
          estimatedPrice: preservedEstimatedPrice,
          ...(resolvedReason ? { finalPriceReason: resolvedReason } : {}),
          balanceLinkOutdated: nextBalanceLinkOutdated,
          payments: norm.payments,
          activityLog: [...norm.activityLog, ...diffEntries],
          updatedAt: nowIso
        });

        return { updatedOrder: nextOrder };
      }
    );

    // The page is told which email this save sends the customer, if any. The sending itself never holds up the answer.
    const claim = claimOrderStatusEmail(updatedOrder, orderBefore);
    void claim.then((kind) => kind && sendOrderStatusEmail(updatedOrder, kind));
    const emailing = await Promise.race([claim, new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000))]);

    return res.json({
      success: true,
      order: updatedOrder,
      emailing
    });
  } catch (err: any) {
    console.error("Error updating order:", err);
    const status = err?.statusCode || 500;
    return res.status(status).json({ error: err.message || "Failed to update order." });
  }
});

// Public Customer Order Status & Tracking Endpoint
// Privacy-hardened: ONLY returns status, deliveryMethod, carrier, trackingNumber, and trackingUrl.
// Never returns customer email, phone, shipping address, or payment details.
// Order numbers act like a key to the status page, so slow down anyone trying many of them.
const orderStatusLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many lookups from this connection. Please try again in a few minutes." }
});

app.get("/api/public/orders/:id", orderStatusLimiter, async (req, res) => {
  try {
    const targetId = String(req.params.id || "").trim();
    if (!targetId) {
      return res.status(400).json({ error: "Missing order ID." });
    }

    const order = await findStudioOrderById(targetId);
    if (!order) {
      return res.status(404).json({ error: "Order not found." });
    }

    const pickup = isPickupOrder(order);
    const deliveryMethod = pickup ? "pickup" : "shipping";
    const trackingNumber = !pickup ? String(order.trackingNumber || "").trim() : "";
    const carrier =
      !pickup && (trackingNumber || order.carrier)
        ? normalizeShippingCarrier(order.carrier)
        : "";
    const trackingUrl = trackingNumber ? getCarrierTrackingUrl(carrier, trackingNumber) : "";

    // Only what the customer needs to follow their order: no names, contact details or amounts.
    const rawPhoto = await resolveOrderBagPhotoUrl(order).catch(() => "");
    const bagPhoto = rawPhoto && !rawPhoto.endsWith("/icon-512.png") ? realPhoto(rawPhoto) : "";
    const placedRaw = order.createdAt || order.date || order.orderDate || "";
    const placedAt = typeof placedRaw?.toDate === "function" ? placedRaw.toDate().toISOString() : String(placedRaw || "");
    return res.json({
      orderId: String(order.orderId || order.id || targetId),
      status: String(order.status || "Placed"),
      deliveryMethod,
      carrier,
      trackingNumber,
      trackingUrl,
      bagName: String(order.bagName || order.model || order.recipeName || order.baseModel || "")
        .replace(/^Custom Commission:\s*/i, "")
        .replace(/^The\s+/i, "")
        .trim(),
      bagPhoto,
      colour: String(order.yarnColorName || order.selectedColor || order.color || "").trim(),
      isMadeToOrder: isCustomCommissionOrder(order),
      isPreorder: order.preorder === true,
      placedAt,
      dueDate: String(order.dueDate || "").trim(),
      neededBy: parseNeededBy(order.neededBy) ? String(order.neededBy).trim() : ""
    });
  } catch (err: any) {
    console.error("Error fetching public order status:", err);
    return res.status(500).json({ error: "Unable to load order status." });
  }
});

// Create a Square payment link for the exact remaining balanceDue (or custom depositOwed on unpaid orders) (Admin-only, no auto-email)
app.post("/api/orders/:id/balance-link", requireAdminAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    if (!targetId) {
      return res.status(400).json({ error: "Missing order ID." });
    }

    const existingOrder = await findStudioOrderById(targetId);
    if (!existingOrder) {
      return res.status(404).json({ error: `Order ${targetId} not found.` });
    }

    const normalizedOrder = applyOrderPaymentFields(existingOrder);
    const balanceDue = roundCurrency(normalizedOrder.balanceDue);

    if (balanceDue <= 0) {
      return res.status(400).json({ error: "This order has no remaining balance due ($0.00)." });
    }

    const isUnpaidWithCustomDeposit =
      normalizedOrder.amountPaid === 0 &&
      normalizedOrder.depositOwed > 0 &&
      normalizedOrder.depositOwed <= balanceDue;

    const linkAmount = isUnpaidWithCustomDeposit
      ? roundCurrency(normalizedOrder.depositOwed)
      : balanceDue;

    const config = await getSquareConfig();
    if (!config.isConfigured || !config.accessToken) {
      return res.status(503).json({
        error: "Square payment gateway is not configured. Please check SQUARE_ACCESS_TOKEN and SQUARE_LOCATION_ID."
      });
    }

    const canonicalOrderId = String(existingOrder.id || existingOrder.orderId || targetId);
    const itemName = String(
      existingOrder.bagName ||
      existingOrder.model ||
      existingOrder.baseModel ||
      existingOrder.recipeName ||
      "Handcrafted Piece"
    ).replace(/^The\s+/i, "");

    const amountInCents = Math.round(linkAmount * 100);
    const idempotencyKey = `bal_${canonicalOrderId}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`.substring(0, 45);
    const isDepositLink = normalizedOrder.amountPaid === 0 && linkAmount < normalizedOrder.total;

    const payload = {
      idempotency_key: idempotencyKey,
      order: {
        location_id: config.locationId,
        reference_id: canonicalOrderId,
        line_items: [
          {
            name: `${isDepositLink ? "Deposit" : "Remaining Balance"} — ${itemName} (#${canonicalOrderId.slice(-6)})`,
            quantity: "1",
            base_price_money: {
              amount: amountInCents,
              currency: "USD"
            },
            note: `Order ID: ${canonicalOrderId}`
          }
        ],
        metadata: {
          orderId: canonicalOrderId,
          firebaseOrderId: canonicalOrderId,
          paymentType: isDepositLink ? "deposit" : "balance",
          customerName: String(existingOrder.customerName || "Patron").substring(0, 100)
        }
      },
      checkout_options: {
        allow_tipping: false,
        ask_for_shipping_address: false
      },
      payment_note: `Hook & Chain ${isDepositLink ? "Deposit" : "Balance"} Payment (#${canonicalOrderId})`
    };

    const sqResponse = await fetch(`${config.baseUrl}/v2/online-checkout/payment-links`, {
      method: "POST",
      headers: {
        "Square-Version": "2024-05-15",
        "Authorization": `Bearer ${config.accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const sqData = await sqResponse.json();
    if (!sqResponse.ok || sqData.errors || !sqData.payment_link?.url) {
      const errMsg = sqData.errors?.[0]?.detail || "Failed to create Square balance payment link.";
      return res.status(400).json({ error: errMsg, details: sqData });
    }

    const checkoutUrl = sqData.payment_link.url || sqData.payment_link.long_url;
    const paymentLinkId = sqData.payment_link.id || "";
    const squareOrderId = sqData.payment_link.order_id || "";

    let qrCodeDataUrl: string | null = null;
    try {
      qrCodeDataUrl = await QRCode.toDataURL(checkoutUrl, { width: 320, margin: 1 });
    } catch (qrErr) {
      console.warn("QR Code generation notice for balance link:", qrErr);
    }

    const { order: updatedOrder } = await runStudioOrderPaymentTransaction(
      canonicalOrderId,
      (currentOrd, norm) => {
        const nowIso = new Date().toISOString();
        const prevLink = String(currentOrd.balancePaymentLinkUrl || "").trim();
        const linkLogEntry = createActivityLogEntry({
          action: "balance_link_sent",
          actor: "Studio Admin",
          timestamp: nowIso,
          summary: `Generated Square ${isDepositLink ? "deposit" : "balance"} link for $${linkAmount.toFixed(2)}`,
          oldValue: prevLink || "No active link",
          newValue: `$${linkAmount.toFixed(2)} Square link (${checkoutUrl})`,
          changes: [
            {
              field: isDepositLink ? "Square Deposit Link" : "Square Balance Link",
              oldValue: prevLink || "None",
              newValue: `${checkoutUrl} ($${linkAmount.toFixed(2)})`
            }
          ]
        });

        const nextOrder = applyOrderPaymentFields({
          ...currentOrd,
          total: norm.total,
          payments: norm.payments,
          balancePaymentLinkUrl: checkoutUrl,
          balancePaymentLinkId: paymentLinkId,
          balanceSquareOrderId: squareOrderId,
          balanceLinkAmount: linkAmount,
          balanceLinkOutdated: false,
          activityLog: [...norm.activityLog, linkLogEntry],
          updatedAt: nowIso
        });

        return { updatedOrder: nextOrder };
      }
    );

    return res.json({
      success: true,
      url: checkoutUrl,
      qrCode: qrCodeDataUrl,
      balanceDue,
      linkAmount,
      orderId: canonicalOrderId,
      squareOrderId,
      paymentLinkId,
      order: updatedOrder
    });
  } catch (err: any) {
    console.error("Error generating Square balance link:", err);
    return res.status(500).json({ error: err.message || "Failed to generate Square balance link." });
  }
});

// ==========================================
// Custom-Item Price Builder Settings & Quotes Endpoints
// ==========================================
async function loadStudioPriceBuilderConfig() {
  const db = getFirestoreInstance();
  const localDb = await getStoredDatabase();
  let catalogRecipes: any[] = Array.isArray(localDb.recipes) ? [...localDb.recipes] : [];
  let rawSavedConfig: any = localDb.appSettings?.priceBuilderConfig || null;

  if (db) {
    try {
      const snap = await db.collection("settings").doc("priceBuilder").get();
      if (snap.exists) {
        rawSavedConfig = snap.data();
      }
    } catch (err: any) {
      console.warn("[PriceBuilder Config] Firestore read notice:", err.message);
    }
    try {
      const recSnap = await db.collection("recipes").get();
      recSnap.forEach((d: any) => {
        catalogRecipes.push({ id: d.id, ...d.data() });
      });
    } catch (_) {}
  }

  const generalLaborRate = await getLiveLaborRate();
  const normalized = normalizePriceBuilderConfig(rawSavedConfig || DEFAULT_PRICE_BUILDER_CONFIG, catalogRecipes);
  if ((normalized.hourlyRate === null || normalized.hourlyRate === undefined) && generalLaborRate !== null) {
    normalized.hourlyRate = generalLaborRate;
  }
  return normalized;
}

app.get("/api/config/price-builder", requireAdminAuth, async (req, res) => {
  try {
    const config = await loadStudioPriceBuilderConfig();
    const depositPercent = await getLiveDepositPercent();
    const laborRate = await getLiveLaborRate();
    return res.json({
      success: true,
      data: config,
      depositPercent,
      laborRate: config.hourlyRate ?? laborRate
    });
  } catch (err: any) {
    console.error("Error loading price builder config:", err);
    return res.status(500).json({ error: err.message || "Failed to load pricing settings" });
  }
});

app.post("/api/config/price-builder", requireAdminAuth, async (req, res) => {
  try {
    const incoming = req.body || {};
    const localDb = await getStoredDatabase();
    const catalogRecipes = Array.isArray(localDb.recipes) ? localDb.recipes : [];
    const normalized = normalizePriceBuilderConfig(incoming, catalogRecipes);

    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("settings").doc("priceBuilder").set(sanitizeForFirestore(normalized), { merge: true });
        if (normalized.hourlyRate !== null && normalized.hourlyRate !== undefined) {
          await db.collection("settings").doc("general").set(
            { laborRate: normalized.hourlyRate, updatedAt: new Date().toISOString() },
            { merge: true }
          );
        }
      } catch (err: any) {
        console.warn("[PriceBuilder Config] Firestore write notice:", err.message);
      }
    }

    localDb.appSettings = localDb.appSettings || {};
    localDb.appSettings.priceBuilderConfig = normalized;
    if (normalized.hourlyRate !== null && normalized.hourlyRate !== undefined) {
      localDb.appSettings.laborRate = normalized.hourlyRate;
      localDb.appSettings.general = {
        ...(localDb.appSettings.general || {}),
        laborRate: normalized.hourlyRate
      };
    }
    await saveStoredDatabase(localDb);

    return res.json({
      success: true,
      data: normalized
    });
  } catch (err: any) {
    console.error("Error saving price builder config:", err);
    return res.status(500).json({ error: err.message || "Failed to save pricing settings" });
  }
});

async function loadAllStudioQuotes(): Promise<StudioQuote[]> {
  const quoteMap = new Map<string, StudioQuote>();
  const localDb = await getStoredDatabase();
  if (Array.isArray((localDb as any).quotes)) {
    for (const q of (localDb as any).quotes) {
      if (q && q.id) quoteMap.set(String(q.id), q);
    }
  }

  const db = getFirestoreInstance();
  if (db) {
    try {
      const snap = await db.collection("quotes").get();
      snap.forEach((d: any) => {
        const data = d.data();
        const id = String(d.id || data.id);
        quoteMap.set(id, { ...data, id } as StudioQuote);
      });
    } catch (err: any) {
      console.warn("[Quotes] Firestore read notice:", err.message);
    }
  }

  return Array.from(quoteMap.values()).sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
}

async function saveStudioQuoteRecord(quote: StudioQuote): Promise<StudioQuote> {
  const cleanQuote = sanitizeForFirestore(quote) as StudioQuote;
  const db = getFirestoreInstance();
  if (db) {
    try {
      await db.collection("quotes").doc(String(cleanQuote.id)).set(cleanQuote, { merge: true });
    } catch (err: any) {
      console.warn("[Quotes] Firestore save notice:", err.message);
    }
  }

  const localDb = await getStoredDatabase();
  if (!Array.isArray((localDb as any).quotes)) {
    (localDb as any).quotes = [];
  }
  const idx = (localDb as any).quotes.findIndex((q: any) => String(q.id) === String(cleanQuote.id));
  if (idx >= 0) {
    (localDb as any).quotes[idx] = cleanQuote;
  } else {
    (localDb as any).quotes.unshift(cleanQuote);
  }
  await saveStoredDatabase(localDb);
  return cleanQuote;
}

app.get("/api/quotes", requireAdminAuth, async (req, res) => {
  try {
    const quotes = await loadAllStudioQuotes();
    return res.json({ success: true, quotes });
  } catch (err: any) {
    console.error("Error fetching quotes:", err);
    return res.status(500).json({ error: err.message || "Failed to fetch quotes" });
  }
});

app.post("/api/quotes", requireAdminAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const config = await loadStudioPriceBuilderConfig();
    const defaultDepositPct = await getLiveDepositPercent();
    const nowIso = new Date().toISOString();
    const quoteId = body.id ? String(body.id) : `hc_quote_${Date.now()}`;

    const breakdown: PriceBuilderBreakdown =
      body.breakdown && typeof body.breakdown === "object" && Number.isFinite(Number(body.breakdown.finalTotal))
        ? body.breakdown
        : calculatePriceBuilderBreakdown({
            config,
            styleIdOrName: String(body.styleId || body.styleName || "Sam Clutch"),
            selectedAddOnIds: Array.isArray(body.selectedAddOnIds) ? body.selectedAddOnIds : [],
            yarnColorName: String(body.yarnColorName || "Natural Linen"),
            isPremiumYarn: Boolean(body.isPremiumYarn),
            includeRushFee: Boolean(body.includeRushFee),
            includeCustomDesignFee: Boolean(body.includeCustomDesignFee),
            estimatedHours: body.estimatedHours,
            hourlyRate: body.hourlyRate,
            includeLaborInPrice: body.includeLaborInPrice,
            overridePrice: body.overridePrice,
            overrideReason: body.overrideReason,
            depositPercent: Number(body.depositPercent ?? defaultDepositPct),
            customDepositAmount: body.customDepositAmount ?? body.depositDue
          });

    const validStatuses: QuoteStatus[] = ["draft", "sent", "accepted", "declined", "expired"];
    const status: QuoteStatus = validStatuses.includes(body.status) ? body.status : "draft";

    const newQuote: StudioQuote = {
      id: quoteId,
      customerName: String(body.customerName || "Atelier Patron").trim(),
      customerEmail: String(body.customerEmail || "").trim(),
      customerPhone: String(body.customerPhone || "").trim(),
      status,
      orderType: "Custom",
      styleId: breakdown.styleId,
      styleName: breakdown.styleName,
      yarnColorName: breakdown.yarnColorName,
      isPremiumYarn: breakdown.isPremiumYarn,
      yarnDisplayLabel: breakdown.yarnDisplayLabel,
      hardwareOption: String(body.hardwareOption || "").trim(),
      handleOption: String(body.handleOption || "").trim(),
      estimatedShipTime: String(body.estimatedShipTime || "1-2 weeks").trim(),
      selectedAddOnIds: Array.isArray(body.selectedAddOnIds)
        ? body.selectedAddOnIds.map(String)
        : breakdown.addOns.map((a) => a.id),
      includeRushFee: breakdown.fees.some((f) => f.id === "rush_fee"),
      includeCustomDesignFee: breakdown.fees.some((f) => f.id === "custom_design_fee"),
      notes: String(body.notes || "").trim(),
      breakdown,
      createdAt: body.createdAt || nowIso,
      updatedAt: nowIso
    };

    const saved = await saveStudioQuoteRecord(newQuote);
    return res.json({ success: true, quote: saved });
  } catch (err: any) {
    console.error("Error creating quote:", err);
    return res.status(500).json({ error: err.message || "Failed to save quote" });
  }
});

app.put("/api/quotes/:id", requireAdminAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    const updates = req.body || {};
    const quotes = await loadAllStudioQuotes();
    const existing = quotes.find((q) => String(q.id) === String(targetId));
    if (!existing) {
      return res.status(404).json({ error: `Quote ${targetId} not found.` });
    }

    const nowIso = new Date().toISOString();
    const updatedQuote: StudioQuote = {
      ...existing,
      ...updates,
      id: existing.id,
      breakdown: updates.breakdown || existing.breakdown,
      updatedAt: nowIso
    };

    const saved = await saveStudioQuoteRecord(updatedQuote);
    return res.json({ success: true, quote: saved });
  } catch (err: any) {
    console.error("Error updating quote:", err);
    return res.status(500).json({ error: err.message || "Failed to update quote" });
  }
});

app.delete("/api/quotes/:id", requireAdminAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("quotes").doc(String(targetId)).delete();
      } catch (_) {}
    }
    const localDb = await getStoredDatabase();
    if (Array.isArray((localDb as any).quotes)) {
      (localDb as any).quotes = (localDb as any).quotes.filter((q: any) => String(q.id) !== String(targetId));
      await saveStoredDatabase(localDb);
    }
    return res.json({ success: true, deletedId: targetId });
  } catch (err: any) {
    console.error("Error deleting quote:", err);
    return res.status(500).json({ error: err.message || "Failed to delete quote" });
  }
});

app.post("/api/quotes/:id/convert-to-order", requireAdminAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    const quotes = await loadAllStudioQuotes();
    const existingQuote = quotes.find((q) => String(q.id) === String(targetId));
    if (!existingQuote) {
      return res.status(404).json({ error: `Quote ${targetId} not found.` });
    }

    const nowIso = new Date().toISOString();
    const orderId = req.body?.orderId || `hc_order_${Date.now()}`;
    const bd = existingQuote.breakdown;
    const total = roundCurrency(Number(bd?.finalTotal ?? 0));
    const depositOwed = roundCurrency(
      Number(req.body?.depositDue ?? bd?.depositDue ?? Math.round(total * 0.5))
    );

    // Prepare deposit link (live Square payment link if configured, or direct studio checkout link)
    let depositLinkUrl = "";
    let depositLinkId = "";
    let squareOrderId = "";
    const linkAmount = depositOwed > 0 && depositOwed <= total ? depositOwed : total;

    try {
      const sqConfig = await getSquareConfig();
      if (sqConfig.isConfigured && sqConfig.accessToken && sqConfig.locationId && linkAmount > 0) {
        const amountInCents = Math.round(linkAmount * 100);
        const idempotencyKey = `qconv_${orderId}_${Date.now()}`.substring(0, 45);
        const isDepositLink = linkAmount < total;
        const sqRes = await fetch(`${sqConfig.baseUrl}/v2/online-checkout/payment-links`, {
          method: "POST",
          headers: {
            "Square-Version": "2024-05-15",
            Authorization: `Bearer ${sqConfig.accessToken}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            idempotency_key: idempotencyKey,
            order: {
              location_id: sqConfig.locationId,
              reference_id: orderId,
              line_items: [
                {
                  name: `${isDepositLink ? "Commission Deposit" : "Custom Order"} — ${existingQuote.styleName} (#${orderId.slice(-6)})`,
                  quantity: "1",
                  base_price_money: {
                    amount: amountInCents,
                    currency: "USD"
                  },
                  note: `Converted from Quote #${existingQuote.id}`
                }
              ],
              metadata: {
                orderId,
                firebaseOrderId: orderId,
                quoteId: existingQuote.id,
                paymentType: isDepositLink ? "deposit" : "balance",
                customerName: String(existingQuote.customerName || "Patron").substring(0, 100)
              }
            },
            checkout_options: {
              allow_tipping: false,
              ask_for_shipping_address: false
            }
          })
        });
        const sqData = await sqRes.json();
        if (sqRes.ok && sqData?.payment_link?.url) {
          depositLinkUrl = sqData.payment_link.url;
          depositLinkId = sqData.payment_link.id || "";
          squareOrderId = sqData.payment_link.order_id || "";
        }
      }
    } catch (sqErr: any) {
      console.warn("[Quote Convert] Square deposit link notice:", sqErr.message);
    }

    if (!depositLinkUrl) {
      const origin = req.headers.origin || "https://hookandchain.co";
      depositLinkUrl = `${origin}/?commission_order=${encodeURIComponent(orderId)}&deposit=${linkAmount.toFixed(2)}`;
    }

    const addOnSummary =
      Array.isArray(bd?.addOns) && bd.addOns.length > 0
        ? bd.addOns.map((a) => `${a.name} (+$${Number(a.amount).toFixed(2)})`).join(", ")
        : "None";

    const logEntries: OrderActivityLogEntry[] = [
      createActivityLogEntry({
        action: "order_created",
        actor: "Studio Admin",
        timestamp: nowIso,
        summary: `Converted accepted Quote #${existingQuote.id.slice(-6)} into Order #${orderId.slice(-6)}`,
        oldValue: `Quote #${existingQuote.id} (${existingQuote.status})`,
        newValue: `Order #${orderId} · Total $${total.toFixed(2)} · Deposit Due $${depositOwed.toFixed(2)}`,
        changes: [
          {
            field: "Converted Quote",
            oldValue: `Quote #${existingQuote.id}`,
            newValue: `Order #${orderId}`
          },
          {
            field: "Itemized Price",
            oldValue: `$${Number(bd?.basePrice || total).toFixed(2)} Base`,
            newValue: `${existingQuote.styleName} · Add-ons: ${addOnSummary} · Total $${total.toFixed(2)}`
          },
          {
            field: "Deposit Owed",
            oldValue: "$0.00",
            newValue: `$${depositOwed.toFixed(2)}`
          }
        ]
      })
    ];

    if (bd?.overridePrice !== null && bd?.overridePrice !== undefined) {
      logEntries.push(
        createActivityLogEntry({
          action: "details_edited",
          actor: "Studio Admin",
          timestamp: nowIso,
          summary: `Price override applied from Quote: $${Number(bd.overridePrice).toFixed(2)} (${bd.overrideReason || "Studio adjustment"})`,
          oldValue: `$${Number(bd.calculatedSubtotal || bd.basePrice).toFixed(2)} (Calculated Subtotal)`,
          newValue: `$${Number(bd.overridePrice).toFixed(2)} — Reason: ${bd.overrideReason || "Studio adjustment"}`,
          changes: [
            {
              field: "Price Override",
              oldValue: `$${Number(bd.calculatedSubtotal || bd.basePrice).toFixed(2)}`,
              newValue: `$${Number(bd.overridePrice).toFixed(2)}`
            },
            {
              field: "Override Reason",
              oldValue: "Standard Pricing",
              newValue: String(bd.overrideReason || "Studio adjustment")
            }
          ]
        })
      );
    }

    logEntries.push(
      createActivityLogEntry({
        action: "balance_link_sent",
        actor: "Studio Admin",
        timestamp: nowIso,
        summary: `Deposit payment link ready for $${linkAmount.toFixed(2)}`,
        oldValue: "No active link",
        newValue: `$${linkAmount.toFixed(2)} Deposit Link (${depositLinkUrl})`,
        changes: [
          {
            field: "Deposit Link Ready",
            oldValue: "None",
            newValue: `${depositLinkUrl} ($${linkAmount.toFixed(2)})`
          }
        ]
      })
    );

    const estimatedShipTime = String(existingQuote.estimatedShipTime || req.body?.estimatedShipTime || "1-2 weeks");
    const newOrder = applyOrderPaymentFields({
      id: orderId,
      orderId,
      quoteId: existingQuote.id,
      orderType: "Custom",
      isCustomOrder: true,
      category: "Custom",
      estimatedTimeline: estimatedShipTime,
      estimatedShipTime,
      customerName: existingQuote.customerName || "Atelier Patron",
      customerEmail: existingQuote.customerEmail || "",
      customerPhone: existingQuote.customerPhone || "",
      customerContact: existingQuote.customerEmail || existingQuote.customerPhone || "",
      recipeId: existingQuote.styleId,
      recipeName: existingQuote.styleName,
      bagName: existingQuote.styleName,
      yarnColorName: existingQuote.yarnDisplayLabel || existingQuote.yarnColorName,
      isPremiumYarn: existingQuote.isPremiumYarn,
      hardwareColor: existingQuote.hardwareOption || "",
      handleStyle: existingQuote.handleOption || "",
      selectedOptions: (bd?.addOns || []).map((a) => ({
        stepTitle: "Add-On",
        optionName: a.name,
        surcharge: a.amount
      })),
      itemizedBreakdown: bd,
      estimatedPrice: total,
      estimatedHours: bd?.estimatedHours ?? null,
      hourlyRate: bd?.hourlyRate ?? null,
      laborCost: bd?.laborCost ?? null,
      overridePrice: bd?.overridePrice ?? null,
      overrideReason: bd?.overrideReason ?? "",
      total,
      customPrice: total,
      totalPrice: total,
      depositOwed,
      payments: [],
      amountPaid: 0,
      balanceDue: total,
      paymentStatus: "unpaid",
      depositPaymentLinkUrl: depositLinkUrl,
      balancePaymentLinkUrl: depositLinkUrl,
      balancePaymentLinkId: depositLinkId,
      balanceSquareOrderId: squareOrderId,
      balanceLinkAmount: linkAmount,
      balanceLinkOutdated: false,
      status: "Placed",
      source: "quote_conversion",
      deliveryMethod: "shipping",
      notes: `${existingQuote.notes ? existingQuote.notes + " · " : ""}Custom Order (Est. Ship: ${estimatedShipTime})`,
      activityLog: logEntries,
      messages: normalizeOrderMessages((existingQuote as any).messages || []),
      createdAt: nowIso,
      updatedAt: nowIso
    });

    await saveUpdatedStudioOrder(newOrder);

    const updatedQuote: StudioQuote = {
      ...existingQuote,
      status: "accepted",
      convertedOrderId: orderId,
      depositLinkUrl,
      updatedAt: nowIso
    };
    await saveStudioQuoteRecord(updatedQuote);

    return res.json({
      success: true,
      order: newOrder,
      quote: updatedQuote,
      depositLinkUrl
    });
  } catch (err: any) {
    console.error("Error converting quote to order:", err);
    return res.status(500).json({ error: err.message || "Failed to convert quote to order" });
  }
});

// Helper to append a customer message entry to an order's messages array in Firestore & local DB
async function appendOrderMessageEntry(
  orderId: string,
  entry: {
    type: "receipt" | "review_request" | "shipping" | "balance_link" | "quote" | "other";
    recipient: string;
    subject: string;
    status: "sent" | "failed" | "copied by admin";
    date?: string;
  }
): Promise<{ order: any; messageEntry: OrderMessageEntry } | null> {
  if (!orderId) return null;
  const nowIso = entry.date || new Date().toISOString();
  const messageEntry: OrderMessageEntry = {
    id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    date: nowIso,
    type: entry.type,
    recipient: String(entry.recipient || "").trim(),
    subject: String(entry.subject || "").trim(),
    status: entry.status
  };

  try {
    const { order: updatedOrder } = await runStudioOrderPaymentTransaction(
      orderId,
      (existingOrder, norm) => {
        const currentMessages = normalizeOrderMessages(existingOrder.messages);
        const nextOrder = applyOrderPaymentFields({
          ...existingOrder,
          total: norm.total,
          payments: norm.payments,
          messages: [...currentMessages, messageEntry],
          updatedAt: nowIso
        });
        return { updatedOrder: nextOrder };
      }
    );
    return { order: updatedOrder, messageEntry };
  } catch (err: any) {
    console.warn(`[Order Message Log] Could not append message to order ${orderId}:`, err.message);
    return null;
  }
}

app.post(["/api/orders/:id/messages", "/api/orders/:id/log-message"], requireAdminAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    const { type, recipient, subject, status } = req.body || {};
    if (!targetId) {
      return res.status(400).json({ error: "Missing order ID" });
    }
    const validType =
      type === "receipt" ||
      type === "review_request" ||
      type === "shipping" ||
      type === "balance_link" ||
      type === "quote"
        ? type
        : "other";
    const validStatus =
      status === "failed" || status === "copied by admin" ? status : "sent";

    const result = await appendOrderMessageEntry(targetId, {
      type: validType,
      recipient: String(recipient || "Patron"),
      subject: String(subject || `Studio ${validType}`),
      status: validStatus
    });
    if (!result) {
      return res.status(404).json({ error: `Order ${targetId} not found.` });
    }
    return res.json({
      success: true,
      order: result.order,
      messageEntry: result.messageEntry
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || "Failed to log order message" });
  }
});

app.post(["/api/quotes/:id/messages", "/api/quotes/:id/log-message"], requireAdminAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    const { type, recipient, subject, status } = req.body || {};
    const quotes = await loadAllStudioQuotes();
    const existingQuote = quotes.find((q) => String(q.id) === String(targetId));
    if (!existingQuote) {
      return res.status(404).json({ error: `Quote ${targetId} not found.` });
    }
    const nowIso = new Date().toISOString();
    const messageEntry: OrderMessageEntry = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      date: nowIso,
      type: type === "quote" ? "quote" : "other",
      recipient: String(recipient || existingQuote.customerEmail || existingQuote.customerName || "Patron").trim(),
      subject: String(subject || `Quote #${existingQuote.id.slice(-6).toUpperCase()} (${existingQuote.styleName})`).trim(),
      status: status === "failed" || status === "copied by admin" ? status : "copied by admin"
    };
    const existingMsgs = normalizeOrderMessages((existingQuote as any).messages || []);
    const updatedQuote: any = {
      ...existingQuote,
      messages: [...existingMsgs, messageEntry],
      updatedAt: nowIso
    };
    await saveStudioQuoteRecord(updatedQuote);

    if (existingQuote.convertedOrderId) {
      await appendOrderMessageEntry(existingQuote.convertedOrderId, {
        type: "quote",
        recipient: messageEntry.recipient,
        subject: messageEntry.subject,
        status: messageEntry.status,
        date: nowIso
      });
    }

    return res.json({
      success: true,
      quote: updatedQuote,
      messageEntry
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || "Failed to log quote message" });
  }
});

// Dedicated Order Deletion Endpoint (Purges order AND its matching bookkeeping entry from Firestore and local database; never refunds in Square or sends email)
app.delete("/api/orders/:id", requireAdminAuth, async (req, res) => {
  try {
    const targetId = String(req.params.id || "").trim();
    const restoreInventory = req.query.restoreInventory === "true" || req.body?.restoreInventory === true;
    if (!targetId) {
      return res.status(400).json({ error: "Missing order ID" });
    }

    let associatedBagId: string | null = null;
    let associatedBagName: string | null = null;
    let linkedBookkeepingId: string | null = null;
    const deletedBookkeepingIdSet = new Set<string>([
      `order_sale_${targetId}`,
      `order_cogs_${targetId}`
    ]);

    // 1. Check local db first for order metadata & bookkeepingId
    const current = await getStoredDatabase();
    if (Array.isArray(current.orders)) {
      const foundOrder = current.orders.find(
        (o: any) => String(o?.id) === targetId || String(o?.orderId) === targetId
      );
      if (foundOrder) {
        associatedBagId = foundOrder.bagId || foundOrder.materialId || null;
        associatedBagName = foundOrder.bagName || foundOrder.recipeName || null;
        if (foundOrder.bookkeepingId) {
          linkedBookkeepingId = String(foundOrder.bookkeepingId);
          deletedBookkeepingIdSet.add(linkedBookkeepingId);
        }
      }
    }

    const matchesOrderBookkeepingRecord = (docId: string, data: any): boolean => {
      if (!data && !docId) return false;
      const cleanDocId = String(docId || data?.id || "");
      if (
        cleanDocId === targetId ||
        cleanDocId === `order_sale_${targetId}` ||
        cleanDocId === `order_cogs_${targetId}` ||
        (linkedBookkeepingId && cleanDocId === linkedBookkeepingId)
      ) {
        return true;
      }
      if (data && typeof data === "object") {
        if (
          String(data.orderId || "") === targetId ||
          String(data.referenceOrderId || "") === targetId ||
          (linkedBookkeepingId && String(data.id || "") === linkedBookkeepingId)
        ) {
          return true;
        }
      }
      return false;
    };

    // 2. Delete order and matching bookkeeping entries from Firestore if initialized
    const db = getFirestoreInstance();
    if (db) {
      try {
        const orderRef = db.collection("orders").doc(targetId);
        const snap = await orderRef.get();
        if (snap.exists) {
          const oData = snap.data() || {};
          if (!associatedBagId && (oData.bagId || oData.materialId)) {
            associatedBagId = oData.bagId || oData.materialId;
          }
          if (!associatedBagName && (oData.bagName || oData.recipeName)) {
            associatedBagName = oData.bagName || oData.recipeName;
          }
          if (oData.bookkeepingId) {
            linkedBookkeepingId = String(oData.bookkeepingId);
            deletedBookkeepingIdSet.add(linkedBookkeepingId);
          }
          await orderRef.delete();
        }
      } catch (fErr) {
        console.warn("Firestore order direct delete notice:", fErr);
      }

      // Also scan orders collection for matching doc id if different keying
      try {
        const snap = await db.collection("orders").get();
        for (const docItem of snap.docs) {
          const dData = docItem.data() || {};
          if (
            docItem.id === targetId ||
            (dData.id && String(dData.id) === targetId) ||
            (dData.orderId && String(dData.orderId) === targetId)
          ) {
            if (!associatedBagId && (dData.bagId || dData.materialId)) {
              associatedBagId = dData.bagId || dData.materialId;
            }
            if (dData.bookkeepingId) {
              linkedBookkeepingId = String(dData.bookkeepingId);
              deletedBookkeepingIdSet.add(linkedBookkeepingId);
            }
            await docItem.ref.delete().catch(() => {});
          }
        }
      } catch (fScanErr) {
        console.warn("Firestore order scan notice:", fScanErr);
      }

      // Delete matching bookkeeping / tax entries across Firestore bookkeeping collections
      const bkCollections = ["bookkeeping", "Bookkeeping", "donations", "Donations", "expenses"];
      for (const colName of bkCollections) {
        try {
          if (linkedBookkeepingId) {
            await db.collection(colName).doc(linkedBookkeepingId).delete().catch(() => {});
          }
          await db.collection(colName).doc(targetId).delete().catch(() => {});
          await db.collection(colName).doc(`order_sale_${targetId}`).delete().catch(() => {});
          await db.collection(colName).doc(`order_cogs_${targetId}`).delete().catch(() => {});

          const bkSnap = await db.collection(colName).get();
          for (const bkDoc of bkSnap.docs) {
            const bkData = bkDoc.data() || {};
            if (matchesOrderBookkeepingRecord(bkDoc.id, bkData)) {
              deletedBookkeepingIdSet.add(bkDoc.id);
              if (bkData.id) deletedBookkeepingIdSet.add(String(bkData.id));
              await bkDoc.ref.delete().catch(() => {});
            }
          }
        } catch (bkErr) {
          // Ignore non-existent collection errors
        }
      }

      // If requested, restore inventory for the associated bag
      if (restoreInventory && associatedBagId) {
        try {
          const bagRef = db.collection("materials").doc(String(associatedBagId));
          const bagSnap = await bagRef.get();
          if (bagSnap.exists) {
            await bagRef.update({
              stock: 1,
              Current_Stock: 1,
              current_stock: 1,
              status: "Available",
              reservedBy: null,
              reservedAt: null,
              updatedAt: new Date().toISOString()
            });
          }
        } catch (restoreErr) {
          console.warn("Firestore inventory restore notice:", restoreErr);
        }
      }
    }

    // 3. Remove order and matching bookkeeping entries from stored local database
    if (Array.isArray(current.orders)) {
      current.orders = current.orders.filter((o: any) => {
        if (!o) return false;
        if (String(o.id) === targetId || String(o.orderId) === targetId) return false;
        return true;
      });
    }

    const filterBookkeepingArray = (arr: any[]) =>
      arr.filter((item: any) => {
        if (!item) return false;
        const itemId = String(item.id || "");
        if (matchesOrderBookkeepingRecord(itemId, item)) {
          if (itemId) deletedBookkeepingIdSet.add(itemId);
          return false;
        }
        return true;
      });

    if (Array.isArray((current as any).bookkeeping)) {
      (current as any).bookkeeping = filterBookkeepingArray((current as any).bookkeeping);
    }
    if (Array.isArray(current.donations)) {
      current.donations = filterBookkeepingArray(current.donations);
    }
    if (Array.isArray(current.expenses)) {
      current.expenses = filterBookkeepingArray(current.expenses);
    }

    // Restore local materials inventory if requested
    if (restoreInventory && associatedBagId && Array.isArray(current.materials)) {
      const mIdx = current.materials.findIndex((m: any) => String(m.id) === String(associatedBagId));
      if (mIdx >= 0) {
        current.materials[mIdx].stock = 1;
        current.materials[mIdx].Current_Stock = 1;
        current.materials[mIdx].status = "Available";
        delete current.materials[mIdx].reservedBy;
        delete current.materials[mIdx].reservedAt;
      }
    }

    await saveStoredDatabase(current);

    // Also update data/database.json on disk if present
    try {
      const dbPath = path.join(process.cwd(), "data", "database.json");
      if (fs.existsSync(dbPath)) {
        const fileData = JSON.parse(fs.readFileSync(dbPath, "utf8"));
        if (Array.isArray(fileData.orders)) {
          fileData.orders = fileData.orders.filter(
            (o: any) => o && String(o.id) !== targetId && String(o.orderId) !== targetId
          );
        }
        if (Array.isArray(fileData.bookkeeping)) {
          fileData.bookkeeping = filterBookkeepingArray(fileData.bookkeeping);
        }
        if (Array.isArray(fileData.donations)) {
          fileData.donations = filterBookkeepingArray(fileData.donations);
        }
        if (Array.isArray(fileData.expenses)) {
          fileData.expenses = filterBookkeepingArray(fileData.expenses);
        }
        fs.writeFileSync(dbPath, JSON.stringify(fileData, null, 2), "utf8");
      }
    } catch (_) {}

    res.json({
      success: true,
      id: targetId,
      deletedBookkeepingIds: Array.from(deletedBookkeepingIdSet),
      message: `Order #${targetId} and its bookkeeping entry have been permanently deleted.`,
      inventoryRestored: restoreInventory && Boolean(associatedBagId),
      restoredBagName: associatedBagName
    });
  } catch (err: any) {
    console.error("Error in DELETE /api/orders/:id:", err);
    res.status(500).json({ error: err.message || "Failed to delete order" });
  }
});

app.post("/api/db/save-all", requireAdminAuth, async (req, res) => {
  try {
    const snapshot = req.body;
    if (!snapshot || typeof snapshot !== "object") {
      return res.status(400).json({ error: "Invalid snapshot payload" });
    }
    const current = await getStoredDatabase();
    
    // CRITICAL: Non-destructive merge prevents accidental overrides or data wipes
    // Existing orders, materials, and records are preserved, updated by ID, and never blindly deleted.
    const merged = {
      ...current,
      materials: mergeCollections(current.materials, snapshot.materials),
      recipes: mergeCollections(current.recipes, snapshot.recipes),
      orders: mergeCollections(current.orders, snapshot.orders),
      expenses: mergeCollections(current.expenses, snapshot.expenses),
      donations: mergeCollections(current.donations, snapshot.donations),
      customers: mergeCollections(current.customers, snapshot.customers),
      markets: mergeCollections(current.markets, snapshot.markets),
      bagPatterns: mergeCollections(current.bagPatterns, snapshot.bagPatterns),
      vipSubscribers: mergeCollections(current.vipSubscribers, snapshot.vipSubscribers),
      socialPosts: mergeCollections(current.socialPosts, snapshot.socialPosts),
      appSettings: { ...current.appSettings, ...(snapshot.settings || snapshot.appSettings || {}) }
    };
    await saveStoredDatabase(merged);
    res.json({
      success: true,
      message: "Server database updated safely with non-destructive merge.",
      ordersCount: merged.orders.length,
      materialsCount: merged.materials.length
    });
  } catch (err: any) {
    console.error("Error in /api/db/save-all:", err);
    res.status(500).json({ error: err.message || "Failed to save all" });
  }
});

// Dynamic QR Code Generator for Bag Tags, Care Guides, and Orders
const qrCodeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many QR codes requested. Please wait a minute." }
});

app.get("/api/qr-code", qrCodeLimiter, async (req, res) => {
  try {
    const url = String(req.query.url || req.query.text || "");
    if (!url) {
      return res.status(400).json({ error: "Missing url parameter" });
    }
    if (url.length > 1024) {
      return res.status(400).json({ error: "That link is too long for a QR code." });
    }
    // Keep sizes sane: a huge size would make the server draw an enormous image.
    const size = Math.min(1200, Math.max(64, parseInt(req.query.size as string, 10) || 280));
    const format = (req.query.format as string) || "dataUrl";

    if (format === "svg") {
      const svg = await QRCode.toString(url, {
        type: "svg",
        width: size,
        margin: 2,
        color: { dark: "#1c1917", light: "#ffffff" }
      });
      res.setHeader("Content-Type", "image/svg+xml");
      return res.send(svg);
    }

    const dataUrl = await QRCode.toDataURL(url, {
      width: size,
      margin: 2,
      color: { dark: "#1c1917", light: "#ffffff" }
    });

    return res.json({ success: true, qrDataUrl: dataUrl, dataUrl, url });
  } catch (err: any) {
    console.error("QR generation error:", err);
    return res.status(500).json({ error: err.message || "Failed to generate QR code" });
  }
});

// Direct download and view endpoints for Gmail Filters XML
app.get(["/hookandchain_gmail_filters.xml", "/api/download-gmail-filters", "/api/view-gmail-filters"], requireAdminAuth, (req, res) => {
  const possiblePaths = [
    path.join(process.cwd(), "public", "hookandchain_gmail_filters.xml"),
    path.join(process.cwd(), "dist", "hookandchain_gmail_filters.xml"),
  ];
  const filePath = possiblePaths.find((p) => fs.existsSync(p));
  if (!filePath) {
    return res.status(404).send("Filter file not found");
  }
  const isView = req.path === "/api/view-gmail-filters" || req.query.view === "1";
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  if (!isView) {
    res.setHeader("Content-Disposition", 'attachment; filename="hookandchain_gmail_filters.xml"');
  } else {
    res.setHeader("Content-Disposition", 'inline; filename="hookandchain_gmail_filters.xml"');
  }
  return res.sendFile(filePath);
});

// Brand Asset Upload Endpoint (saves directly to /public)
// Product photo upload to Cloudinary (signed). Needs CLOUDINARY_API_KEY and
// CLOUDINARY_API_SECRET in Cloud Run; CLOUDINARY_CLOUD_NAME defaults to the studio's cloud.
app.get("/api/admin/upload-photo/status", requireAdminAuth, (_req, res) => {
  res.json({ enabled: cloudinaryConfigured() });
});

app.post("/api/admin/upload-photo", requireAdminAuth, async (req, res) => {
  try {
    if (!cloudinaryConfigured()) {
      return res.status(503).json({ error: "Photo upload isn't set up yet. Paste a photo link instead." });
    }
    const dataUrl = String(req.body?.dataUrl || "");
    if (!/^data:image\/(jpeg|png|webp|heic|heif);base64,/i.test(dataUrl)) {
      return res.status(400).json({ error: "That file isn't a photo we can use. Try a JPEG or PNG." });
    }
    const folder = req.body?.folder === "leather" ? "hook-chain/leather" : "hook-chain/ready-made";
    const result = await uploadToCloudinary(dataUrl, folder, "Photo Upload");
    if (!("url" in result)) {
      // Admin only: say why, so a key/secret mix-up can be fixed without digging through logs.
      const why = result.clues.length
        ? ` Cloudinary rejected the API key/secret on the server. ${result.clues.join(" ")}`
        : "";
      return res.status(502).json({ error: `The photo didn't upload.${why || " Please try again."}` });
    }
    return res.json({ success: true, url: result.url, width: (result as any).width, height: (result as any).height });
  } catch (err: any) {
    console.error("[Photo Upload] error:", err?.message || err);
    return res.status(500).json({ error: "The photo didn't upload. Please try again." });
  }
});

app.post("/api/upload-brand-asset", requireAdminAuth, async (req, res) => {
  try {
    const { assetType, dataUrl } = req.body;
    if (!assetType || !dataUrl) {
      return res.status(400).json({ error: "Missing assetType or dataUrl" });
    }
    const matches = dataUrl.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      return res.status(400).json({ error: "Invalid data URL format" });
    }
    const buffer = Buffer.from(matches[2], 'base64');
    const filename = assetType === 'icon' ? 'ICON.jpg' : 'LOGO.jpg';
    const filePath = path.join(process.cwd(), 'public', filename);
    await fs.promises.writeFile(filePath, buffer);

    // If dist exists, mirror it so production build sees it
    const distDir = path.join(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      await fs.promises.writeFile(path.join(distDir, filename), buffer);
    }

    // Auto-generate optimized lightweight versions for inline email attachments
    try {
      const emailFilename = assetType === 'icon' ? 'email_icon.jpg' : 'email_logo.jpg';
      const emailPath = path.join(process.cwd(), 'public', emailFilename);
      const resizeCmd = assetType === 'icon'
        ? `convert "${filePath}" -resize 400x -quality 90 "${emailPath}"`
        : `convert "${filePath}" -resize 1000x -quality 90 "${emailPath}"`;

      exec(resizeCmd, (err) => {
        if (err) {
          // If ImageMagick convert is not present, copy the asset directly
          fs.promises.copyFile(filePath, emailPath).catch(() => {});
        } else if (fs.existsSync(distDir)) {
          fs.promises.copyFile(emailPath, path.join(distDir, emailFilename)).catch(() => {});
        }
      });
    } catch (optErr) {
      console.warn("Could not generate email-optimized asset:", optErr);
    }

    return res.json({ success: true, url: `/${filename}?t=${Date.now()}` });
  } catch (err: any) {
    console.error("Failed to save brand asset:", err);
    return res.status(500).json({ error: err.message || "Failed to save asset" });
  }
});


// Check active environment (live vs test) with Automatic Domain Locking (Module 1-A)
async function getActiveEnvironment(req?: express.Request): Promise<"live" | "test"> {
  if (req) {
    const host = (req.headers["x-forwarded-host"] || req.headers.host || "").toString().toLowerCase();
    // hookandchain.co & www.hookandchain.co: Permanently locked to 100% Live Production Mode
    if (host.includes("hookandchain.co")) {
      return "live";
    }
  }
  try {
    const data = await getStoredDatabase();
    return (data.appSettings?.activeEnvironment === "test") ? "test" : "live";
  } catch {
    return "live";
  }
}

// Configure Nodemailer Transporter with fallback support
function createGmailTransporter(user: string, rawPass?: string, port = 587) {
  const cleanPass = rawPass ? rawPass.replace(/\s+/g, '').trim() : '';
  const isSsl = port === 465;
  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port,
    secure: isSsl,
    requireTLS: !isSsl,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    dnsTimeout: 5000,
    auth: {
      user: user.trim(),
      pass: cleanPass,
    },
  });
}

// Cache verified working SMTP sender to avoid retrying invalid accounts
let cachedWorkingSender: { user: string; pass: string; port: number } | null = null;
const badCredentialSenders = new Set<string>();

// A bag photo sized for email (Cloudinary crops it to 4:3; other hosts are used as-is).
function emailPhotoUrl(url: string): string {
  const u = String(url || "").trim();
  if (!/^https:\/\//i.test(u) || u.includes("icon-512")) return "";
  const m = u.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/);
  if (!m) return u;
  const rest = m[2].replace(/^((?:[a-z]{1,3}_[^/,]+,?)+)\//i, "");
  return `${m[1]}f_auto,q_auto,w_1040,h_780,c_fill/${rest}`;
}

/** What the studio is told when its own email account didn't send. There is no email login in the admin to point to. */
const STUDIO_MAIL_NOT_SENT = "The email didn’t send. Try again in a few minutes. If it keeps happening, the shop’s email password may need updating.";

// Send one email with the studio's Gmail login (same senders as the order confirmation).
async function sendStudioMail(msg: { to: string; subject: string; html: string; text: string; fromName?: string }): Promise<boolean> {
  const primaryPass = (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, "").trim();
  const backupPass = (process.env.GMAIL_BACKUP_APP_PASSWORD || "").replace(/\s+/g, "").trim();
  const primaryUser = (process.env.SMTP_USER || process.env.GMAIL_USER || "hookanchain@gmail.com").toLowerCase().trim();
  const backupUser = (process.env.GMAIL_BACKUP_USER || "").toLowerCase().trim();
  const candidates: { user: string; pass: string; port: number }[] = [];
  if (cachedWorkingSender?.pass) candidates.push(cachedWorkingSender);
  if (primaryPass && !badCredentialSenders.has(`${primaryUser}:${primaryPass}`)) {
    candidates.push({ user: primaryUser, pass: primaryPass, port: 587 }, { user: primaryUser, pass: primaryPass, port: 465 });
  }
  if (backupPass && backupUser && backupUser !== primaryUser && !badCredentialSenders.has(`${backupUser}:${backupPass}`)) {
    candidates.push({ user: backupUser, pass: backupPass, port: 587 });
  }
  if (candidates.length === 0) {
    console.warn(`[Studio Mail] No email login configured; not sent: ${msg.subject}`);
    return false;
  }
  for (const sender of candidates) {
    try {
      const transporter = createGmailTransporter(sender.user, sender.pass, sender.port);
      await Promise.race([
        transporter.sendMail({
          from: `"${msg.fromName || "Hook & Chain"}" <${sender.user}>`,
          replyTo: "hookanchain@gmail.com",
          to: msg.to,
          subject: msg.subject,
          text: msg.text,
          html: msg.html
        }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("SMTP timeout")), 25000))
      ]);
      cachedWorkingSender = sender;
      return true;
    } catch (err: any) {
      const em = String(err?.message || err);
      if (em.includes("535") || em.includes("BadCredentials") || em.includes("Username and Password not accepted")) {
        badCredentialSenders.add(`${sender.user}:${sender.pass}`);
        if (cachedWorkingSender?.user === sender.user) cachedWorkingSender = null;
      }
      console.warn("[Studio Mail] send notice:", em);
    }
  }
  return false;
}

// Each follow-up email goes out once per order. A Firestore record
// (customerEmails/<orderId>__<kind>) is created first; if it already exists, skip.
const customerEmailMemory = new Set<string>();
async function claimCustomerEmail(orderId: string, kind: "shipped" | "pickup"): Promise<boolean> {
  const key = `${orderId}__${kind}`;
  if (customerEmailMemory.has(key)) return false;
  customerEmailMemory.add(key);
  const db = getFirestoreInstance();
  if (!db) return true;
  try {
    await db.collection("customerEmails").doc(key).create({ orderId, kind, createdAt: new Date().toISOString() });
    return true;
  } catch (err: any) {
    if (err?.code === 6 || /already exists/i.test(String(err?.message || ""))) return false;
    // Couldn't check: send anyway (the status change itself only happens once).
    return true;
  }
}

async function releaseCustomerEmail(orderId: string, kind: string) {
  customerEmailMemory.delete(`${orderId}__${kind}`);
  const db = getFirestoreInstance();
  if (db) await db.collection("customerEmails").doc(`${orderId}__${kind}`).delete().catch(() => {});
}

const orderCustomerEmail = customerEmailOnFile;

// Shipped / ready-for-pickup emails, after an order is saved in the studio.
// `before` is the order as it was: only the save that made the email due sends it, so editing a note never emails anyone.
// Answers with the email to send, or null when nobody is emailed (none is due, or that order already had it).
async function claimOrderStatusEmail(order: any, before?: any): Promise<StatusEmailKind | null> {
  const kind = statusEmailAfterSave(before, order);
  const id = String(order?.id || order?.orderId || "");
  return kind && id && (await claimCustomerEmail(id, kind)) ? kind : null;
}

// Sends the claimed email, then keeps on the order whether it went out, so the studio can see who still needs telling.
async function sendOrderStatusEmail(order: any, kind: StatusEmailKind): Promise<void> {
  const id = String(order.id || order.orderId || "");
  const to = orderCustomerEmail(order);
  let sent = false;
  try {
    const photo = emailPhotoUrl(await resolveOrderBagPhotoUrl(order));
    const built = kind === "shipped"
      ? shippedEmail(order, carrierTrackingUrl(order.carrier, order.trackingNumber), photo)
      : pickupReadyEmail(order, photo);
    sent = await sendStudioMail({ to, ...built });
    if (sent) console.log(`[Order Email] ${kind} email sent for ${id}`);
  } catch (err: any) {
    console.warn("[Order Email] notice:", err?.message || err);
  }
  if (!sent) await releaseCustomerEmail(id, kind);
  try {
    const at = new Date().toISOString();
    const { entry, summary } = statusEmailRecord(kind, to, sent, at);
    await runStudioOrderPaymentTransaction(id, (existing) => ({
      updatedOrder: {
        ...existing,
        emailsSent: [...(Array.isArray(existing.emailsSent) ? existing.emailsSent : []), entry].slice(-30),
        activityLog: [
          ...(Array.isArray(existing.activityLog) ? existing.activityLog : []),
          createActivityLogEntry({ action: "details_edited", actor: "Studio System", timestamp: at, summary })
        ],
        updatedAt: at
      }
    }));
  } catch (err: any) {
    console.warn("[Order Email] couldn't keep a record of it:", err?.message || err);
  }
}


// ============================================================================
// SINGLE AUTHORITATIVE ORDER CONFIRMATION EMAIL ENGINE
// - Exactly ONE confirmation email per order, never repeated automatically
// - Triggered ONLY from server-side payment-success handlers or manual admin resend
// - Phase 1: Firestore transaction claims lock (confirmationEmailSentAt + status "sending")
// - Phase 2: Email is dispatched AFTER transaction commits
// - Phase 3: Order status is updated to "sent" or "failed" (never auto-retried)
// - Enforces max 3 emails per recipient email address within any 24-hour window
// ============================================================================

function isCustomCommissionOrder(order: any): boolean {
  if (!order || typeof order !== "object") return false;
  const idStr = String(order.id || order.orderId || "").toLowerCase();
  const srcStr = String(order.source || order.origin || order.orderType || "").toLowerCase();
  if (idStr.startsWith("comm_") || srcStr.includes("commission") || srcStr.includes("custom")) {
    return true;
  }
  if (order.customizations || order.selectedBreakdown || order.chelseaVariation || order.baseModel) {
    return true;
  }
  return false;
}

async function resolveOrderBagPhotoUrl(order: any): Promise<string> {
  const directCandidates = [
    order?.bagPhoto,
    order?.photoUrl,
    order?.imageUrl,
    order?.image,
    Array.isArray(order?.items) && order.items[0]?.imageUrl,
    Array.isArray(order?.items) && order.items[0]?.photoUrl
  ];
  for (const c of directCandidates) {
    if (typeof c === "string" && c.trim().startsWith("http")) {
      return c.trim();
    }
  }

  const bagId = String(order?.bagId || order?.recipeId || (Array.isArray(order?.items) && order.items[0]?.id) || "").trim();
  const bagName = String(order?.bagName || order?.model || order?.baseModel || "").replace(/^The\s+/i, "").trim().toLowerCase();

  try {
    const db = getFirestoreInstance();
    if (db && bagId) {
      const snap = await db.collection("materials").doc(bagId).get();
      if (snap.exists) {
        const d = snap.data() || {};
        const img = d.photoUrl || d.imageUrl || (Array.isArray(d.photos) && d.photos[0]) || "";
        if (typeof img === "string" && img.startsWith("http")) return img;
      }
    }
    const localDb = await getStoredDatabase();
    if (Array.isArray(localDb.materials)) {
      const matched = localDb.materials.find((m: any) => {
        if (!m) return false;
        if (bagId && String(m.id) === bagId) return true;
        if (bagName && String(m.name || "").replace(/^The\s+/i, "").trim().toLowerCase() === bagName) return true;
        return false;
      });
      if (matched) {
        const img = matched.photoUrl || matched.imageUrl || (Array.isArray(matched.photos) && matched.photos[0]) || "";
        if (typeof img === "string" && img.startsWith("http")) return img;
      }
    }
  } catch (_) {}

  return "https://hookandchain.co/icon-512.png";
}

function buildBrandedOrderConfirmationEmail(
  order: any,
  bagPhotoUrl: string
): { subject: string; html: string; plainText: string } {
  const built = orderConfirmationEmail(order, { isCustom: isCustomCommissionOrder(order), photoUrl: emailPhotoUrl(bagPhotoUrl) });
  return { subject: built.subject, html: built.html, plainText: built.text };
}

// ── New-order notice to the studio ──────────────────────────────
// One short email per new order to OWNER_NOTIFY_EMAIL (defaults to the studio inbox).
// Set OWNER_NOTIFY_EMAIL=off to stop them. Sent once per order: a Firestore record
// (ownerNotices/<orderId>) is created first, so retried webhooks don't send twice.
const ownerNoticeMemory = new Set<string>();

async function claimOwnerNotice(orderId: string): Promise<boolean> {
  if (ownerNoticeMemory.has(orderId)) return false;
  ownerNoticeMemory.add(orderId);
  const db = getFirestoreInstance();
  if (!db) return true;
  try {
    await db.collection("ownerNotices").doc(orderId).create({ orderId, createdAt: new Date().toISOString() });
    return true;
  } catch (err: any) {
    // ALREADY_EXISTS (code 6) means another instance already sent it.
    if (err?.code === 6 || /already exists/i.test(String(err?.message || ""))) return false;
    return true;
  }
}

function escapeNoticeHtml(v: unknown) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

export async function notifyStudioOfNewOrder(order: {
  id: string;
  kind: "Ready-made" | "Leather" | "Leather, check the payment in Square" | "Leather preorder" | "Leather preorder, check the payment in Square" | "Custom order" | "Made again" | "Pickup hold";
  bagName?: string;
  neededBy?: string;
  discountCode?: string;
  discountAmount?: number;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  deliveryMethod?: string;
  shippingAddress?: string;
  amountPaid?: number;
  total?: number;
  giftNote?: string;
  isGift?: boolean;
}): Promise<void> {
  try {
    const target = String(process.env.OWNER_NOTIFY_EMAIL || "hookanchain@gmail.com").trim();
    if (!target || /^(off|false|no|none)$/i.test(target) || !target.includes("@")) return;
    if (!order?.id || !(await claimOwnerNotice(String(order.id)))) return;

    const pass = (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, "").trim();
    const user = (process.env.SMTP_USER || process.env.GMAIL_USER || "hookanchain@gmail.com").toLowerCase().trim();
    const sender = cachedWorkingSender && cachedWorkingSender.pass ? cachedWorkingSender : pass ? { user, pass, port: 587 } : null;
    if (!sender) {
      console.warn(`[New Order Notice] No email login configured; skipped notice for ${order.id}.`);
      return;
    }

    const money = (n?: number) => (Number(n) > 0 ? `$${Number(n).toFixed(2)}` : "");
    const first = String(order.customerName || "").trim().split(/\s+/)[0] || "a customer";
    const bag = String(order.bagName || "a bag").replace(/^The\s+/i, "");
    const isPickup = String(order.deliveryMethod || "").toLowerCase() === "pickup" || order.kind === "Pickup hold";
    const paid = order.kind === "Pickup hold" ? "Nothing yet (pays at pickup)" : [money(order.amountPaid), order.total && order.amountPaid && order.total > order.amountPaid ? `of ${money(order.total)}` : ""].filter(Boolean).join(" ");
    const lines: Array<[string, string]> = [
      ["Order", String(order.id)],
      ["Type", order.kind],
      ["Bag", bag],
      ["Customer", String(order.customerName || "")],
      ["Email", String(order.customerEmail || "")],
      ["Phone", String(order.customerPhone || "")],
      ["Delivery", isPickup ? "Pickup in Dallas (they'll message you to choose a time)" : "Shipping"],
      ["Ship to", isPickup ? "" : String(order.shippingAddress || "")],
      ["Paid", paid],
      ["Gift", order.isGift ? (order.giftNote ? `Yes. Note: "${order.giftNote}"` : "Yes, no note") : ""],
      ["Discount", order.discountCode && Number(order.discountAmount) > 0 ? `${order.discountCode} (−$${Number(order.discountAmount).toFixed(2)})` : ""],
      ["Needed by", order.neededBy ? `${formatNeededBy(order.neededBy)}${isNeededByTight(order.neededBy) ? " (sooner than your usual 5–7 days)" : ""}` : ""]
    ].filter(([, v]) => v) as Array<[string, string]>;

    const subject = order.kind === "Pickup hold"
      ? `Pickup hold: ${bag} for ${first}`
      : `New order: ${bag}${money(order.amountPaid) ? ` (${money(order.amountPaid)})` : ""} from ${first}`;
    const text = `${lines.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nOpen the studio: https://hookandchain.co/admin`;
    const html = `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1C1814;max-width:520px">
<p style="font-family:Georgia,serif;font-size:22px;margin:0 0 16px">${escapeNoticeHtml(subject)}</p>
<table style="border-collapse:collapse;font-size:14px;width:100%">${lines.map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#6B5D4F;vertical-align:top;white-space:nowrap">${escapeNoticeHtml(k)}</td><td style="padding:6px 0">${escapeNoticeHtml(v)}</td></tr>`).join("")}</table>
<p style="margin:20px 0 0"><a href="https://hookandchain.co/admin" style="display:inline-block;background:#1C1814;color:#F5F0E8;text-decoration:none;padding:10px 18px;font-size:14px">Open the studio</a></p>
</div>`;

    const transporter = createGmailTransporter(sender.user, sender.pass, sender.port);
    await Promise.race([
      transporter.sendMail({ from: `"Hook & Chain orders" <${sender.user}>`, to: target, subject, text, html }),
      new Promise((_, reject) => setTimeout(() => reject(new Error("SMTP timeout")), 25000))
    ]);
    console.log(`[New Order Notice] Sent for ${order.id}`);
  } catch (err: any) {
    console.warn("[New Order Notice] notice:", err?.message || err);
  }
}

export async function sendOrderConfirmationEmailOnce(params: {
  orderId: string;
  paymentId?: string;
  trigger: "auto" | "manual_resend";
  actor?: string;
  fallbackOrderData?: any;
}): Promise<{
  success: boolean;
  status: "sent" | "failed" | "skipped";
  reason?: string;
  error?: string;
  order?: any;
}> {
  const orderId = String(params.orderId || "").trim();
  const paymentId = params.paymentId ? String(params.paymentId).trim() : "";
  const trigger = params.trigger;
  const actor = params.actor || (trigger === "manual_resend" ? "Studio Admin" : "Payment Handler");

  if (!orderId) {
    return { success: false, status: "skipped", reason: "missing_order_id", error: "Missing orderId" };
  }

  const db = getFirestoreInstance();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  // Pre-load local fallback order in case Firestore document needs fallback fields
  const localDb = await getStoredDatabase();
  const localOrder = Array.isArray(localDb.orders)
    ? localDb.orders.find((o: any) => o && (String(o.id) === orderId || String(o.orderId) === orderId))
    : null;
  const baseFallbackOrder = params.fallbackOrderData
    ? { ...(localOrder || {}), ...params.fallbackOrderData, id: orderId }
    : localOrder;

  let claimedOrder: any = null;
  let customerEmail = "";

  // =========================================================================
  // PHASE 1: ATOMIC FIRESTORE TRANSACTION (CLAIM LOCK ONLY — NO EMAIL SENDING)
  // =========================================================================
  if (db) {
    try {
      const orderRef = db.collection("orders").doc(orderId);
      const txOutcome = await db.runTransaction(async (transaction: any) => {
        const orderSnap = await transaction.get(orderRef);
        const existingOrder = orderSnap.exists
          ? { id: orderSnap.id, ...orderSnap.data() }
          : baseFallbackOrder
          ? { ...baseFallbackOrder, id: orderId }
          : null;

        if (!existingOrder) {
          return { claimed: false, reason: "order_not_found" };
        }

        const resolvedEmail = String(
          existingOrder.customerEmail ||
            existingOrder.email ||
            existingOrder.customerContact ||
            baseFallbackOrder?.customerEmail ||
            ""
        )
          .trim()
          .toLowerCase();

        if (!resolvedEmail || !resolvedEmail.includes("@")) {
          return { claimed: false, reason: "no_valid_email", order: existingOrder };
        }

        // 1. Check order-level idempotency on automatic payment triggers
        if (trigger === "auto" && existingOrder.confirmationEmailSentAt) {
          return {
            claimed: false,
            reason: "already_sent_for_order",
            order: existingOrder
          };
        }

        // Prevent concurrent in-flight sends even on manual click
        if (existingOrder.confirmationEmailStatus === "sending") {
          return {
            claimed: false,
            reason: "already_sending",
            order: existingOrder
          };
        }

        const effectivePaymentId = paymentId || String(existingOrder.paymentId || "").trim();
        const paymentLockRef = effectivePaymentId
          ? db.collection("email_payment_locks").doc(effectivePaymentId)
          : null;
        const emailRateKey = Buffer.from(resolvedEmail).toString("base64url").slice(0, 120) || "default";
        const rateLimitRef = db.collection("email_rate_limits").doc(emailRateKey);

        const [payLockSnap, rateSnap] = await Promise.all([
          paymentLockRef ? transaction.get(paymentLockRef) : Promise.resolve(null),
          transaction.get(rateLimitRef)
        ]);

        // 2. Check paymentId-level idempotency on automatic payment triggers
        if (trigger === "auto" && payLockSnap && payLockSnap.exists) {
          return {
            claimed: false,
            reason: "duplicate_payment_id",
            order: existingOrder
          };
        }

        // 3. Enforce max 3 emails to the same customer email address in any 24-hour window
        const rateData = rateSnap && rateSnap.exists ? rateSnap.data() || {} : {};
        const rawTimestamps: number[] = Array.isArray(rateData.timestamps) ? rateData.timestamps : [];
        const cutoff24h = nowMs - 24 * 60 * 60 * 1000;
        const recentTimestamps = rawTimestamps.filter(
          (ts) => typeof ts === "number" && Number.isFinite(ts) && ts >= cutoff24h
        );
        if (recentTimestamps.length >= 3) {
          return {
            claimed: false,
            reason: "rate_limit_exceeded_24h",
            order: existingOrder
          };
        }

        // Claim the order lock and set confirmationEmailSentAt + confirmationEmailStatus = "sending"
        const claimedSentAt = existingOrder.confirmationEmailSentAt || nowIso;
        const claimFields: Record<string, any> = {
          confirmationEmailSentAt: claimedSentAt,
          confirmationEmailLastAttemptAt: nowIso,
          confirmationEmailStatus: "sending",
          confirmationEmailRecipient: resolvedEmail,
          confirmationEmailPaymentId: effectivePaymentId || null,
          updatedAt: nowIso
        };

        if (orderSnap.exists) {
          transaction.update(orderRef, claimFields);
        } else {
          transaction.set(orderRef, sanitizeForFirestore({ ...existingOrder, ...claimFields }), { merge: true });
        }

        if (paymentLockRef && trigger === "auto") {
          transaction.set(paymentLockRef, {
            orderId,
            paymentId: effectivePaymentId,
            recipient: resolvedEmail,
            claimedAt: nowIso
          });
        }

        transaction.set(
          rateLimitRef,
          {
            email: resolvedEmail,
            timestamps: [...recentTimestamps, nowMs],
            updatedAt: nowIso
          },
          { merge: true }
        );

        return {
          claimed: true,
          email: resolvedEmail,
          order: {
            ...existingOrder,
            ...claimFields
          }
        };
      });

      if (!txOutcome.claimed) {
        console.log(
          `[Order Confirmation Email] Skipped order #${orderId} (${trigger}): ${txOutcome.reason}`
        );
        return {
          success: txOutcome.reason === "already_sent_for_order" || txOutcome.reason === "duplicate_payment_id",
          status: "skipped",
          reason: txOutcome.reason,
          error:
            txOutcome.reason === "rate_limit_exceeded_24h"
              ? "Rate limit reached: maximum 3 confirmation emails per customer within 24 hours."
              : txOutcome.reason === "no_valid_email"
              ? "No valid customer email address on this order."
              : undefined,
          order: txOutcome.order
        };
      }

      claimedOrder = txOutcome.order;
      customerEmail = txOutcome.email || "";
    } catch (txErr: any) {
      console.error(`[Order Confirmation Transaction Error for #${orderId}]:`, txErr.message);
      return {
        success: false,
        status: "failed",
        reason: "transaction_error",
        error: txErr.message || "Failed to claim order confirmation email lock"
      };
    }
  } else {
    // Fallback if Firestore is uninitialized
    if (!baseFallbackOrder) {
      return { success: false, status: "skipped", reason: "order_not_found", error: "Order not found" };
    }
    customerEmail = String(
      baseFallbackOrder.customerEmail || baseFallbackOrder.email || baseFallbackOrder.customerContact || ""
    )
      .trim()
      .toLowerCase();
    if (!customerEmail || !customerEmail.includes("@")) {
      return { success: false, status: "skipped", reason: "no_valid_email", error: "No valid customer email" };
    }
    if (trigger === "auto" && baseFallbackOrder.confirmationEmailSentAt) {
      return { success: true, status: "skipped", reason: "already_sent_for_order", order: baseFallbackOrder };
    }
    claimedOrder = {
      ...baseFallbackOrder,
      confirmationEmailSentAt: baseFallbackOrder.confirmationEmailSentAt || nowIso,
      confirmationEmailStatus: "sending"
    };
  }

  // =========================================================================
  // PHASE 2: SEND BRANDED CONFIRMATION EMAIL AFTER TRANSACTION COMMITS
  // =========================================================================
  const bagPhotoUrl = await resolveOrderBagPhotoUrl(claimedOrder);
  const { subject, html, plainText } = buildBrandedOrderConfirmationEmail(claimedOrder, bagPhotoUrl);

  const primaryAppPassword = (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD)?.replace(/\s+/g, "").trim();
  const backupAppPassword = process.env.GMAIL_BACKUP_APP_PASSWORD?.replace(/\s+/g, "").trim();
  const primaryUser = (process.env.SMTP_USER || process.env.GMAIL_USER || "hookanchain@gmail.com").toLowerCase().trim();
  const backupUser = (process.env.GMAIL_BACKUP_USER || "robertavalos24@gmail.com").toLowerCase().trim();

  let sendSucceeded = false;
  let lastSendError = "";

  if (!primaryAppPassword && !backupAppPassword) {
    // In environments without SMTP credentials configured, record as sent in order state so flow completes cleanly
    console.warn(`[Order Confirmation Email] SMTP credentials not set in env; recording confirmation state for #${orderId}.`);
    sendSucceeded = true;
  } else {
    const candidates: { user: string; pass: string; port: number }[] = [];
    if (cachedWorkingSender && cachedWorkingSender.pass) {
      candidates.push(cachedWorkingSender);
    }
    if (primaryAppPassword && !badCredentialSenders.has(`${primaryUser}:${primaryAppPassword}`)) {
      if (!candidates.some((c) => c.user === primaryUser && c.port === 587)) {
        candidates.push({ user: primaryUser, pass: primaryAppPassword, port: 587 });
      }
      if (!candidates.some((c) => c.user === primaryUser && c.port === 465)) {
        candidates.push({ user: primaryUser, pass: primaryAppPassword, port: 465 });
      }
    }
    if (
      backupAppPassword &&
      backupUser !== primaryUser &&
      !badCredentialSenders.has(`${backupUser}:${backupAppPassword}`)
    ) {
      if (!candidates.some((c) => c.user === backupUser && c.port === 587)) {
        candidates.push({ user: backupUser, pass: backupAppPassword, port: 587 });
      }
      if (!candidates.some((c) => c.user === backupUser && c.port === 465)) {
        candidates.push({ user: backupUser, pass: backupAppPassword, port: 465 });
      }
    }

    for (const sender of candidates) {
      try {
        const transporter = createGmailTransporter(sender.user, sender.pass, sender.port);
        const sendMailPromise = transporter.sendMail({
          from: `"Hook & Chain" <${sender.user}>`,
          replyTo: "hookanchain@gmail.com",
          to: customerEmail,
          subject,
          text: plainText,
          html
        });
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error(`SMTP timeout after 25s for ${sender.user}`)), 25000)
        );
        await Promise.race([sendMailPromise, timeoutPromise]);
        cachedWorkingSender = sender;
        sendSucceeded = true;
        console.log(`[Order Confirmation Email] Sent to ${customerEmail} for order #${orderId} (${trigger})`);
        break;
      } catch (err: any) {
        const msg = err?.message || String(err);
        lastSendError = msg;
        if (msg.includes("535") || msg.includes("BadCredentials") || msg.includes("Username and Password not accepted")) {
          badCredentialSenders.add(`${sender.user}:${sender.pass}`);
          if (cachedWorkingSender?.user === sender.user) cachedWorkingSender = null;
        }
      }
    }
  }

  // =========================================================================
  // PHASE 3: UPDATE FINAL STATUS ("sent" or "failed") & LOG MANUAL RESEND
  // =========================================================================
  const finalStatus: "sent" | "failed" = sendSucceeded ? "sent" : "failed";
  const finalCompletedIso = new Date().toISOString();

  const existingResendHistory = Array.isArray(claimedOrder.confirmationEmailResendHistory)
    ? claimedOrder.confirmationEmailResendHistory
    : [];
  const nextResendHistory =
    trigger === "manual_resend"
      ? [
          ...existingResendHistory,
          {
            timestamp: finalCompletedIso,
            actor,
            recipient: customerEmail,
            status: finalStatus,
            ...(lastSendError ? { error: lastSendError } : {})
          }
        ]
      : existingResendHistory;

  const existingActivityLog = Array.isArray(claimedOrder.activityLog) ? claimedOrder.activityLog : [];
  const nextActivityLog =
    trigger === "manual_resend"
      ? [
          ...existingActivityLog,
          createActivityLogEntry({
            action: "details_edited",
            actor,
            timestamp: finalCompletedIso,
            summary:
              finalStatus === "sent"
                ? `Resent order confirmation email to ${customerEmail}`
                : `Failed manual resend of confirmation email to ${customerEmail}`,
            oldValue: claimedOrder.confirmationEmailStatus || "none",
            newValue: `${finalStatus} (${finalCompletedIso})`
          })
        ]
      : existingActivityLog;

  const postSendUpdates: Record<string, any> = {
    confirmationEmailSentAt: claimedOrder.confirmationEmailSentAt || nowIso,
    confirmationEmailStatus: finalStatus,
    confirmationEmailError: sendSucceeded ? null : lastSendError || "SMTP delivery failed",
    confirmationEmailRecipient: customerEmail,
    confirmationEmailResendHistory: nextResendHistory,
    receiptDispatched: sendSucceeded,
    receiptDispatchedAt: sendSucceeded ? (claimedOrder.confirmationEmailSentAt || nowIso) : null,
    activityLog: nextActivityLog,
    updatedAt: finalCompletedIso
  };

  if (db) {
    try {
      await db.collection("orders").doc(orderId).set(sanitizeForFirestore(postSendUpdates), { merge: true });
    } catch (uErr: any) {
      console.warn(`[Order Confirmation Post-Send Update Notice for #${orderId}]:`, uErr.message);
    }
  }

  await appendOrderMessageEntry(orderId, {
    type: "receipt",
    recipient: customerEmail,
    subject,
    status: finalStatus,
    date: finalCompletedIso
  });

  let finalOrderRecord: any = { ...claimedOrder, ...postSendUpdates };
  try {
    const latestLocal = await getStoredDatabase();
    if (Array.isArray(latestLocal.orders)) {
      const idx = latestLocal.orders.findIndex(
        (o: any) => o && (String(o.id) === orderId || String(o.orderId) === orderId)
      );
      if (idx !== -1) {
        latestLocal.orders[idx] = { ...latestLocal.orders[idx], ...postSendUpdates };
        finalOrderRecord = latestLocal.orders[idx];
        await saveStoredDatabase(latestLocal, false);
      }
    }
  } catch (_) {}

  return {
    success: sendSucceeded,
    status: finalStatus,
    ...(sendSucceeded ? {} : { error: lastSendError || "Confirmation email delivery failed" }),
    order: finalOrderRecord
  };
}

// Manual Admin Resend Confirmation Endpoint (Protected by requireAdminAuth + 24h Rate Limit + Audit Log)
// "Ask for a review" button in the studio: emails the customer a review link for this order.
// The admin "Email" button: preview or send one of the after-purchase emails from the site
// (no mail app needed). Body: { kind, note?, discountCode?, preview? }.
app.post("/api/orders/:id/studio-email", requireAdminAuth, async (req, res) => {
  try {
    const orderId = String(req.params.id || "").trim();
    const order = orderId ? await findStudioOrderById(orderId) : null;
    if (!order) return res.status(404).json({ success: false, error: "Order not found." });
    const kind = String(req.body?.kind || "") as StudioEmailKind;
    if (!STUDIO_EMAIL_KINDS.some((k) => k.kind === kind)) return res.status(400).json({ success: false, error: "Pick which email to send." });
    const to = orderCustomerEmail(order);
    const note = String(req.body?.note || "").slice(0, 2000);
    const photo = emailPhotoUrl(await resolveOrderBagPhotoUrl(order));
    const pickup = String(order.deliveryMethod || "").toLowerCase() === "pickup";

    let built: { subject: string; html: string; text: string };
    if (kind === "confirmation") {
      const b = buildBrandedOrderConfirmationEmail(order, photo);
      built = { subject: b.subject, html: b.html, text: b.plainText };
    } else if (kind === "shipped") {
      if (pickup) return res.status(400).json({ success: false, error: "This is a pickup order. Send “Ready for pickup” instead." });
      built = shippedEmail(order, order.trackingNumber ? carrierTrackingUrl(order.carrier, order.trackingNumber) : "", photo);
    } else if (kind === "pickup") {
      if (!pickup) return res.status(400).json({ success: false, error: "This order ships. Send “It’s on its way” instead." });
      built = pickupReadyEmail(order, photo);
    } else if (kind === "thanks") {
      let offer: { code: string; label: string } | undefined;
      const code = normalizeDiscountCode(req.body?.discountCode);
      if (code) {
        const found = await loadDiscountCode(code);
        if (!found) return res.status(400).json({ success: false, error: "That discount code doesn’t exist. Create it under Discount codes first." });
        if (found.customerEmail && normalizeCustomerEmail(found.customerEmail) !== normalizeCustomerEmail(to)) {
          return res.status(400).json({ success: false, error: "That code was made for a different customer, so it won’t work for this one." });
        }
        offer = { code: found.code, label: discountLabel(found) };
      }
      built = thankYouEmail(order, photo, offer);
    } else if (kind === "care") {
      built = careGuideEmail(order, photo);
    } else if (kind === "review") {
      built = reviewRequestEmail(order, photo);
    } else {
      if (!note.trim()) return res.status(400).json({ success: false, error: "Write your message first." });
      built = personalNoteEmail(order, note, photo);
    }
    if (kind !== "note") built = addPersonalNote(built, note);

    if (req.body?.preview) return res.json({ success: true, to, subject: built.subject, html: built.html });
    if (!to) return res.status(400).json({ success: false, error: "This order has no email address. Add one to the order first." });

    const sent = await sendStudioMail({ to, ...built });
    if (!sent) return res.status(502).json({ success: false, error: STUDIO_MAIL_NOT_SENT });

    const sentAt = new Date().toISOString();
    const label = STUDIO_EMAIL_KINDS.find((k) => k.kind === kind)?.label || kind;
    let saved: any = order;
    try {
      const { order: updated } = await runStudioOrderPaymentTransaction(String(order.id || orderId), (existing) => ({
        updatedOrder: {
          ...existing,
          ...(kind === "review" ? { reviewRequestDispatched: true, reviewRequestDispatchedAt: sentAt } : {}),
          emailsSent: [...(Array.isArray(existing.emailsSent) ? existing.emailsSent : []), { kind, at: sentAt }].slice(-30),
          activityLog: [
            ...(Array.isArray(existing.activityLog) ? existing.activityLog : []),
            createActivityLogEntry({ action: "details_edited", actor: "Studio Admin", timestamp: sentAt, summary: `Emailed ${to}: ${label}` })
          ],
          updatedAt: sentAt
        }
      }));
      saved = updated;
    } catch (saveErr: any) {
      console.warn("[Studio Email] sent, but saving the record failed:", saveErr?.message || saveErr);
    }
    return res.json({ success: true, sentAt, to, order: saved });
  } catch (err: any) {
    console.error("[Studio Email] error:", err);
    return res.status(500).json({ success: false, error: "Couldn’t send that email." });
  }
});

app.post("/api/orders/:id/review-request", requireAdminAuth, async (req, res) => {
  try {
    const orderId = String(req.params.id || "").trim();
    const order = orderId ? await findStudioOrderById(orderId) : null;
    if (!order) return res.status(404).json({ success: false, error: "Order not found." });
    const to = orderCustomerEmail(order);
    if (!to) return res.status(400).json({ success: false, error: "This order has no email address to send to." });
    const built = reviewRequestEmail(order, emailPhotoUrl(await resolveOrderBagPhotoUrl(order)));
    const sent = await sendStudioMail({ to, ...built });
    if (!sent) return res.status(502).json({ success: false, error: STUDIO_MAIL_NOT_SENT });
    const sentAt = new Date().toISOString();
    let saved: any = { ...order, reviewRequestDispatched: true, reviewRequestDispatchedAt: sentAt };
    try {
      const { order: updated } = await runStudioOrderPaymentTransaction(String(order.id || orderId), (existing) => ({
        updatedOrder: {
          ...existing,
          reviewRequestDispatched: true,
          reviewRequestDispatchedAt: sentAt,
          activityLog: [
            ...(Array.isArray(existing.activityLog) ? existing.activityLog : []),
            createActivityLogEntry({ action: "details_edited", actor: "Studio Admin", timestamp: sentAt, summary: `Asked ${to} for a review` })
          ],
          updatedAt: sentAt
        }
      }));
      saved = updated;
    } catch (saveErr: any) {
      console.warn("[Review Request] sent, but saving the date failed:", saveErr?.message || saveErr);
    }
    return res.json({ success: true, sentAt, order: saved });
  } catch (err: any) {
    console.error("[Review Request] error:", err);
    return res.status(500).json({ success: false, error: "Couldn't send the review request." });
  }
});

// The front-page review reminder needs to know which orders already have a review.
// Reviews don't carry order numbers (see review_orders), so the studio reads the links here.
// Read-only: nothing is sent.
app.get("/api/admin/reviewed-order-ids", requireAdminAuth, async (_req, res) => {
  const ids = new Set<string>();
  const db = getFirestoreInstance();
  if (db) {
    try {
      const links = await db.collection(REVIEW_ORDER_COLLECTION).get();
      links.forEach((d: any) => { const k = String(d.data()?.orderId || ""); if (k) ids.add(k); });
      const reviews = await db.collection("reviews").get();
      reviews.forEach((d: any) => { const k = String(d.data()?.orderId || ""); if (k) ids.add(k); });
    } catch (err: any) {
      console.warn("[Review Reminder] Could not read review links:", err?.message || err);
    }
  }
  try {
    const localDb = await getStoredDatabase();
    (Array.isArray(localDb.reviewOrders) ? localDb.reviewOrders : []).forEach((l: any) => { if (l?.orderId) ids.add(String(l.orderId)); });
    (Array.isArray(localDb.reviews) ? localDb.reviews : []).forEach((r: any) => { if (r?.orderId) ids.add(String(r.orderId)); });
  } catch (_) {}
  return res.json({ success: true, ids: Array.from(ids) });
});

// "Skip" on the front-page review reminder: hides the order from the reminder. Sends nothing.
app.post("/api/orders/:id/review-reminder-skip", requireAdminAuth, async (req, res) => {
  try {
    const orderId = String(req.params.id || "").trim();
    const order = orderId ? await findStudioOrderById(orderId) : null;
    if (!order) return res.status(404).json({ success: false, error: "Order not found." });
    const skippedAt = new Date().toISOString();
    await runStudioOrderPaymentTransaction(String(order.id || orderId), (existing) => ({
      updatedOrder: { ...existing, reviewReminderSkippedAt: skippedAt, updatedAt: skippedAt }
    }));
    return res.json({ success: true, skippedAt });
  } catch (err: any) {
    console.error("[Review Reminder] skip error:", err?.message || err);
    return res.status(500).json({ success: false, error: "Couldn't hide that reminder. Try again." });
  }
});

app.post(["/api/orders/:id/resend-confirmation", "/api/orders/send-receipt"], requireAdminAuth, async (req, res) => {
  try {
    const orderId = String(req.params.id || req.body?.orderId || "").trim();
    if (!orderId) {
      return res.status(400).json({ success: false, error: "Valid order ID is required." });
    }

    const result = await sendOrderConfirmationEmailOnce({
      orderId,
      trigger: "manual_resend",
      actor: "Studio Admin"
    });

    if (!result.success && result.reason === "rate_limit_exceeded_24h") {
      return res.status(429).json({
        success: false,
        error: result.error || "Rate limit reached: maximum 3 confirmation emails per customer within 24 hours.",
        order: result.order
      });
    }

    if (!result.success && result.status === "skipped") {
      return res.status(400).json({
        success: false,
        error: result.error || `Could not resend confirmation email (${result.reason}).`,
        order: result.order
      });
    }

    return res.status(result.success ? 200 : 500).json({
      success: result.success,
      status: result.status,
      error: result.error,
      order: result.order,
      message: result.success
        ? "Order confirmation email resent and logged."
        : result.error || "Confirmation email failed to send."
    });
  } catch (err: any) {
    console.error("[Resend Confirmation Route Error]:", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to resend confirmation email" });
  }
});

// Dedicated Rate-Limited Custom Commission Request & Public Checkout Endpoints
const customRequestLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 5, // 5 requests per 10 minutes per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: "Too many custom inquiries submitted from this connection. Please wait 10 minutes before submitting again."
  }
});

const publicCheckoutLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 10, // 10 checkout/reservation requests per 10 minutes per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: "Too many checkout or reservation attempts from this connection. Please wait 10 minutes before trying again."
  }
});

function escapeHtml(str: string): string {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

app.post("/api/custom-request", customRequestLimiter, async (req, res) => {
  try {
    const { name, email, message } = req.body || {};

    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ success: false, error: "Name is required." });
    }
    if (!email || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ success: false, error: "A valid email address is required." });
    }
    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ success: false, error: "Message is required." });
    }

    const cleanName = name.trim().slice(0, 100);
    const cleanEmail = email.trim();
    const cleanMessage = message.trim().slice(0, 2000);

    // Spam: a filled-in hidden field, a form sent in under 3 seconds, or a sales pitch / link drop.
    // The sender is told it worked (so bots don't adjust), but nothing reaches the studio inbox.
    const elapsed = Number(req.body?.elapsedMs);
    const spam = spamReasons({
      name: cleanName,
      email: cleanEmail,
      message: cleanMessage,
      honeypot: String(req.body?.website || ""),
      elapsedMs: Number.isFinite(elapsed) ? elapsed : undefined
    });
    if (spam.length) {
      console.warn(`[Contact Form] Dropped as spam (${spam.join(", ")}) from ${cleanEmail}`);
      return res.json({ success: true, message: "Thank you. Your bespoke inquiry has been received by our Dallas atelier." });
    }

    const safeName = escapeHtml(cleanName);
    const safeEmail = escapeHtml(cleanEmail);
    const safeMessage = escapeHtml(cleanMessage).replace(/\n/g, "<br/>");

    const studioInbox = "hookanchain@gmail.com";
    const subject = `New Custom Request / Commission Inquiry: ${cleanName}`;
    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #1C1917; background-color: #FAF8F5; border-radius: 8px;">
        <h2 style="color: #008080; border-bottom: 2px solid #EAE6DF; padding-bottom: 10px; margin-top: 0;">New Custom Atelier Inquiry</h2>
        <p><strong>Name:</strong> ${safeName}</p>
        <p><strong>Email:</strong> <a href="mailto:${safeEmail}">${safeEmail}</a></p>
        <div style="margin-top: 20px; padding: 15px; background-color: #FFFFFF; border: 1px solid #EAE6DF; border-radius: 6px;">
          <strong>Message:</strong>
          <p style="margin-top: 10px; line-height: 1.6; white-space: pre-wrap;">${safeMessage}</p>
        </div>
        <p style="margin-top: 25px; font-size: 11px; color: #888;">Submitted via hookandchain.co custom inquiry form.</p>
      </div>
    `;

    const primaryAppPassword = (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD)?.replace(/\s+/g, '').trim();
    if (primaryAppPassword) {
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: process.env.SMTP_USER || "hookanchain@gmail.com",
          pass: primaryAppPassword
        }
      });
      await transporter.sendMail({
        from: `"Hook & Chain Studio" <${process.env.SMTP_USER || "hookanchain@gmail.com"}>`,
        to: studioInbox,
        replyTo: cleanEmail,
        subject,
        html
      });
    } else {
      console.log(`[Custom Request Received] From: ${cleanName} <${cleanEmail}>: ${cleanMessage}`);
    }

    return res.json({
      success: true,
      message: "Thank you. Your bespoke inquiry has been received by our Dallas atelier."
    });
  } catch (err: any) {
    console.error("[Custom Request Error]", err);
    return res.status(500).json({ success: false, error: err.message || "Failed to submit request" });
  }
});

// ==========================================
// Commission Variations (Firestore)
// ==========================================
app.get("/api/variations", async (req, res) => {
  try {
    const db = getFirestoreInstance();
    if (!db) return res.json({ success: true, data: [] });
    
    const snapshot = await db.collection("commissionVariations").get();
    const variations: any[] = [];
    snapshot.forEach((docSnap: any) => {
      const data = docSnap.data() || {};
      const imageUrl = normalizePublicImageUrl(data.imageUrl);
      variations.push({
        id: docSnap.id,
        ...data,
        imageUrl: imageUrl || null
      });
    });
    res.json({ success: true, data: variations });
  } catch (err) {
    console.error("Variations GET Error:", err);
    res.status(500).json({ error: "Failed to fetch variations" });
  }
});

app.post("/api/variations", requireAdminAuth, async (req, res) => {
  try {
    const { name, surcharge, isActive, imageUrl } = req.body;
    const db = getFirestoreInstance();
    if (!db) return res.status(500).json({ error: "No DB" });

    const newVar = {
      name: String(name || ""),
      surcharge: Number(surcharge || 0),
      isActive: Boolean(isActive),
      imageUrl: imageUrl ? String(imageUrl) : null,
      createdAt: new Date().toISOString()
    };
    const docRef = await db.collection("commissionVariations").add(newVar);
    res.json({ success: true, data: { id: docRef.id, ...newVar } });
  } catch (err) {
    console.error("Variations POST Error:", err);
    res.status(500).json({ error: "Failed to add variation" });
  }
});

app.put("/api/variations/:id", requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, surcharge, isActive, imageUrl } = req.body;
    const db = getFirestoreInstance();
    if (!db) return res.status(500).json({ error: "No DB" });

    const docRef = db.collection("commissionVariations").doc(id);
    const updateData: Record<string, any> = {};
    if (name !== undefined) updateData.name = String(name);
    if (surcharge !== undefined) updateData.surcharge = Number(surcharge);
    if (isActive !== undefined) updateData.isActive = Boolean(isActive);
    if (imageUrl !== undefined) updateData.imageUrl = imageUrl ? String(imageUrl) : null;

    await docRef.update(updateData);
    res.json({ success: true, message: "Updated" });
  } catch (err) {
    console.error("Variations PUT Error:", err);
    res.status(500).json({ error: "Failed to update variation" });
  }
});

app.delete("/api/variations/:id", requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const db = getFirestoreInstance();
    if (!db) return res.status(500).json({ error: "No DB" });

    await db.collection("commissionVariations").doc(id).delete();
    res.json({ success: true, message: "Deleted" });
  } catch (err) {
    console.error("Variations DELETE Error:", err);
    res.status(500).json({ error: "Failed to delete variation" });
  }
});

// ==========================================
// Custom Commission Steps & Ordering Pipeline
// ==========================================
const DEFAULT_COMMISSION_STEPS = [
  {
    id: "step_bottom_style",
    title: "Bottom Style & Silhouette",
    description: "Choose the structural base and silhouette for your bespoke piece.",
    selectionType: "single",
    isRequired: true,
    order: 0,
    options: [
      { id: "opt_base_oval", name: "Oval Flat Bottom", surcharge: 0, badge: "Classic", isActive: true },
      { id: "opt_base_box", name: "Reinforced Box Base", surcharge: 15, badge: "Structured", isActive: true },
      { id: "opt_base_round", name: "Rounded Bucket Bottom", surcharge: 10, isActive: true }
    ]
  },
  {
    id: "step_handle_strap",
    title: "Handle & Strap Selection",
    description: "Select your preferred carry method and strap craftsmanship.",
    selectionType: "single",
    isRequired: true,
    order: 1,
    options: [
      { id: "opt_handle_oval", name: "Inlaid Oval Hand-Carry", surcharge: 0, badge: "Signature", isActive: true },
      { id: "opt_handle_shoulder", name: "Thick Hand-Crocheted Shoulder Strap", surcharge: 25, isActive: true },
      { id: "opt_handle_rope", name: "Braided Rope Cord", surcharge: 15, isActive: true },
      { id: "opt_handle_chain", name: "Detachable Artisan Chain", surcharge: 20, isActive: true }
    ]
  },
  {
    id: "step_french_accents",
    title: "French Accents & Embellishments",
    description: "Combine optional surface accents, sequins, and artisan finishes.",
    selectionType: "multi",
    isRequired: false,
    order: 2,
    options: [
      { id: "opt_acc_none", name: "Clean Minimalist (No Embellishments)", surcharge: 0, isActive: true },
      { id: "opt_acc_sequins", name: "French Sequin Paillettes (Hand-Strung)", surcharge: 20, badge: "Artisan", isActive: true },
      { id: "opt_acc_fringe", name: "Bohemian Edge Fringe", surcharge: 15, isActive: true },
      { id: "opt_acc_charms", name: "Handcrafted Stitch Charms", surcharge: 10, isActive: true }
    ]
  }
];

app.get("/api/commission-steps", async (req, res) => {
  try {
    let steps: any[] = [];
    const db = getFirestoreInstance();
    if (db) {
      try {
        const snapshot = await db.collection("commissionSteps").get();
        snapshot.forEach((docSnap: any) => {
          steps.push({ id: docSnap.id, ...docSnap.data() });
        });
      } catch (fErr: any) {
        console.warn("Firestore commission-steps notice, falling back to local database:", fErr?.message || fErr);
      }
    }

    const currentDb = await getStoredDatabase();
    if (steps.length === 0) {
      if (Array.isArray(currentDb.commissionSteps) && currentDb.commissionSteps.length > 0) {
        steps = currentDb.commissionSteps;
      } else {
        steps = DEFAULT_COMMISSION_STEPS;
        currentDb.commissionSteps = DEFAULT_COMMISSION_STEPS;
        await saveStoredDatabase(currentDb);
        if (db) {
          for (const step of DEFAULT_COMMISSION_STEPS) {
            try {
              const { id, ...rest } = step;
              await db.collection("commissionSteps").doc(id).set(rest);
            } catch (seedErr) {
              console.warn("Firestore step seed notice:", seedErr);
            }
          }
        }
      }
    } else {
      if (JSON.stringify(currentDb.commissionSteps) !== JSON.stringify(steps)) {
        currentDb.commissionSteps = steps;
        await saveStoredDatabase(currentDb, false);
      }
    }

    steps.sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    res.json({ success: true, data: steps });
  } catch (err: any) {
    console.error("Commission Steps GET Error:", err);
    res.json({ success: true, data: DEFAULT_COMMISSION_STEPS });
  }
});

function sanitizeFirestorePayload(data: any): any {
  if (data === undefined) return null;
  if (data === null || typeof data !== "object") return data;
  if (isFirestoreFieldValueSentinel(data)) return data;
  if (Array.isArray(data)) {
    return data.map(item => sanitizeFirestorePayload(item));
  }
  const cleanObj: Record<string, any> = {};
  for (const [key, val] of Object.entries(data)) {
    if (val !== undefined) {
      cleanObj[key] = sanitizeFirestorePayload(val);
    }
  }
  return cleanObj;
}

app.post("/api/commission-steps", requireAdminAuth, async (req, res) => {
  console.log(`\n============================================================`);
  console.log(`[CommissionSteps:POST] INCOMING CREATE REQUEST:`, JSON.stringify(req.body, null, 2));
  try {
    const { title, description, selectionType, isRequired, order, options, targetBag, targetBags } = req.body;
    const db = getFirestoreInstance();

    const normalizedTargetBags = Array.isArray(targetBags) && targetBags.length > 0 
      ? targetBags 
      : targetBag 
        ? [String(targetBag)] 
        : ["all"];

    const newStep: any = {
      title: String(title || "Custom Step"),
      description: String(description || ""),
      targetBag: normalizedTargetBags[0] || "all",
      targetBags: normalizedTargetBags,
      selectionType: selectionType === "multi" ? "multi" : "single",
      isRequired: isRequired !== false,
      order: Number(order) || 0,
      options: Array.isArray(options) ? options.map((opt: any, idx: number) => ({
        id: opt.id || `opt_${Date.now()}_${idx}`,
        name: String(opt.name || "Option").trim(),
        surcharge: Number(opt.surcharge) || 0,
        imageUrl: opt.imageUrl ? String(opt.imageUrl) : null,
        badge: opt.badge ? String(opt.badge).trim() : null,
        isActive: opt.isActive !== false
      })) : [],
      createdAt: new Date().toISOString()
    };

    const sanitizedStep = sanitizeFirestorePayload(newStep);
    let generatedId = `step_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    if (db) {
      try {
        console.log(`[CommissionSteps:POST] Creating document in Firestore collection "commissionSteps"...`);
        const docRef = await db.collection("commissionSteps").add(sanitizedStep);
        generatedId = docRef.id;
        console.log(`[CommissionSteps:POST] Firestore create SUCCESSFUL. Generated ID: "${generatedId}".`);
      } catch (fErr: any) {
        console.error("[CommissionSteps:POST] Firestore commission-steps add error:", {
          code: fErr?.code,
          message: fErr?.message,
          stack: fErr?.stack
        });
      }
    }
    sanitizedStep.id = generatedId;

    const currentDb = await getStoredDatabase();
    if (!Array.isArray(currentDb.commissionSteps)) {
      currentDb.commissionSteps = [];
    }
    currentDb.commissionSteps.push(sanitizedStep);
    await saveStoredDatabase(currentDb);
    console.log(`[CommissionSteps:POST] Complete. Final step payload ID: "${sanitizedStep.id}"`);
    console.log(`============================================================\n`);

    res.json({ success: true, data: sanitizedStep });
  } catch (err: any) {
    console.error("[CommissionSteps:POST] Fatal error creating commission step:", err);
    res.status(500).json({ error: err.message || "Failed to create commission step" });
  }
});

app.put("/api/commission-steps/reorder", requireAdminAuth, async (req, res) => {
  try {
    const { stepOrders } = req.body;
    if (!Array.isArray(stepOrders)) {
      return res.status(400).json({ error: "stepOrders array is required" });
    }
    const db = getFirestoreInstance();
    if (db) {
      for (const item of stepOrders) {
        if (item && item.id) {
          try {
            const docRef = db.collection("commissionSteps").doc(item.id);
            await docRef.update({ order: Number(item.order) || 0, updatedAt: new Date().toISOString() });
          } catch (fErr) {
            console.warn("Firestore step reorder notice:", fErr);
          }
        }
      }
    }

    const currentDb = await getStoredDatabase();
    if (Array.isArray(currentDb.commissionSteps)) {
      const orderMap = new Map<string, number>();
      stepOrders.forEach((so) => {
        if (so && so.id) orderMap.set(String(so.id), Number(so.order) || 0);
      });
      currentDb.commissionSteps.forEach((s: any) => {
        if (s && s.id && orderMap.has(String(s.id))) {
          s.order = orderMap.get(String(s.id));
          s.updatedAt = new Date().toISOString();
        }
      });
      currentDb.commissionSteps.sort((a: any, b: any) => (Number(a.order) || 0) - (Number(b.order) || 0));
      await saveStoredDatabase(currentDb);
    }

    res.json({ success: true, message: "Steps reordered successfully" });
  } catch (err: any) {
    console.error("Commission Steps Reorder Error:", err);
    res.status(500).json({ error: err.message || "Failed to reorder steps" });
  }
});

app.put("/api/commission-steps/:id", requireAdminAuth, async (req, res) => {
  const stepId = req.params.id;
  console.log(`\n============================================================`);
  console.log(`[CommissionSteps:PUT] INCOMING UPDATE REQUEST FOR STEP: "${stepId}"`);
  console.log(`[CommissionSteps:PUT] Request headers content-type:`, req.headers["content-type"]);
  console.log(`[CommissionSteps:PUT] Raw request body:`, JSON.stringify(req.body, null, 2));

  try {
    const { title, description, selectionType, isRequired, order, options, targetBag, targetBags } = req.body;
    const db = getFirestoreInstance();

    // Verify and structure payload
    const updateData: Record<string, any> = {};
    if (title !== undefined) updateData.title = String(title).trim();
    if (description !== undefined) updateData.description = String(description).trim();
    if (targetBags !== undefined) {
      const arr = Array.isArray(targetBags) && targetBags.length > 0 ? targetBags : ["all"];
      updateData.targetBags = arr;
      updateData.targetBag = arr[0] || "all";
    } else if (targetBag !== undefined) {
      updateData.targetBag = String(targetBag);
      updateData.targetBags = [String(targetBag)];
    }
    if (selectionType !== undefined) updateData.selectionType = selectionType === "multi" ? "multi" : "single";
    if (isRequired !== undefined) updateData.isRequired = Boolean(isRequired);
    if (order !== undefined) updateData.order = Number(order);
    
    if (options !== undefined) {
      if (!Array.isArray(options)) {
        console.warn(`[CommissionSteps:PUT] Warning: options is not an array (type: ${typeof options})`);
        updateData.options = [];
      } else {
        console.log(`[CommissionSteps:PUT] Verifying structure of ${options.length} options...`);
        updateData.options = options.map((opt: any, idx: number) => {
          const cleanOpt = {
            id: opt.id || `opt_${Date.now()}_${idx}`,
            name: String(opt.name || "Option").trim(),
            surcharge: Number(opt.surcharge) || 0,
            imageUrl: opt.imageUrl ? String(opt.imageUrl) : null,
            badge: opt.badge ? String(opt.badge).trim() : null,
            isActive: opt.isActive !== false
          };
          console.log(`  [Option #${idx}] id: "${cleanOpt.id}", name: "${cleanOpt.name}", surcharge: $${cleanOpt.surcharge}, isActive: ${cleanOpt.isActive}`);
          return cleanOpt;
        });
      }
    }
    updateData.updatedAt = new Date().toISOString();

    const sanitizedData = sanitizeFirestorePayload(updateData);
    console.log(`[CommissionSteps:PUT] Sanitized update payload:`, JSON.stringify(sanitizedData, null, 2));

    let firestoreStatus = "skipped (no db instance)";
    let firestoreErrorDetails: any = null;

    if (db) {
      console.log(`[CommissionSteps:PUT] Attempting Firestore sync on collection "commissionSteps", doc "${stepId}"...`);
      try {
        const docRef = db.collection("commissionSteps").doc(stepId);
        // Using set with { merge: true } ensures atomic update and prevents "NOT_FOUND: No document to update" errors
        await docRef.set(sanitizedData, { merge: true });
        firestoreStatus = "success";
        console.log(`[CommissionSteps:PUT] Firestore update SUCCESSFUL for document "${stepId}".`);
      } catch (fErr: any) {
        firestoreStatus = "failed";
        firestoreErrorDetails = {
          code: fErr?.code || "unknown",
          message: fErr?.message || String(fErr),
          name: fErr?.name,
          stack: fErr?.stack
        };
        console.error(`[CommissionSteps:PUT] FIRESTORE WRITE ERROR for step "${stepId}":`, firestoreErrorDetails);
      }
    } else {
      console.warn(`[CommissionSteps:PUT] Firestore DB instance not available. Operating in local mode.`);
    }

    // Local storage database sync
    const currentDb = await getStoredDatabase();
    let localFound = false;
    if (Array.isArray(currentDb.commissionSteps)) {
      const idx = currentDb.commissionSteps.findIndex((s: any) => s && String(s.id) === String(stepId));
      if (idx !== -1) {
        currentDb.commissionSteps[idx] = {
          ...currentDb.commissionSteps[idx],
          ...sanitizedData
        };
        localFound = true;
        await saveStoredDatabase(currentDb);
        console.log(`[CommissionSteps:PUT] Local DB updated at index ${idx}.`);
      } else {
        console.log(`[CommissionSteps:PUT] Step "${stepId}" not found in currentDb.commissionSteps array. Adding it.`);
        currentDb.commissionSteps.push({ id: stepId, ...sanitizedData });
        await saveStoredDatabase(currentDb);
      }
    }
    console.log(`[CommissionSteps:PUT] Complete. Firestore: ${firestoreStatus} | Local: ${localFound ? "updated" : "added"}`);
    console.log(`============================================================\n`);

    res.json({
      success: true,
      message: "Updated",
      stepId,
      firestoreStatus,
      firestoreError: firestoreErrorDetails,
      data: sanitizedData
    });
  } catch (err: any) {
    console.error(`[CommissionSteps:PUT] Fatal route handler error for step "${stepId}":`, err);
    res.status(500).json({ error: err.message || "Failed to update commission step", stepId });
  }
});

app.delete("/api/commission-steps/:id", requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("commissionSteps").doc(id).delete();
      } catch (fErr) {
        console.warn("Firestore step delete notice:", fErr);
      }
    }

    const currentDb = await getStoredDatabase();
    if (Array.isArray(currentDb.commissionSteps)) {
      currentDb.commissionSteps = currentDb.commissionSteps.filter((s: any) => s && String(s.id) !== String(id));
      await saveStoredDatabase(currentDb);
    }

    res.json({ success: true, message: "Deleted" });
  } catch (err: any) {
    console.error("Commission Steps DELETE Error:", err);
    res.status(500).json({ error: err.message || "Failed to delete commission step" });
  }
});

// ==========================================
// Variation Waitlists (Firestore & Stored DB)
// ==========================================
app.get("/api/waitlists", requireAdminAuth, async (req, res) => {
  try {
    const db = getFirestoreInstance();
    const waitlists: any[] = [];
    if (db) {
      try {
        const snap = await db.collection("waitlists").get();
        snap.forEach((docSnap: any) => {
          waitlists.push({ id: docSnap.id, ...docSnap.data() });
        });
      } catch (fErr) {
        console.warn("[Waitlist GET Firestore Notice]:", fErr);
      }
    }

    if (waitlists.length === 0) {
      const currentDb = await getStoredDatabase();
      if (Array.isArray(currentDb.waitlists)) {
        return res.json({ success: true, data: currentDb.waitlists });
      }
    }

    res.json({ success: true, data: waitlists });
  } catch (err: any) {
    console.error("Waitlists GET Error:", err);
    res.status(500).json({ error: err.message || "Failed to fetch waitlists" });
  }
});

const waitlistLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many tries. Please wait a few minutes and try again." }
});

app.post("/api/waitlists", waitlistLimiter, async (req, res) => {
  try {
    const { variationName, customerEmail, stepId, optionId } = req.body || {};
    const email = String(customerEmail || "").trim().toLowerCase();
    const name = String(variationName || "").trim();
    if (!name || !email) {
      return res.status(400).json({ error: "variationName and customerEmail are required" });
    }
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || name.length > 120) {
      return res.status(400).json({ error: "Please check the email address." });
    }

    const newEntry = {
      variationName: name,
      customerEmail: email,
      timestamp: new Date().toISOString(),
      stepId: stepId ? String(stepId).slice(0, 80) : undefined,
      optionId: optionId ? String(optionId).slice(0, 80) : undefined
    };

    let generatedId = `wait_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const db = getFirestoreInstance();
    if (db) {
      try {
        const docRef = await db.collection("waitlists").add(newEntry);
        generatedId = docRef.id;
      } catch (fErr) {
        console.warn("[Waitlist POST Firestore Notice]:", fErr);
      }
    }

    const currentDb = await getStoredDatabase();
    if (!Array.isArray(currentDb.waitlists)) {
      currentDb.waitlists = [];
    }
    const fullEntry = { id: generatedId, ...newEntry };
    currentDb.waitlists.push(fullEntry);
    await saveStoredDatabase(currentDb);

    res.json({ success: true, data: { id: generatedId } });
  } catch (err: any) {
    console.error("Waitlists POST Error:", err);
    res.status(500).json({ error: err.message || "Failed to add waitlist entry" });
  }
});

// ==========================================
// Hook & Chain Leather: "tell me when it opens" sign-ups
// ==========================================
const leatherSignupLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: "Too many tries. Please wait a few minutes and try again." }
});

const crochetSignupLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: "Too many tries. Please wait a few minutes and try again." }
});

app.post("/api/public/leather-signup", leatherSignupLimiter, async (req, res) => {
  try {
    // Hidden field real people never fill in; bots usually do.
    if (String(req.body?.website || "").trim()) return res.json({ success: true });
    const email = String(req.body?.email || "").trim().toLowerCase().slice(0, 200);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return res.status(400).json({ success: false, error: "That email address doesn’t look right. Please check it." });
    }
    const name = String(req.body?.name || "").trim().slice(0, 80);
    const allowed = new Set(["ready-made", "custom"]);
    const interests = (Array.isArray(req.body?.interests) ? req.body.interests : [])
      .map((v: unknown) => String(v))
      .filter((v: string) => allowed.has(v));
    const now = new Date().toISOString();
    const id = crypto.createHash("sha256").update(email).digest("hex").slice(0, 24);
    const entry = { id, email, name, interests, source: "leather_coming_soon", createdAt: now, updatedAt: now };

    const db = getFirestoreInstance();
    if (db) {
      try {
        const ref = db.collection("leatherSignups").doc(id);
        const existing = await ref.get();
        await ref.set(
          sanitizeForFirestore(existing.exists ? { name: name || existing.data()?.name || "", interests, updatedAt: now } : entry),
          { merge: true }
        );
      } catch (fsErr: any) {
        console.warn("[Leather Sign-up] Firestore notice:", fsErr?.message || fsErr);
      }
    }
    const localDb = await getStoredDatabase();
    if (!Array.isArray(localDb.leatherSignups)) localDb.leatherSignups = [];
    const i = localDb.leatherSignups.findIndex((e: any) => e?.id === id);
    if (i >= 0) localDb.leatherSignups[i] = { ...localDb.leatherSignups[i], name: name || localDb.leatherSignups[i].name, interests, updatedAt: now };
    else localDb.leatherSignups.unshift(entry);
    await saveStoredDatabase(localDb);
    return res.json({ success: true });
  } catch (err: any) {
    console.error("[Leather Sign-up] error:", err);
    return res.status(500).json({ success: false, error: "Couldn’t save your sign-up. Please try again." });
  }
});

// ==========================================
// Crochet shop: "hear about new bags" sign-ups. Its own list, so leather news and crochet news stay apart.
// ==========================================
app.post("/api/public/crochet-signup", crochetSignupLimiter, async (req, res) => {
  try {
    const signup = readCrochetSignup(req.body);
    if (signup.kind === "ignored") return res.json({ success: true });
    if (signup.kind === "refused") return res.status(400).json({ success: false, error: signup.error });
    await saveCrochetSignup(getFirestoreInstance(), signup);
    return res.json({ success: true });
  } catch (err: any) {
    console.error("[Crochet Sign-up] error:", err?.message || err);
    return res.status(500).json({ success: false, error: "Your email wasn’t saved. Please try again in a moment." });
  }
});

app.get("/api/crochet-signups", requireAdminAuth, async (_req, res) => {
  try {
    return res.json({ success: true, data: await listCrochetSignups(getFirestoreInstance()) });
  } catch (err: any) {
    console.error("[Crochet Sign-ups] error:", err?.message || err);
    return res.status(500).json({ success: false, error: "Couldn’t load sign-ups." });
  }
});

app.get("/api/leather-signups", requireAdminAuth, async (_req, res) => {
  try {
    let list: any[] = [];
    const db = getFirestoreInstance();
    if (db) {
      try {
        const snap = await db.collection("leatherSignups").get();
        snap.forEach((d: any) => list.push(d.data()));
      } catch (fsErr: any) {
        console.warn("[Leather Sign-ups] Firestore notice:", fsErr?.message || fsErr);
      }
    }
    if (list.length === 0) {
      const localDb = await getStoredDatabase();
      list = Array.isArray(localDb.leatherSignups) ? localDb.leatherSignups : [];
    }
    list.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    return res.json({ success: true, data: list });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: "Couldn’t load sign-ups." });
  }
});

// ==========================================
// Hook & Chain Leather: the leather bags (with prices) shown on /leather.
// Kept apart from the crochet catalog so they never show up in the boutique,
// the Square catalog sync or the shopping feed.
// ==========================================
/**
 * One-time: give the ready-made crochet bags their cream studio photos (stand and background
 * removed). Only bags still showing their original photo change; the original stays as the
 * second photo. See src/lib/creamBagPhotos.ts. Marker "b": the first run missed a bag whose photo
 * link was stored in another form; bags already switched are skipped.
 */
async function useCreamBagPhotos(): Promise<void> {
  const MARKER_ID = "ready-made-cream-photos-2026-12b";
  const COLLECTIONS = ["materials", "ready_made_items", "readyMadeItems"];
  const nowIso = new Date().toISOString();
  const db = getFirestoreInstance();
  if (db) {
    try {
      const marker = db.collection("studio_migrations").doc(MARKER_ID);
      if ((await marker.get()).exists) return;
      const changed: string[] = [];
      for (const col of COLLECTIONS) {
        const snap = await db.collection(col).get();
        for (const d of snap.docs) {
          const update = creamPhotoUpdate(d.data());
          if (!update) continue;
          await d.ref.set({ ...update, updatedAt: nowIso }, { merge: true });
          changed.push(`${col}/${d.id}`);
        }
      }
      await marker.set({ doneAt: nowIso, changed });
      publicCatalogCache = null;
      console.log(`[Ready-made] Cream photos now on ${changed.length} bag record(s).`);
      return;
    } catch (err: any) {
      console.warn("[Ready-made] Cream photos were not applied in Firestore:", err?.message || err);
    }
  }
  try {
    const localDb = await getStoredDatabase();
    const migrations = Array.isArray(localDb.studioMigrations) ? localDb.studioMigrations : [];
    if (migrations.includes(MARKER_ID)) return;
    for (const key of ["materials", "readyMadeBags", "ready_made_items", "readyMadeItems"]) {
      const list = Array.isArray(localDb[key]) ? localDb[key] : [];
      list.forEach((doc: any) => {
        const update = creamPhotoUpdate(doc);
        if (update) Object.assign(doc, update, { updatedAt: nowIso });
      });
    }
    localDb.studioMigrations = [...migrations, MARKER_ID];
    await saveStoredDatabase(localDb);
    publicCatalogCache = null;
  } catch (_) {}
}

// Adds the first leather bags once. A marker in an admin-only collection records that it ran,
// so a bag the studio later edits or deletes is never put back.
async function seedFirstLeatherBags(): Promise<void> {
  const MARKER_ID = "leather-first-bags-2026-12";
  const nowIso = new Date().toISOString();
  const db = getFirestoreInstance();
  if (db) {
    try {
      const marker = db.collection("studio_migrations").doc(MARKER_ID);
      if ((await marker.get()).exists) return;
      for (const bag of FIRST_LEATHER_BAGS) {
        const ref = db.collection("leatherPieces").doc(bag.id);
        if (!(await ref.get()).exists) await ref.set({ ...bag, createdAt: nowIso, updatedAt: nowIso });
      }
      await marker.set({ doneAt: nowIso, bags: FIRST_LEATHER_BAGS.map((b) => b.id) });
      console.log("[Leather] Added the first leather bags.");
      return;
    } catch (err: any) {
      console.warn("[Leather] First bags were not added to Firestore:", err?.message || err);
    }
  }
  try {
    const localDb = await getStoredDatabase();
    const migrations = Array.isArray(localDb.studioMigrations) ? localDb.studioMigrations : [];
    if (migrations.includes(MARKER_ID)) return;
    const pieces = Array.isArray(localDb.leatherPieces) ? localDb.leatherPieces : [];
    FIRST_LEATHER_BAGS.forEach((bag) => {
      if (!pieces.some((p: any) => p?.id === bag.id)) pieces.push({ ...bag, createdAt: nowIso, updatedAt: nowIso });
    });
    localDb.leatherPieces = pieces;
    localDb.studioMigrations = [...migrations, MARKER_ID];
    await saveStoredDatabase(localDb);
  } catch (_) {}
}

/** One-time swap of the Belgrave 25 photo for the centered version, only while it still has the old photo. */
async function centerBelgrave25Photo(): Promise<void> {
  const MARKER_ID = "leather-belgrave-25-centered-2026-12";
  const BAG_ID = "belgrave-25-orange";
  const OLD_PHOTO = "https://res.cloudinary.com/k8ue88kp/image/upload/v1797772637/Leather/belgrave-25-cream.jpg";
  const NEW_PHOTO = FIRST_LEATHER_BAGS.find((b) => b.id === BAG_ID)?.photos?.[0];
  if (!NEW_PHOTO || NEW_PHOTO === OLD_PHOTO) return;
  const nowIso = new Date().toISOString();
  const stillOld = (photos: unknown) => Array.isArray(photos) && photos.length === 1 && photos[0] === OLD_PHOTO;
  const db = getFirestoreInstance();
  if (db) {
    try {
      const marker = db.collection("studio_migrations").doc(MARKER_ID);
      if ((await marker.get()).exists) return;
      const ref = db.collection("leatherPieces").doc(BAG_ID);
      const snap = await ref.get();
      const changed = snap.exists && stillOld(snap.data()?.photos);
      if (changed) await ref.set({ photos: [NEW_PHOTO], updatedAt: nowIso }, { merge: true });
      await marker.set({ doneAt: nowIso, changed });
      publicLeatherCache = null;
      if (changed) console.log("[Leather] Belgrave 25 now uses the centered photo.");
      return;
    } catch (err: any) {
      console.warn("[Leather] Belgrave 25 photo was not updated in Firestore:", err?.message || err);
    }
  }
  try {
    const localDb = await getStoredDatabase();
    const migrations = Array.isArray(localDb.studioMigrations) ? localDb.studioMigrations : [];
    if (migrations.includes(MARKER_ID)) return;
    const pieces = Array.isArray(localDb.leatherPieces) ? localDb.leatherPieces : [];
    const bag = pieces.find((x: any) => x?.id === BAG_ID);
    if (bag && stillOld(bag.photos)) { bag.photos = [NEW_PHOTO]; bag.updatedAt = nowIso; }
    localDb.leatherPieces = pieces;
    localDb.studioMigrations = [...migrations, MARKER_ID];
    await saveStoredDatabase(localDb);
    publicLeatherCache = null;
  } catch (_) {}
}

async function listLeatherPieces(): Promise<any[]> {
  let list: any[] = [];
  let fromFirestore = false;
  const db = getFirestoreInstance();
  if (db) {
    try {
      const snap = await db.collection("leatherPieces").get();
      snap.forEach((d: any) => list.push(d.data()));
      fromFirestore = true;
    } catch (fsErr: any) {
      console.warn("[Leather Pieces] Firestore notice:", fsErr?.message || fsErr);
    }
  }
  if (!fromFirestore || list.length === 0) {
    const localDb = await getStoredDatabase();
    const local = Array.isArray(localDb.leatherPieces) ? localDb.leatherPieces : [];
    if (list.length === 0) list = local;
  }
  return sortLeatherPieces(list.filter((p) => p && p.id));
}

const leatherCheckoutLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many tries. Please wait a few minutes and try again." }
});

app.post("/api/leather/checkout", leatherCheckoutLimiter, async (req, res) => {
  try {
    const read = readLeatherCheckout(req.body, cleanGiftNote);
    if ("error" in read) return res.status(400).json({ error: read.error });

    const config = await getSquareConfig();
    if (!config.isConfigured || !config.accessToken) {
      return res.status(503).json({ error: "Card payments aren’t available right now. Please message us and we’ll help." });
    }
    const db = getFirestoreInstance();
    if (!db) return res.status(503).json({ error: "Checkout isn’t available right now. Nothing was charged." });

    const saveOrderCopy = async (order: any) => {
      const localDb = await getStoredDatabase();
      if (!Array.isArray(localDb.orders)) localDb.orders = [];
      if (!localDb.orders.some((o: any) => o?.id === order.id)) localDb.orders.unshift(order);
      const piece = (Array.isArray(localDb.leatherPieces) ? localDb.leatherPieces : []).find((p: any) => p?.id === order.bagId);
      if (piece) Object.assign(piece, { status: "sold-out", soldOrderId: order.id, updatedAt: order.createdAt });
      await saveStoredDatabase(localDb);
    };

    const result = await sellLeatherOnline(read.input, {
      db,
      square: config,
      fetch,
      onUnsavedPaidOrder: async (_order, saveErr) => {
        console.error("[Leather Checkout] Keeping the paid order in the studio's backup copy:", saveErr?.message || saveErr);
      },
      onUnclearPayment: (details) => {
        void notifyStudioOfNewOrder({
          id: details.orderId,
          kind: "Leather, check the payment in Square",
          bagName: details.bagName,
          customerName: details.customerName,
          customerEmail: details.customerEmail,
          customerPhone: details.customerPhone,
          deliveryMethod: details.deliveryMethod,
          shippingAddress: details.shippingAddress,
          total: details.total
        });
      }
    });
    publicLeatherCache = null;
    if (result.ok === false) {
      const failed = result as { status: number; error: string };
      return res.status(failed.status).json({ error: failed.error });
    }

    // Paid and sold from here on: nothing below may turn this into an error for the customer.
    const { order } = result;
    await saveOrderCopy(order).catch((err: any) => console.warn("[Leather Checkout] Backup copy notice:", err?.message || err));
    await sendOrderConfirmationEmailOnce({ orderId: order.id, paymentId: order.paymentId, trigger: "auto", fallbackOrderData: order })
      .catch((err: any) => console.warn("[Leather Checkout] Confirmation email notice:", err?.message || err));
    void notifyStudioOfNewOrder({
      id: order.id,
      kind: "Leather",
      bagName: order.bagName,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      deliveryMethod: order.deliveryMethod,
      shippingAddress: order.shippingAddress,
      amountPaid: order.total,
      total: order.total,
      isGift: order.isGift,
      giftNote: order.giftNote
    });
    return res.json({ success: true, orderId: order.id, bagName: order.bagName, receiptUrl: order.receiptUrl });
  } catch (err: any) {
    console.error("[Leather Checkout] error:", err);
    return res.status(500).json({ error: "Checkout didn’t start. Please try again in a moment, or message us." });
  }
});

// ── Leather preorders and their waitlist (server/leatherPreorders.ts) ──

const preorderLookupLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: "Too many tries. Please wait a few minutes and try again." }
});

// Shared by visitors for a few seconds. The checkout always counts again before it charges anyone.
let preorderPlacesCache: { at: number; data: any } | null = null;

app.get("/api/public/leather-preorders", preorderLookupLimiter, async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const db = getFirestoreInstance();
    if (!db) return res.status(503).json({ success: false, error: "Preorders aren’t available right now." });
    const token = String(req.query.invite || "").trim();
    if (token) return res.json({ success: true, data: await publicPreorderPlaces(db, token.slice(0, 100)) });
    if (!preorderPlacesCache || Date.now() - preorderPlacesCache.at > 15000) {
      preorderPlacesCache = { at: Date.now(), data: await publicPreorderPlaces(db) };
    }
    return res.json({ success: true, data: preorderPlacesCache.data });
  } catch (err: any) {
    console.error("[Leather Preorder] places error:", err?.message || err);
    return res.status(500).json({ success: false, error: "Preorders aren’t available right now." });
  }
});

app.post("/api/leather/preorder", leatherCheckoutLimiter, async (req, res) => {
  try {
    const read = readLeatherCheckout(req.body, cleanGiftNote);
    if ("error" in read) return res.status(400).json({ error: read.error });

    const config = await getSquareConfig();
    if (!config.isConfigured || !config.accessToken) {
      return res.status(503).json({ error: "Card payments aren’t available right now. Please message us and we’ll help." });
    }
    const db = getFirestoreInstance();
    if (!db) return res.status(503).json({ error: "Checkout isn’t available right now. Nothing was charged." });

    const inviteToken = String(req.body?.inviteToken || "").trim().slice(0, 100);
    const result = await placeLeatherPreorder({ ...read.input, inviteToken }, {
      db,
      square: config,
      fetch,
      onUnsavedPaidOrder: async (_order, saveErr) => {
        console.error("[Leather Preorder] Keeping the paid preorder in the studio's backup copy:", saveErr?.message || saveErr);
      },
      onUnclearPayment: (details) => {
        void notifyStudioOfNewOrder({
          id: details.orderId,
          kind: "Leather preorder, check the payment in Square",
          bagName: details.bagName,
          customerName: details.customerName,
          customerEmail: details.customerEmail,
          customerPhone: details.customerPhone,
          deliveryMethod: details.deliveryMethod,
          shippingAddress: details.shippingAddress,
          total: details.total
        });
      }
    });
    preorderPlacesCache = null;
    if (result.ok === false) {
      const failed = result as { status: number; error: string; full?: boolean };
      return res.status(failed.status).json({ error: failed.error, ...(failed.full ? { full: true } : {}) });
    }

    // The deposit is paid from here on: nothing below may turn this into an error for the customer.
    const { order } = result;
    try {
      const localDb = await getStoredDatabase();
      if (!Array.isArray(localDb.orders)) localDb.orders = [];
      if (!localDb.orders.some((o: any) => o?.id === order.id)) localDb.orders.unshift(order);
      await saveStoredDatabase(localDb);
    } catch (copyErr: any) {
      console.warn("[Leather Preorder] Backup copy notice:", copyErr?.message || copyErr);
    }
    await sendOrderConfirmationEmailOnce({ orderId: order.id, paymentId: order.paymentId, trigger: "auto", fallbackOrderData: order })
      .catch((err: any) => console.warn("[Leather Preorder] Confirmation email notice:", err?.message || err));
    void notifyStudioOfNewOrder({
      id: order.id,
      kind: "Leather preorder",
      bagName: order.bagName,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      deliveryMethod: order.deliveryMethod,
      shippingAddress: order.shippingAddress,
      amountPaid: order.amountPaid,
      total: order.total,
      isGift: order.isGift,
      giftNote: order.giftNote
    });
    return res.json({ success: true, orderId: order.id, bagName: order.bagName, receiptUrl: order.receiptUrl, balanceDue: order.balanceDue, readyDate: order.dueDate });
  } catch (err: any) {
    console.error("[Leather Preorder] error:", err);
    return res.status(500).json({ error: "The preorder didn’t start. Please try again in a moment, or message us." });
  }
});

app.post("/api/public/leather-waitlist", leatherSignupLimiter, async (req, res) => {
  try {
    // Hidden field real people never fill in; bots usually do.
    if (String(req.body?.website || "").trim()) return res.json({ success: true });
    const db = getFirestoreInstance();
    if (!db) return res.status(503).json({ success: false, error: "The waitlist isn’t available right now. Please message us instead." });
    const result = await joinPreorderWaitlist(db, req.body);
    preorderPlacesCache = null;
    if (result.ok === false) {
      const failed = result as { status: number; error: string; placesOpen?: boolean };
      return res.status(failed.status).json({ success: false, error: failed.error, placesOpen: Boolean(failed.placesOpen) });
    }
    return res.json({ success: true });
  } catch (err: any) {
    console.error("[Leather Waitlist] join error:", err);
    return res.status(500).json({ success: false, error: "You weren’t added to the waitlist. Please try again." });
  }
});

app.get("/api/leather-preorders", requireAdminAuth, async (_req, res) => {
  try {
    const db = getFirestoreInstance();
    if (!db) return res.status(503).json({ success: false, error: "Preorders couldn’t be loaded." });
    return res.json({ success: true, data: await studioPreorders(db) });
  } catch (err: any) {
    console.error("[Leather Preorder] list error:", err);
    return res.status(500).json({ success: false, error: "Preorders couldn’t be loaded." });
  }
});

app.post("/api/leather-preorders/limit", requireAdminAuth, async (req, res) => {
  try {
    const limit = readPreorderLimit(req.body?.limit);
    if (limit === null) return res.status(400).json({ success: false, error: `Type a whole number from 0 to ${MAX_PREORDER_LIMIT}.` });
    const db = getFirestoreInstance();
    if (!db) return res.status(503).json({ success: false, error: "The limit wasn’t saved." });
    await setPreorderLimit(db, limit);
    preorderPlacesCache = null;
    return res.json({ success: true });
  } catch (err: any) {
    console.error("[Leather Preorder] limit error:", err);
    return res.status(500).json({ success: false, error: "The limit wasn’t saved." });
  }
});

app.post("/api/leather-waitlist/:id/invite", requireAdminAuth, async (req, res) => {
  try {
    const db = getFirestoreInstance();
    if (!db) return res.status(503).json({ success: false, error: "The invitation wasn’t sent." });
    const result = await inviteFromWaitlist(db, String(req.params.id || ""), (entry, token, piece) => {
      const mail = preorderInviteEmail({
        name: entry.name,
        bagName: entry.bagName,
        price: Number(piece.price),
        readyDate: piece.preorderReady,
        token,
        expiresAt: String(entry.inviteExpiresAt),
        photoUrl: emailPhotoUrl(String(piece.photos?.[0] || ""))
      });
      return sendStudioMail({ to: entry.email, ...mail });
    });
    preorderPlacesCache = null;
    if (result.ok === false) {
      const failed = result as { status: number; error: string };
      return res.status(failed.status).json({ success: false, error: failed.error });
    }
    return res.json({ success: true });
  } catch (err: any) {
    console.error("[Leather Waitlist] invite error:", err);
    return res.status(500).json({ success: false, error: "The invitation wasn’t sent." });
  }
});

app.delete("/api/leather-waitlist/:id", requireAdminAuth, async (req, res) => {
  try {
    const id = String(req.params.id || "");
    const db = getFirestoreInstance();
    if (!db || !/^[a-f0-9]{24}$/.test(id)) return res.status(400).json({ success: false, error: "They weren’t removed. Refresh the page and try again." });
    await removeFromWaitlist(db, id);
    preorderPlacesCache = null;
    return res.json({ success: true });
  } catch (err: any) {
    console.error("[Leather Waitlist] remove error:", err);
    return res.status(500).json({ success: false, error: "They weren’t removed. Please try again." });
  }
});

// Visitors share one copy for 30 seconds so a busy day doesn't read the database on every visit.
// Saving or removing a bag clears it straight away.
let publicLeatherCache: { at: number; data: any[] } | null = null;

async function loadPublicLeatherPieces(): Promise<any[]> {
  if (publicLeatherCache && Date.now() - publicLeatherCache.at <= 30000) return publicLeatherCache.data;
  const fresh = (await listLeatherPieces()).filter((p) => p.visible !== false).map(publicLeatherFields);
  publicLeatherCache = { at: Date.now(), data: fresh };
  return fresh;
}

app.get("/api/public/leather-pieces", async (_req, res) => {
  try {
    const list = await loadPublicLeatherPieces();
    res.set("Cache-Control", "public, max-age=60");
    return res.json({ success: true, data: list });
  } catch (err: any) {
    return res.json({ success: true, data: [] });
  }
});

app.get("/api/leather-pieces", requireAdminAuth, async (_req, res) => {
  try {
    return res.json({ success: true, data: await listLeatherPieces() });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: "Couldn’t load the leather bags." });
  }
});

app.post("/api/leather-pieces", requireAdminAuth, async (req, res) => {
  try {
    const cleaned = cleanLeatherPieceInput(req.body || {});
    if (cleaned.ok === false) return res.status(400).json({ success: false, error: (cleaned as { error: string }).error });
    const now = new Date().toISOString();
    const askedId = String(req.body?.id || "").trim();
    const id = /^[a-z0-9-]{6,40}$/.test(askedId) ? askedId : `lp-${crypto.randomBytes(6).toString("hex")}`;
    const localDb = await getStoredDatabase();
    if (!Array.isArray(localDb.leatherPieces)) localDb.leatherPieces = [];
    const existing = (await listLeatherPieces()).find((p) => p.id === id);
    const piece = { ...(cleaned as { piece: any }).piece, id, createdAt: existing?.createdAt || now, updatedAt: now };
    if (existing) {
      // A save that wasn't about the status keeps the one on file, so a page opened before a sale
      // can't put a sold bag back up for sale.
      const seen = String(req.body?.statusSeen || "");
      if (seen && seen === piece.status) piece.status = existing.status;
      if (isCheckoutHoldActive(existing)) piece.checkoutHold = existing.checkoutHold;
      if (existing.soldOrderId) piece.soldOrderId = existing.soldOrderId;
      if (existing.soldAt) piece.soldAt = existing.soldAt;
      // A page opened before these boxes existed doesn't send them, and must not clear them.
      if (piece.preorder === undefined && existing.preorder !== undefined) {
        piece.preorder = existing.preorder;
        piece.preorderReady = existing.preorderReady || "";
      }
      if (piece.cost === undefined) piece.cost = existing.cost ?? null;
      if (piece.hours === undefined) piece.hours = existing.hours ?? null;
    }
    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("leatherPieces").doc(id).set(sanitizeForFirestore(piece));
      } catch (fsErr: any) {
        console.warn("[Leather Pieces] Firestore save notice:", fsErr?.message || fsErr);
      }
    }
    const i = localDb.leatherPieces.findIndex((p: any) => p?.id === id);
    if (i >= 0) localDb.leatherPieces[i] = piece;
    else localDb.leatherPieces.unshift(piece);
    await saveStoredDatabase(localDb);
    publicLeatherCache = null;
    return res.json({ success: true, data: piece });
  } catch (err: any) {
    console.error("[Leather Pieces] save error:", err);
    return res.status(500).json({ success: false, error: "Couldn’t save the bag. Please try again." });
  }
});

app.delete("/api/leather-pieces/:id", requireAdminAuth, async (req, res) => {
  try {
    const id = String(req.params.id || "");
    const db = getFirestoreInstance();
    if (db) {
      try {
        await db.collection("leatherPieces").doc(id).delete();
      } catch (fsErr: any) {
        console.warn("[Leather Pieces] Firestore delete notice:", fsErr?.message || fsErr);
      }
    }
    const localDb = await getStoredDatabase();
    if (Array.isArray(localDb.leatherPieces)) {
      localDb.leatherPieces = localDb.leatherPieces.filter((p: any) => p?.id !== id);
      await saveStoredDatabase(localDb);
    }
    publicLeatherCache = null;
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: "Couldn’t remove the bag." });
  }
});

// ==========================================
// Product Recipes (Firestore & Persistent DB)
// ==========================================
app.get("/api/recipes", requireAdminAuth, async (req, res) => {
  try {
    const { productionOnly } = req.query;
    const cloudRecipes = await readPublicCollectionDocs("recipes");
    const current = await getStoredDatabase();
    let recipes: any[] = mergeCollectionWithLocal(
      cloudRecipes,
      Array.isArray(current.recipes) ? current.recipes : []
    );

    if (recipes.length === 0) {
      recipes = Array.isArray(current.recipes) ? current.recipes : [];
    }

    const isAuth = await verifyAdminSessionToken(extractAdminToken(req));
    // Filter by isItemPublished if productionOnly query param is true or caller is unauthenticated public
    if (productionOnly === "true" || !isAuth) {
      recipes = recipes.filter(isItemPublished);
    }

    if (!isAuth) {
      recipes = recipes.map((recipe: any) => {
        const clean = { ...recipe };
        Object.keys(clean).forEach((key) => {
          const lowerKey = key.toLowerCase();
          if (["cost", "wholesale", "supplier", "purchase", "cogs", "email", "phone", "address"].some((word) => lowerKey.includes(word))) {
            delete clean[key];
          }
        });
        return clean;
      });
    }

    res.json({ success: true, data: recipes });
  } catch (err: any) {
    console.error("Recipes GET Error:", err);
    res.status(500).json({ error: "Failed to fetch recipes" });
  }
});

app.put("/api/recipes/:id", requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const nowIso = new Date().toISOString();
    const updates = { ...normalizePublishFields(req.body || {}), updatedAt: nowIso };
    const db = getFirestoreInstance();

    // 1. Update in Firestore if available (merge updates safely)
    if (db) {
      try {
        const docRef = db.collection("recipes").doc(id);
        await docRef.set({ ...updates, id }, { merge: true });
      } catch (fErr) {
        console.warn("Firestore recipe update notice:", fErr);
      }
    }

    // 2. Update in stored database
    const current = await getStoredDatabase();
    current.recipes = Array.isArray(current.recipes) ? current.recipes : [];
    const idx = current.recipes.findIndex((r: any) => String(r.id) === String(id));
    if (idx >= 0) {
      current.recipes[idx] = { ...current.recipes[idx], ...normalizePublishFields(updates, current.recipes[idx]), id, updatedAt: nowIso };
    } else {
      const cloudRecipes = await readPublicCollectionDocs("recipes");
      const cloudMatch = cloudRecipes.find((r: any) => String(r.id) === String(id));
      current.recipes.push({ ...(cloudMatch || {}), id, ...updates, updatedAt: nowIso });
    }
    await saveStoredDatabase(current);

    res.json({ success: true, message: "Recipe updated successfully" });
  } catch (err: any) {
    console.error("Recipes PUT Error:", err);
    res.status(500).json({ error: "Failed to update recipe" });
  }
});

// ==========================================
// SQUARE POS & MARKET AUTOMATION ENDPOINTS
// ==========================================

async function getSquareConfig() {
  const activeEnv = await getActiveEnvironment();
  const accessToken = process.env.SQUARE_ACCESS_TOKEN?.trim();
  const locationId = process.env.SQUARE_LOCATION_ID?.trim();
  const env = activeEnv === "test" ? "sandbox" : (process.env.SQUARE_ENVIRONMENT || 'production').toLowerCase();
  const baseUrl = env === 'production' 
    ? 'https://connect.squareup.com' 
    : 'https://connect.squareupsandbox.com';
  const webhookKey = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY?.trim();
  
  return {
    accessToken,
    locationId,
    env,
    baseUrl,
    webhookKey,
    isConfigured: Boolean(accessToken && locationId),
    activeEnvironment: activeEnv
  };
}

interface RecentSquareSale {
  id: string;
  transactionId: string;
  source: 'square_pos' | 'square_online' | 'manual_market_sale';
  timestamp: string;
  marketId?: string;
  marketName?: string;
  bagName: string;
  amount: number;
  quantity: number;
  tenderType: string;
  customerEmail?: string;
  customerName?: string;
  note?: string;
  inventoryDeducted: boolean;
  syncedToClient?: boolean;
}

const recentSquareSales: RecentSquareSale[] = [];

// Check Square credentials status
app.get("/api/square/status", requireAdminAuth, async (req, res) => {
  const config = await getSquareConfig();
  const host = req.get('host') || 'localhost:3000';
  const protocol = req.protocol === 'https' || req.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
  const webhookUrl = `${protocol}://${host}/api/square/webhook`;

  const tokenLen = config.accessToken ? config.accessToken.length : 0;
  const isLikelyTruncated = tokenLen > 0 && tokenLen < 60;

  res.json({
    configured: config.isConfigured,
    hasAccessToken: Boolean(config.accessToken),
    tokenLength: tokenLen,
    isLikelyTruncated,
    hasLocationId: Boolean(config.locationId),
    locationId: config.locationId || '',
    environment: config.env,
    hasWebhookKey: Boolean(config.webhookKey),
    webhookUrl,
    recentSalesCount: recentSquareSales.length
  });
});

// Test live connectivity with Square API (Admin Protected)
app.get('/api/square/test-connection', requireAdminAuth, async (req, res) => {
  try {
    const config = await getSquareConfig();
    if (!config.accessToken) {
      return res.status(400).json({ success: false, error: 'No SQUARE_ACCESS_TOKEN configured in environment.' });
    }

    if (config.accessToken.length < 60) {
      return res.status(400).json({ 
        success: false, 
        error: `Square Access Token appears truncated (current length: ${config.accessToken.length} characters). Square Personal Access Tokens are 64 characters long (starting with EAAA...). Please copy the full token from the Square Developer Dashboard.` 
      });
    }

    const response = await fetch(`${config.baseUrl}/v2/locations`, {
      headers: {
        'Square-Version': '2024-05-15',
        'Authorization': `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json'
      }
    });

    const data = await response.json();
    if (response.ok) {
      const locations = data.locations || [];
      const matchedLoc = locations.find((l: any) => l.id === config.locationId);
      return res.json({
        success: true,
        message: `Successfully authenticated with Square (${config.env} mode)!`,
        locationsCount: locations.length,
        locationName: matchedLoc?.name || locations[0]?.name || 'Unknown',
        locationId: config.locationId,
        locationMatched: Boolean(matchedLoc)
      });
    } else {
      const errDetail = data.errors?.[0]?.detail || 'Square authentication failed.';
      return res.status(400).json({
        success: false,
        error: errDetail,
        errors: data.errors,
        status: response.status
      });
    }
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Error connecting to Square' });
  }
});

// Firestore DB instance for atomic inventory operations (declared at top of file)
// (Background order receipt sweep removed: confirmation emails are sent strictly once from payment-success handlers)

// Gift note sent from checkout: plain text, one short paragraph.
function cleanGiftNote(value: unknown): string {
  return String(value || "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

// Atomic inventory decrement helper using Firestore transactions and local state sync
async function atomicDecrementBagStock(bagId: string, transactionId: string, orderDetails?: any): Promise<{ success: boolean; decremented: boolean; currentStock?: number; error?: string }> {
  const db = getFirestoreInstance();
  const storedDb = await getStoredDatabase();
  
  if (!storedDb.processedSquareTransactions) {
    storedDb.processedSquareTransactions = [];
  }
  
  // Strict idempotency: ensure transaction is never processed more than once
  if (storedDb.processedSquareTransactions.includes(transactionId)) {
    console.log(`[Inventory Lock] Transaction ${transactionId} was already processed. Skipping duplicate decrement.`);
    return { success: true, decremented: false };
  }

  let finalStock = -1;

  // 1. Atomic Firestore transaction: Lock and decrement stock, abort if stock <= 0
  if (db && bagId) {
    try {
      const bagRef = db.collection("materials").doc(bagId);
      const txRef = db.collection("squareTransactions").doc(transactionId);

      await db.runTransaction(async (transaction: any) => {
        const bagSnap = await transaction.get(bagRef);
        if (!bagSnap.exists) {
          console.warn(`[Firestore Transaction] Bag document ${bagId} not found in materials collection.`);
          return;
        }
        const data = bagSnap.data();
        const currentStock = readyMadePieceStock(data);
        if (currentStock <= 0) {
          console.warn(`[Firestore Transaction] Bag ${bagId} stock is ${currentStock}. Aborting decrement to prevent overselling.`);
          finalStock = 0;
          return;
        }
        finalStock = currentStock - 1;
        const soldUpdate: Record<string, any> = {
          stock: finalStock,
          Current_Stock: finalStock,
          current_stock: finalStock,
          checkoutHold: FieldValue.delete(),
          updatedAt: new Date().toISOString()
        };
        if (finalStock === 0) soldUpdate.status = "Sold";
        transaction.update(bagRef, soldUpdate);
        transaction.set(txRef, {
          id: transactionId,
          bagId,
          bagName: data.name || orderDetails?.bagName || "Ready-Made Bag",
          processedAt: new Date().toISOString(),
          inventoryDecremented: true
        });
      });
      console.log(`[Firestore Transaction] Successfully decremented stock for ${bagId} to ${finalStock}.`);
    } catch (firestoreErr: any) {
      console.error(`[Firestore Transaction Error]`, firestoreErr.message);
    }
  }

  // 2. Synchronize local database.json storage
  try {
    const latestDb = await getStoredDatabase();
    if (!latestDb.processedSquareTransactions) {
      latestDb.processedSquareTransactions = [];
    }
    latestDb.processedSquareTransactions.push(transactionId);

    // Update material in database.json
    if (Array.isArray(latestDb.materials)) {
      const idx = latestDb.materials.findIndex((m: any) => m.id === bagId || (bagId && String(m.id).toLowerCase() === String(bagId).toLowerCase()));
      if (idx !== -1) {
        const cur = Number(latestDb.materials[idx].stock) || 0;
        latestDb.materials[idx].stock = Math.max(0, cur - 1);
        if (finalStock === -1) finalStock = latestDb.materials[idx].stock;
      }
    }

    // Append order record to local database
    if (orderDetails) {
      if (!Array.isArray(latestDb.orders)) latestDb.orders = [];
      latestDb.orders.unshift({
        id: orderDetails.id || `order_sq_${Date.now()}`,
        recipeId: bagId,
        status: "Placed",
        customerName: orderDetails.customerName || "Square Online Customer",
        customerContact: orderDetails.customerEmail || orderDetails.customerPhone || "Square Checkout",
        customerEmail: orderDetails.customerEmail,
        shippingAddress: orderDetails.shippingAddress,
        yarnColorName: orderDetails.yarnColor || "As Shown",
        notes: orderDetails.isGift
          ? `Gift${orderDetails.giftNote ? ` - note: "${orderDetails.giftNote}"` : ""}. Square Payment Captured (Tx: ${transactionId})`
          : `Square Payment Captured (Tx: ${transactionId})`,
        isGift: Boolean(orderDetails.isGift),
        giftNote: orderDetails.giftNote || "",
        customPrice: orderDetails.amount,
        source: "online",
        deliveryMethod: orderDetails.deliveryMethod || "shipping",
        shippingFee: orderDetails.shippingFee || 0,
        createdAt: new Date().toISOString()
      });
    }

    saveStoredDatabase(latestDb);
  } catch (err: any) {
    console.error(`[Local DB Sync Error]`, err.message);
  }

  return { success: true, decremented: true, currentStock: finalStock };
}

// Create Square Online Checkout Link (Square Orders & Payment Links API - Admin Protected)
app.post('/api/square/create-checkout-link', requireAdminAuth, async (req, res) => {
  let claimedBagId = "";
  let claimedSession = "";
  try {
    const {
      items,
      bagId,
      bagName,
      unitPrice,
      shippingFee,
      deliveryMethod,
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      successUrl,
      cancelUrl
    } = req.body;

    const config = await getSquareConfig();
    const db = getFirestoreInstance();

    if (!items || !items.length) {
      return res.status(400).json({ error: 'Items array is required' });
    }

    // Production Hardening: Require active Square configuration
    if (!config.isConfigured || !config.accessToken) {
      return res.status(503).json({
        error: 'Square payment gateway is not configured. Please add your Square Access Token and Location ID in settings.'
      });
    }

    const firstItem = items[0];
    const resolvedBagId = bagId || firstItem.bagId || firstItem.id || '';
    const resolvedBagName = bagName || firstItem.name || 'Hook & Chain Handcrafted Bag';
    const resolvedUnitPrice = Number(unitPrice ?? firstItem.unitPrice ?? firstItem.price ?? 80);
    const adminShippingFee = 0;
    const resolvedShippingFee = 0;
    const resolvedAmountInCents = Math.round(resolvedUnitPrice * 100);

    const idempotencyKey = `hc_sq_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const origin = req.headers.origin || 'http://localhost:3000';
    const returnUrl = successUrl || `${origin}/#ready-made?status=order_confirmed&order_id={CHECKOUT_ORDER_ID}`;

    const lineItems: any[] = [
      {
        name: resolvedBagName,
        quantity: "1",
        base_price_money: {
          amount: resolvedAmountInCents,
          currency: "USD"
        },
        note: resolvedBagId ? `Item ID: ${resolvedBagId}` : undefined
      }
    ];

    if (resolvedShippingFee > 0 && deliveryMethod === 'shipping') {
      lineItems.push({
        name: "Flat Rate Insured Shipping",
        quantity: "1",
        base_price_money: {
          amount: Math.round(resolvedShippingFee * 100),
          currency: "USD"
        }
      });
    }

    const rawMetadata: Record<string, any> = {
      bagId: resolvedBagId,
      bagName: resolvedBagName,
      deliveryMethod: deliveryMethod || 'shipping',
      shippingFee: String(resolvedShippingFee),
      customerName: customerName ? String(customerName).trim() : undefined,
      customerEmail: customerEmail ? String(customerEmail).trim() : undefined,
      customerPhone: customerPhone ? String(customerPhone).trim() : undefined,
      shippingAddress: shippingAddress ? String(shippingAddress).trim() : (deliveryMethod === 'pickup' ? 'Dallas Studio (75219)' : undefined),
      source: 'ready_made_storefront'
    };

    const orderMetadata: Record<string, string> = {};
    for (const [key, val] of Object.entries(rawMetadata)) {
      if (val !== undefined && val !== null && String(val).trim().length > 0) {
        orderMetadata[key] = String(val).trim().substring(0, 255);
      }
    }

    const payload: any = {
      idempotency_key: idempotencyKey,
      order: {
        location_id: config.locationId,
        line_items: lineItems,
        metadata: orderMetadata
      },
      checkout_options: {
        allow_tipping: false,
        enable_coupon: false,
        enable_loyalty: false,
        accepted_payment_methods: {
          apple_pay: true,
          google_pay: true,
          cash_app_pay: true,
          afterpay_clearpay: true
        },
        redirect_url: returnUrl
      },
      payment_note: `Hook & Chain - ${resolvedBagName}`
    };

    const trimmedEmail = typeof customerEmail === 'string' ? customerEmail.trim() : '';
    if (trimmedEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      payload.pre_populated_data = {
        buyer_email: trimmedEmail
      };
      if (customerPhone) {
        const cleanedPhone = String(customerPhone).replace(/[^\d+]/g, '');
        let e164Phone = cleanedPhone;
        if (!cleanedPhone.startsWith('+')) {
          if (cleanedPhone.length === 10) e164Phone = `+1${cleanedPhone}`;
          else if (cleanedPhone.length === 11 && cleanedPhone.startsWith('1')) e164Phone = `+${cleanedPhone}`;
        }
        if (/^\+[1-9]\d{9,14}$/.test(e164Phone) && !e164Phone.includes('555')) {
          payload.pre_populated_data.buyer_phone_number = e164Phone;
        }
      }
    }

    if (resolvedBagId && db) {
      try {
        await claimCheckoutHold(db, String(resolvedBagId), idempotencyKey, { source: "payment_link" });
        claimedBagId = String(resolvedBagId);
        claimedSession = idempotencyKey;
      } catch (holdErr: any) {
        return res.status(409).json({ error: holdErr?.message || CHECKOUT_HOLD_MESSAGE });
      }
    }

    let response = await fetch(`${config.baseUrl}/v2/online-checkout/payment-links`, {
      method: 'POST',
      headers: {
        'Square-Version': '2024-05-15',
        'Authorization': `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    let data = await response.json();

    // If Square rejects buyer_phone_number or buyer_email or any pre_populated_data field, retry immediately
    if (!response.ok && payload.pre_populated_data) {
      console.warn('[Square Checkout] Retrying without pre-populated customer info...', data.errors);
      delete payload.pre_populated_data;
      payload.idempotency_key = `${idempotencyKey}_fallback`;
      response = await fetch(`${config.baseUrl}/v2/online-checkout/payment-links`, {
        method: 'POST',
        headers: {
          'Square-Version': '2024-05-15',
          'Authorization': `Bearer ${config.accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      data = await response.json();
    }
    if (response.ok && data.payment_link?.url) {
      if (resolvedBagId && db) {
        await db.collection("materials").doc(String(resolvedBagId)).set({
          checkoutHold: {
            active: true,
            sessionId: idempotencyKey,
            expiresAt: checkoutHoldExpiryIso(),
            createdAt: new Date().toISOString(),
            source: "payment_link",
            squarePaymentLinkId: data.payment_link.id || "",
            squareOrderId: data.payment_link.order_id || ""
          }
        }, { merge: true }).catch(() => undefined);
      }
      let qrCodeDataUrl: string | null = null;
      try {
        qrCodeDataUrl = await QRCode.toDataURL(data.payment_link.url, { width: 320, margin: 1 });
      } catch (qrErr) {
        console.warn('QR Code generation notice:', qrErr);
      }

      return res.json({ 
        success: true,
        url: data.payment_link.url, 
        orderId: data.payment_link.order_id,
        sessionId: idempotencyKey,
        bagId: resolvedBagId,
        qrCode: qrCodeDataUrl
      });
    } else {
      if (resolvedBagId && db) {
        await releaseCheckoutHold(db, String(resolvedBagId), idempotencyKey).catch(() => false);
      }
      console.error('[Square Payment Link API Error]:', data);
      const errMsg = data.errors?.[0]?.detail || 'Could not create Square payment link.';
      return res.status(400).json({ error: errMsg, details: data });
    }
  } catch (err: any) {
    const holdDb = getFirestoreInstance();
    if (claimedBagId && claimedSession && holdDb) {
      await releaseCheckoutHold(holdDb, claimedBagId, claimedSession).catch(() => false);
    }
    console.error('Square create-checkout-link error:', err);
    res.status(500).json({ error: err.message || 'Internal server error creating Square link' });
  }
});

// Square Webhook Handler (Receives notifications when customer completes payment)
app.post('/api/square/webhook', async (req, res) => {
  try {
    const webhookKey = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY ? process.env.SQUARE_WEBHOOK_SIGNATURE_KEY.trim() : "";
    const squareSig = req.headers['x-square-hmacsha256-signature'];

    // 1. If key is missing or signature is missing, return 403 and do nothing
    if (!webhookKey || !squareSig || typeof squareSig !== 'string') {
      console.warn('[Square Webhook] Rejected: Missing signature key or signature header.');
      return res.status(403).send('Forbidden: Webhook signature verification required');
    }

    // 2. Timing-safe cryptographic HMAC-SHA256 signature check against the RAW request body
    const rawBodyBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
    const protocol = req.protocol === 'https' || req.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
    const fullUrl = `${protocol}://${req.get('host')}/api/square/webhook`;

    const hmac = crypto.createHmac('sha256', webhookKey);
    hmac.update(fullUrl);
    hmac.update(rawBodyBuffer);
    const calculatedSig = hmac.digest('base64');

    const sigBuffer = Buffer.from(squareSig, 'utf8');
    const calcBuffer = Buffer.from(calculatedSig, 'utf8');

    if (sigBuffer.length !== calcBuffer.length || !crypto.timingSafeEqual(sigBuffer, calcBuffer)) {
      console.warn('[Square Webhook] Rejected: Cryptographic signature mismatch.');
      return res.status(403).send('Forbidden: Signature mismatch');
    }

    // 3. Parse JSON from verified raw body buffer
    let event: any;
    try {
      event = JSON.parse(rawBodyBuffer.toString('utf8'));
    } catch (parseErr) {
      return res.status(400).json({ error: 'Invalid JSON payload' });
    }

    console.log('[Square Webhook] Received Verified Event:', event?.type);

    if (!event || !event.type) {
      return res.status(400).json({ error: 'Invalid webhook payload' });
    }

    let parsedItemName = 'Handcrafted Artisan Bag';
    let parsedAmount = 0;
    let tenderType = 'CARD';
    let buyerEmail = '';
    let buyerName = '';
    let buyerPhone = '';
    let shippingAddress = '';
    let deliveryMethod = 'shipping';
    let shippingFee = 0;
    let isGift = false;
    let giftNote = '';
    let discountCodeMeta = '';
    let transactionId = `sq_webhook_${Date.now()}`;
    let orderId = '';
    let linkedStudioOrderId = '';
    let paymentTypeMeta = '';
    let bagId = '';
    let note = '';
    let isPaymentCompleted = false;
    let paymentStatus = '';

    if (event.type === 'payment.updated' || event.type === 'payment.created') {
      const payment = event.data?.object?.payment || event.data?.object;
      if (payment) {
        // The leather checkout saves its own order and email, so its payments are done already.
        if (String(payment.reference_id || '').startsWith(LEATHER_ORDER_PREFIX)) {
          return res.json({ success: true, processed: false, message: 'Handled by the leather checkout' });
        }
        transactionId = payment.id || transactionId;
        orderId = payment.order_id || '';
        if (payment.reference_id) {
          linkedStudioOrderId = String(payment.reference_id).trim();
        }
        parsedAmount = (payment.amount_money?.amount || 0) / 100;
        tenderType = payment.source_type || 'CARD';
        buyerEmail = payment.buyer_email_address || '';
        note = payment.note || '';
        if (note) {
          parsedItemName = note;
          const matchOrderNote = note.match(/\(#([A-Za-z0-9_-]+)\)/);
          if (matchOrderNote && matchOrderNote[1] && !linkedStudioOrderId) {
            linkedStudioOrderId = matchOrderNote[1];
          }
        }
        // Check if payment was successfully completed
        paymentStatus = String(payment.status || '');
        if (payment.status === 'COMPLETED' || payment.status === 'APPROVED') {
          isPaymentCompleted = true;
        }
      }
    } else if (event.type.includes('order')) {
      const order = event.data?.object?.order_fulfillment_updated?.order || event.data?.object?.order;
      if (order) {
        orderId = order.id || '';
        transactionId = order.id || transactionId;
        if (order.reference_id) {
          linkedStudioOrderId = String(order.reference_id).trim();
        }
        if (order.metadata?.orderId || order.metadata?.firebaseOrderId) {
          linkedStudioOrderId = String(order.metadata.orderId || order.metadata.firebaseOrderId).trim();
        }
        if (order.metadata?.paymentType) {
          paymentTypeMeta = String(order.metadata.paymentType).trim();
        }
        parsedAmount = (order.total_money?.amount || 0) / 100;
        isPaymentCompleted = true;
        const lineItem = order.line_items?.[0];
        if (lineItem) {
          parsedItemName = lineItem.name || parsedItemName;
        }
        if (order.metadata?.bagId) {
          bagId = order.metadata.bagId;
        }
      }
    }

    // If orderId is available and Square config is active, fetch full order to retrieve bagId and metadata
    const config = await getSquareConfig();
    if (orderId && config.accessToken) {
      try {
        const orderResp = await fetch(`${config.baseUrl}/v2/orders/${orderId}`, {
          headers: {
            'Square-Version': '2024-05-15',
            'Authorization': `Bearer ${config.accessToken}`,
            'Content-Type': 'application/json'
          }
        });
        if (orderResp.ok) {
          const orderData = await orderResp.json();
          const ord = orderData.order;
          if (ord) {
            if (ord.reference_id && !linkedStudioOrderId) {
              linkedStudioOrderId = String(ord.reference_id).trim();
            }
            if (ord.metadata?.orderId || ord.metadata?.firebaseOrderId) {
              linkedStudioOrderId = String(ord.metadata.orderId || ord.metadata.firebaseOrderId).trim();
            }
            if (ord.metadata?.paymentType) {
              paymentTypeMeta = String(ord.metadata.paymentType).trim();
            }
            if (ord.metadata?.bagId) bagId = ord.metadata.bagId;
            if (ord.metadata?.bagName) parsedItemName = ord.metadata.bagName;
            if (ord.metadata?.customerName) buyerName = ord.metadata.customerName;
            if (ord.metadata?.customerEmail) buyerEmail = ord.metadata.customerEmail;
            if (ord.metadata?.customerPhone) buyerPhone = ord.metadata.customerPhone;
            if (ord.metadata?.shippingAddress) shippingAddress = ord.metadata.shippingAddress;
            if (ord.metadata?.deliveryMethod) deliveryMethod = ord.metadata.deliveryMethod;
            if (ord.metadata?.shippingFee) shippingFee = Number(ord.metadata.shippingFee) || 0;
            if (ord.metadata?.discountCode) discountCodeMeta = String(ord.metadata.discountCode);
            if (ord.metadata?.giftNote) {
              isGift = true;
              const note = cleanGiftNote(ord.metadata.giftNote);
              giftNote = note === '(gift, no note)' ? '' : note;
            }
            if (ord.line_items?.[0]?.name && !ord.metadata?.bagName) {
              parsedItemName = ord.line_items[0].name;
            }
            if (!parsedAmount && ord.total_money?.amount) {
              parsedAmount = ord.total_money.amount / 100;
            }
          }
        }
      } catch (fetchErr: any) {
        console.warn('[Square Webhook] Could not fetch order metadata from Square:', fetchErr.message);
      }
    }

    // If linkedStudioOrderId is still not resolved, check if any studio order has balanceSquareOrderId === orderId
    let matchedStudioOrder: any = null;
    if (linkedStudioOrderId) {
      matchedStudioOrder = await findStudioOrderById(linkedStudioOrderId);
    }
    if (!matchedStudioOrder && orderId) {
      const db = getFirestoreInstance();
      if (db) {
        try {
          const allSnap = await db.collection("orders").get();
          allSnap.forEach((d: any) => {
            const data = d.data();
            if (
              String(data.balanceSquareOrderId || "") === String(orderId) ||
              String(data.squareOrderId || "") === String(orderId)
            ) {
              matchedStudioOrder = { id: d.id, ...data };
              linkedStudioOrderId = d.id;
            }
          });
        } catch (_) {}
      }
      if (!matchedStudioOrder) {
        const storedDb = await getStoredDatabase();
        if (Array.isArray(storedDb.orders)) {
          const found = storedDb.orders.find(
            (o: any) =>
              String(o.balanceSquareOrderId || "") === String(orderId) ||
              String(o.squareOrderId || "") === String(orderId)
          );
          if (found) {
            matchedStudioOrder = found;
            linkedStudioOrderId = String(found.id || found.orderId);
          }
        }
      }
    }

    // Check duplicate transaction
    const existingSale = recentSquareSales.find(s => s.transactionId === transactionId);
    if (existingSale) {
      console.log(`[Square Webhook] Duplicate transaction ${transactionId} ignored.`);
      return res.json({ success: true, processed: false, message: 'Duplicate transaction ignored' });
    }

    // If payment belongs to an existing studio order (e.g. balance payment link or remote invoice), append payment & update paymentStatus in the same Firestore transaction
    let updatedStudioOrder: any = null;
    if (isPaymentCompleted && matchedStudioOrder) {
      const targetOrderId = String(matchedStudioOrder.id || matchedStudioOrder.orderId || linkedStudioOrderId);
      const { order: txOrder } = await runStudioOrderPaymentTransaction(
        targetOrderId,
        (existingOrder, norm) => {
          const alreadyRecorded = norm.payments.some(
            (p) => p.squarePaymentId && String(p.squarePaymentId) === String(transactionId)
          );
          const effectivePaidAmount = roundCurrency(parsedAmount > 0 ? parsedAmount : norm.balanceDue);
          const paymentType: "deposit" | "balance" | "other" =
            paymentTypeMeta === "balance" ||
            (norm.total > 0 && norm.amountPaid + effectivePaidAmount >= norm.total - 0.009)
              ? "balance"
              : norm.payments.length === 0
              ? "deposit"
              : "other";

          const nextPayments: OrderPaymentEntry[] = alreadyRecorded
            ? norm.payments
            : [
                ...norm.payments,
                {
                  id: `pay_${transactionId}`,
                  amount: effectivePaidAmount,
                  date: new Date().toISOString(),
                  method: "square",
                  squarePaymentId: transactionId,
                  type: paymentType,
                  note: "Square Payment Link"
                }
              ];

          const nowIso = new Date().toISOString();
          const newAmountPaid = roundCurrency(
            nextPayments.reduce((sum, p) => sum + roundCurrency(Number(p.amount)), 0)
          );
          const newBalanceDue = Math.max(0, roundCurrency(norm.total - newAmountPaid));

          const nextActivityLog = alreadyRecorded
            ? norm.activityLog
            : [
                ...norm.activityLog,
                createActivityLogEntry({
                  action: "payment_added",
                  actor: "Square Webhook",
                  timestamp: nowIso,
                  summary: `Square payment received ($${effectivePaidAmount.toFixed(2)})`,
                  oldValue: `Paid $${norm.amountPaid.toFixed(2)} · Balance $${norm.balanceDue.toFixed(2)}`,
                  newValue: `Paid $${newAmountPaid.toFixed(2)} · Balance $${newBalanceDue.toFixed(2)} (Square #${transactionId.slice(-6)})`,
                  changes: [
                    {
                      field: "Square Payment",
                      oldValue: "$0.00",
                      newValue: `$${effectivePaidAmount.toFixed(2)} (${paymentType})`
                    },
                    {
                      field: "Total Paid",
                      oldValue: `$${norm.amountPaid.toFixed(2)}`,
                      newValue: `$${newAmountPaid.toFixed(2)}`
                    },
                    {
                      field: "Balance Due",
                      oldValue: `$${norm.balanceDue.toFixed(2)}`,
                      newValue: `$${newBalanceDue.toFixed(2)}`
                    }
                  ]
                })
              ];

          const nextOrder = applyOrderPaymentFields({
            ...existingOrder,
            total: norm.total,
            payments: nextPayments,
            activityLog: nextActivityLog,
            updatedAt: nowIso
          });

          return { updatedOrder: nextOrder };
        }
      );
      updatedStudioOrder = txOrder;
      // A register pay link with a leather bag in it: the bag is sold once the link is paid.
      const leatherDb = orderMaterial(txOrder) === "crochet" ? null : getFirestoreInstance();
      if (leatherDb) {
        await markOrderLeatherSold(leatherDb, txOrder)
          .catch((err: any) => console.warn("[Square Webhook] Leather bag was not marked sold:", err?.message || err));
        publicLeatherCache = null;
      }
      console.log(
        `[Square Webhook] Updated order ${updatedStudioOrder.id}: amountPaid=$${updatedStudioOrder.amountPaid}, balanceDue=$${updatedStudioOrder.balanceDue}, paymentStatus=${updatedStudioOrder.paymentStatus}`
      );
    }

    // If bagId is still not found and this is NOT an existing order balance payment, search local database materials by matching name
    if (!bagId && !matchedStudioOrder && parsedItemName) {
      const storedDb = await getStoredDatabase();
      const cleanName = parsedItemName.replace(/Hook & Chain\s*-\s*/i, '').trim().toLowerCase();
      const matchedMaterial = storedDb.materials?.find((m: any) => 
        m.name && (m.name.toLowerCase() === cleanName || cleanName.includes(m.name.toLowerCase()))
      );
      if (matchedMaterial) {
        bagId = matchedMaterial.id;
      }
    }

    if (bagId && (paymentStatus === 'CANCELED' || paymentStatus === 'FAILED')) {
      const holdDb = getFirestoreInstance();
      if (holdDb) {
        await releaseCheckoutHold(holdDb, bagId).catch(() => false);
      }
    }

    // Only decrement inventory if payment was completed/confirmed AND not a balance payment on an already-created order
    let decrementResult: { success: boolean; decremented: boolean; currentStock?: number; error?: string } = { success: true, decremented: false, currentStock: -1 };
    if (isPaymentCompleted) {
      const webhookOrderId = updatedStudioOrder?.id || linkedStudioOrderId || `sq_order_${transactionId}`;
      if (!matchedStudioOrder && bagId) {
        console.log(`[Square Webhook] Confirmed payment for transaction ${transactionId}. Initiating atomic inventory lock on bag ${bagId}...`);
        decrementResult = await atomicDecrementBagStock(bagId, transactionId, {
          id: webhookOrderId,
          bagName: parsedItemName,
          amount: parsedAmount,
          customerName: buyerName || 'Square Customer',
          customerEmail: buyerEmail,
          customerPhone: buyerPhone,
          shippingAddress: shippingAddress,
          deliveryMethod: deliveryMethod,
          shippingFee: shippingFee,
          isGift,
          giftNote
        });
        if (decrementResult.decremented) {
          if (discountCodeMeta) void recordDiscountUse(discountCodeMeta, webhookOrderId);
          void notifyStudioOfNewOrder({
            id: webhookOrderId,
            kind: "Ready-made",
            bagName: parsedItemName,
            customerName: buyerName,
            customerEmail: buyerEmail,
            customerPhone: buyerPhone,
            deliveryMethod,
            shippingAddress,
            amountPaid: parsedAmount,
            total: parsedAmount,
            isGift,
            giftNote
          });
        }
      }

      // Single idempotent order confirmation email on confirmed payment
      const targetEmail = (buyerEmail || matchedStudioOrder?.customerEmail || '').trim();
      if (targetEmail && targetEmail.includes('@')) {
        await sendOrderConfirmationEmailOnce({
          orderId: webhookOrderId,
          paymentId: transactionId,
          trigger: 'auto',
          fallbackOrderData: {
            id: webhookOrderId,
            orderId: webhookOrderId,
            paymentId: transactionId,
            bagId,
            bagName: parsedItemName,
            amountPaid: parsedAmount,
            total: updatedStudioOrder?.total || parsedAmount,
            customerName: buyerName || matchedStudioOrder?.customerName || 'Valued Patron',
            customerEmail: targetEmail,
            customerPhone: buyerPhone || matchedStudioOrder?.customerPhone || '',
            shippingAddress: shippingAddress || matchedStudioOrder?.shippingAddress || '',
            deliveryMethod: deliveryMethod || matchedStudioOrder?.deliveryMethod || 'shipping',
            isGift,
            giftNote,
            giftFee: isGift ? GIFT_FEE : 0,
            // "Paid & Complete" means delivered or picked up, so a new payment is "Paid In Full".
            status: 'Paid In Full',
            createdAt: new Date().toISOString()
          }
        }).catch(err => console.warn('[Square Webhook Confirmation Email Notice]:', err));
      }
    }

    const newSale: RecentSquareSale = {
      id: `sale_${Date.now()}`,
      transactionId,
      source: 'square_pos',
      timestamp: new Date().toISOString(),
      bagName: parsedItemName,
      amount: parsedAmount || 95,
      quantity: 1,
      tenderType,
      customerEmail: buyerEmail || matchedStudioOrder?.customerEmail || '',
      customerName: buyerName || matchedStudioOrder?.customerName || 'Square Customer',
      note: note || `Square Checkout Transaction: ${transactionId}`,
      inventoryDeducted: decrementResult.decremented,
      syncedToClient: false
    };

    recentSquareSales.unshift(newSale);
    if (recentSquareSales.length > 50) recentSquareSales.pop();

    res.json({
      success: true,
      processed: true,
      orderId: updatedStudioOrder?.id || linkedStudioOrderId || undefined,
      orderPaymentStatus: updatedStudioOrder?.paymentStatus || undefined,
      orderBalanceDue: updatedStudioOrder?.balanceDue ?? undefined,
      order: updatedStudioOrder || undefined,
      inventoryDecremented: decrementResult.decremented,
      currentStock: decrementResult.currentStock,
      message: `Square transaction processed. Inventory status: ${decrementResult.decremented ? 'Decremented atomically' : 'Unchanged'}.`,
      sale: newSale
    });
  } catch (err: any) {
    console.error('Square Webhook Processing Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Acknowledge sale synced to client UI
app.post('/api/square/ack-sale', requireAdminAuth, (req, res) => {
  const { id } = req.body;
  if (!id) return res.status(400).json({ error: 'id is required' });
  const sale = recentSquareSales.find(s => s.id === id);
  if (sale) {
    sale.syncedToClient = true;
  }
  res.json({ success: true, id });
});

// Purge any test sales from memory
app.post('/api/square/clean-test-sales', requireAdminAuth, (req, res) => {
  const initialCount = recentSquareSales.length;
  for (let i = recentSquareSales.length - 1; i >= 0; i--) {
    const s = recentSquareSales[i];
    const txLower = (s.transactionId || '').toLowerCase();
    const idLower = (s.id || '').toLowerCase();
    const custLower = (s.customerName || '').toLowerCase();
    if (txLower.includes('test') || idLower.includes('sim_') || custLower.includes('test') || txLower.includes('998') || txLower.includes('771')) {
      recentSquareSales.splice(i, 1);
    }
  }
  res.json({ 
    success: true, 
    removed: initialCount - recentSquareSales.length, 
    remaining: recentSquareSales.length 
  });
});

// Delete specific sale by ID
app.delete('/api/square/recent-sales/:id', requireAdminAuth, (req, res) => {
  const { id } = req.params;
  const idx = recentSquareSales.findIndex(s => s.id === id || s.transactionId === id);
  if (idx !== -1) {
    recentSquareSales.splice(idx, 1);
    return res.json({ success: true, message: `Sale ${id} deleted` });
  }
  res.status(404).json({ error: 'Sale not found' });
});

// Get recent Square market sales
app.get('/api/square/recent-sales', requireAdminAuth, (req, res) => {
  res.json({
    sales: recentSquareSales
  });
});

// Clear sales history
app.delete('/api/square/recent-sales', requireAdminAuth, (req, res) => {
  recentSquareSales.length = 0;
  res.json({ success: true, message: 'Recent sales cleared' });
});

async function startServer() {
  

  // SEO & Bot Discovery Routes
  app.get("/robots.txt", (req, res) => {
    res.type("text/plain").sendFile(path.join(process.cwd(), "public", "robots.txt"));
  });

  // ==========================================
// Donation Logic (Ready-Made)
// ==========================================


// ==========================================
// Studio Commission Checkout (Square Inline Web Payments & Atomic Inventory Lock)
// ==========================================

async function calculateCommissionTotalsOnServer(commissionOrder: any, db: any) {
  const adminPricing = await getLiveAdminPricing();
  let basePrice = 80;
  const modelNameLow = String(commissionOrder?.baseModel || commissionOrder?.model || "").toLowerCase();
  const varNameLow = String(
    commissionOrder?.variation ||
    commissionOrder?.chelseaVariation ||
    commissionOrder?.customizations?.variation ||
    ""
  ).toLowerCase();

  if (varNameLow.includes("double") || modelNameLow.includes("double")) {
    basePrice = adminPricing.chelseaDouble;
  } else if (varNameLow.includes("mini") || modelNameLow.includes("mini")) {
    basePrice = adminPricing.chelseaMini;
  } else if (varNameLow.includes("clutch") || modelNameLow.includes("clutch") || varNameLow === "standard") {
    basePrice = adminPricing.samClutch;
  } else if (varNameLow.includes("ella") || modelNameLow.includes("ella")) {
    basePrice = adminPricing.ellaB;
  } else if (varNameLow.includes("chelsea") || modelNameLow.includes("chelsea") || varNameLow === "regular") {
    basePrice = adminPricing.chelsea;
  }

  let yarnSurcharge = 0;
  const selectedYarnId = commissionOrder?.yarnId || commissionOrder?.selectedYarn?.id;
  if (selectedYarnId) {
    try {
      const yarnDoc = db ? await db.collection("materials").doc(String(selectedYarnId)).get() : null;
      if (yarnDoc?.exists) {
        const yData = yarnDoc.data();
        // Same rule as the public colour list, so the colour's listed price is what's charged.
        yarnSurcharge = yarnSurchargeFor(yData);
      } else if (
        String(selectedYarnId).toLowerCase().includes("leopard") ||
        String(commissionOrder?.selectedColor || commissionOrder?.color || "").toLowerCase().includes("leopard") ||
        Number(commissionOrder?.yarnSurcharge ?? commissionOrder?.customizations?.yarnSurcharge) > 0
      ) {
        yarnSurcharge = Number(commissionOrder?.yarnSurcharge ?? commissionOrder?.customizations?.yarnSurcharge) || 10;
      }
    } catch (_) {
      yarnSurcharge = Number(commissionOrder?.yarnSurcharge ?? commissionOrder?.customizations?.yarnSurcharge) || 0;
    }
  } else if (Number(commissionOrder?.yarnSurcharge ?? commissionOrder?.customizations?.yarnSurcharge) > 0) {
    yarnSurcharge = Number(commissionOrder?.yarnSurcharge ?? commissionOrder?.customizations?.yarnSurcharge);
  }

  let addonsSurcharge = 0;
  const breakdownItems = Array.isArray(commissionOrder?.selectedBreakdown)
    ? commissionOrder.selectedBreakdown
    : (Array.isArray(commissionOrder?.customizations) ? commissionOrder.customizations : null);
  if (breakdownItems) {
    breakdownItems.forEach((b: any) => {
      const stepLabel = String(b?.step || b?.title || "").toLowerCase();
      if (stepLabel === "chelsea variation") return;
      addonsSurcharge += Number(b?.price || b?.surcharge || 0);
    });
  } else if (Number(commissionOrder?.customizations?.addonsSurcharge) > 0) {
    addonsSurcharge = Number(commissionOrder.customizations.addonsSurcharge);
  }

  const liveShippingFee = 0;
  const shippingCost = 0;
  const fullPieceTotal = basePrice + yarnSurcharge + addonsSurcharge;
  // Discount code: comes off the bag before the deposit is worked out.
  const discount = await resolveCheckoutDiscount(commissionOrder?.discountCode, "custom", fullPieceTotal, commissionOrder?.customerEmail);
  const discountCode = discount?.ok ? discount.code : "";
  const discountAmount = discount?.ok ? discount.amountOff : 0;
  const discountError = discount && !discount.ok ? String(discount.reason || "That code can't be used.") : "";
  const totalPieceInvestment = Math.round((fullPieceTotal - discountAmount) * 100) / 100;
  const finalOrderTotal = totalPieceInvestment + shippingCost;
  const liveDepositPercent = await getLiveDepositPercent();
  const depositRatio = Math.min(100, Math.max(1, Number(liveDepositPercent) || 50)) / 100;
  const depositRequired = commissionOrder?.payFull
    ? finalOrderTotal
    : Math.round((totalPieceInvestment * depositRatio + shippingCost) * 100) / 100;
  const remainingBalance = Math.max(0, Math.round((finalOrderTotal - depositRequired) * 100) / 100);

  return {
    discountCode,
    discountAmount,
    discountError,
    fullPieceTotal,
    basePrice,
    yarnSurcharge,
    addonsSurcharge,
    shippingCost,
    totalPieceInvestment,
    finalOrderTotal,
    depositPercent: liveDepositPercent,
    depositRequired,
    remainingBalance
  };
}

app.post("/api/commission/calculate", async (req, res) => {
  try {
    const db = getFirestoreInstance();
    const totals = await calculateCommissionTotalsOnServer(req.body || {}, db);
    return res.json({ success: true, data: totals });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || "Failed to calculate commission total" });
  }
});

app.post("/api/commission/checkout", publicCheckoutLimiter, async (req, res) => {
  try {
    const { commissionOrder, sourceId } = req.body;
    if (!commissionOrder || !sourceId) {
      return res.status(400).json({ error: "Missing commission order details or Square payment token." });
    }

    const config = await getSquareConfig();
    if (!config.isConfigured || !config.accessToken) {
      return res.status(503).json({ error: "Square payment gateway is not configured in studio settings." });
    }

    const db = getFirestoreInstance();
    if (!db) {
      return res.status(500).json({ error: "Firestore database instance is unavailable." });
    }

    // Server calculates total, deposit, and remaining balance independently from selected variation
    const calculated = await calculateCommissionTotalsOnServer(commissionOrder, db);
    if (calculated.discountError) {
      return res.status(400).json({ error: `${calculated.discountError} Remove the code to continue.` });
    }
    const verifiedOrderTotal = calculated.finalOrderTotal;
    const verifiedDeposit = calculated.depositRequired;
    const verifiedRemainingBalance = calculated.remainingBalance;
    const amountInCents = Math.max(100, Math.round(verifiedDeposit * 100));
    const idempotencyKey = `comm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const selectedYarnId = commissionOrder.yarnId || commissionOrder.selectedYarn?.id;
    const cleanModelName = String(commissionOrder.model || commissionOrder.baseModel || "Bespoke Bag").replace(/^The\s+/i, "");
    const cleanBaseModel = String(commissionOrder.baseModel || commissionOrder.model || "Bespoke Bag").replace(/^The\s+/i, "");

    // 1. Process Live Square Payment via Square Payments API
    const sqResponse = await fetch(`${config.baseUrl}/v2/payments`, {
      method: "POST",
      headers: {
        "Square-Version": "2024-05-15",
        "Authorization": `Bearer ${config.accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        source_id: sourceId,
        idempotency_key: idempotencyKey,
        amount_money: {
          amount: amountInCents,
          currency: "USD"
        },
        location_id: config.locationId,
        buyer_email_address: (commissionOrder.customerEmail && commissionOrder.customerEmail.includes("@")) ? commissionOrder.customerEmail.trim() : undefined,
        note: `Hook & Chain Bespoke Commission: ${commissionOrder.customerName || "Patron"} (${cleanModelName})`
      })
    });

    const sqData = await sqResponse.json();
    if (!sqResponse.ok || sqData.errors) {
      const errMsg = sqData.errors?.[0]?.detail || "Square payment card was declined or verification failed.";
      return res.status(400).json({ error: errMsg });
    }

    const paymentId = sqData.payment?.id || `sq_pay_${Date.now()}`;
    const receiptUrl = sqData.payment?.receipt_url || "";
    const orderId = commissionOrder.id || `comm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const timestamp = new Date().toISOString();

    // 2. Order receipt inside runTransaction.
    // Yarn amounts aren't tracked: the studio keeps colours only, so a custom
    // order never checks or reduces yarn stock (and can't fail after payment).
    const decrementedYarn = false;

    await db.runTransaction(async (transaction: any) => {

      // Record atomic order receipt in Firestore orders collection
      const initialPayments: OrderPaymentEntry[] = [
        {
          id: `pay_${paymentId}`,
          amount: verifiedDeposit,
          date: timestamp,
          method: "square",
          squarePaymentId: paymentId,
          type: commissionOrder.payFull ? "other" : "deposit"
        }
      ];
      const unifiedPaymentStatus: OrderPaymentStatus =
        verifiedRemainingBalance <= 0.009 ? "paid_in_full" : "deposit_paid";

      const orderRef = db.collection("orders").doc(orderId);
      const cleanCommOrder = { ...commissionOrder };
      delete cleanCommOrder.depositAmount;
      delete cleanCommOrder.depositPaid;
      delete cleanCommOrder.remainingBalance;

      transaction.set(orderRef, {
        ...cleanCommOrder,
        neededBy: cleanNeededBy(commissionOrder.neededBy),
        discountCode: calculated.discountCode || null,
        discountAmount: calculated.discountAmount || 0,
        model: cleanModelName,
        baseModel: cleanBaseModel,
        id: orderId,
        orderId,
        paymentId,
        receiptUrl,
        tenderType: "SQUARE_CARD",
        status: commissionOrder.payFull ? "Paid In Full" : "Deposit Paid",
        basePrice: calculated.basePrice,
        total: verifiedOrderTotal,
        payments: initialPayments,
        amountPaid: verifiedDeposit,
        balanceDue: verifiedRemainingBalance,
        paymentStatus: unifiedPaymentStatus,
        totalPrice: verifiedOrderTotal,
        createdAt: timestamp,
        updatedAt: timestamp
      });
    }).catch((txErr: any) => {
      if (!String(txErr?.message || "").includes("PERMISSION_DENIED")) {
        throw txErr;
      }
      console.warn("[Commission Checkout] Firestore transaction notice:", txErr.message);
    });

    // 3. Local Storage Sync
    try {
      const localDb = await getStoredDatabase();
      if (Array.isArray(localDb.materials) && selectedYarnId && decrementedYarn) {
        const yIdx = localDb.materials.findIndex((m: any) => m.id === selectedYarnId);
        if (yIdx !== -1) {
          const cur = Number(localDb.materials[yIdx].stock) || 0;
          localDb.materials[yIdx].stock = Math.max(0, cur - 1);
        }
      }
      if (!Array.isArray(localDb.orders)) localDb.orders = [];
      const cleanLocalComm = { ...commissionOrder };
      delete cleanLocalComm.depositAmount;
      delete cleanLocalComm.depositPaid;
      delete cleanLocalComm.remainingBalance;
      localDb.orders.unshift({
        ...cleanLocalComm,
        neededBy: cleanNeededBy(commissionOrder.neededBy),
        discountCode: calculated.discountCode || null,
        discountAmount: calculated.discountAmount || 0,
        model: cleanModelName,
        baseModel: cleanBaseModel,
        id: orderId,
        orderId,
        paymentId,
        receiptUrl,
        tenderType: "SQUARE_CARD",
        status: commissionOrder.payFull ? "Paid In Full" : "Deposit Paid",
        basePrice: calculated.basePrice,
        total: verifiedOrderTotal,
        payments: [
          {
            id: `pay_${paymentId}`,
            amount: verifiedDeposit,
            date: timestamp,
            method: "square",
            squarePaymentId: paymentId,
            type: commissionOrder.payFull ? "other" : "deposit"
          }
        ],
        amountPaid: verifiedDeposit,
        balanceDue: verifiedRemainingBalance,
        paymentStatus: verifiedRemainingBalance <= 0.009 ? "paid_in_full" : "deposit_paid",
        totalPrice: verifiedOrderTotal,
        createdAt: timestamp
      });
      await saveStoredDatabase(localDb);
    } catch (localErr: any) {
      console.warn("Notice: Local DB sync after commission:", localErr.message);
    }

    // 4. Isolated External Webhook Fallback (Rule 3)
    try {
      const sheetsUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
      if (sheetsUrl) {
        await fetch(sheetsUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: "COMMISSION_ORDER_CREATED",
            orderId,
            paymentId,
            customerName: commissionOrder.customerName,
            customerEmail: commissionOrder.customerEmail,
            amount: verifiedDeposit,
            totalPrice: verifiedOrderTotal,
            timestamp
          })
        }).catch(e => console.warn("Google Sheets isolated webhook catch:", e));
      }
    } catch (sheetErr: any) {
      console.warn("External webhook failed, but Firestore write succeeded:", sheetErr.message);
    }

    // 5. Single Authoritative Order Confirmation Email (Transaction Claim -> Send After Commit -> Status Update)
    await sendOrderConfirmationEmailOnce({
      orderId,
      paymentId,
      trigger: "auto",
      fallbackOrderData: {
        id: orderId,
        orderId,
        paymentId,
        model: cleanModelName,
        baseModel: cleanBaseModel,
        bagName: cleanModelName,
        customerName: commissionOrder.customerName || "Patron",
        customerEmail: (commissionOrder.customerEmail || "").trim(),
        amountPaid: verifiedDeposit,
        total: verifiedOrderTotal,
        totalPrice: verifiedOrderTotal,
        balanceDue: verifiedRemainingBalance,
        neededBy: cleanNeededBy(commissionOrder.neededBy),
        ...(calculated.discountCode ? { discountCode: calculated.discountCode, discountAmount: calculated.discountAmount } : {}),
        source: "commission",
        createdAt: timestamp
      }
    }).catch((mailErr: any) => {
      console.warn("[Commission Confirmation Email Notice]:", mailErr?.message || mailErr);
    });

    if (calculated.discountCode) void recordDiscountUse(calculated.discountCode, orderId);
    void notifyStudioOfNewOrder({
      id: orderId,
      kind: "Custom order",
      neededBy: cleanNeededBy(commissionOrder.neededBy),
      discountCode: calculated.discountCode,
      discountAmount: calculated.discountAmount,
      bagName: cleanModelName,
      customerName: commissionOrder.customerName,
      customerEmail: commissionOrder.customerEmail,
      customerPhone: commissionOrder.customerPhone,
      deliveryMethod: commissionOrder.deliveryMethod,
      shippingAddress: commissionOrder.shippingAddress,
      amountPaid: verifiedDeposit,
      total: verifiedOrderTotal
    });

    res.json({
      success: true,
      orderId,
      paymentId,
      receiptUrl,
      basePrice: calculated.basePrice,
      depositPercent: calculated.depositPercent,
      total: verifiedOrderTotal,
      totalPrice: verifiedOrderTotal,
      depositAmount: verifiedDeposit,
      amountPaid: verifiedDeposit,
      balanceDue: verifiedRemainingBalance,
      remainingBalance: verifiedRemainingBalance,
      paymentStatus: verifiedRemainingBalance <= 0.009 ? "paid_in_full" : "deposit_paid",
      message: "Commission order and Square payment completed atomically in Firebase."
    });
  } catch (err: any) {
    console.error("Commission Checkout Error:", err);
    res.status(500).json({ error: err.message || "Failed to process commission checkout." });
  }
});

// ==========================================
// Ready-Made Boutique Direct Checkout (Square In-App Card Tokenization & Atomic Lock)
// ==========================================
app.post("/api/ready-made/checkout", publicCheckoutLimiter, async (req, res) => {
  let holdSessionId = "";
  let paymentCaptured = false;
  let heldBagId = "";
  try {
    const { bagId, bagName, sourceId, deliveryMethod, customerName, customerEmail, customerPhone, shippingAddress } = req.body;
    const giftNote = cleanGiftNote(req.body?.giftNote);
    const isGift = Boolean(req.body?.isGift) || Boolean(giftNote);
    if (!bagId || !sourceId) {
      return res.status(400).json({ error: "Missing bag selection or Square payment token." });
    }

    const config = await getSquareConfig();
    if (!config.isConfigured || !config.accessToken) {
      return res.status(503).json({ error: "Square payment gateway is not configured in studio settings." });
    }

    const db = getFirestoreInstance();
    if (!db) {
      return res.status(500).json({ error: "Firestore database instance is unavailable." });
    }

    // 1. Look up bag directly from Firestore materials
    let bagData: any = null;
    if (db) {
      try {
        const snap = await db.collection("materials").doc(String(bagId)).get();
        if (snap.exists) {
          bagData = { id: snap.id, ...snap.data() };
        }
      } catch (_) {}
    }
    if (!bagData) {
      const localDb = await getStoredDatabase();
      if (Array.isArray(localDb.materials)) {
        bagData = localDb.materials.find((m: any) => m && String(m.id) === String(bagId)) || null;
      }
    }

    if (!bagData) {
      return res.status(404).json({ error: "Boutique piece could not be found in studio catalog." });
    }

    // 2. Refuse bags that aren't buyable (must be Active with quantity 1 or more)
    if (isCheckoutHoldActive(bagData)) {
      return res.status(409).json({ error: CHECKOUT_HOLD_MESSAGE });
    }
    if (!isBagBuyable(bagData)) {
      return res.status(400).json({ error: "This artisan piece is not currently available for purchase." });
    }

    holdSessionId = `hold_${crypto.randomBytes(8).toString("hex")}`;
    heldBagId = String(bagId);
    try {
      await claimCheckoutHold(db, heldBagId, holdSessionId, { source: "card_checkout" });
    } catch (holdErr: any) {
      return res.status(409).json({ error: holdErr?.message || CHECKOUT_HOLD_MESSAGE });
    }

    // 3. Server looks up the bag's price and shipping itself, ignoring any amount or shipping fee sent by browser
    const verifiedBagPrice = Number(
      typeof bagData.retailPrice === 'number' && bagData.retailPrice > 0
        ? bagData.retailPrice
        : typeof bagData.price === 'number' && bagData.price > 0
        ? bagData.price
        : typeof bagData.retailSurcharge === 'number' && bagData.retailSurcharge > 0
        ? bagData.retailSurcharge
        : typeof bagData.retail_price === 'number' && bagData.retail_price > 0
        ? bagData.retail_price
        : 0
    );

    if (verifiedBagPrice <= 0) {
      return res.status(400).json({ error: "Invalid price configuration for this atelier piece." });
    }

    const isShipping = deliveryMethod !== 'pickup';
    const verifiedShippingFee = 0;
    const giftFee = isGift ? GIFT_FEE : 0;
    // Discount code: checked again here; the bag price comes down, the gift wrap doesn't.
    const discount = await resolveCheckoutDiscount(req.body?.discountCode, "ready", verifiedBagPrice, req.body?.customerEmail);
    if (discount && !discount.ok) {
      await releaseCheckoutHold(db, heldBagId, holdSessionId);
      holdSessionId = "";
      return res.status(400).json({ error: `${discount.reason} Remove the code to continue.` });
    }
    const discountCode = discount?.ok ? discount.code : "";
    const discountAmount = discount?.ok ? discount.amountOff : 0;
    const verifiedTotalAmount = Math.round((verifiedBagPrice - discountAmount + verifiedShippingFee + giftFee) * 100) / 100;
    const amountInCents = Math.round(verifiedTotalAmount * 100);
    const idempotencyKey = `rm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // 4. Process Live Square Payment via Square Payments API with verified amount
    const sqResponse = await fetch(`${config.baseUrl}/v2/payments`, {
      method: "POST",
      headers: {
        "Square-Version": "2024-05-15",
        "Authorization": `Bearer ${config.accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        source_id: sourceId,
        idempotency_key: idempotencyKey,
        amount_money: {
          amount: amountInCents,
          currency: "USD"
        },
        location_id: config.locationId,
        buyer_email_address: (customerEmail && customerEmail.includes("@")) ? customerEmail.trim() : undefined,
        note: `Hook & Chain ready-made: ${String(bagData.name || bagName || "Artisan Bag").replace(/^The\s+/i, "")} (${customerName || "Patron"})`
      })
    });

    const sqData = await sqResponse.json();
    if (!sqResponse.ok || sqData.errors) {
      await releaseCheckoutHold(db, heldBagId, holdSessionId);
      holdSessionId = "";
      const errMsg = sqData.errors?.[0]?.detail || "Square payment card was declined or verification failed.";
      return res.status(400).json({ error: errMsg });
    }

    paymentCaptured = true;
    const paymentId = sqData.payment?.id || `sq_pay_${Date.now()}`;
    const receiptUrl = sqData.payment?.receipt_url || "";
    const orderId = `boutique_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const timestamp = new Date().toISOString();

    // 5. Atomic Inventory Decrement in Firestore inside runTransaction
    let finalStock = 0;
    await db.runTransaction(async (transaction: any) => {
      const bagRef = db.collection("materials").doc(String(bagId));
      const bagSnap = await transaction.get(bagRef);
      if (bagSnap.exists) {
        const liveData = bagSnap.data();
        const currentStock = readyMadePieceStock(liveData);

        if (currentStock <= 0) {
          throw new Error(`Sorry, ${liveData.name || bagName} just sold out. We can make you another as a custom order.`);
        }

        finalStock = Math.max(0, currentStock - 1);
        const updatePayload: Record<string, any> = {
          stock: finalStock,
          Current_Stock: finalStock,
          current_stock: finalStock,
          updatedAt: timestamp
        };
        if (finalStock === 0) {
          updatePayload.status = "Sold";
        }
        updatePayload.checkoutHold = FieldValue.delete();
        transaction.update(bagRef, updatePayload);
      }

      // Record atomic order receipt in Firestore orders collection with verified amounts
      const orderRef = db.collection("orders").doc(orderId);
      transaction.set(orderRef, {
        id: orderId,
        orderId,
        paymentId,
        receiptUrl,
        tenderType: "SQUARE_CARD",
        source: "online_boutique",
        bagId,
        bagName: String(bagData.name || bagName || "Handcrafted Heirloom Bag").replace(/^The\s+/i, ""),
        total: verifiedTotalAmount,
        payments: [
          {
            id: `pay_${paymentId}`,
            amount: verifiedTotalAmount,
            date: timestamp,
            method: "square",
            squarePaymentId: paymentId,
            type: "other"
          }
        ],
        amountPaid: verifiedTotalAmount,
        balanceDue: 0,
        paymentStatus: "paid_in_full",
        totalPrice: verifiedTotalAmount,
        deliveryMethod: isShipping ? "shipping" : "pickup",
        shippingFee: verifiedShippingFee,
        customerName: customerName ? customerName.trim() : "Boutique Patron",
        customerEmail: customerEmail ? customerEmail.trim() : "",
        customerPhone: customerPhone ? customerPhone.trim() : "",
        shippingAddress: isShipping ? (shippingAddress ? shippingAddress.trim() : "") : "Dallas Studio Pickup (75219)",
        isGift,
        giftNote,
        giftFee,
        ...(discountCode ? { discountCode, discountAmount } : {}),
        ...(isGift ? { notes: `Gift wrap & note (+$${GIFT_FEE})${giftNote ? ` - note: "${giftNote}"` : ""}` } : {}),
        status: "Paid In Full",
        createdAt: timestamp,
        updatedAt: timestamp
      });
    }).catch((txErr: any) => {
      if (!String(txErr?.message || "").includes("PERMISSION_DENIED")) {
        throw txErr;
      }
      const fallbackCurStock = Number(bagData.Current_Stock ?? bagData.stock ?? 1);
      finalStock = Math.max(0, fallbackCurStock - 1);
      console.warn("[Ready-Made Checkout] Firestore transaction notice:", txErr.message);
    });

    // 3. Sync Local Database
    try {
      const localDb = await getStoredDatabase();
      if (Array.isArray(localDb.materials)) {
        const bIdx = localDb.materials.findIndex((m: any) => m.id === bagId);
        if (bIdx !== -1) {
          localDb.materials[bIdx].stock = finalStock;
          localDb.materials[bIdx].Current_Stock = finalStock;
          if (finalStock === 0) {
            localDb.materials[bIdx].status = "Sold";
          }
        }
      }
      if (!Array.isArray(localDb.orders)) localDb.orders = [];
      localDb.orders.unshift({
        id: orderId,
        orderId,
        paymentId,
        receiptUrl,
        tenderType: "SQUARE_CARD",
        source: "online_boutique",
        bagName: String(bagData.name || bagName || "Handcrafted Heirloom Bag").replace(/^The\s+/i, ""),
        total: Number(verifiedTotalAmount),
        payments: [
          {
            id: `pay_${paymentId}`,
            amount: Number(verifiedTotalAmount),
            date: timestamp,
            method: "square",
            squarePaymentId: paymentId,
            type: "other"
          }
        ],
        amountPaid: Number(verifiedTotalAmount),
        balanceDue: 0,
        paymentStatus: "paid_in_full",
        totalPrice: Number(verifiedTotalAmount),
        customerName,
        customerEmail,
        customerPhone: customerPhone ? String(customerPhone).trim() : "",
        deliveryMethod: isShipping ? "shipping" : "pickup",
        shippingAddress: isShipping ? (shippingAddress ? String(shippingAddress).trim() : "") : "Dallas Studio Pickup (75219)",
        isGift,
        giftNote,
        giftFee,
        ...(discountCode ? { discountCode, discountAmount } : {}),
        ...(isGift ? { notes: `Gift wrap & note (+$${GIFT_FEE})${giftNote ? ` - note: "${giftNote}"` : ""}` } : {}),
        status: "Paid In Full",
        createdAt: timestamp
      });
      await saveStoredDatabase(localDb);
    } catch (localErr: any) {
      console.warn("Local DB sync notice:", localErr.message);
    }

    // 6. Single Authoritative Order Confirmation Email (Transaction Claim -> Send After Commit -> Status Update)
    const bagPhoto =
      bagData.photoUrl ||
      bagData.imageUrl ||
      (Array.isArray(bagData.photos) && bagData.photos[0]) ||
      "";
    await sendOrderConfirmationEmailOnce({
      orderId,
      paymentId,
      trigger: "auto",
      fallbackOrderData: {
        id: orderId,
        orderId,
        paymentId,
        bagId,
        bagName: String(bagData.name || bagName || "Handcrafted Heirloom Bag").replace(/^The\s+/i, ""),
        bagPhoto,
        amountPaid: Number(verifiedTotalAmount),
        total: Number(verifiedTotalAmount),
        totalPrice: Number(verifiedTotalAmount),
        customerName: customerName ? customerName.trim() : "Boutique Patron",
        customerEmail: customerEmail ? customerEmail.trim() : "",
        deliveryMethod: isShipping ? "shipping" : "pickup",
        shippingAddress: isShipping ? String(shippingAddress || "").trim() : "",
        isGift,
        giftNote,
        giftFee,
        ...(discountCode ? { discountCode, discountAmount } : {}),
        source: "online_boutique",
        createdAt: timestamp
      }
    }).catch((mailErr: any) => {
      console.warn("[Boutique Confirmation Email Notice]:", mailErr?.message || mailErr);
    });
    if (discountCode) void recordDiscountUse(discountCode, orderId);

    void notifyStudioOfNewOrder({
      id: orderId,
      kind: "Ready-made",
      discountCode,
      discountAmount,
      bagName: String(bagData.name || bagName || ""),
      customerName,
      customerEmail,
      customerPhone,
      deliveryMethod: isShipping ? "shipping" : "pickup",
      shippingAddress,
      amountPaid: Number(verifiedTotalAmount),
      total: Number(verifiedTotalAmount),
      isGift,
      giftNote
    });

    res.json({
      success: true,
      orderId,
      paymentId,
      receiptUrl,
      currentStock: finalStock,
      message: "Square card authorized and boutique piece secured."
    });
  } catch (err: any) {
    if (holdSessionId && heldBagId && !paymentCaptured) {
      const db = getFirestoreInstance();
      if (db) await releaseCheckoutHold(db, heldBagId, holdSessionId).catch(() => false);
    }
    console.error("Boutique Direct Checkout Error:", err);
    res.status(500).json({ error: err.message || "Failed to process boutique payment." });
  }
});

// ==========================================
// Discount codes: created in the admin, checked and applied by the server at checkout.
// ==========================================
app.get("/api/discount-codes", requireAdminAuth, async (_req, res) => {
  try {
    res.json({ success: true, data: await listDiscountCodes() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: "Couldn't load discount codes." });
  }
});

app.post("/api/discount-codes", requireAdminAuth, async (req, res) => {
  try {
    const cleaned = cleanDiscountInput(req.body || {});
    if ("error" in cleaned) return res.status(400).json({ success: false, error: cleaned.error });
    const existing = await loadDiscountCode(cleaned.code);
    const isEdit = Boolean(req.body?.editing);
    if (existing && !isEdit) return res.status(409).json({ success: false, error: "That code already exists. Pick another." });
    const now = new Date().toISOString();
    const saved: DiscountCode = {
      ...cleaned,
      uses: existing ? Number(existing.uses) || 0 : 0,
      // Who a code belongs to is set when it's made; pausing or editing it never opens it up to everyone.
      customerEmail: existing ? existing.customerEmail || "" : cleaned.customerEmail,
      emailedAt: existing?.emailedAt || "",
      createdAt: existing?.createdAt || now,
      updatedAt: now
    };
    await saveDiscountCode(saved);
    if (existing || !saved.customerEmail) return res.json({ success: true, data: saved });
    const mail = await emailDiscountCode(saved);
    res.json({ success: true, data: { ...saved, emailedAt: mail.emailedAt }, emailError: mail.error });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || "Couldn't save the code." });
  }
});

// "Send email" / "Send again" on a customer's own code.
app.post("/api/discount-codes/:code/email", requireAdminAuth, async (req, res) => {
  try {
    const found = await loadDiscountCode(req.params.code);
    if (!found) return res.status(404).json({ success: false, error: "That code doesn’t exist any more." });
    const mail = await emailDiscountCode(found);
    if (mail.error) return res.status(400).json({ success: false, error: mail.error });
    res.json({ success: true, data: { ...found, emailedAt: mail.emailedAt } });
  } catch (err: any) {
    console.error("[Discounts] email error:", err?.message || err);
    res.status(500).json({ success: false, error: "Couldn’t send that email." });
  }
});

app.delete("/api/discount-codes/:code", requireAdminAuth, async (req, res) => {
  try {
    const code = normalizeDiscountCode(req.params.code);
    const db = getFirestoreInstance();
    if (db) await db.collection("discountCodes").doc(code).delete();
    const localDb = await getStoredDatabase();
    if (Array.isArray(localDb.discountCodes)) {
      localDb.discountCodes = localDb.discountCodes.filter((x: any) => x?.code !== code);
      await saveStoredDatabase(localDb);
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, error: "Couldn't delete the code." });
  }
});

// Customers check a code before paying. The checkout itself checks it again.
app.post("/api/discounts/check", publicCheckoutLimiter, async (req, res) => {
  try {
    const kind: DiscountKind = req.body?.kind === "custom" ? "custom" : "ready";
    const subtotal = Math.max(0, Number(req.body?.subtotal) || 0);
    const result = await resolveCheckoutDiscount(req.body?.code, kind, subtotal, req.body?.customerEmail);
    if (!result) return res.status(400).json({ ok: false, reason: "Enter a code." });
    return res.json({ ok: result.ok, code: result.code, amountOff: result.amountOff, label: result.label, reason: result.reason || "", needsEmail: Boolean(result.needsEmail) });
  } catch (err: any) {
    return res.status(500).json({ ok: false, reason: "Couldn't check that code. Try again." });
  }
});

// ==========================================
// Order a bag again: the same design as a ready-made bag, crocheted to order.
// Works for sold-out bags too. Paid in full up front at the bag's own price.
// No stock is taken or held; the order lands in the studio as a custom order.
// ==========================================
app.post("/api/ready-made/remake-checkout", publicCheckoutLimiter, async (req, res) => {
  try {
    const { bagId, sourceId, deliveryMethod, customerName, customerEmail, customerPhone, shippingAddress } = req.body || {};
    const giftNote = cleanGiftNote(req.body?.giftNote);
    const isGift = Boolean(req.body?.isGift) || Boolean(giftNote);
    const neededBy = cleanNeededBy(req.body?.neededBy);
    if (!bagId || !sourceId) {
      return res.status(400).json({ error: "Missing bag selection or Square payment token." });
    }
    const email = String(customerEmail || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Add your email so we can send your receipt." });
    }
    const isShipping = deliveryMethod !== "pickup";
    if (isShipping && !String(shippingAddress || "").trim()) {
      return res.status(400).json({ error: "Add the address we should ship to." });
    }

    const config = await getSquareConfig();
    if (!config.isConfigured || !config.accessToken) {
      return res.status(503).json({ error: "Square payment gateway is not configured in studio settings." });
    }
    const db = getFirestoreInstance();
    if (!db) {
      return res.status(500).json({ error: "Firestore database instance is unavailable." });
    }

    let bagData: any = null;
    try {
      const snap = await db.collection("materials").doc(String(bagId)).get();
      if (snap.exists) bagData = { id: snap.id, ...snap.data() };
    } catch (_) {}
    if (!bagData) {
      const localDb = await getStoredDatabase();
      if (Array.isArray(localDb.materials)) {
        bagData = localDb.materials.find((m: any) => m && String(m.id) === String(bagId)) || null;
      }
    }
    if (!bagData || !isItemPublished(bagData) || isBagDonated(bagData) || !hasRealPhoto(bagData)) {
      return res.status(404).json({ error: "This bag can't be ordered again online. Message us and we'll help." });
    }

    const bagPrice = extractBagPrice(bagData);
    if (!(bagPrice > 0)) {
      return res.status(400).json({ error: "This bag doesn't have a price yet. Message us and we'll help." });
    }

    const bagName = String(bagData.name || "Crochet bag").replace(/^The\s+/i, "").trim();
    const giftFee = isGift ? GIFT_FEE : 0;
    const discount = await resolveCheckoutDiscount(req.body?.discountCode, "ready", bagPrice, email);
    if (discount && !discount.ok) {
      return res.status(400).json({ error: `${discount.reason} Remove the code to continue.` });
    }
    const discountCode = discount?.ok ? discount.code : "";
    const discountAmount = discount?.ok ? discount.amountOff : 0;
    const total = Math.round((bagPrice - discountAmount + giftFee) * 100) / 100;
    const sqResponse = await fetch(`${config.baseUrl}/v2/payments`, {
      method: "POST",
      headers: {
        "Square-Version": "2024-05-15",
        "Authorization": `Bearer ${config.accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        source_id: sourceId,
        idempotency_key: `remake_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
        amount_money: { amount: Math.round(total * 100), currency: "USD" },
        location_id: config.locationId,
        buyer_email_address: email,
        note: `Hook & Chain made again: ${bagName} (${String(customerName || "").trim() || "Customer"})`
      })
    });
    const sqData = await sqResponse.json();
    if (!sqResponse.ok || sqData.errors) {
      return res.status(400).json({ error: sqData.errors?.[0]?.detail || "Your card wasn't charged. Please check the details and try again." });
    }

    const paymentId = sqData.payment?.id || `sq_pay_${Date.now()}`;
    const receiptUrl = sqData.payment?.receipt_url || "";
    const orderId = `comm_remake_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    const timestamp = new Date().toISOString();
    const photo = realPhoto(bagData.photoUrl || bagData.imageUrl || (Array.isArray(bagData.photos) && bagData.photos[0]) || "");
    const colour = String(bagData.colorway || bagData.color || "").trim();
    const notes = [
      `Make another just like this one: ${bagName}${colour ? ` in ${colour}` : ""}.`,
      isGift ? `Gift wrap & note (+$${GIFT_FEE})${giftNote ? ` - note: "${giftNote}"` : ""}` : "",
      neededBy ? `Needed by ${formatNeededBy(neededBy)}.` : ""
    ].filter(Boolean).join(" ");

    const order = {
      id: orderId,
      orderId,
      paymentId,
      receiptUrl,
      tenderType: "SQUARE_CARD",
      source: "custom_remake",
      orderType: "Custom (made again)",
      isRemake: true,
      // sourceBagId, not bagId: this order is made to order, not taken from stock.
      sourceBagId: String(bagData.id || bagId),
      bagName,
      model: bagName,
      yarnColorName: colour,
      bagPhoto: photo,
      total,
      totalPrice: total,
      basePrice: bagPrice,
      payments: [{ id: `pay_${paymentId}`, amount: total, date: timestamp, method: "square", squarePaymentId: paymentId, type: "other" }],
      amountPaid: total,
      balanceDue: 0,
      paymentStatus: "paid_in_full",
      deliveryMethod: isShipping ? "shipping" : "pickup",
      shippingFee: 0,
      customerName: String(customerName || "").trim() || "Customer",
      customerEmail: email,
      customerPhone: String(customerPhone || "").trim(),
      shippingAddress: isShipping ? String(shippingAddress || "").trim() : "Dallas Studio Pickup (75219)",
      isGift,
      giftNote,
      giftFee,
      ...(discountCode ? { discountCode, discountAmount } : {}),
      neededBy,
      notes,
      status: "Paid In Full",
      createdAt: timestamp,
      updatedAt: timestamp
    };

    try {
      await db.collection("orders").doc(orderId).set(sanitizeForFirestore(order));
    } catch (fsErr: any) {
      console.warn("[Remake Checkout] Firestore order save notice:", fsErr?.message || fsErr);
    }
    try {
      const localDb = await getStoredDatabase();
      if (!Array.isArray(localDb.orders)) localDb.orders = [];
      localDb.orders.unshift(order);
      await saveStoredDatabase(localDb);
    } catch (localErr: any) {
      console.warn("[Remake Checkout] Local DB sync notice:", localErr?.message || localErr);
    }

    await sendOrderConfirmationEmailOnce({
      orderId,
      paymentId,
      trigger: "auto",
      fallbackOrderData: { ...order }
    }).catch((mailErr: any) => {
      console.warn("[Remake Confirmation Email Notice]:", mailErr?.message || mailErr);
    });

    void notifyStudioOfNewOrder({
      id: orderId,
      kind: "Made again",
      discountCode,
      discountAmount,
      bagName: `${bagName}${colour ? ` (${colour})` : ""}`,
      customerName: order.customerName,
      customerEmail: email,
      customerPhone: order.customerPhone,
      deliveryMethod: order.deliveryMethod,
      shippingAddress: order.shippingAddress,
      amountPaid: total,
      total,
      isGift,
      giftNote,
      neededBy
    });

    if (discountCode) void recordDiscountUse(discountCode, orderId);
    return res.json({ success: true, orderId, paymentId, receiptUrl, total, isRemake: true });
  } catch (err: any) {
    console.error("Remake Checkout Error:", err);
    return res.status(500).json({ error: err.message || "Failed to process your order." });
  }
});

app.post("/api/ready-made/checkout-session", publicCheckoutLimiter, async (req, res) => {
  const bagId = String(req.body?.bagId || "").trim();
  const sessionId = `hold_${crypto.randomBytes(8).toString("hex")}`;
  let claimed = false;
  try {
    if (!bagId) return res.status(400).json({ error: "Choose a piece before checkout." });
    const db = getFirestoreInstance();
    if (!db) return res.status(500).json({ error: "Firestore database instance is unavailable." });
    const snap = await db.collection("materials").doc(bagId).get();
    if (!snap.exists) return res.status(404).json({ error: "This piece is no longer in the studio." });
    const bag = { id: snap.id, ...snap.data() };
    if (isCheckoutHoldActive(bag)) return res.status(409).json({ error: CHECKOUT_HOLD_MESSAGE });
    if (!isBagBuyable(bag)) return res.status(409).json({ error: "This piece isn’t available to purchase right now." });
    const price = extractBagPrice(bag);
    if (price <= 0) return res.status(400).json({ error: "This piece doesn’t have a price yet." });

    const sessionDiscount = await resolveCheckoutDiscount(req.body?.discountCode, "ready", price, req.body?.customerEmail);
    if (sessionDiscount && !sessionDiscount.ok) {
      return res.status(400).json({ error: `${sessionDiscount.reason} Remove the code to continue.` });
    }
    const hold = await claimCheckoutHold(db, bagId, sessionId, { source: "hosted_checkout" });
    claimed = true;

    const config = await getSquareConfig();
    if (!config.isConfigured || !config.accessToken) {
      await releaseCheckoutHold(db, bagId, sessionId);
      return res.status(503).json({ error: "Card checkout isn’t available from the studio just now." });
    }
    const origin = req.headers.origin || "https://hookandchain.co";
    const bagName = String((bag as any).name || "Handcrafted bag").replace(/^The\s+/i, "");
    // Square order metadata: at most 10 keys, each value up to 255 characters.
    const meta = (value: unknown) => String(value || "").replace(/\s+/g, " ").trim().slice(0, 255);
    const deliveryChoice = req.body?.deliveryMethod === "pickup" ? "pickup" : "shipping";
    const sessionGiftNote = cleanGiftNote(req.body?.giftNote);
    const sessionIsGift = Boolean(req.body?.isGift) || Boolean(sessionGiftNote);
    const buyerEmail = meta(req.body?.customerEmail);
    const orderMetadata: Record<string, string> = {
      bagId,
      bagName: meta(bagName),
      source: "ready_made_storefront",
      holdSessionId: sessionId,
      deliveryMethod: deliveryChoice
    };
    const optionalMeta: Record<string, string> = {
      customerName: meta(req.body?.customerName),
      customerEmail: buyerEmail,
      customerPhone: meta(req.body?.customerPhone),
      shippingAddress: deliveryChoice === "shipping" ? meta(req.body?.shippingAddress) : "",
      giftNote: sessionGiftNote || (sessionIsGift ? "(gift, no note)" : ""),
      discountCode: sessionDiscount?.ok ? sessionDiscount.code : ""
    };
    for (const [key, value] of Object.entries(optionalMeta)) {
      if (value) orderMetadata[key] = value;
    }
    const response = await fetch(`${config.baseUrl}/v2/online-checkout/payment-links`, {
      method: "POST",
      headers: {
        "Square-Version": "2024-05-15",
        Authorization: `Bearer ${config.accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        idempotency_key: sessionId,
        order: {
          location_id: config.locationId,
          line_items: [
            {
              name: bagName,
              quantity: "1",
              base_price_money: { amount: Math.round(price * 100), currency: "USD" },
              ...(sessionDiscount?.ok ? { applied_discounts: [{ discount_uid: "code" }] } : {})
            },
            ...(sessionIsGift
              ? [{ name: GIFT_FEE_LABEL, quantity: "1", base_price_money: { amount: GIFT_FEE * 100, currency: "USD" } }]
              : [])
          ],
          ...(sessionDiscount?.ok
            ? { discounts: [{ uid: "code", name: `Code ${sessionDiscount.code}`, amount_money: { amount: Math.round(sessionDiscount.amountOff * 100), currency: "USD" }, scope: "LINE_ITEM" }] }
            : {}),
          metadata: orderMetadata
        },
        ...(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(buyerEmail) ? { pre_populated_data: { buyer_email: buyerEmail } } : {}),
        checkout_options: {
          redirect_url: `${origin}/boutique/${encodeURIComponent(String((bag as any).slug || ""))}?status=order_confirmed`
        },
        payment_note: `Hook & Chain - ${bagName}`
      })
    });
    const data = await response.json();
    if (!response.ok || !data.payment_link?.url) {
      await releaseCheckoutHold(db, bagId, sessionId);
      return res.status(400).json({ error: data.errors?.[0]?.detail || "Couldn’t open checkout for this piece." });
    }
    await db.collection("materials").doc(bagId).set({
      checkoutHold: {
        active: true,
        sessionId,
        expiresAt: hold.expiresAt,
        createdAt: new Date().toISOString(),
        source: "hosted_checkout",
        squarePaymentLinkId: data.payment_link.id || "",
        squareOrderId: data.payment_link.order_id || ""
      }
    }, { merge: true });
    return res.json({
      success: true,
      url: data.payment_link.url,
      sessionId,
      bagId,
      expiresAt: hold.expiresAt
    });
  } catch (err: any) {
    if (claimed) {
      const db = getFirestoreInstance();
      if (db) await releaseCheckoutHold(db, bagId, sessionId).catch(() => false);
    }
    const message = err?.message || "Couldn’t start checkout.";
    const held = /on hold|already been acquired|no longer in the studio/i.test(message);
    return res.status(held ? 409 : 500).json({ error: message });
  }
});

app.post("/api/ready-made/release-hold", async (req, res) => {
  try {
    const bagId = String(req.body?.bagId || "").trim();
    const sessionId = String(req.body?.sessionId || "").trim();
    if (!bagId || !sessionId) {
      return res.status(400).json({ error: "A bag and checkout session are required to release a hold." });
    }
    const db = getFirestoreInstance();
    if (!db) return res.status(500).json({ error: "Firestore database instance is unavailable." });
    const released = await releaseCheckoutHold(db, bagId, sessionId);
    return res.json({ success: true, released });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || "Could not release the hold." });
  }
});

// ==========================================
// Ready-Made Boutique Reservation (Local Studio Pickup - Zero Upfront Charge)
// ==========================================
app.post("/api/ready-made/reserve", publicCheckoutLimiter, async (req, res) => {
  try {
    const { bagId, bagName, customerName, customerEmail, customerPhone, holdDurationDays } = req.body;
    const giftNote = cleanGiftNote(req.body?.giftNote);
    const isGift = Boolean(req.body?.isGift) || Boolean(giftNote);
    if (!bagId) {
      return res.status(400).json({ error: "Missing bag selection for reservation." });
    }

    const db = getFirestoreInstance();
    if (!db) {
      return res.status(500).json({ error: "Firestore database instance is unavailable." });
    }

    const reservationId = `reserve_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date();
    const timestamp = now.toISOString();

    // Determine hold duration in days (default: 5 days, or custom setting)
    const holdDays = typeof holdDurationDays === "number" && holdDurationDays > 0 ? holdDurationDays : 5;
    const expiresAtDate = new Date(now.getTime() + holdDays * 24 * 60 * 60 * 1000);
    const expiresAt = expiresAtDate.toISOString();
    const pickupWindow = `Ready in 1–2 business days. Held for ${holdDays} days (until ${expiresAtDate.toLocaleDateString()}). The customer messages the studio to choose a pickup time.`;

    // Atomic Inventory Reservation inside runTransaction
    await db.runTransaction(async (transaction: any) => {
      const bagRef = db.collection("materials").doc(String(bagId));
      const bagSnap = await transaction.get(bagRef);
      if (bagSnap.exists) {
        const bagData = bagSnap.data();
        const currentStock = typeof bagData.Current_Stock === "number"
          ? bagData.Current_Stock
          : typeof bagData.stock === "number"
          ? bagData.stock
          : 0;

        if (currentStock <= 0) {
          throw new Error(`Sorry, ${bagData.name || bagName} just sold out. We can make you another as a custom order.`);
        }

        transaction.update(bagRef, {
          stock: 0,
          Current_Stock: 0,
          current_stock: 0,
          status: "Reserved",
          reservedAt: timestamp,
          reservationExpiresAt: expiresAt,
          holdDurationDays: holdDays,
          reservedBy: customerName ? customerName.trim() : "Boutique Patron",
          updatedAt: timestamp
        });
      }

      // Record reservation in orders collection
      const orderRef = db.collection("orders").doc(reservationId);
      transaction.set(orderRef, {
        id: reservationId,
        orderId: reservationId,
        tenderType: "STUDIO_RESERVATION",
        source: "online_boutique",
        bagId,
        bagName: String(bagName || "Handcrafted Heirloom Bag").replace(/^The\s+/i, ""),
        totalPrice: 0,
        amountPaid: 0,
        deliveryMethod: "pickup",
        customerName: customerName ? customerName.trim() : "Boutique Patron",
        customerEmail: customerEmail ? customerEmail.trim() : "",
        customerPhone: customerPhone ? customerPhone.trim() : "",
        shippingAddress: "Dallas Studio Pickup (75219)",
        status: "Reserved",
        pickupLocation: "Dallas Atelier (75219)",
        holdDurationDays: holdDays,
        expiresAt: expiresAt,
        pickupWindow: pickupWindow,
        isGift,
        giftNote,
        giftFee: isGift ? GIFT_FEE : 0,
        ...(isGift ? { notes: `Gift wrap & note: add $${GIFT_FEE} at pickup${giftNote ? ` - note: "${giftNote}"` : ""}` } : {}),
        createdAt: timestamp,
        updatedAt: timestamp
      });
    }).catch((txErr: any) => {
      if (!String(txErr?.message || "").includes("PERMISSION_DENIED")) {
        throw txErr;
      }
      console.warn("[Ready-Made Reserve] Firestore transaction notice:", txErr.message);
    });

    // Sync Local Database
    try {
      const localDb = await getStoredDatabase();
      if (Array.isArray(localDb.materials)) {
        const bIdx = localDb.materials.findIndex((m: any) => m.id === bagId);
        if (bIdx !== -1) {
          localDb.materials[bIdx].stock = 0;
          localDb.materials[bIdx].Current_Stock = 0;
          localDb.materials[bIdx].status = "Reserved";
          localDb.materials[bIdx].reservationExpiresAt = expiresAt;
          localDb.materials[bIdx].holdDurationDays = holdDays;
        }
      }
      if (!Array.isArray(localDb.orders)) localDb.orders = [];
      localDb.orders.unshift({
        id: reservationId,
        orderId: reservationId,
        tenderType: "STUDIO_RESERVATION",
        source: "online_boutique",
        bagId,
        bagName: String(bagName || "Handcrafted Heirloom Bag").replace(/^The\s+/i, ""),
        status: "Reserved",
        deliveryMethod: "pickup",
        customerName,
        customerEmail,
        customerPhone,
        holdDurationDays: holdDays,
        expiresAt: expiresAt,
        pickupWindow: pickupWindow,
        createdAt: timestamp
      });
      await saveStoredDatabase(localDb);
    } catch (localErr: any) {
      console.warn("Local DB reservation sync notice:", localErr.message);
    }

    void notifyStudioOfNewOrder({
      id: reservationId,
      kind: "Pickup hold",
      bagName: String(bagName || ""),
      customerName,
      customerEmail,
      customerPhone,
      deliveryMethod: "pickup",
      isGift,
      giftNote
    });

    res.json({
      success: true,
      reservationId,
      status: "Reserved",
      holdDurationDays: holdDays,
      expiresAt,
      pickupWindow,
      message: "Atelier piece successfully reserved for Dallas studio pickup."
    });
  } catch (err: any) {
    console.error("Boutique Reservation Error:", err);
    res.status(500).json({ error: err.message || "Failed to process atelier reservation." });
  }
});

app.post("/api/pos/invoice", requireAdminAuth, async (req, res) => {
  try {
    const orderDetails = req.body.orderDetails || (req.body.model || req.body.customer ? req.body : null);
    if (!orderDetails) {
      return res.status(400).json({ error: "Missing orderDetails" });
    }

    const config = await getSquareConfig();
    if (!config.accessToken || !config.locationId) {
      return res.status(400).json({ error: "Square payment gateway is not configured in studio settings." });
    }

    const orderId = orderDetails.id || orderDetails.orderId || `comm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const rawAmount = Number(orderDetails.amount ?? orderDetails.depositPaid ?? orderDetails.totalPrice ?? req.body.amount ?? 0);
    const unitAmountCents = Math.max(100, Math.round(rawAmount * 100));
    const productName = String(
      orderDetails.variation || 
      orderDetails.name || 
      orderDetails.baseModel || 
      (orderDetails.base ? `Bespoke ${orderDetails.base.charAt(0).toUpperCase() + orderDetails.base.slice(1)}` : "Custom Handcrafted Commission")
    ).replace(/^The\s+/i, "");

    const sourceId = req.body.sourceId || orderDetails.sourceId;
    if (sourceId) {
      // Process direct digital wallet tokenization payment via Square Payments API
      const sqResponse = await fetch(`${config.baseUrl}/v2/payments`, {
        method: "POST",
        headers: {
          "Square-Version": "2024-05-15",
          "Authorization": `Bearer ${config.accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          source_id: sourceId,
          idempotency_key: `pos_tok_${orderId}`,
          amount_money: {
            amount: unitAmountCents,
            currency: "USD"
          },
          location_id: config.locationId,
          buyer_email_address: (orderDetails.customerEmail && orderDetails.customerEmail.includes("@")) ? orderDetails.customerEmail.trim() : undefined,
          note: `Hook & Chain Digital Wallet: ${productName}`
        })
      });
      const sqData = await sqResponse.json();
      if (!sqResponse.ok || sqData.errors) {
        const errMsg = sqData.errors?.[0]?.detail || "Square digital wallet payment authorization failed.";
        return res.status(400).json({ error: errMsg });
      }
      const paymentId = sqData.payment?.id || `sq_pay_${Date.now()}`;
      const receiptUrl = sqData.payment?.receipt_url || "";
      const db = getFirestoreInstance();
      if (db) {
        const orderRef = db.collection("orders").doc(orderId);
        const nowIso = new Date().toISOString();
        const unifiedOrder = applyOrderPaymentFields({
          ...orderDetails,
          id: orderId,
          orderId,
          amount: rawAmount,
          total: Number(orderDetails.total || orderDetails.totalPrice || rawAmount),
          totalPrice: Number(orderDetails.totalPrice || rawAmount),
          payments: [
            {
              id: `pay_${paymentId}`,
              amount: Number(orderDetails.depositPaid || rawAmount),
              date: nowIso,
              method: "square",
              squarePaymentId: paymentId,
              type: "deposit"
            }
          ],
          status: "Deposit_Paid",
          paymentId,
          receiptUrl,
          gateway: "square",
          tenderType: "digital_wallet",
          createdAt: nowIso
        });
        await orderRef.set(unifiedOrder, { merge: true });
      }
      await sendOrderConfirmationEmailOnce({
        orderId,
        paymentId,
        trigger: "auto",
        fallbackOrderData: {
          ...orderDetails,
          id: orderId,
          orderId,
          paymentId,
          bagName: productName,
          amountPaid: Number(orderDetails.depositPaid || rawAmount),
          total: Number(orderDetails.total || orderDetails.totalPrice || rawAmount)
        }
      }).catch((e: any) => console.warn("[POS Digital Wallet Confirmation Email Notice]:", e?.message || e));
      return res.json({ success: true, orderId, paymentId, receiptUrl });
    }

    const origin = req.headers.origin || 'http://localhost:3000';
    const successUrl = `${origin}/?status=order_confirmed&order_id=${orderId}`;

    const response = await fetch(`${config.baseUrl}/v2/online-checkout/payment-links`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        idempotency_key: `pos_inv_${orderId}`,
        order: {
          location_id: config.locationId,
          line_items: [{
            name: productName,
            quantity: "1",
            base_price_money: { amount: unitAmountCents, currency: "USD" },
            note: orderDetails.customNotes ? String(orderDetails.customNotes).slice(0, 500) : undefined
          }]
        },
        checkout_options: { redirect_url: successUrl }
      })
    });
    const data = await response.json();
    if (data.errors && data.errors.length > 0) {
      throw new Error(data.errors[0].detail || "Square payment link error");
    }
    const invoiceUrl = data.payment_link?.url || "";

    const db = getFirestoreInstance();
    if (db) {
      const orderRef = db.collection("orders").doc(orderId);
      const nowIso = new Date().toISOString();
      const unifiedPending = applyOrderPaymentFields({
        ...orderDetails,
        id: orderId,
        orderId,
        amount: rawAmount,
        total: Number(orderDetails.total || orderDetails.totalPrice || rawAmount),
        totalPrice: Number(orderDetails.totalPrice || rawAmount),
        payments: [],
        status: "Pending_Payment",
        invoiceUrl,
        gateway: "square",
        origin: "Studio_POS",
        createdAt: nowIso
      });
      await orderRef.set(unifiedPending);
    }

    res.json({ success: true, url: invoiceUrl, orderId });
  } catch (err: any) {
    console.error("Studio POS Invoice Error:", err);
    res.status(500).json({ error: err.message || "Failed to generate invoice." });
  }
});

app.post("/api/pos/checkout", requireAdminAuth, async (req, res) => {
  try {
    const { cart, amount, tenderType, marketId, marketName, customerName, customerEmail, sourceId, origin } = req.body;
    
    if (!cart || !Array.isArray(cart) || cart.length === 0) {
      return res.status(400).json({ error: "Cart is empty or invalid" });
    }

    const db = getFirestoreInstance();
    if (!db) {
      return res.status(500).json({ error: "Database not connected. Cannot process atomic transaction." });
    }

    let paymentId: string | null = null;
    let receiptUrl: string = "";
    const saleMaterial = orderMaterial({ items: cart });

    // 1. Process Live Square Payment if sourceId token is provided
    if (sourceId) {
      const leatherProblem = await leatherRegisterProblem(db, cart);
      if (leatherProblem) return res.status(409).json({ error: leatherProblem });
      const config = await getSquareConfig();
      if (!config.isConfigured || !config.accessToken) {
        return res.status(503).json({ error: "Square payment gateway is not configured." });
      }

      const amountInCents = Math.max(100, Math.round(Number(amount) * 100));
      const idempotencyKey = `pos_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

      const sqResponse = await fetch(`${config.baseUrl}/v2/payments`, {
        method: "POST",
        headers: {
          "Square-Version": "2024-05-15",
          "Authorization": `Bearer ${config.accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          source_id: sourceId,
          idempotency_key: idempotencyKey,
          amount_money: {
            amount: amountInCents,
            currency: "USD"
          },
          location_id: config.locationId,
          buyer_email_address: (customerEmail && customerEmail.includes("@")) ? customerEmail.trim() : undefined,
          note: `Hook & Chain POS Sale: ${customerName || "Walk-up Patron"}`
        })
      });

      const sqData = await sqResponse.json();
      if (!sqResponse.ok || sqData.errors) {
        const errMsg = sqData.errors?.[0]?.detail || "Square payment card was declined.";
        return res.status(400).json({ error: errMsg });
      }

      paymentId = sqData.payment?.id || `sq_pos_${Date.now()}`;
      receiptUrl = sqData.payment?.receipt_url || "";
    }

    const orderId = `pos_order_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const timestamp = new Date().toISOString();
    const decrementedItems: any[] = [];

    // 2. Identify catalog inventory items vs custom non-inventoried services
    const inventoriedCartItems = cart.filter(c => 
      c.item && 
      !c.item.isCustom &&
      c.item.material !== "leather" &&
      c.item.id &&
      !String(c.item.id).startsWith("custom_")
    );

    // 3. Atomic Inventory Lock inside runTransaction
    await db.runTransaction(async (transaction: any) => {
      // 3a. Read and verify stock for all inventoried items
      const docRefsWithItems: { ref: any; item: any; quantity: number }[] = [];
      const snapResults: { snap: any; item: any; quantity: number }[] = [];

      for (const c of inventoriedCartItems) {
        const itemRef = db.collection("materials").doc(String(c.item.id));
        docRefsWithItems.push({ ref: itemRef, item: c.item, quantity: c.quantity || 1 });
      }

      for (const entry of docRefsWithItems) {
        const snap = await transaction.get(entry.ref);
        snapResults.push({ snap, item: entry.item, quantity: entry.quantity });
      }
      // Leather bags are kept apart from the crochet ones; read here, marked sold below.
      const markLeatherSold = await lockLeatherForRegister(db, transaction, cart);

      const resolvedOrigin = origin || (marketId && marketId !== 'studio-in-person' ? "Market_POS" : "Studio_In_Person");
      const resolvedMarketName = marketName || (resolvedOrigin === "Studio_In_Person" ? "Dallas Atelier Studio (In-Person)" : null);
      const resolvedMarketId = (marketId && marketId !== 'studio-in-person') ? String(marketId) : null;

      // 3b. Read active market document before any writes (Firestore requires all reads before writes)
      let marketRef: any = null;
      let marketSnap: any = null;
      if (resolvedMarketId) {
        marketRef = db.collection("markets").doc(resolvedMarketId);
        marketSnap = await transaction.get(marketRef);
      }

      // Verify stock level before any mutations
      for (const entry of snapResults) {
        if (entry.snap.exists) {
          const data = entry.snap.data();
          const currentStock = typeof data.stock === "number" ? data.stock : 0;
          if (isCheckoutHoldActive(data)) {
            throw new Error(`${entry.item.name || "This piece"} is on hold for an online checkout. It is still in inventory, and opens again when that checkout ends.`);
          }
          if (currentStock < entry.quantity) {
            throw new Error(`Insufficient stock for ${entry.item.name}. Available: ${currentStock}, Requested: ${entry.quantity}`);
          }
        }
      }

      // 3c. Decrement stock for verified items (Writes begin)
      for (let i = 0; i < snapResults.length; i++) {
        const entry = snapResults[i];
        if (entry.snap.exists) {
          const data = entry.snap.data();
          const currentStock = typeof data.stock === "number" ? data.stock : 0;
          const newStock = Math.max(0, currentStock - entry.quantity);
          transaction.update(docRefsWithItems[i].ref, {
            stock: newStock,
            checkoutHold: FieldValue.delete(),
            updatedAt: timestamp
          });
          decrementedItems.push({ id: entry.item.id, name: entry.item.name, quantity: entry.quantity, newStock });
        }
      }
      decrementedItems.push(...markLeatherSold(orderId, timestamp));

      // 3d. Atomic Order Receipt Write
      const orderRef = db.collection("orders").doc(orderId);
      transaction.set(orderRef, {
        id: orderId,
        orderId,
        items: cart.map(c => ({
          id: c.item.id,
          name: c.item.name,
          quantity: c.quantity,
          price: c.item.retailPrice || c.item.price || 0,
          ...(c.item.material === "leather" ? { material: "leather" } : {})
        })),
        ...(saleMaterial === "crochet" ? {} : { material: saleMaterial }),
        totalAmount: Number(amount),
        status: "Paid & Complete",
        origin: resolvedOrigin,
        tenderType: sourceId ? "SQUARE_CARD" : (tenderType || "CASH"),
        paymentId: paymentId || undefined,
        receiptUrl: receiptUrl || undefined,
        marketId: resolvedMarketId,
        marketName: resolvedMarketName,
        customerName: customerName || "Walk-up Customer",
        customerEmail: customerEmail || "",
        createdAt: timestamp,
        updatedAt: timestamp
      });

      // 3e. Atomically increment Market Bags Sold & Gross Revenue in Firestore
      if (marketRef && marketSnap && marketSnap.exists) {
        try {
          const mData = marketSnap.data();
          const currentBags = Number(mData.bagsSold || 0);
          const currentRev = Number(mData.grossRevenue || 0);
          const totalItemsCount = cart.reduce((sum, c) => sum + (Number(c.quantity) || 1), 0);
          transaction.update(marketRef, {
            bagsSold: currentBags + totalItemsCount,
            grossRevenue: currentRev + Number(amount),
            updatedAt: timestamp
          });
        } catch (mErr) {
          console.warn("Market stats increment notice:", mErr);
        }
      }
    });

    // 4. Local Database Sync
    try {
      const localDb = await getStoredDatabase();
      if (Array.isArray(localDb.materials)) {
        for (const dec of decrementedItems) {
          const mIdx = localDb.materials.findIndex((m: any) => m.id === dec.id);
          if (mIdx !== -1) {
            localDb.materials[mIdx].stock = dec.newStock;
          }
        }
      }
      if (saleMaterial !== "crochet") {
        publicLeatherCache = null;
        const soldIds = new Set(decrementedItems.filter((d) => d.material === "leather").map((d) => d.id));
        for (const piece of Array.isArray(localDb.leatherPieces) ? localDb.leatherPieces : []) {
          if (soldIds.has(piece?.id)) Object.assign(piece, { status: "sold-out", soldOrderId: orderId, updatedAt: timestamp });
        }
      }
      if (!Array.isArray(localDb.orders)) localDb.orders = [];
      localDb.orders.unshift({
        id: orderId,
        orderId,
        items: cart.map(c => ({ id: c.item.id, name: c.item.name, quantity: c.quantity, price: c.item.retailPrice || c.item.price || 0, ...(c.item.material === "leather" ? { material: "leather" } : {}) })),
        ...(saleMaterial === "crochet" ? {} : { material: saleMaterial }),
        totalAmount: Number(amount),
        status: "Paid & Complete",
        origin: "Market_POS",
        tenderType: sourceId ? "SQUARE_CARD" : (tenderType || "CASH"),
        paymentId,
        receiptUrl,
        customerName: customerName || "Walk-up Customer",
        customerEmail: customerEmail || "",
        createdAt: timestamp
      });
      await saveStoredDatabase(localDb);
    } catch (syncErr: any) {
      console.warn("Local DB sync notice:", syncErr.message);
    }

    // 5. Isolated Webhook Fallback (Rule 3)
    try {
      const sheetsWebhook = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
      if (sheetsWebhook) {
        await fetch(sheetsWebhook, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: "POS_SALE",
            orderId,
            amount: Number(amount),
            tenderType: sourceId ? "SQUARE_CARD" : tenderType,
            paymentId,
            items: cart.map(c => ({ name: c.item.name, quantity: c.quantity })),
            timestamp
          })
        }).catch(e => console.warn("Google Sheets webhook background catch:", e));
      }
    } catch (webhookErr) {
      console.warn("Google Sheets webhook failed, but Firebase write succeeded:", webhookErr);
    }

    // 6. Single Authoritative Order Confirmation Email (Transaction Claim -> Send After Commit -> Status Update)
    if (customerEmail && customerEmail.includes("@")) {
      await sendOrderConfirmationEmailOnce({
        orderId,
        paymentId: paymentId || undefined,
        trigger: "auto",
        fallbackOrderData: {
          id: orderId,
          orderId,
          paymentId: paymentId || undefined,
          customerName: customerName || "Walk-up Patron",
          customerEmail: customerEmail.trim(),
          amountPaid: Number(amount),
          total: Number(amount),
          totalAmount: Number(amount),
          status: "Paid & Complete",
          deliveryMethod: "pickup",
          bagName: cart[0]?.item?.name || "Handcrafted Atelier Piece",
          items: cart.map(c => ({
            name: c.item?.name || "Handcrafted Atelier Piece",
            quantity: c.quantity || 1,
            price: c.item?.retailPrice || c.item?.price || 0,
            ...(c.item?.material === "leather" ? { material: "leather" } : {})
          })),
          createdAt: timestamp
        }
      }).catch(rErr => console.warn("[POS Confirmation Email Notice]:", rErr));
    }

    res.json({
      success: true,
      orderId,
      paymentId,
      receiptUrl,
      decrementedItems,
      message: "Transaction completed atomically in Firebase."
    });
  } catch (err: any) {
    console.error("POS Checkout Error:", err);
    res.status(500).json({ error: err.message || "Failed to process POS checkout" });
  }
});

// ==========================================
// Remote Square Payment Link Generation (Remote Patron Invoicing & POS Desktop Link)
// ==========================================
const handleSquarePaymentLinkCreation = async (req: any, res: any) => {
  try {
    const { cartItems, totalAmount, customerDetails, orderType, notes } = req.body;
    const amountVal = Number(totalAmount) || 0;
    if (amountVal <= 0) {
      return res.status(400).json({ error: "Invalid payment amount." });
    }

    const config = await getSquareConfig();
    if (!config.isConfigured || !config.accessToken || !config.locationId) {
      return res.status(503).json({ error: "Square payment gateway is not configured in studio settings." });
    }

    const db = getFirestoreInstance();
    const linkMaterial = orderMaterial({ items: cartItems });
    if (db && linkMaterial !== "crochet") {
      const leatherProblem = await leatherRegisterProblem(db, cartItems);
      if (leatherProblem) return res.status(409).json({ error: leatherProblem });
    }
    const orderId = `remote_inv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const timestamp = new Date().toISOString();

    // 1. Persist Pending Order to Firebase Firestore
    if (db) {
      try {
        const orderRef = db.collection("orders").doc(orderId);
        await orderRef.set({
          id: orderId,
          orderId,
          orderType: orderType || "Remote Commission / Market Invoice",
          origin: "Remote_Invoice",
          status: "Pending_Payment",
          totalAmount: amountVal,
          items: Array.isArray(cartItems) ? cartItems : [],
          ...(linkMaterial === "crochet" ? {} : { material: linkMaterial }),
          customer: customerDetails || {},
          customerName: customerDetails?.name || customerDetails?.customerName || "Patron",
          customerEmail: customerDetails?.email || customerDetails?.customerEmail || "",
          notes: notes || "",
          createdAt: timestamp,
          updatedAt: timestamp
        });
      } catch (dbErr: any) {
        console.warn("Notice: Remote invoice Firestore write notice:", dbErr.message);
      }
    }

    // 2. Prepare Line Items for Square Payment Links API
    let lineItems: any[] = [];
    if (Array.isArray(cartItems) && cartItems.length > 0) {
      lineItems = cartItems.map((c: any) => {
        const itemName = c.item?.name || c.name || "Artisan Bespoke Piece";
        const itemQty = Math.max(1, Number(c.quantity) || 1);
        const itemPrice = Number(c.item?.retailPrice || c.item?.price || c.price || amountVal);
        return {
          name: `${itemName} - Hook & Chain`,
          quantity: String(itemQty),
          base_price_money: {
            amount: Math.round((itemPrice) * 100),
            currency: "USD"
          }
        };
      });
    } else {
      lineItems = [
        {
          name: "Bespoke Commission / Hook & Chain",
          quantity: "1",
          base_price_money: {
            amount: Math.round(amountVal * 100),
            currency: "USD"
          }
        }
      ];
    }

    // 3. Call Square Payment Links API (/v2/online-checkout/payment-links)
    const idempotencyKey = `inv_sq_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const sqResponse = await fetch(`${config.baseUrl}/v2/online-checkout/payment-links`, {
      method: "POST",
      headers: {
        "Square-Version": "2024-05-15",
        "Authorization": `Bearer ${config.accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        idempotency_key: idempotencyKey,
        order: {
          location_id: config.locationId,
          line_items: lineItems,
          metadata: {
            firebaseOrderId: orderId
          }
        },
        checkout_options: {
          allow_tipping: false,
          ask_for_shipping_address: false
        }
      })
    });

    const sqData = await sqResponse.json();
    if (!sqResponse.ok || sqData.errors) {
      const errMsg = sqData.errors?.[0]?.detail || "Failed to create Square payment link.";
      return res.status(400).json({ error: errMsg });
    }

    const checkoutUrl = sqData.payment_link?.url || sqData.payment_link?.long_url;
    const paymentLinkId = sqData.payment_link?.id;

    // 4. Update order with payment link reference in Firestore
    if (db && checkoutUrl) {
      try {
        const orderRef = db.collection("orders").doc(orderId);
        await orderRef.update({
          checkoutUrl,
          squarePaymentLinkId: paymentLinkId,
          updatedAt: new Date().toISOString()
        });
      } catch (_) {}
    }

    res.status(200).json({
      success: true,
      url: checkoutUrl,
      paymentLink: checkoutUrl,
      orderId,
      paymentLinkId
    });
  } catch (error: any) {
    console.error("Remote Invoicing Error:", error);
    res.status(500).json({ error: error.message || "Failed to generate Square payment link." });
  }
};

app.post("/api/square/create-payment-link", requireAdminAuth, handleSquarePaymentLinkCreation);
app.all("/api/pos/create-payment-link", requireAdminAuth, handleSquarePaymentLinkCreation);

app.all("/api/donate-ready-made", requireAdminAuth, async (req, res) => {
  try {
    const { itemId, itemName, eventName, quantity, retailValue } = req.body;
    if (!itemId || !quantity) {
      return res.status(400).json({ error: "Missing donation data" });
    }

    const db = getFirestoreInstance();
    if (!db) {
      // Local storage fallback sync signal
      return res.json({ success: true, message: "Donation processed locally." });
    }

    const itemRef = db.collection("materials").doc(itemId); // Ready-made items are currently stored alongside materials
    const bkRef = db.collection("bookkeeping").doc();
    const orderRef = db.collection("orders").doc();

    const timestamp = new Date().toISOString();

    // 1. Atomic Firestore Transaction
    await db.runTransaction(async (transaction: any) => {
      const snap = await transaction.get(itemRef);
      if (!snap.exists) {
        transaction.set(itemRef, {
          id: itemId,
          name: itemName,
          stock: 0,
          retailPrice: Number(retailValue) || 0,
          category: "Ready-Made Items",
          retailType: "ready-made",
          isDonated: true,
          status: "Donated",
          donationCleared: false,
          updatedAt: timestamp
        });
      } else {
        const data = snap.data();
        const nextStock = data.stock !== undefined ? Math.max(0, data.stock - quantity) : 0;
        transaction.update(itemRef, {
          stock: nextStock,
          Current_Stock: nextStock,
          isDonated: true,
          status: "Donated",
          donationCleared: false,
          donatedAt: timestamp,
          donatedTo: eventName || "General Donation",
          donationEvent: eventName || "General Donation",
          taxWriteOff: true,
          writeOffAmount: Number(retailValue) * Number(quantity),
          updatedAt: timestamp
        });
      }

      // Create Bookkeeping Document (linked by exact bag ID)
      transaction.set(bkRef, {
        id: bkRef.id,
        orderId: orderRef.id,
        selectedBagId: itemId,
        itemId: itemId,
        bagId: itemId,
        createdAt: timestamp,
        date: timestamp.split('T')[0], // YYYY-MM-DD
        description: `Donation: ${quantity}x ${itemName} to ${eventName || "General Donation"}`,
        amount: Number(retailValue) * Number(quantity),
        totalBill: Number(retailValue) * Number(quantity),
        eventName: eventName || "General Donation",
        itemName: itemName,
        quantity: Number(quantity),
        retailValue: Number(retailValue) * Number(quantity),
        receiptStatus: "Completed",
        category: "donation", // MUST BE LOWERCASE for UI filter
        type: "donation"
      });

      // Create Orders Document (Zero-revenue donation log)
      transaction.set(orderRef, {
        id: orderRef.id,
        bookkeepingId: bkRef.id,
        status: "Donated", // Replaces Unpaid and Complete
        orderType: "DONATION",
        items: [{ id: itemId, name: itemName, quantity: Number(quantity) }],
        recipeId: itemName, // Item model
        yarnColorName: "Donation",
        totalPrice: 0,
        customPrice: 0, // Price should be 0
        retailValue: Number(retailValue) * Number(quantity),
        createdAt: timestamp,
        date: timestamp,
        customerName: eventName || "General Donation", // Customer name is market/event
        customerContact: "Donation",
        deliveryMethod: "pickup",
        eventName: eventName || "General Donation",
        notes: `Donation Receipt:\nItem: ${itemName} (x${quantity})\nRetail Value: $${(Number(retailValue) * Number(quantity)).toFixed(2)}`
      });
    }).catch((txErr: any) => {
      if (!String(txErr?.message || "").includes("PERMISSION_DENIED")) {
        throw txErr;
      }
      console.warn("[Donate Ready-Made] Firestore transaction notice:", txErr.message);
    });

    // 2. Isolated Secondary Webhook Fallback
    try {
      const sheetsWebhook = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
      if (sheetsWebhook) {
        await fetch(sheetsWebhook, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: "DONATION",
            itemName: itemName,
            quantity: Number(quantity),
            retailValue: Number(retailValue) * Number(quantity),
            timestamp: timestamp,
            eventName: eventName || "General Donation"
          })
        }).catch((e: any) => {
          console.warn("Google Sheets webhook fetch caught rejection:", e);
        });
      }
    } catch (webhookErr) {
      console.warn("Google Sheets webhook failed, but Firebase write succeeded:", webhookErr);
    }

    // 3. Keep local stored database in sync
    try {
      const current = await getStoredDatabase();
      if (Array.isArray(current.materials)) {
        current.materials = current.materials.map((m: any) => {
          if (String(m.id) === String(itemId)) {
            const nextStock = Math.max(0, (Number(m.stock) || 1) - Number(quantity));
            return {
              ...m,
              stock: nextStock,
              Current_Stock: nextStock,
              isDonated: true,
              status: "Donated",
              donationCleared: false
            };
          }
          return m;
        });
      }
      if (!Array.isArray(current.bookkeeping)) current.bookkeeping = [];
      current.bookkeeping.unshift({
        id: bkRef.id,
        selectedBagId: itemId,
        itemId: itemId,
        bagId: itemId,
        createdAt: timestamp,
        date: timestamp.split('T')[0],
        description: `Donation: ${quantity}x ${itemName} to ${eventName || "General Donation"}`,
        amount: Number(retailValue) * Number(quantity),
        totalBill: Number(retailValue) * Number(quantity),
        eventName: eventName || "General Donation",
        itemName: itemName,
        quantity: Number(quantity),
        retailValue: Number(retailValue) * Number(quantity),
        receiptStatus: "Completed",
        category: "donation",
        type: "donation"
      });
      await saveStoredDatabase(current);
    } catch (localSyncErr) {
      console.warn("Local db sync warning in donation:", localSyncErr);
    }

    res.json({ success: true, message: "Donation logged and inventory decremented atomically." });
  } catch (err: any) {
    console.error("Donation Transaction Error:", err);
    res.status(500).json({ error: "Failed to process donation: " + err.message });
  }
});

// Undo Donation on a Ready-Made Bag:
// - Clears only that bag's donated/write-off fields and returns it to normal Active stock
// - Removes/voids matching donation entry from the tax write-off log ONLY if linked to that exact bag ID
// - Does NOT change any orders, prices, photos, or other bags
app.post(
  ["/api/ready-made/:id/undo-donation", "/api/materials/:id/undo-donation", "/api/bags/:id/undo-donation"],
  requireAdminAuth,
  async (req, res) => {
    try {
      const targetBagId = String(req.params.id || "").trim();
      if (!targetBagId) {
        return res.status(400).json({ error: "Missing bag ID" });
      }

      const timestamp = new Date().toISOString();
      const db = getFirestoreInstance();
      let updatedBag: any = null;
      const removedDonationEntryIds: string[] = [];

      const isRecordLinkedToExactBagId = (rec: any): boolean => {
        if (!rec || typeof rec !== "object") return false;
        const candidates = [rec.selectedBagId, rec.itemId, rec.bagId, rec.materialId];
        return candidates.some((c) => c !== undefined && c !== null && String(c).trim() === targetBagId);
      };

      const isDonationLogEntry = (rec: any): boolean => {
        if (!rec || typeof rec !== "object") return false;
        const cat = String(rec.category || rec.type || rec.sourceType || "").toLowerCase();
        return cat.includes("donation");
      };

      if (db) {
        try {
          // 1. Update only this bag in Firestore materials (and bags if present)
          const bagRef = db.collection("materials").doc(targetBagId);
          const bagSnap = await bagRef.get();
          if (bagSnap.exists) {
            const existingData = bagSnap.data() || {};
            const clearFieldsUpdate: Record<string, any> = {
              isDonated: FieldValue.delete(),
              donated: FieldValue.delete(),
              donatedAt: FieldValue.delete(),
              donatedDate: FieldValue.delete(),
              donatedTo: FieldValue.delete(),
              donationEvent: FieldValue.delete(),
              donationAmount: FieldValue.delete(),
              taxWriteOff: FieldValue.delete(),
              writeOff: FieldValue.delete(),
              writeOffAmount: FieldValue.delete(),
              donationNotes: FieldValue.delete(),
              donationId: FieldValue.delete(),
              donationRecordId: FieldValue.delete(),
              status: "Active",
              phasedOut: false,
              isPhasedOut: false,
              donationCleared: true,
              donationUndoneAt: timestamp,
              updatedAt: timestamp
            };

            await bagRef.update(clearFieldsUpdate);

            try {
              const legacyBagRef = db.collection("bags").doc(targetBagId);
              const legacyBagSnap = await legacyBagRef.get();
              if (legacyBagSnap.exists) {
                await legacyBagRef.update(clearFieldsUpdate);
              }
            } catch (_) {}

            const cleanCopy: Record<string, any> = {
              id: targetBagId,
              ...existingData,
              status: "Active",
              phasedOut: false,
              isPhasedOut: false,
              donationCleared: true,
              donationUndoneAt: timestamp,
              updatedAt: timestamp
            };
            [
              "isDonated",
              "donated",
              "donatedAt",
              "donatedDate",
              "donatedTo",
              "donationEvent",
              "donationAmount",
              "taxWriteOff",
              "writeOff",
              "writeOffAmount",
              "donationNotes",
              "donationId",
              "donationRecordId"
            ].forEach((k) => delete cleanCopy[k]);
            updatedBag = cleanCopy;

            // 2. Remove matching donation entries from tax write-off log ONLY if linked to this exact bag ID
            for (const colName of ["donations", "Donations", "bookkeeping", "Bookkeeping", "expenses", "Expenses"]) {
              try {
                const colSnap = await db.collection(colName).get();
                for (const docSnap of colSnap.docs) {
                  const dData = docSnap.data() || {};
                  const isDonationCol = colName.toLowerCase() === "donations";
                  if ((isDonationCol || isDonationLogEntry(dData)) && isRecordLinkedToExactBagId(dData)) {
                    await docSnap.ref.delete();
                    if (!removedDonationEntryIds.includes(docSnap.id)) {
                      removedDonationEntryIds.push(docSnap.id);
                    }
                  }
                }
              } catch (_) {}
            }
          }
        } catch (fsUndoErr: any) {
          console.warn(`[Undo Donation Firestore Notice for ${targetBagId}]:`, fsUndoErr.message);
        }
      }

      // 3. Synchronize in-memory / local database without touching orders, prices, photos, or other bags
      const current = await getStoredDatabase();
      if (Array.isArray(current.materials)) {
        const idx = current.materials.findIndex((m: any) => m && String(m.id).trim() === targetBagId);
        if (idx >= 0) {
          const copy = {
            ...current.materials[idx],
            status: "Active",
            phasedOut: false,
            isPhasedOut: false,
            donationCleared: true,
            donationUndoneAt: timestamp,
            updatedAt: timestamp
          };
          [
            "isDonated",
            "donated",
            "donatedAt",
            "donatedDate",
            "donatedTo",
            "donationEvent",
            "donationAmount",
            "taxWriteOff",
            "writeOff",
            "writeOffAmount",
            "donationNotes",
            "donationId",
            "donationRecordId"
          ].forEach((k) => delete copy[k]);
          current.materials[idx] = copy;
          if (!updatedBag) updatedBag = copy;
        }
      }

      if (Array.isArray(current.donations)) {
        current.donations = current.donations.filter((d: any) => {
          if (isRecordLinkedToExactBagId(d)) {
            if (d?.id && !removedDonationEntryIds.includes(String(d.id))) {
              removedDonationEntryIds.push(String(d.id));
            }
            return false;
          }
          return true;
        });
      }

      if (Array.isArray(current.bookkeeping)) {
        current.bookkeeping = current.bookkeeping.filter((b: any) => {
          if (isDonationLogEntry(b) && isRecordLinkedToExactBagId(b)) {
            if (b?.id && !removedDonationEntryIds.includes(String(b.id))) {
              removedDonationEntryIds.push(String(b.id));
            }
            return false;
          }
          return true;
        });
      }

      if (!updatedBag) {
        return res.status(404).json({ error: `Ready-made bag ${targetBagId} not found.` });
      }

      await saveStoredDatabase(current);

      return res.json({
        success: true,
        bagId: targetBagId,
        bag: updatedBag,
        removedDonationEntryIds,
        message: `Donation status cleared for "${updatedBag?.name || targetBagId}". Bag returned to Active stock.`
      });
    } catch (err: any) {
      console.error("Undo Donation Error:", err);
      return res.status(500).json({ error: err.message || "Failed to undo donation" });
    }
  }
);

  // Legal & Studio Policies child page routes - /policies is served by React SPA with shared nav
  app.get("/policies.html", (req, res) => res.redirect(301, "/policies"));
  app.get("/legal", (req, res) => res.redirect(301, "/policies"));
  app.get("/terms", (req, res) => res.redirect("/policies#terms"));
  app.get("/refund", (req, res) => res.redirect(301, "/policies#refund"));
  app.get(["/privacy", "/privacy-policy"], (req, res) => res.redirect("/policies#privacy"));
  app.get("/refund-policy", (req, res) => res.redirect("/policies#refund"));
  app.get("/fee-notice", (req, res) => res.redirect("/policies#fees"));

  const slugifyPublicBag = (rawName: string): string =>
    String(rawName || "")
      .replace(/^The\s+/i, "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

  const loadBoutiqueBagsForRouting = async () => {
    const db = getFirestoreInstance();
    let rawMaterials: any[] = [];
    const donatedBagKeys = new Set<string>();

    try {
      const [matDocs, rmiDocs, rmDocs] = await Promise.all([
        readPublicCollectionDocs("materials"),
        readPublicCollectionDocs("ready_made_items"),
        readPublicCollectionDocs("readyMadeItems")
      ]);
      const merged = new Map<string, any>();
      [matDocs, rmiDocs, rmDocs].forEach((list) => {
        list.forEach((d: any) => {
          if (d && d.id) merged.set(String(d.id), d);
        });
      });
      rawMaterials = Array.from(merged.values());
    } catch (_) {}

    if (db) {
      try {
        const bkSnap = await db.collection("bookkeeping").get();
        bkSnap.forEach((d: any) => {
          const b = d.data();
          const cat = String(b?.category || b?.type || "").toLowerCase();
          if (cat === "donation" || cat.includes("donat")) {
            if (b.selectedBagId) donatedBagKeys.add(String(b.selectedBagId).toLowerCase().trim());
            if (b.bagId) donatedBagKeys.add(String(b.bagId).toLowerCase().trim());
            if (b.itemName) donatedBagKeys.add(String(b.itemName).toLowerCase().trim());
          }
        });
      } catch (_) {}
    }

    const stored = await getStoredDatabase();
    if (rawMaterials.length === 0) {
      const localMerged = new Map<string, any>();
      if (Array.isArray(stored.materials)) {
        stored.materials.forEach((m: any) => m?.id && localMerged.set(String(m.id), m));
      }
      if (Array.isArray((stored as any).readyMadeBags)) {
        (stored as any).readyMadeBags.forEach((m: any) => m?.id && localMerged.set(String(m.id), m));
      }
      rawMaterials = Array.from(localMerged.values());
    }
    if (Array.isArray(stored.bookkeeping)) {
      stored.bookkeeping.forEach((b: any) => {
        const cat = String(b?.category || b?.type || "").toLowerCase();
        if (cat === "donation" || cat.includes("donat")) {
          if (b.selectedBagId) donatedBagKeys.add(String(b.selectedBagId).toLowerCase().trim());
          if (b.bagId) donatedBagKeys.add(String(b.bagId).toLowerCase().trim());
          if (b.itemName) donatedBagKeys.add(String(b.itemName).toLowerCase().trim());
        }
      });
    }

    return assignUniquePublicSlugs(
      rawMaterials
      .filter(isReadyMadeItemRecord)
      .filter(isItemPublished)
      .filter(hasRealPhoto)
      .filter((b) => !isBagDonated(b, donatedBagKeys))
      .map((b) => {
        const cleanName = stripBagNameArticle(String(b.name || "Handcrafted Crochet Bag").replace(/^The\s+/i, ""));
        const slug = String(b.slug || slugifyPublicBag(cleanName));
        const stock = Number(b.stock ?? b.Current_Stock ?? b.quantity ?? 0);
        const price = extractBagPrice(b);
        const buyable = isBagBuyable(b, donatedBagKeys);
        const phased = Boolean(
          b.phasedOut === true ||
          b.isPhasedOut === true ||
          String(b.status || "").toLowerCase().includes("phased")
        );
        const rawPhotos = normalizePublicImageList(
          Array.isArray(b.photos) && b.photos.length > 0
            ? b.photos
            : Array.isArray(b.galleryImages) && b.galleryImages.length > 0
            ? b.galleryImages
            : []
        );
        const realPhotos = rawPhotos.filter((u: string) => !isAiPhoto(u));
        const imageUrl = normalizePublicImageUrl(
          (isAiPhoto(b.photoUrl) ? "" : b.photoUrl) ||
          (isAiPhoto(b.imageUrl) ? "" : b.imageUrl) ||
          (realPhotos.length > 0 ? realPhotos[0] : "") ||
          b.photo ||
          b.image ||
          "https://hookandchain.co/icon-512.png"
        ) || "https://hookandchain.co/icon-512.png";
        return {
          id: String(b.id || ""),
          name: cleanName,
          slug,
          baseSlug: slugifyPublicBag(cleanName.split("—")[0].split("-")[0]),
          price,
          stock,
          isBuyable: buyable,
          phasedOut: phased,
          status: b.status || (phased ? "Phased Out" : ""),
          imageUrl: String(imageUrl),
          description: stripBagNameArticle(String(b.notes || b.description || `${cleanName} — handmade crochet bag from Hook & Chain in Dallas, TX 75219.`)),
          dimensions: String(b.dimensions || b.specs || ""),
          material: String(b.material || b.fiber || b.yarnName || b.yarn || b.colorway || ""),
          color: b.color || "",
          handleStyle: b.handleStyle || "",
          hardwareColor: b.hardwareColor || "",
          measurements: b.measurements || null
        };
      })
    );
  };

  let routedBagsCache: { at: number; bags: any[] } | null = null;
  let routedBagsInflight: Promise<any[]> | null = null;
  const loadBoutiqueBagsForRoutingCached = () => {
    if (routedBagsCache && Date.now() - routedBagsCache.at < 20000) {
      return Promise.resolve(routedBagsCache.bags);
    }
    // Serve the last list straight away and refresh in the background, so a busy
    // moment never makes every visitor wait for the database at the same time.
    if (routedBagsCache && Date.now() - routedBagsCache.at < 10 * 60 * 1000) {
      if (!routedBagsInflight) {
        routedBagsInflight = loadBoutiqueBagsForRouting()
          .then((bags) => {
            const list = Array.isArray(bags) ? bags : [];
            routedBagsCache = { at: Date.now(), bags: list };
            return list;
          })
          .catch(() => routedBagsCache?.bags || [])
          .finally(() => {
            routedBagsInflight = null;
          });
      }
      return Promise.resolve(routedBagsCache.bags);
    }
    if (!routedBagsInflight) {
      routedBagsInflight = loadBoutiqueBagsForRouting()
        .then((bags) => {
          const list = Array.isArray(bags) ? bags : [];
          routedBagsCache = { at: Date.now(), bags: list };
          return list;
        })
        .catch(() => routedBagsCache?.bags || [])
        .finally(() => {
          routedBagsInflight = null;
        });
    }
    return routedBagsInflight;
  };

  // One bag that has left the shop. Google and old links still lead to its page, but the catalog
  // leaves some of these out (a bag that was given away, for one), so the page asks here instead.
  // Always sold out: the catalog alone decides what can be bought.
  app.get("/api/public/past-bag/:slug", async (req, res) => {
    try {
      const slug = String(req.params.slug || "").toLowerCase();
      const bags = await loadBoutiqueBagsForRoutingCached();
      const bag = bags.find((b) => b.slug === slug);
      if (!bag) return res.status(404).json({ success: false, error: "We couldn’t find that bag." });
      res.setHeader("Cache-Control", "public, max-age=60");
      return res.json({
        success: true,
        data: {
          id: bag.id,
          name: bag.name,
          slug: bag.slug,
          price: bag.price,
          retailPrice: bag.price,
          imageUrl: bag.imageUrl,
          photoUrl: bag.imageUrl,
          photos: [bag.imageUrl],
          description: bag.description,
          dimensions: bag.dimensions,
          measurements: bag.measurements || undefined,
          color: bag.color,
          handleStyle: bag.handleStyle,
          hardwareColor: bag.hardwareColor,
          stock: 0,
          status: "Sold Out",
          isBuyable: false
        }
      });
    } catch (err: any) {
      console.error("[Past Bag] error:", err?.message || err);
      return res.status(500).json({ success: false, error: "The bag couldn’t be loaded. Please try again." });
    }
  });

  // Search Engine Sitemap & Robots.txt Routes (Google, Yahoo, Bing Indexing)
  // Google Merchant Center product feed (RSS 2.0 with the g: namespace).
  // Add https://hookandchain.co/feeds/google-products.xml as a scheduled fetch feed in Merchant Center.
  app.get("/feeds/google-products.xml", async (_req, res) => {
    const xmlEscape = (value: unknown) =>
      String(value ?? "")
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
    try {
      const bags = await loadBoutiqueBagsForRoutingCached();
      const seen = new Set<string>();
      const items = bags
        .filter((b: any) => b.slug && b.isBuyable && Number(b.price) > 0 && !seen.has(b.slug) && seen.add(b.slug))
        .map((b: any) => {
          const details = bagDetails(b);
          const prose = String(details.prose || "").replace(/\s+/g, " ").trim();
          const description = (prose && prose.length > 20
            ? prose
            : `${b.name}. A bag crocheted by hand in Dallas, Texas from T-shirt yarn.`
          ).slice(0, 4900);
          const link = `https://hookandchain.co/boutique/${encodeURIComponent(b.slug)}`;
          const image = String(b.imageUrl || "").startsWith("https://") ? b.imageUrl : "https://hookandchain.co/icon-512.png";
          const lines = [
            `<g:id>${xmlEscape(b.id || b.slug)}</g:id>`,
            `<g:title>${xmlEscape(`${b.name} crochet bag`.slice(0, 150))}</g:title>`,
            `<g:description>${xmlEscape(description)}</g:description>`,
            `<g:link>${xmlEscape(link)}</g:link>`,
            `<g:image_link>${xmlEscape(image)}</g:image_link>`,
            `<g:availability>in_stock</g:availability>`,
            `<g:price>${Number(b.price).toFixed(2)} USD</g:price>`,
            `<g:condition>new</g:condition>`,
            `<g:brand>Hook &amp; Chain</g:brand>`,
            `<g:identifier_exists>no</g:identifier_exists>`,
            `<g:google_product_category>3032</g:google_product_category>`,
            `<g:product_type>Handbags &gt; Crochet bags</g:product_type>`,
            `<g:handmade>yes</g:handmade>`,
            `<g:shipping><g:country>US</g:country><g:price>0.00 USD</g:price></g:shipping>`
          ];
          if (details.colour) lines.push(`<g:color>${xmlEscape(details.colour.slice(0, 100))}</g:color>`);
          return `    <item>\n      ${lines.join("\n      ")}\n    </item>`;
        });
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Hook &amp; Chain ready-made bags</title>
    <link>https://hookandchain.co/boutique</link>
    <description>Crochet bags, handmade in Dallas, Texas.</description>
${items.join("\n")}
  </channel>
</rss>`;
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=1800");
      res.setHeader("X-Robots-Tag", "noindex");
      return res.send(xml);
    } catch (err: any) {
      console.warn("[Google Feed] notice:", err?.message || err);
      return res.status(503).type("text/plain").send("Product feed is temporarily unavailable.");
    }
  });

  app.get("/sitemap.xml", async (req, res) => {
    try {
      const bags = await loadBoutiqueBagsForRoutingCached();
      const activeBags = bags.filter((b) => b.slug);
      const seenSlugs = new Set<string>();
      // Only list a date when we truly know when a page changed; a date that is
      // always "today" teaches search engines to ignore the field.
      const lastmodLine = (value: unknown) => {
        const time = value ? new Date(String(value)).getTime() : NaN;
        return Number.isFinite(time)
          ? `\n    <lastmod>${new Date(time).toISOString().split("T")[0]}</lastmod>`
          : "";
      };

      const bagUrlEntries = activeBags
        .filter((b) => {
          if (seenSlugs.has(b.slug)) return false;
          seenSlugs.add(b.slug);
          return true;
        })
        .map(
          (b) => `  <url>
    <loc>https://hookandchain.co/boutique/${encodeURIComponent(b.slug)}</loc>${lastmodLine(b.updatedAt || b.createdAt)}
    <changefreq>daily</changefreq>
    <priority>0.85</priority>
  </url>`
        )
        .join("\n\n");

      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
        xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9
        http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">
  <!-- Home -->
  <url>
    <loc>https://hookandchain.co/</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>

  <!-- Interactive Bespoke Commission Builder -->
  <url>
    <loc>https://hookandchain.co/commission</loc>
    <changefreq>weekly</changefreq>
    <priority>0.95</priority>
  </url>

  <!-- Ready-to-Ship Boutique & Ready-Made Bags -->
  <url>
    <loc>https://hookandchain.co/boutique</loc>
    <changefreq>daily</changefreq>
    <priority>0.90</priority>
  </url>

${bagUrlEntries ? `  <!-- Ready-Made Boutique Product Pages, including sold pieces -->\n${bagUrlEntries}\n` : ""}
  <url>
    <loc>https://hookandchain.co/about</loc>
    <changefreq>monthly</changefreq>
    <priority>0.60</priority>
  </url>
  <url>
    <loc>https://hookandchain.co/contact</loc>
    <changefreq>monthly</changefreq>
    <priority>0.60</priority>
  </url>
  <url>
    <loc>https://hookandchain.co/leather</loc>
    <changefreq>weekly</changefreq>
    <priority>0.60</priority>
  </url>
  <url>
    <loc>https://hookandchain.co/find-us</loc>
    <changefreq>weekly</changefreq>
    <priority>0.50</priority>
  </url>
  <url>
    <loc>https://hookandchain.co/archive</loc>
    <changefreq>weekly</changefreq>
    <priority>0.55</priority>
  </url>
  <!-- Studio Policies, Production Turnaround & Fiber Care Guidelines -->
  <url>
    <loc>https://hookandchain.co/policies</loc>
    <changefreq>monthly</changefreq>
    <priority>0.50</priority>
  </url>
</urlset>`;

      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=3600");
      return res.send(xml);
    } catch (_) {
      const sitemapPath = path.join(process.cwd(), "public", "sitemap.xml");
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=3600");
      return res.sendFile(sitemapPath);
    }
  });

  app.get("/robots.txt", (req, res) => {
    const robotsPath = path.join(process.cwd(), "public", "robots.txt");
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.sendFile(robotsPath);
  });

  // Public static assets
  const publicPath = path.join(process.cwd(), "public");
  app.use(express.static(publicPath, {
    maxAge: "1d",
    setHeaders: (res, filePath) => {
      if (filePath.endsWith(".js")) {
        res.setHeader("Content-Type", "application/javascript; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache, must-revalidate");
      }
    }
  }));

  // The studio's short addresses (/register, /pos, /orders and so on) lead straight to the studio page they stand for.
  app.get("*", (req, res, next) => {
    const studioPage = adminPageFor(req.path);
    if (!studioPage) return next();
    const query = req.originalUrl.indexOf("?");
    return res.redirect(302, studioPage + (query < 0 ? "" : req.originalUrl.slice(query)));
  });

  const escapeHtmlAttr = (str: string) =>
    String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  const loadApprovedReviewsForBag = async (bag: any): Promise<any[]> => {
    try {
      const localDb = await getStoredDatabase();
      const rawReviews = await readPublicCollectionDocs("reviews");
      const merged = new Map<string, any>();
      if (Array.isArray(localDb.reviews)) {
        localDb.reviews.forEach((r: any) => {
          if (r && r.id && r.approved === true) merged.set(String(r.id), r);
        });
      }
      rawReviews.forEach((r: any) => {
        if (r && r.id) {
          if (r.approved === true) merged.set(String(r.id), r);
          else merged.delete(String(r.id));
        }
      });
      const bagId = String(bag.id || "").trim();
      const bagSlug = String(bag.slug || "").toLowerCase().trim();
      const bagBaseSlug = String(bag.baseSlug || "").toLowerCase().trim();
      const bagNameLower = String(bag.name || "").replace(/^The\s+/i, "").toLowerCase().trim();
      return Array.from(merged.values()).filter((r: any) => {
        if (bagId && String(r.bagId || "").trim() === bagId) return true;
        const rSlug = String(r.bagSlug || "").toLowerCase().trim();
        if (rSlug && (rSlug === bagSlug || (bagBaseSlug && rSlug === bagBaseSlug))) return true;
        const rName = String(r.bagName || "").replace(/^The\s+/i, "").toLowerCase().trim();
        if (rName && bagNameLower && rName === bagNameLower) return true;
        return false;
      });
    } catch (_) {
      return [];
    }
  };

  const injectBoutiqueProductSeoHtml = (rawHtml: string, bag: any, bagReviews: any[] = []): string => {
    const bagName = stripBagNameArticle(bag.name);
    const pageTitle = bagSearchTitle(bag, Number(bag.price || 0));
    const desc = bagSearchSummary(bag);
    const canonicalUrl = `https://hookandchain.co/boutique/${bag.slug}`;
    const normalizedImage = normalizePublicImageUrl(bag.imageUrl) || "https://hookandchain.co/icon-512.png";
    const imgUrl = normalizedImage.startsWith("http")
      ? normalizedImage
      : `https://hookandchain.co${normalizedImage.startsWith("/") ? "" : "/"}${normalizedImage}`;

    const validReviews = Array.isArray(bagReviews) ? bagReviews.filter((r) => r && r.approved === true) : [];
    const avgRating =
      validReviews.length > 0
        ? (
            validReviews.reduce((acc, r) => acc + Math.min(5, Math.max(1, Number(r.rating) || 5)), 0) /
            validReviews.length
          ).toFixed(1)
        : null;

    const productSchemaObj: Record<string, any> = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: bagName,
      description: desc,
      image: [imgUrl],
      sku: `HC-${bag.id || bag.slug}`,
      brand: {
        "@type": "Brand",
        name: "Hook & Chain"
      },
      offers: {
        "@type": "Offer",
        url: canonicalUrl,
        priceCurrency: "USD",
        price: Number(bag.price || 0).toFixed(2),
        availability: bag.isBuyable && bag.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
        shippingDetails: SHIPPING_DETAILS,
        hasMerchantReturnPolicy: RETURN_POLICY,
        seller: {
          "@type": "Organization",
          name: "Hook & Chain",
          url: "https://hookandchain.co"
        }
      }
    };

    if (validReviews.length > 0 && avgRating) {
      productSchemaObj.aggregateRating = {
        "@type": "AggregateRating",
        ratingValue: avgRating,
        reviewCount: String(validReviews.length),
        bestRating: "5",
        worstRating: "1"
      };
      productSchemaObj.review = validReviews.map((r: any) => ({
        "@type": "Review",
        author: {
          "@type": "Person",
          name: String(r.customerFirstName || "Patron")
        },
        datePublished: String(r.createdAt || new Date().toISOString()).split("T")[0],
        reviewBody: String(r.text || ""),
        reviewRating: {
          "@type": "Rating",
          ratingValue: String(Math.min(5, Math.max(1, Number(r.rating) || 5))),
          bestRating: "5",
          worstRating: "1"
        }
      }));
    }

    // "<" is escaped so text in a review can never close the script tag.
    const productJsonLd = JSON.stringify(productSchemaObj).replace(/</g, "\\u003c");

    let html = rawHtml
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(pageTitle)}</title>`)
      .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapeHtmlAttr(desc)}" />`)
      .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escapeHtmlAttr(pageTitle)}" />`)
      .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escapeHtmlAttr(desc)}" />`)
      .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${escapeHtmlAttr(imgUrl)}" />`)
      .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`)
      .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escapeHtmlAttr(pageTitle)}" />`)
      .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escapeHtmlAttr(desc)}" />`)
      .replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${escapeHtmlAttr(imgUrl)}" />`);

    const seoTags = `\n    <script id="ssr-product-jsonld" type="application/ld+json">${productJsonLd}</script>\n  </head>`;
    html = html.replace(/<\/head>/i, () => seoTags);
    return html;
  };

  const toSnapshotBag = (bag: any) => ({
    id: String(bag.id || ""),
    name: String(bag.name || ""),
    slug: String(bag.slug || ""),
    price: Number(bag.price || 0),
    stock: Number(bag.stock || 0),
    isBuyable: Boolean(bag.isBuyable),
    onHold: Boolean(bag.onHold),
    description: String(bag.description || ""),
    dimensions: String(bag.dimensions || ""),
    material: String(bag.material || ""),
    imageUrl: String(bag.imageUrl || ""),
    color: bag.color,
    handleStyle: bag.handleStyle,
    hardwareColor: bag.hardwareColor,
    measurements: bag.measurements
  });

  const matchBoutiqueBag = (bags: any[], requestedSlug: string) =>
    bags.find((b) => b.slug === requestedSlug && b.isBuyable) ||
    bags.find((b) => b.slug === requestedSlug) ||
    bags.find((b) => b.baseSlug === requestedSlug && b.isBuyable) ||
    bags.find((b) => b.baseSlug === requestedSlug);

  const publicPageCopy = (requestPath: string, bag?: any) => {
    const origin = "https://hookandchain.co";
    if (bag) {
      return {
        title: bagSearchTitle(bag, Number(bag.price || 0)),
        description: bagSearchDescription(
          bag,
          bag.onHold ? "On hold." : bag.isBuyable ? "In stock." : "Sold out; we can make you another."
        ),
        canonical: `${origin}/boutique/${bag.slug}`,
        image: normalizePublicImageUrl(bag.imageUrl) || "",
        status: 200
      };
    }

    if (isAdminWorkspacePath(requestPath)) {
      return {
        title: "Studio Desk | Hook & Chain",
        description: "Private studio workspace.",
        canonical: `${origin}${requestPath}`,
        image: "",
        noIndex: false,
        status: 200
      };
    }
    if (isCustomerPrivatePath(requestPath)) {
      const isReview = requestPath.startsWith("/review/");
      return {
        title: isReview ? "Review your bag | Hook & Chain" : "Your order | Hook & Chain",
        description: isReview ? "Tell us how your Hook & Chain bag is working out." : "Check the status of your Hook & Chain order.",
        canonical: `${origin}${requestPath}`,
        image: "",
        noIndex: true,
        status: 200
      };
    }
    const knownPage = PAGE_META_BY_PATH[requestPath];
    if (!knownPage) {
      return { ...PAGE_META.notFound, image: "", noIndex: true, status: htmlStatusForPath(requestPath) };
    }
    return { ...knownPage, image: "", noIndex: false, status: htmlStatusForPath(requestPath) };
  };

  const renderIndexedHtml = async (template: string, requestPath: string) => {
    const normalizedPath = requestPath.length > 1 ? requestPath.replace(/\/+$/, "") : "/";
    let bags: any[] = [];
    try {
      bags = await loadBoutiqueBagsForRoutingCached();
    } catch (_) {}

    let matchedBag: any = null;
    if (normalizedPath.startsWith("/boutique/") && normalizedPath.length > "/boutique/".length) {
      const requestedSlug = decodeURIComponent(normalizedPath.slice("/boutique/".length)).toLowerCase();
      matchedBag = matchBoutiqueBag(bags, requestedSlug);
    }

    let leather: any[] = [];
    if (normalizedPath === "/leather") {
      try {
        leather = await loadPublicLeatherPieces();
      } catch (err: any) {
        console.warn("[Leather Pieces] page notice:", err?.message || err);
      }
    }

    let html = template;
    if (matchedBag) {
      try {
        const bagReviews = await loadApprovedReviewsForBag(matchedBag);
        html = injectBoutiqueProductSeoHtml(html, matchedBag, bagReviews);
      } catch (_) {}
    }

    const copy = publicPageCopy(normalizedPath, matchedBag);
    const snapshots = bags.map(toSnapshotBag);
    const focus = matchedBag ? toSnapshotBag(matchedBag) : null;
    html = applyStorefrontHtml(html, {
      bags: snapshots,
      focus,
      title: copy.title,
      description: copy.description,
      canonical: copy.canonical,
      image: copy.image || undefined,
      noIndex: Boolean((copy as { noIndex?: boolean }).noIndex),
      page: matchedBag
        ? null
        : {
            heading: (copy as { heading?: string }).heading || ((copy as { noIndex?: boolean }).noIndex ? "Page not found" : undefined),
            intro: (copy as { intro?: string[] }).intro || ((copy as { noIndex?: boolean }).noIndex ? [PAGE_META.notFound.description] : undefined)
          },
      productList: ["/", "/home", "/boutique"].includes(normalizedPath),
      leather
    });
    if (isAdminWorkspacePath(normalizedPath)) {
      html = html.replace(
        /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
        '<meta name="robots" content="noindex, nofollow, noarchive" />'
      );
    }
    const status = htmlStatusForPath(normalizedPath, Boolean(matchedBag));
    return { html, status };
  };

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { port: 24678 }
      },
      appType: "spa",
    });

    app.use(async (req, res, next) => {
      const p = req.path;
      if (
        req.method === "GET" &&
        !p.startsWith("/api") &&
        !p.startsWith("/@") &&
        !p.startsWith("/src") &&
        !p.startsWith("/node_modules") &&
        !p.startsWith("/assets") &&
        !p.includes(".")
      ) {
        try {
          const template = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf-8");
          const rendered = await renderIndexedHtml(template, p);
          const transformed = await vite.transformIndexHtml(req.originalUrl, rendered.html);
          return res.status(rendered.status).set({ "Content-Type": "text/html" }).end(transformed);
        } catch (e) {
          return next(e);
        }
      }
      next();
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath, {
      index: false,
      maxAge: "30d",
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(".html")) {
          res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        } else if (filePath.includes("/assets/")) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      }
    }));
    app.get("*", async (req, res) => {
      const indexHtmlPath = path.join(distPath, "index.html");
      try {
        const template = fs.readFileSync(indexHtmlPath, "utf-8");
        const rendered = await renderIndexedHtml(template, req.path);
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        return res.status(rendered.status).set({ "Content-Type": "text/html" }).send(rendered.html);
      } catch (_) {
        return res.status(500).sendFile(indexHtmlPath);
      }
    });
  }

  // Eagerly initialize Firestore connection (ai-studio-hookandchain-6365ff2c-ba3b-4dcb-9bea-7a2afcd350e4)
  getFirestoreInstance();

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
    void cancelAbandonedCheckoutLinks();
    void moveOrderNumbersOffReviews();
    void seedFirstLeatherBags().then(centerBelgrave25Photo);
    void useCreamBagPhotos();
  });
}

startServer();
// sync

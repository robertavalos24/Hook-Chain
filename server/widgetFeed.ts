/**
 * Private Home Screen widget feed. The token is the document id of widgetFeeds/{token}.
 * The studio reads the token from widgetFeedOwners/studio, which stays admin-only.
 */
import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
  buildOrderWidgetSummary,
  emptyOrderWidgetSummary,
  sanitizeWidgetFeed,
  type HeldLeatherBag,
  type OrderWidgetSummary
} from "../src/lib/orderWidgetSummary";
import { fillScriptableWidgetCode, scriptableStudioUrl } from "../src/lib/scriptableWidgetCode";
import { withHoldDeposits } from "./leatherHolds";
import { LEATHER_COLLECTION } from "./leatherSales";
import { NAMED_FIRESTORE_DATABASE_ID, readFirebaseAppletConfig } from "./studioAdminAuth";

export const WIDGET_FEED_OWNER_DOC = "studio";
const TOKEN_BYTES = 32;

export interface WidgetFeedStore {
  getDb: () => FirebaseFirestore.Firestore | null;
  readOrders: () => Promise<any[]>;
  getLocal: () => Promise<any>;
  saveLocal: (data: any) => Promise<any>;
}

export interface WidgetFeedState {
  token: string;
  summary: OrderWidgetSummary;
  createdAt: string;
  rotatedAt: string;
}

function newToken(): string {
  return crypto.randomBytes(TOKEN_BYTES).toString("base64url");
}

function publicConfig() {
  const cfg = readFirebaseAppletConfig();
  return {
    projectId: cfg.projectId || "gen-lang-client-0912438138",
    databaseId: cfg.firestoreDatabaseId || NAMED_FIRESTORE_DATABASE_ID,
    apiKey: cfg.apiKey || ""
  };
}

function readScriptTemplate(): string {
  const roots = [process.cwd(), path.join(process.cwd(), "..")];
  if (typeof __dirname !== "undefined") {
    roots.push(__dirname, path.join(__dirname, ".."));
  }
  for (const root of roots) {
    const file = path.join(root, "scriptable", "HookAndChainOrdersWidget.js");
    if (fs.existsSync(file)) return fs.readFileSync(file, "utf8");
  }
  throw new Error("The Scriptable widget script is missing.");
}

async function readOwner(store: WidgetFeedStore): Promise<{ token: string; createdAt: string; rotatedAt: string } | null> {
  const db = store.getDb();
  if (db) {
    const snap = await db.collection("widgetFeedOwners").doc(WIDGET_FEED_OWNER_DOC).get();
    if (!snap.exists) return null;
    const data = snap.data() || {};
    const token = String(data.token || "").trim();
    return token ? { token, createdAt: String(data.createdAt || ""), rotatedAt: String(data.rotatedAt || "") } : null;
  }
  const local = await store.getLocal();
  const owner = local.widgetFeedOwner;
  const token = String(owner?.token || "").trim();
  return token ? { token, createdAt: String(owner.createdAt || ""), rotatedAt: String(owner.rotatedAt || "") } : null;
}

async function writeOwner(store: WidgetFeedStore, owner: { token: string; createdAt: string; rotatedAt: string } | null) {
  const db = store.getDb();
  if (db) {
    const ref = db.collection("widgetFeedOwners").doc(WIDGET_FEED_OWNER_DOC);
    if (!owner) await ref.delete();
    else await ref.set(owner, { merge: true });
    return;
  }
  const local = await store.getLocal();
  if (!owner) delete local.widgetFeedOwner;
  else local.widgetFeedOwner = owner;
  await store.saveLocal(local);
}

async function writeFeed(store: WidgetFeedStore, token: string, summary: OrderWidgetSummary | null) {
  const clean = summary ? sanitizeWidgetFeed(summary) : null;
  const db = store.getDb();
  if (db) {
    const ref = db.collection("widgetFeeds").doc(token);
    if (!clean) await ref.delete();
    else await ref.set(clean);
    return;
  }
  const local = await store.getLocal();
  if (!local.widgetFeeds || typeof local.widgetFeeds !== "object") local.widgetFeeds = {};
  if (!clean) delete local.widgetFeeds[token];
  else local.widgetFeeds[token] = clean;
  await store.saveLocal(local);
}

async function readFeed(store: WidgetFeedStore, token: string): Promise<OrderWidgetSummary | null> {
  const db = store.getDb();
  if (db) {
    const snap = await db.collection("widgetFeeds").doc(token).get();
    return snap.exists ? sanitizeWidgetFeed(snap.data()) : null;
  }
  const local = await store.getLocal();
  const saved = local.widgetFeeds?.[token];
  return saved ? sanitizeWidgetFeed(saved) : null;
}

/** The leather bags on hold, each with its customer's deposit. */
async function readHeldBags(store: WidgetFeedStore): Promise<HeldLeatherBag[]> {
  const db = store.getDb();
  if (!db) return ((await store.getLocal()).leatherPieces || []).filter((bag: any) => bag?.status === "on-hold");
  const bags = (await db.collection(LEATHER_COLLECTION).get()).docs.map((doc) => ({ ...doc.data(), id: doc.id }) as HeldLeatherBag);
  return withHoldDeposits(db, bags.filter((bag) => bag.status === "on-hold"));
}

export async function refreshWidgetFeed(store: WidgetFeedStore, today = new Date()): Promise<OrderWidgetSummary | null> {
  const owner = await readOwner(store);
  if (!owner) return null;
  // The bags first: a deposit paid in between makes an order, and that order then stands for its bag.
  const heldBags = await readHeldBags(store);
  const summary = buildOrderWidgetSummary(await store.readOrders(), today, heldBags);
  await writeFeed(store, owner.token, summary);
  return summary;
}

export async function ensureWidgetFeed(store: WidgetFeedStore): Promise<WidgetFeedState> {
  let owner = await readOwner(store);
  const now = new Date().toISOString();
  if (!owner) {
    owner = { token: newToken(), createdAt: now, rotatedAt: now };
    await writeOwner(store, owner);
  }
  const summary = (await refreshWidgetFeed(store)) || emptyOrderWidgetSummary();
  return { token: owner.token, summary, createdAt: owner.createdAt, rotatedAt: owner.rotatedAt };
}

export async function rotateWidgetFeed(store: WidgetFeedStore): Promise<WidgetFeedState> {
  const previous = await readOwner(store);
  const now = new Date().toISOString();
  const owner = {
    token: newToken(),
    createdAt: previous?.createdAt || now,
    rotatedAt: now
  };
  if (previous?.token) await writeFeed(store, previous.token, null);
  await writeOwner(store, owner);
  const summary = (await refreshWidgetFeed(store)) || emptyOrderWidgetSummary();
  return { token: owner.token, summary, createdAt: owner.createdAt, rotatedAt: owner.rotatedAt };
}

export async function revokeWidgetFeed(store: WidgetFeedStore): Promise<void> {
  const owner = await readOwner(store);
  if (owner?.token) await writeFeed(store, owner.token, null);
  await writeOwner(store, null);
}

export async function readWidgetFeedState(store: WidgetFeedStore): Promise<WidgetFeedState | null> {
  const owner = await readOwner(store);
  if (!owner) return null;
  const summary = (await readFeed(store, owner.token)) || emptyOrderWidgetSummary();
  return { token: owner.token, summary, createdAt: owner.createdAt, rotatedAt: owner.rotatedAt };
}

export function widgetFeedPayload(state: WidgetFeedState, studioOrigin?: string) {
  const cfg = publicConfig();
  const studioUrl = scriptableStudioUrl(studioOrigin || "https://hookandchain.co");
  const scriptableCode = fillScriptableWidgetCode(readScriptTemplate(), {
    projectId: cfg.projectId,
    databaseId: cfg.databaseId,
    apiKey: cfg.apiKey,
    feedToken: state.token,
    studioUrl
  });
  return {
    success: true,
    token: state.token,
    summary: state.summary,
    createdAt: state.createdAt,
    rotatedAt: state.rotatedAt,
    updatedAt: state.summary.updatedAt,
    projectId: cfg.projectId,
    databaseId: cfg.databaseId,
    apiKey: cfg.apiKey,
    studioUrl,
    scriptableCode
  };
}

export function createWidgetFeedScheduler(store: WidgetFeedStore) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running = false;
  let queued = false;

  const run = async () => {
    if (running) {
      queued = true;
      return;
    }
    running = true;
    try {
      await refreshWidgetFeed(store);
    } catch (err: any) {
      console.warn("[Widget feed] The Home Screen summary could not be updated:", err?.message || err);
    } finally {
      running = false;
      if (queued) {
        queued = false;
        schedule();
      }
    }
  };

  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void run();
    }, 800);
  };

  return { schedule, refreshNow: () => refreshWidgetFeed(store) };
}

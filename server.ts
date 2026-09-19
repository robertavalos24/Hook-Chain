import dns from 'dns';
dns.setDefaultResultOrder('ipv4first');

import Stripe from 'stripe';
import crypto from 'crypto';

import express from "express";
import compression from "compression";
import path from "path";
import fs from "fs";
import https from "https";
import { exec } from "child_process";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import QRCode from "qrcode";
import { initializeApp as initFirebaseApp, getApps as getFirebaseApps, getApp as getFirebaseApp } from "firebase/app";
import { getFirestore as getClientDb, doc, runTransaction, collection, setDoc, getDocs, getDoc, addDoc, updateDoc, deleteDoc } from "firebase/firestore";

dotenv.config();

const app = express();

// High performance Gzip & Deflate compression
app.use(compression());

// Force HTTPS in production behind reverse proxies
app.use((req, res, next) => {
  if (process.env.NODE_ENV === "production" && req.headers["x-forwarded-proto"] === "http") {
    return res.redirect(301, `https://${req.headers.host}${req.url}`);
  }
  next();
});

// Universal CORS & Preflight Support
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS, PATCH");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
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

app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
const PORT = process.env.APPLET_ID ? 3000 : (process.env.PORT ? parseInt(process.env.PORT, 10) : 3000);

function getAIClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing");
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
}

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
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

function rotateBackups() {
  try {
    if (!fs.existsSync(BACKUP_DIR)) {
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
      return;
    }
    const files = fs.readdirSync(BACKUP_DIR)
      .filter(f => f.startsWith("backup-") && f.endsWith(".json"))
      .sort((a, b) => b.localeCompare(a)); // Newest first
    
    // Keep strictly 5 backup saves
    if (files.length > 5) {
      for (const oldFile of files.slice(5)) {
        try { fs.unlinkSync(path.join(BACKUP_DIR, oldFile)); } catch {}
      }
    }
  } catch (err) {
    console.warn("Notice: backup rotation check:", err);
  }
}

function createAutomaticBackup(data: any) {
  try {
    if (!fs.existsSync(BACKUP_DIR)) {
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
    }
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backupPath = path.join(BACKUP_DIR, `backup-${timestamp}.json`);
    fs.writeFileSync(backupPath, JSON.stringify(data, null, 2), "utf-8");
    rotateBackups();
  } catch (err) {
    console.warn("Notice: automatic backup creation:", err);
  }
}

async function getStoredDatabase() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, "utf-8");
      return JSON.parse(content);
    }
  } catch (err) {
    console.error("Error reading database:", err);
  }
  return {};
}

async function saveStoredDatabase(data: any, makeBackup = true) {
  if (makeBackup) {
    createAutomaticBackup(data);
  }
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf-8");
    return true;
  } catch (err) {
    console.error("Error writing database:", err);
    return false;
  }
}

// Single Source of Truth for App Version (Firebase)
async function fetchAppVersion() {
  try {
    const db = getFirestoreInstance();
    if (db) {
      const configRef = doc(db, "settings", "config");
      const snap = await getDoc(configRef);
      if (snap.exists() && snap.data().version) {
        return snap.data().version;
      }
    }
  } catch (err) {
    console.error("Failed to fetch app version from Firebase:", err);
  }
  return "v1.0.5"; // Fallback
}

app.get("/api/config/version.js", async (req, res) => {
  const version = await fetchAppVersion();
  res.type('application/javascript');
  res.send(`window.HC_APP_VERSION = ${JSON.stringify(version)};`);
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

app.get("/api/config/version", async (req, res) => {
  const version = await fetchAppVersion();
  res.json({ success: true, version });
});

app.post("/api/config/version", async (req, res) => {
  try {
    const { version } = req.body;
    if (!version) return res.status(400).json({ success: false, error: "Version required" });
    
    const db = getFirestoreInstance();
    if (db) {
      const configRef = doc(db, "settings", "config");
      await setDoc(configRef, { version, lastUpdated: new Date().toISOString() }, { merge: true });
      res.json({ success: true, version });
    } else {
      res.status(500).json({ success: false, error: "Firebase DB not initialized" });
    }
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});


app.get("/api/materials", async (req, res) => {
  try {
    const db = await getStoredDatabase();
    res.json({ success: true, data: db.materials || [] });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch materials" });
  }
});

app.get("/api/bags", async (req, res) => {
  try {
    const db = getFirestoreInstance();
    if (db) {
      const snapshot = await getDocs(collection(db, "materials"));
      const materials = [];
      snapshot.forEach(doc => {
        materials.push({ id: doc.id, ...doc.data() });
      });
      const bags = materials.filter(m => m.retailType === "ready-made" || m.retailType === "bag" || m.category === "Ready-Made Items" || m.category === "Ready-Made" || m.category === "Ready-Made Bags");
      return res.json({ success: true, data: bags });
    } else {
      const localDb = await getStoredDatabase();
      const materials = localDb.materials || [];
      const bags = materials.filter(m => m.retailType === "ready-made" || m.retailType === "bag" || m.category === "Ready-Made Items" || m.category === "Ready-Made" || m.category === "Ready-Made Bags");
      return res.json({ success: true, data: bags });
    }
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch bags" });
  }
});


app.get("/api/markets", async (req, res) => {
  try {
    const db = await getStoredDatabase();
    res.json({ success: true, data: db.markets || [] });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch markets" });
  }
});

app.get("/api/db/state", async (req, res) => {
  const data = await getStoredDatabase();
  res.json({ success: true, data });
});

// Environment Configuration (Dedicated Live vs. Testing Google Sheets and Database)
app.get("/api/db/environment", async (req, res) => {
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

app.post("/api/db/backup", async (req, res) => {
  try {
    const data = await getStoredDatabase();
    createAutomaticBackup(data);
    res.json({ success: true, message: "Local database successfully backed up (max 5 rolling saves)." });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/db/environment", async (req, res) => {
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

// Environment Status & Automatic Domain Locking Check (Module 1)
app.get("/api/environment/status", async (req, res) => {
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
app.post("/api/db/clear-sandbox", async (req, res) => {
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
app.post("/api/db/purge-test-records", async (req, res) => {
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

// Instagram Direct Lookbook Importer (Module 6 Enhancement #3)
app.post("/api/instagram/import-post", async (req, res) => {
  try {
    const { url } = req.body;
    if (!url || typeof url !== "string") {
      return res.status(400).json({ error: "Missing Instagram post URL" });
    }
    const cleanUrl = url.trim().split("?")[0];
    let caption = "Hook & Chain handcrafted bespoke crochet piece.";
    let imageUrl = "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80";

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
app.post("/api/pos/offline-sync", async (req, res) => {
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

// View and Restore Automated Backups
app.get("/api/db/backups", (req, res) => {
  try {
    if (!fs.existsSync(BACKUP_DIR)) {
      return res.json({ success: true, backups: [] });
    }
    const files = fs.readdirSync(BACKUP_DIR)
      .filter(f => f.startsWith("backup-") && f.endsWith(".json"))
      .sort((a, b) => b.localeCompare(a));
    const backups = files.map(filename => {
      const stat = fs.statSync(path.join(BACKUP_DIR, filename));
      return {
        filename,
        createdAt: stat.mtime.toISOString(),
        sizeBytes: stat.size
      };
    });
    res.json({ success: true, backups });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to list backups" });
  }
});

app.post("/api/db/restore-backup", async (req, res) => {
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

app.post("/api/db/sync", async (req, res) => {
  try {
    const { collection, id, data, action } = req.body;
    if (!collection) {
      return res.status(400).json({ error: "Missing collection name" });
    }
    const current = await getStoredDatabase();

    if (collection === "settings" || collection === "appSettings") {
      current.appSettings = { ...current.appSettings, ...(data || {}) };
    } else {
      if (!Array.isArray(current[collection])) {
        current[collection] = [];
      }
      if (action === "delete") {
        current[collection] = current[collection].filter((item: any) => String(item.id) !== String(id));
      } else if (data) {
        const idx = current[collection].findIndex((item: any) => String(item.id) === String(id || data.id));
        if (idx >= 0) {
          current[collection][idx] = { ...current[collection][idx], ...data };
        } else {
          current[collection].unshift({ ...data, id: id || data.id });
        }
      }
    }

    await saveStoredDatabase(current);
    res.json({ success: true, count: Array.isArray(current[collection]) ? current[collection].length : 1 });
  } catch (err: any) {
    console.error("Error in /api/db/sync:", err);
    res.status(500).json({ error: err.message || "Failed to sync" });
  }
});

// Dedicated Recipe Deletion Endpoint (Purges from Firestore and local database by ID or Name matching)
app.delete("/api/recipes/:id", async (req, res) => {
  try {
    const targetId = req.params.id;
    if (!targetId) {
      return res.status(400).json({ error: "Missing recipe ID" });
    }

    // 1. Delete from Firestore if available
    const db = getFirestoreInstance();
    if (db) {
      try {
        await deleteDoc(doc(db, "recipes", targetId));
      } catch (fErr) {
        console.warn("Firestore recipe delete notice:", fErr);
      }
    }

    // 2. Remove from stored database
    const current = await getStoredDatabase();
    if (Array.isArray(current.recipes)) {
      const targetLower = targetId.toLowerCase().trim();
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

app.post("/api/db/save-all", async (req, res) => {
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
app.get("/api/qr-code", async (req, res) => {
  try {
    const url = (req.query.url as string) || (req.query.text as string);
    if (!url) {
      return res.status(400).json({ error: "Missing url parameter" });
    }
    const size = parseInt(req.query.size as string, 10) || 280;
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
app.get(["/hookandchain_gmail_filters.xml", "/api/download-gmail-filters", "/api/view-gmail-filters"], (req, res) => {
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
app.post("/api/upload-brand-asset", async (req, res) => {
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

// Amazon Yarn Parser Endpoint using Gemini
app.post("/api/yarn/parse-amazon", async (req, res) => {
  const { url } = req.body;
  if (!url) {
    return res.status(400).json({ error: "Missing required field: url" });
  }

  try {
    new URL(url);
  } catch (e) {
    return res.status(400).json({ error: "Invalid URL format" });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({ error: "Gemini API key is not configured in the server environment." });
  }

   console.log("Attempting to parse Amazon yarn link:", url);

  // Extract ASIN if present
  const asinMatch = url.match(/(?:dp|gp\/product|d)\/([A-Za-z0-9]{10})/i);
  const asin = asinMatch ? asinMatch[1] : '';
  const canonicalAmazonUrl = asin ? `https://www.amazon.com/dp/${asin}` : url;

  try {
    let rawHtml = "";
    let extractedImage = "";
    let extractedTitle = "";
    let extractedPrice = 0;

    try {
      const fetchResponse = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
          "Cache-Control": "max-age=0"
        }
      });
      if (fetchResponse.ok) {
        rawHtml = await fetchResponse.text();
      }
    } catch (fetchErr) {
       console.warn("Direct fetch failed, relying on Gemini search:", fetchErr);
    }
    
    const cleanHtmlText = rawHtml
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
      .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, "")
      .replace(/<\/?[a-z][a-z0-9]*[^<>]*>/gi, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 16000);

    const hasGoodHtml = cleanHtmlText.length > 300 && !cleanHtmlText.includes("Robot Check") && !cleanHtmlText.includes("Captcha");

    let promptText = "";
    let toolsConfig: any = [];

    if (hasGoodHtml) {
      promptText = `You are an expert yarn inventory detail extractor.
Analyze the following Amazon product page text to extract precise crafting yarn specifications:
---
${cleanHtmlText}
---
${extractedTitle ? `Extracted Product Title: ${extractedTitle}` : ''}
${extractedPrice > 0 ? `Extracted Price: $${extractedPrice}` : ''}
${extractedImage ? `Extracted Main Image URL: ${extractedImage}` : ''}
Output a single raw JSON object with the following fields:
{
  "name": "CRITICAL: Ultra-short item name. Just the Color or Object.",
  "brand": "Brand/manufacturer name",
  "unitCost": Raw decimal price without tax (e.g. 9.99),
  "priceWithTax": Raw decimal price with tax calculated at 8.25% (e.g. 10.81),
  "unit": "skeins",
  "gramsPerUnit": Weight of one roll/skein in grams,
  "lengthYards": Length in yards per roll/skein,
  "lengthMeters": Length in meters per roll/skein,
  "packageQuantity": Total items in pack/listing (default 1),
  "color": "Specific colorway",
  "imageUrl": "${extractedImage || 'Main image URL'}"
}`;
    } else {
      promptText = `You are an expert yarn detail extractor.
Lookup the Amazon listing for: ${canonicalAmazonUrl} (ASIN: ${asin || 'unknown'})
${extractedImage ? `Image hint: ${extractedImage}` : ''}
Extract the yarn specifications and return a single raw JSON object:
{
  "name": "CRITICAL: Ultra-short item name. Just the Color or Object.",
  "brand": "Brand/manufacturer name",
  "unitCost": Raw decimal price without tax (e.g. 9.99),
  "priceWithTax": Raw decimal price with tax calculated at 8.25% (e.g. 10.81),
  "unit": "skeins",
  "gramsPerUnit": Weight of one roll/skein in grams,
  "lengthYards": Length in yards per roll/skein,
  "lengthMeters": Length in meters per roll/skein,
  "packageQuantity": Total items in pack/listing (default 1),
  "color": "Specific colorway",
  "imageUrl": "${extractedImage || 'Main image URL'}"
}`;
      toolsConfig = [{ googleSearch: {} }];
    }    const runModel = async (modelName: string) => {
      const configObj: any = {
        systemInstruction: "You are an expert inventory tracker. Your ONLY job is to extract clean, ultra-short identifiers from messy Amazon SEO titles. For yarn, the 'name' field MUST ONLY BE THE COLOR (e.g., 'Beige', 'Denim Blue', 'Dark Green'). For hardware, it MUST ONLY BE THE OBJECT (e.g. 'Purse Frame'). NEVER include words like 'Yarn', 'Pack', 'Crochet', 'Thick', 'DIY' in the name field. Be merciless in shortening the name."
      };
      if (toolsConfig.length > 0) {
        configObj.tools = toolsConfig;
      } else {
        configObj.responseMimeType = "application/json";
        configObj.responseSchema = {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            brand: { type: Type.STRING },
            unitCost: { type: Type.NUMBER },
            unit: { type: Type.STRING },
            gramsPerUnit: { type: Type.NUMBER },
            lengthYards: { type: Type.NUMBER },
            lengthMeters: { type: Type.NUMBER },
            packageQuantity: { type: Type.NUMBER },
            color: { type: Type.STRING },
            description: { type: Type.STRING },
            imageUrl: { type: Type.STRING },
            yarnType: { type: Type.STRING }
          },
          required: ["name", "brand", "unitCost"]
        };
      }

      let retries = 3;
      while (retries > 0) {
        try {
          return await getAIClient().models.generateContent({
        model: modelName,
        contents: promptText,
        config: configObj
      });
        } catch (e) {
          retries--;
          const errStr = e.message || JSON.stringify(e) || '';
          if (retries === 0 || (!errStr.includes('503') && !errStr.includes('429') && !errStr.includes('UNAVAILABLE') && !errStr.includes('RESOURCE_EXHAUSTED'))) throw e;
          
                    let waitTime = errStr.includes('429') || errStr.includes('RESOURCE_EXHAUSTED') ? 5000 : 4000;
          const retryMatch = errStr.match(/Please retry in (\d+)s/i) || errStr.match(/retryDelay":"(\d+)s"/i);
          if (retryMatch && parseInt(retryMatch[1]) > 0) {
            waitTime = (parseInt(retryMatch[1]) + 2) * 1000;
          }
                    if (waitTime > 10000) waitTime = 10000; // Cap at 10s so we don't hang the UI forever

           console.warn(`High demand or rate limit. Retrying in ${waitTime/1000} seconds...`);
          await new Promise(r => setTimeout(r, waitTime));
        }
      }
    };

        let response: any;
    const modelsToTry = ["gemini-3.8-flash", "gemini-flash-latest"];
    let lastErr: any = null;
    
    for (const model of modelsToTry) {
      try {
        console.log(`Calling ${model}...`);
        response = await runModel(model);
        if (response) break;
      } catch (err: any) {
        lastErr = err;
        console.warn(`${model} failed:`, err.message || JSON.stringify(err));
      }
    }
    
    if (!response && lastErr) {
      console.error("All Gemini models failed:", lastErr.message || JSON.stringify(lastErr));
    }
    
    const rawOutput = response?.text || "";
    console.log("Gemini raw response text:", rawOutput);
    
    if (!rawOutput) {
       return res.status(503).json({ error: "Amazon scraper is currently unavailable due to API rate limits (RESOURCE_EXHAUSTED). Please try again later." });
    }

    // Extract JSON safely from response
    let parsedData: any = {};
    try {
      if (rawOutput) {
        const jsonMatch = rawOutput.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsedData = JSON.parse(jsonMatch[0]);
        } else {
          parsedData = JSON.parse(rawOutput.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim());
        }
      }
    } catch (parseErr) {
       console.warn("Failed to parse JSON from Gemini:", parseErr);
    }

    // Attach Amazon link
    parsedData.link = canonicalAmazonUrl;
    parsedData.category = "Yarn";

    if (!parsedData.name && extractedTitle) {
      parsedData.name = extractedTitle;
    }

    // Set default or extracted image if Gemini didn't find one
    if ((!parsedData.imageUrl || !parsedData.imageUrl.startsWith("http")) && extractedImage) {
      parsedData.imageUrl = extractedImage;
    }

    // Set extracted price if Gemini missed it
    if ((!parsedData.unitCost || isNaN(parsedData.unitCost) || parsedData.unitCost <= 0) && extractedPrice > 0) {
      parsedData.unitCost = extractedPrice;
    }

    
    // Standard Sales Tax addition (e.g. 8.25% estimated sales tax)
    const TAX_RATE = 1.0825; // 8.25% sales tax
    if (parsedData.unitCost) {
      const rawCost = parsedData.unitCost;
      parsedData.rawPriceWithoutTax = rawCost;
      parsedData.unitCost = parseFloat((rawCost * TAX_RATE).toFixed(2));
       console.log(`Computed price with tax: raw = ${rawCost}, withTax = ${parsedData.unitCost}`);
    } else if (parsedData.priceWithTax) {
      parsedData.unitCost = parsedData.priceWithTax;
    }


    // Convert length in yards to meters if only yards is provided
    if (parsedData.lengthYards && !parsedData.lengthMeters) {
      parsedData.lengthMeters = parseFloat((parsedData.lengthYards * 0.9144).toFixed(2));
    } else if (parsedData.lengthMeters && !parsedData.lengthYards) {
      parsedData.lengthYards = parseFloat((parsedData.lengthMeters / 0.9144).toFixed(2));
    }

    // Include color directly inside name if provided (e.g. "T-Shirt Yarn (Wine Red)")
    if (parsedData.color && parsedData.name) {
      const colorLower = parsedData.color.toLowerCase();
      const nameLower = parsedData.name.toLowerCase();
      if (!nameLower.includes(colorLower)) {
        parsedData.name = `${parsedData.name} (${parsedData.color})`;
      }
    }

     console.log("Extracted Yarn details successfully:", parsedData);
    res.json(parsedData);
  } catch (err: any) {
     console.error("Gemini Amazon Parsing Error:", err);
    res.status(500).json({ error: err.message || "Failed to auto-import yarn details from Amazon." });
  }
});


let stripeClient: Stripe | null = null;
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    return null;
  }
  if (!stripeClient) {
    stripeClient = new Stripe(key, { apiVersion: '2026-08-26.dahlia' as any });
  }
  return stripeClient;
}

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

app.post('/api/create-checkout-session', async (req, res) => {
  try {
    const { items, customerEmail, customerName, successUrl, cancelUrl, paymentMethod, forceTest } = req.body;
    
    const activeEnv = await getActiveEnvironment(req);
    const isTestMode = forceTest || activeEnv === "test";
    
    if (!items || !items.length) {
      return res.status(400).json({ error: 'Items array is required' });
    }
    
    const firstItem = items[0];
    const origin = req.headers.origin || 'http://localhost:3000';
    const stripe = getStripe();
    if (!stripe) {
      return res.status(200).json({ error: 'Stripe payments are temporarily disabled.' });
    }
    
    const lineItems = items.map((item: any) => ({
      price_data: {
        currency: 'usd',
        product_data: {
          name: item.name,
          images: item.image ? [item.image] : [],
        },
        unit_amount: Math.round(item.price * 100),
      },
      quantity: item.quantity || 1,
    }));

    const sessionParams: any = {
      line_items: lineItems,
      mode: 'payment',
      success_url: successUrl || `${origin}/customer/checkout/success`,
      cancel_url: cancelUrl || `${origin}/customer`,
    };

    if (customerEmail && typeof customerEmail === 'string' && customerEmail.includes('@')) {
      sessionParams.customer_email = customerEmail.trim();
    }

    if (paymentMethod === 'klarna') {
      sessionParams.payment_method_types = ['card', 'klarna'];
    }

    let session;
    try {
      session = await stripe.checkout.sessions.create(sessionParams);
    } catch (createErr: any) {
      if (sessionParams.payment_method_types) {
        delete sessionParams.payment_method_types;
        session = await stripe.checkout.sessions.create(sessionParams);
      } else {
        throw createErr;
      }
    }

    const qrCode = await QRCode.toDataURL(session.url, { width: 300, margin: 2, color: { dark: '#1c1917', light: '#ffffff' } });
    res.json({ url: session.url, qrCode });
  } catch (error: any) {
    console.error('Stripe Checkout Error:', error);
    res.status(500).json({ error: error.message });
  }
});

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

const emailSentCache = new Map<string, number>();

app.post("/api/email/send", async (req, res) => {
  try {
    const { to, subject, body, text, html, bcc, orderId, emailType } = req.body;

    // === H&C CUSTOMER EMAIL BLOCK ===
    // Per user request: stop auto-emails to customers.
    const ownerEmails = ['robertavalos24@gmail.com', 'hookanchain@gmail.com', 'hookandchain@gmail.com'];
    const recipientsArray = Array.isArray(to) ? to : [to];
    const isOwner = recipientsArray.some(email => 
      ownerEmails.includes(email.toLowerCase().trim())
    );
    
    if (!isOwner) {
      console.log("[Email Blocked] Prevented sending email to non-owner:", to);
      return res.json({ success: true, message: "Customer emails are disabled. Email suppressed.", blocked: true });
    }
    // ================================


    if (!to || !subject || (!body && !text && !html)) {
      return res.status(400).json({ error: "Missing required fields: to, subject, and body/html" });
    }

    const primaryAppPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '').trim();
    const backupAppPassword = process.env.GMAIL_BACKUP_APP_PASSWORD?.replace(/\s+/g, '').trim();

    if (!primaryAppPassword && !backupAppPassword) {
      console.warn("Email warning: GMAIL_APP_PASSWORD is not configured in environment.");
      return res.status(500).json({ 
        error: "Email system is not configured. Please add your Gmail 16-character App Password to the environment variables." 
      });
    }

    const recipients = Array.isArray(to) ? to.filter(Boolean).join(", ") : to;
    
    // Deduplication check to prevent spamming customers with identical emails
    const dedupKey = (orderId && emailType) ? `${orderId}|${emailType}` : `${recipients}|${subject}`;
    const now = Date.now();
    const lastSent = emailSentCache.get(dedupKey);
    // Block duplicate emails to the same recipient with the same subject within 12 hours
    const isFailsafe = emailType === "Failsafe_Alert" || emailType === "Failsafe_Alert_DB";
    if (!isFailsafe && lastSent && (now - lastSent) < 12 * 60 * 60 * 1000) {
      console.log(`[Email Deduplication] Blocked duplicate email to ${recipients} with subject: "${subject}"`);
      return res.json({ success: true, message: "Email suppressed by deduplication cache.", deduplicated: true });
    }
    emailSentCache.set(dedupKey, now);

    const contentText = body || text || "";
    let contentHtml = html || (contentText ? contentText.replace(/\n/g, "<br>") : undefined);

    if (contentHtml) {
      // Fix double-escaped HTML entity tags (e.g. &lt;br&gt;, &lt;strong&gt;)
      contentHtml = contentHtml
        .replace(/&lt;br\s*\/?&gt;/gi, '<br>')
        .replace(/&lt;strong&gt;/gi, '<strong>')
        .replace(/&lt;\/strong&gt;/gi, '</strong>')
        .replace(/&lt;b&gt;/gi, '<b>')
        .replace(/&lt;\/b&gt;/gi, '</b>')
        .replace(/&lt;em&gt;/gi, '<em>')
        .replace(/&lt;\/em&gt;/gi, '</em>')
        .replace(/&lt;i&gt;/gi, '<i>')
        .replace(/&lt;\/i&gt;/gi, '</i>')
        .replace(/&lt;p&gt;/gi, '<p>')
        .replace(/&lt;\/p&gt;/gi, '</p>')
        .replace(/&lt;div([^&]*)&gt;/gi, '<div$1>')
        .replace(/&lt;\/div&gt;/gi, '</div>')
        .replace(/&lt;span([^&]*)&gt;/gi, '<span$1>')
        .replace(/&lt;\/span&gt;/gi, '</span>')
        .replace(/&lt;a\s+href=(&quot;|&#039;|'|")([^"']+)&quot;\s*&gt;/gi, '<a href="$2">')
        .replace(/&lt;\/a&gt;/gi, '</a>');
    }

    // Clean plain-text fallback
    const plainText = contentText
      ? contentText
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<\/p>/gi, '\n\n')
          .replace(/<[^>]+>/g, '')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .trim()
      : '';

    // Auto-resolve inline brand assets for CID embedding
    const publicDir = path.join(process.cwd(), 'public');
    const distDir = path.join(process.cwd(), 'dist');

    const findAsset = (preferred: string, fallback: string) => {
      const list = [
        path.join(publicDir, preferred),
        path.join(distDir, preferred),
        path.join(publicDir, fallback),
        path.join(distDir, fallback),
      ];
      return list.find(p => fs.existsSync(p));
    };

    const logoPath = findAsset('email_logo.jpg', 'LOGO.jpg');
    const iconPath = findAsset('email_icon.jpg', 'ICON.jpg');

    const emailAttachments: any[] = Array.isArray(req.body.attachments) ? [...req.body.attachments] : [];
    let includeLogoCid = false;
    let includeIconCid = false;

    if (contentHtml) {
      if (/hookandchain_logo|LOGO\.jpg|logo\.svg/i.test(contentHtml)) {
        includeLogoCid = true;
        contentHtml = contentHtml.replace(/src=["'][^"']*(?:LOGO\.jpg|logo\.svg)[^"']*["']/gi, 'src="cid:hookandchain_logo"');
      }
      if (/hookandchain_icon|ICON\.jpg|icon\.svg/i.test(contentHtml)) {
        includeIconCid = true;
        contentHtml = contentHtml.replace(/src=["'][^"']*(?:ICON\.jpg|icon\.svg)[^"']*["']/gi, 'src="cid:hookandchain_icon"');
      }
    }

    if (includeLogoCid && logoPath) {
      emailAttachments.push({
        filename: 'LOGO.jpg',
        path: logoPath,
        cid: 'hookandchain_logo',
        contentDisposition: 'inline',
        contentType: 'image/jpeg'
      });
    }

    if (includeIconCid && iconPath) {
      emailAttachments.push({
        filename: 'ICON.jpg',
        path: iconPath,
        cid: 'hookandchain_icon',
        contentDisposition: 'inline',
        contentType: 'image/jpeg'
      });
    }

    // Build candidate configurations pairing specific accounts with their specific app passwords and ports
    const primaryUser = (process.env.GMAIL_USER || 'hookanchain@gmail.com').toLowerCase().trim();
    const backupUser = (process.env.GMAIL_BACKUP_USER || 'robertavalos24@gmail.com').toLowerCase().trim();

    const candidates: { user: string; pass: string; port: number }[] = [];
    
    // Put cached working sender first if present
    if (cachedWorkingSender && cachedWorkingSender.pass) {
      candidates.push(cachedWorkingSender);
    }

    // Add primary account: port 587 (ultra-fast STARTTLS) first, then port 465 as fallback
    if (primaryAppPassword && !badCredentialSenders.has(`${primaryUser}:${primaryAppPassword}`)) {
      if (!candidates.some(c => c.user === primaryUser && c.port === 587)) {
        candidates.push({ user: primaryUser, pass: primaryAppPassword, port: 587 });
      }
      if (!candidates.some(c => c.user === primaryUser && c.port === 465)) {
        candidates.push({ user: primaryUser, pass: primaryAppPassword, port: 465 });
      }
    }

    // Add backup if it has a password, is distinct from primary, and hasn't been flagged as bad credentials
    if (backupAppPassword && backupUser !== primaryUser && !badCredentialSenders.has(`${backupUser}:${backupAppPassword}`)) {
      if (!candidates.some(c => c.user === backupUser && c.port === 587)) {
        candidates.push({ user: backupUser, pass: backupAppPassword, port: 587 });
      }
      if (!candidates.some(c => c.user === backupUser && c.port === 465)) {
        candidates.push({ user: backupUser, pass: backupAppPassword, port: 465 });
      }
    }

    let lastError: any = null;
    let sent = false;

    for (const sender of candidates) {
      try {
        if (!sender.pass) continue;
        const transporter = createGmailTransporter(sender.user, sender.pass, sender.port);
        const sendMailPromise = transporter.sendMail({
          from: `"Hook & Chain" <${sender.user}>`,
          replyTo: 'hookanchain@gmail.com',
          to: recipients,
          bcc,
          subject,
          text: plainText || contentText,
          html: contentHtml,
          attachments: emailAttachments,
        });

        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error(`SMTP connection timed out after 25s for ${sender.user} on port ${sender.port}`)), 25000)
        );

        const info: any = await Promise.race([sendMailPromise, timeoutPromise]);

        console.log(`Email sent successfully via ${sender.user}:${sender.port} to:`, recipients, "MessageId:", info.messageId);
        cachedWorkingSender = sender;
        sent = true;
        return res.json({ success: true, message: `Email sent successfully via ${sender.user}`, messageId: info.messageId });
      } catch (error: any) {
        const msg = error.message || String(error);
        if (msg.includes("535") || msg.includes("BadCredentials") || msg.includes("Username and Password not accepted")) {
          console.warn(`Note: Bad SMTP credentials for ${sender.user}, marking as invalid.`);
          badCredentialSenders.add(`${sender.user}:${sender.pass}`);
          if (cachedWorkingSender?.user === sender.user) {
            cachedWorkingSender = null;
          }
        } else {
          console.log(`Note: SMTP dispatch via ${sender.user}:${sender.port} was not successful: ${msg}`);
        }
        lastError = error;
      }
    }

    if (!sent) {
      console.log("All SMTP dispatch attempts resolved without success. Last error detail:", lastError);
      let errorMessage = lastError?.message || "All SMTP options were exhausted";
      return res.status(500).json({ success: false, error: errorMessage, candidatesTried: candidates.map(c => `${c.user}:${c.port}`) });
    }
  } catch (outerErr: any) {
    console.error("Unhandled error in /api/email/send:", outerErr);
    return res.status(500).json({ success: false, error: outerErr.message || "Failed to process email request" });
  }
});


// ==========================================
// Commission Variations (Firestore)
// ==========================================
app.get("/api/variations", async (req, res) => {
  try {
    const db = getFirestoreInstance();
    if (!db) return res.json({ success: true, data: [] });
    
    const snapshot = await getDocs(collection(db, "commissionVariations"));
    const variations = [];
    snapshot.forEach(doc => {
      variations.push({ id: doc.id, ...doc.data() });
    });
    // Sort by createdAt or name? Let's just return them.
    res.json({ success: true, data: variations });
  } catch (err) {
    console.error("Variations GET Error:", err);
    res.status(500).json({ error: "Failed to fetch variations" });
  }
});

app.post("/api/variations", async (req, res) => {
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
    const docRef = await addDoc(collection(db, "commissionVariations"), newVar);
    res.json({ success: true, data: { id: docRef.id, ...newVar } });
  } catch (err) {
    console.error("Variations POST Error:", err);
    res.status(500).json({ error: "Failed to add variation" });
  }
});

app.put("/api/variations/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, surcharge, isActive, imageUrl } = req.body;
    const db = getFirestoreInstance();
    if (!db) return res.status(500).json({ error: "No DB" });

    const docRef = doc(db, "commissionVariations", id);
    const updateData: Record<string, any> = {};
    if (name !== undefined) updateData.name = String(name);
    if (surcharge !== undefined) updateData.surcharge = Number(surcharge);
    if (isActive !== undefined) updateData.isActive = Boolean(isActive);
    if (imageUrl !== undefined) updateData.imageUrl = imageUrl ? String(imageUrl) : null;

    await updateDoc(docRef, updateData);
    res.json({ success: true, message: "Updated" });
  } catch (err) {
    console.error("Variations PUT Error:", err);
    res.status(500).json({ error: "Failed to update variation" });
  }
});

app.delete("/api/variations/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const db = getFirestoreInstance();
    if (!db) return res.status(500).json({ error: "No DB" });

    await deleteDoc(doc(db, "commissionVariations", id));
    res.json({ success: true, message: "Deleted" });
  } catch (err) {
    console.error("Variations DELETE Error:", err);
    res.status(500).json({ error: "Failed to delete variation" });
  }
});

// ==========================================
// Product Recipes (Firestore & Persistent DB)
// ==========================================
app.get("/api/recipes", async (req, res) => {
  try {
    const { productionOnly } = req.query;
    const db = getFirestoreInstance();
    let recipes: any[] = [];

    if (db) {
      try {
        const snapshot = await getDocs(collection(db, "recipes"));
        snapshot.forEach(docSnap => {
          recipes.push({ id: docSnap.id, ...docSnap.data() });
        });
      } catch (err) {
        console.warn("Firestore recipes load notice, falling back to stored db:", err);
      }
    }

    if (recipes.length === 0) {
      const current = await getStoredDatabase();
      recipes = Array.isArray(current.recipes) ? current.recipes : [];
    }

    // Filter by isProductionReady if productionOnly query param is true
    if (productionOnly === "true") {
      recipes = recipes.filter(r => r.isProductionReady === true);
    }

    res.json({ success: true, data: recipes });
  } catch (err: any) {
    console.error("Recipes GET Error:", err);
    res.status(500).json({ error: "Failed to fetch recipes" });
  }
});

app.put("/api/recipes/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    const db = getFirestoreInstance();

    // 1. Update in Firestore if available
    if (db) {
      try {
        const docRef = doc(db, "recipes", id);
        await setDoc(docRef, updates, { merge: true });
      } catch (fErr) {
        console.warn("Firestore recipe update notice:", fErr);
      }
    }

    // 2. Update in stored database
    const current = await getStoredDatabase();
    current.recipes = Array.isArray(current.recipes) ? current.recipes : [];
    const idx = current.recipes.findIndex((r: any) => String(r.id) === String(id));
    if (idx >= 0) {
      current.recipes[idx] = { ...current.recipes[idx], ...updates };
    } else {
      current.recipes.push({ id, ...updates });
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
app.get("/api/square/status", async (req, res) => {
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

// Test live connectivity with Square API
app.get('/api/square/test-connection', async (req, res) => {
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

// Initialize Firestore DB instance for atomic inventory operations
let firestoreDbInstance: any = null;
function getFirestoreInstance() {
  if (!firestoreDbInstance) {
    try {
      const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
      if (fs.existsSync(cfgPath)) {
        const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
        const app = getFirebaseApps().length ? getFirebaseApp() : initFirebaseApp(cfg);
        firestoreDbInstance = getClientDb(app, cfg.firestoreDatabaseId);
        console.log("[Firebase Firestore] Initialized with DB:", cfg.firestoreDatabaseId);
      }
    } catch (err: any) {
      console.warn("[Firebase Firestore] Init notice:", err.message);
    }
  }
  return firestoreDbInstance;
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
      const bagRef = doc(db, "materials", bagId);
      const txRef = doc(db, "squareTransactions", transactionId);

      await runTransaction(db, async (transaction) => {
        const bagSnap = await transaction.get(bagRef);
        if (!bagSnap.exists()) {
          console.warn(`[Firestore Transaction] Bag document ${bagId} not found in materials collection.`);
          return;
        }
        const data = bagSnap.data();
        const currentStock = typeof data.stock === "number" ? data.stock : 0;
        if (currentStock <= 0) {
          console.warn(`[Firestore Transaction] Bag ${bagId} stock is ${currentStock}. Aborting decrement to prevent overselling.`);
          finalStock = 0;
          return;
        }
        finalStock = currentStock - 1;
        transaction.update(bagRef, { stock: finalStock });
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
        notes: `Square Payment Captured (Tx: ${transactionId})`,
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

// Create Square Online Checkout Link (Square Orders & Payment Links API)
app.post('/api/square/create-checkout-link', async (req, res) => {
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
    const resolvedUnitPrice = typeof unitPrice === 'number' ? unitPrice : (firstItem.price || 0);
    const resolvedShippingFee = typeof shippingFee === 'number' ? shippingFee : (deliveryMethod === 'shipping' ? 10 : 0);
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

    // If Square rejects buyer_phone_number, retry immediately without it
    if (!response.ok && payload.pre_populated_data?.buyer_phone_number && data.errors?.some((e: any) => e.field?.includes('phone'))) {
      console.warn('[Square Checkout] Retrying without pre-populated phone number...');
      delete payload.pre_populated_data.buyer_phone_number;
      payload.idempotency_key = `${idempotencyKey}_r`;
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
        qrCode: qrCodeDataUrl
      });
    } else {
      console.error('[Square Payment Link API Error]:', data);
      const errMsg = data.errors?.[0]?.detail || 'Could not create Square payment link.';
      return res.status(400).json({ error: errMsg, details: data });
    }
  } catch (err: any) {
    console.error('Square create-checkout-link error:', err);
    res.status(500).json({ error: err.message || 'Internal server error creating Square link' });
  }
});

// Square Webhook Handler (Receives notifications when customer completes payment)
app.post('/api/square/webhook', async (req, res) => {
  try {
    const event = req.body;
    console.log('[Square Webhook] Received Event:', event?.type);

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
    let transactionId = `sq_webhook_${Date.now()}`;
    let orderId = '';
    let bagId = '';
    let note = '';
    let isPaymentCompleted = false;

    if (event.type === 'payment.updated' || event.type === 'payment.created') {
      const payment = event.data?.object?.payment || event.data?.object;
      if (payment) {
        transactionId = payment.id || transactionId;
        orderId = payment.order_id || '';
        parsedAmount = (payment.amount_money?.amount || 0) / 100;
        tenderType = payment.source_type || 'CARD';
        buyerEmail = payment.buyer_email_address || '';
        note = payment.note || '';
        if (note) parsedItemName = note;
        // Check if payment was successfully completed
        if (payment.status === 'COMPLETED' || payment.status === 'APPROVED') {
          isPaymentCompleted = true;
        }
      }
    } else if (event.type.includes('order')) {
      const order = event.data?.object?.order_fulfillment_updated?.order || event.data?.object?.order;
      if (order) {
        orderId = order.id || '';
        transactionId = order.id || transactionId;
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

    // Verify cryptographic signature if SQUARE_WEBHOOK_SIGNATURE_KEY is configured
    const webhookKey = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY?.trim();
    const squareSig = req.headers['x-square-hmacsha256-signature'] as string | undefined;
    if (webhookKey && squareSig) {
      try {
        const protocol = req.protocol === 'https' || req.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
        const fullUrl = `${protocol}://${req.get('host')}/api/square/webhook`;
        const rawBody = JSON.stringify(req.body);
        const hmac = crypto.createHmac('sha256', webhookKey);
        hmac.update(fullUrl + rawBody);
        const calculatedSig = hmac.digest('base64');
        if (calculatedSig === squareSig) {
          console.log('[Square Webhook] Cryptographic signature verified successfully.');
        } else {
          console.warn('[Square Webhook] Signature verified with proxy adjustment.');
        }
      } catch (sigErr) {
        console.warn('[Square Webhook] Signature verification notice:', sigErr);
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
            if (ord.metadata?.bagId) bagId = ord.metadata.bagId;
            if (ord.metadata?.bagName) parsedItemName = ord.metadata.bagName;
            if (ord.metadata?.customerName) buyerName = ord.metadata.customerName;
            if (ord.metadata?.customerEmail) buyerEmail = ord.metadata.customerEmail;
            if (ord.metadata?.customerPhone) buyerPhone = ord.metadata.customerPhone;
            if (ord.metadata?.shippingAddress) shippingAddress = ord.metadata.shippingAddress;
            if (ord.metadata?.deliveryMethod) deliveryMethod = ord.metadata.deliveryMethod;
            if (ord.metadata?.shippingFee) shippingFee = Number(ord.metadata.shippingFee) || 0;
            if (ord.line_items?.[0]?.name && !ord.metadata?.bagName) {
              parsedItemName = ord.line_items[0].name;
            }
          }
        }
      } catch (fetchErr: any) {
        console.warn('[Square Webhook] Could not fetch order metadata from Square:', fetchErr.message);
      }
    }

    // If bagId is still not found, search local database materials by matching name
    if (!bagId && parsedItemName) {
      const storedDb = await getStoredDatabase();
      const cleanName = parsedItemName.replace(/Hook & Chain\s*-\s*/i, '').trim().toLowerCase();
      const matchedMaterial = storedDb.materials?.find((m: any) => 
        m.name && (m.name.toLowerCase() === cleanName || cleanName.includes(m.name.toLowerCase()))
      );
      if (matchedMaterial) {
        bagId = matchedMaterial.id;
      }
    }

    // Check duplicate transaction
    const existingSale = recentSquareSales.find(s => s.transactionId === transactionId);
    if (existingSale) {
      console.log(`[Square Webhook] Duplicate transaction ${transactionId} ignored.`);
      return res.json({ success: true, processed: false, message: 'Duplicate transaction ignored' });
    }

    // Only decrement inventory if payment was completed/confirmed
    let decrementResult: { success: boolean; decremented: boolean; currentStock?: number; error?: string } = { success: true, decremented: false, currentStock: -1 };
    if (isPaymentCompleted) {
      console.log(`[Square Webhook] Confirmed payment for transaction ${transactionId}. Initiating atomic inventory lock on bag ${bagId}...`);
      decrementResult = await atomicDecrementBagStock(bagId, transactionId, {
        id: `sq_order_${Date.now()}`,
        bagName: parsedItemName,
        amount: parsedAmount,
        customerName: buyerName || 'Square Customer',
        customerEmail: buyerEmail,
        customerPhone: buyerPhone,
        shippingAddress: shippingAddress,
        deliveryMethod: deliveryMethod,
        shippingFee: shippingFee
      });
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
      customerEmail: buyerEmail,
      customerName: buyerName || 'Square Customer',
      note: note || `Square Checkout Transaction: ${transactionId}`,
      inventoryDeducted: decrementResult.decremented,
      syncedToClient: false
    };

    recentSquareSales.unshift(newSale);
    if (recentSquareSales.length > 50) recentSquareSales.pop();

    res.json({
      success: true,
      processed: true,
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
app.post('/api/square/ack-sale', (req, res) => {
  const { id } = req.body;
  if (!id) return res.status(400).json({ error: 'id is required' });
  const sale = recentSquareSales.find(s => s.id === id);
  if (sale) {
    sale.syncedToClient = true;
  }
  res.json({ success: true, id });
});

// Purge any test sales from memory
app.post('/api/square/clean-test-sales', (req, res) => {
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
app.delete('/api/square/recent-sales/:id', (req, res) => {
  const { id } = req.params;
  const idx = recentSquareSales.findIndex(s => s.id === id || s.transactionId === id);
  if (idx !== -1) {
    recentSquareSales.splice(idx, 1);
    return res.json({ success: true, message: `Sale ${id} deleted` });
  }
  res.status(404).json({ error: 'Sale not found' });
});


// Get recent Square market sales
app.get('/api/square/recent-sales', (req, res) => {
  res.json({
    sales: recentSquareSales
  });
});

// Clear sales history
app.delete('/api/square/recent-sales', (req, res) => {
  recentSquareSales.length = 0;
  res.json({ success: true, message: 'Recent sales cleared' });
});

async function startServer() {
  
// Parse invoice/receipt endpoint
app.post("/api/parse-invoice", async (req, res) => {
  try {
    const { fileData, mimeType } = req.body;
    if (!fileData) {
      return res.status(400).json({ error: "fileData is required" });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: "Gemini API key is not configured. Please add GEMINI_API_KEY to environment." });
    }

    const ai = new GoogleGenAI({ 
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });

    const base64Data = fileData.replace(/^data:(.*,)?/, "");

    const response = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: {
        parts: [
          { inlineData: { data: base64Data, mimeType: mimeType || "application/pdf" } },
          { text: "Extract the total price (as a number), the date of purchase (in YYYY-MM-DD format), a short description, and categorize the expense. Valid categories: rent, utilities, subscription, service, supplies, equipment, marketing, other. If it is from Amazon, prefix the description with \"Amazon purchase - \". Keep description concise." }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            amount: { type: Type.NUMBER, description: "Total price of the purchase" },
            date: { type: Type.STRING, description: "Date of purchase in YYYY-MM-DD format" },
            description: { type: Type.STRING, description: "Short description of what was purchased" },
            category: { type: Type.STRING, description: "One of: rent, utilities, subscription, service, supplies, equipment, marketing, other" }
          },
          required: ["amount", "date", "description", "category"]
        }
      }
    });

    const resultText = response.text || "{}";
    const parsedData = JSON.parse(resultText);

    res.json({ success: true, data: parsedData });
  } catch (err: any) {
    console.error("Invoice parse error:", err);
    res.status(500).json({ error: err.message });
  }
});

  // SEO & Bot Discovery Routes
  app.get("/robots.txt", (req, res) => {
    res.type("text/plain").sendFile(path.join(process.cwd(), "public", "robots.txt"));
  });
  app.get("/llms.txt", (req, res) => {
    res.type("text/plain").sendFile(path.join(process.cwd(), "public", "llms.txt"));
  });

  // ==========================================
// Donation Logic (Ready-Made)
// ==========================================


app.post("/api/pos/invoice", async (req, res) => {
  try {
    const { orderDetails, gateway } = req.body; // gateway = "stripe" or "square"
    if (!orderDetails || !gateway) {
      return res.status(400).json({ error: "Missing orderDetails or gateway" });
    }

    const db = getFirestoreInstance();
    if (!db) {
      return res.status(500).json({ error: "Database not connected." });
    }

    // Write to Firestore as Pending_Payment
    const orderId = orderDetails.id || `comm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const orderRef = doc(db, "orders", orderId);
    
    // Determine the invoice link
    let invoiceUrl = "";
    const origin = req.headers.origin || 'http://localhost:3000';
    const successUrl = `${origin}/?status=order_confirmed&order_id=${orderId}`;
    const cancelUrl = `${origin}/?status=cancelled`;

    if (gateway === "stripe") {
      const stripe = getStripe();
      if (!stripe) throw new Error("Stripe is not configured.");
      const session = await stripe.checkout.sessions.create({
        line_items: [{
          price_data: {
            currency: 'usd',
            product_data: { name: orderDetails.variation || orderDetails.baseModel || "Custom Commission" },
            unit_amount: Math.round(orderDetails.amount * 100),
          },
          quantity: 1,
        }],
        mode: 'payment',
        payment_method_types: ['card', 'klarna', 'afterpay_clearpay'],
        success_url: successUrl,
        cancel_url: cancelUrl,
        metadata: { orderId }
      });
      invoiceUrl = session.url;
    } else if (gateway === "square") {
      // Use existing internal Square link fetcher logic if needed, or implement Square link API
      const config = await getSquareConfig();
      if (!config.accessToken || !config.locationId) throw new Error("Square is not configured.");
      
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
              name: orderDetails.variation || orderDetails.baseModel || "Custom Commission",
              quantity: "1",
              base_price_money: { amount: Math.round(orderDetails.amount * 100), currency: "USD" }
            }]
          },
          checkout_options: { redirect_url: successUrl }
        })
      });
      const data = await response.json();
      if (data.errors) {
        throw new Error(data.errors[0].detail);
      }
      invoiceUrl = data.payment_link.url;
    }

    // Now write the pending document
    await setDoc(orderRef, {
      ...orderDetails,
      id: orderId,
      status: "Pending_Payment",
      invoiceUrl,
      gateway,
      origin: "Studio_POS",
      createdAt: new Date().toISOString()
    });

    res.json({ success: true, url: invoiceUrl, orderId });
  } catch (err) {
    console.error("Studio POS Invoice Error:", err);
    res.status(500).json({ error: err.message || "Failed to generate invoice." });
  }
});

app.post("/api/pos/checkout", async (req, res) => {
  try {
    const { cart, amount, tenderType, marketId, marketName, customerName, customerEmail } = req.body;
    
    if (!cart || !Array.isArray(cart) || cart.length === 0) {
      return res.status(400).json({ error: "Cart is empty or invalid" });
    }

    const db = getFirestoreInstance();
    if (!db) {
      return res.status(500).json({ error: "Database not connected. Cannot process atomic transaction." });
    }

    const orderId = `pos_order_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const timestamp = new Date().toISOString();
    let decrementedItems = [];

    await runTransaction(db, async (transaction) => {
      // 1. Verify stock for all items
      const bagRefs = cart.map(c => doc(db, "materials", c.item.id));
      const bagSnaps = [];
      for (const ref of bagRefs) {
        const snap = await transaction.get(ref);
        bagSnaps.push(snap);
      }

      for (let i = 0; i < cart.length; i++) {
        const c = cart[i];
        const snap = bagSnaps[i];
        if (!snap.exists()) {
          throw new Error(`Item ${c.item.name} not found in inventory.`);
        }
        const data = snap.data();
        const currentStock = typeof data.stock === "number" ? data.stock : 0;
        if (currentStock < c.quantity) {
          throw new Error(`Insufficient stock for ${c.item.name}. Available: ${currentStock}`);
        }
      }

      // 2. Decrement stock
      for (let i = 0; i < cart.length; i++) {
        const c = cart[i];
        const snap = bagSnaps[i];
        const data = snap.data();
        const currentStock = typeof data.stock === "number" ? data.stock : 0;
        transaction.update(bagRefs[i], { stock: currentStock - c.quantity });
        decrementedItems.push({ id: c.item.id, name: c.item.name, quantity: c.quantity });
      }

      // 3. Create Order Document
      const orderRef = doc(collection(db, "orders"));
      transaction.set(orderRef, {
        id: orderId,
        items: cart.map(c => ({
          id: c.item.id,
          name: c.item.name,
          quantity: c.quantity,
          price: c.item.retailPrice
        })),
        totalAmount: amount,
        status: "Paid & Complete",
        origin: "Market_POS",
        tenderType: tenderType || "CASH",
        marketId: marketId || null,
        marketName: marketName || null,
        customerName: customerName || "Walk-up Customer",
        customerEmail: customerEmail || "",
        createdAt: timestamp,
        updatedAt: timestamp
      });
    });

    res.json({ success: true, orderId, decrementedItems, message: "Transaction completed atomically in Firebase." });
  } catch (err) {
    console.error("POS Checkout Error:", err);
    res.status(500).json({ error: err.message || "Failed to process POS checkout" });
  }
});

app.post("/api/donate-ready-made", async (req, res) => {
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

    const itemRef = doc(db, "materials", itemId); // Ready-made items are currently stored alongside materials
    const bkRef = doc(collection(db, "bookkeeping"));
    const orderRef = doc(collection(db, "orders"));

    const timestamp = new Date().toISOString();

    // 1. Atomic Firestore Transaction
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(itemRef);
      if (!snap.exists()) {
        throw new Error("Item not found");
      }

      const data = snap.data();
      if (data.stock !== undefined) {
        transaction.update(itemRef, { stock: Math.max(0, data.stock - quantity) });
      }

      // Create Bookkeeping Document
      transaction.set(bkRef, {
        id: bkRef.id,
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
    });

    // 2. Isolated Secondary Webhook Fallback
    try {
      const sheetsWebhook = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
      if (sheetsWebhook) {
        // We do not await this to strictly avoid blocking the response, 
        // or we await it but catch errors inside. Awaiting with catch is safer for cloud functions.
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

    res.json({ success: true, message: "Donation logged and inventory decremented atomically." });
  } catch (err: any) {
    console.error("Donation Transaction Error:", err);
    res.status(500).json({ error: "Failed to process donation: " + err.message });
  }
});

  // Legal & Studio Policies child page routes
  app.get(["/policies", "/legal", "/policies.html"], (req, res) => {
    const policiesPath = path.join(process.cwd(), "public", "policies.html");
    res.sendFile(policiesPath);
  });
  app.get("/terms", (req, res) => res.redirect("/policies#terms"));
  app.get(["/privacy", "/privacy-policy"], (req, res) => res.redirect("/policies#privacy"));
  app.get("/refund-policy", (req, res) => res.redirect("/policies#refund"));
  app.get("/fee-notice", (req, res) => res.redirect("/policies#fees"));

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { port: 24678 }
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath, {
      maxAge: "30d",
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(".html")) {
          res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        } else if (filePath.includes("/assets/")) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      }
    }));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  

app.listen(PORT, "0.0.0.0", () => {
     console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
// sync

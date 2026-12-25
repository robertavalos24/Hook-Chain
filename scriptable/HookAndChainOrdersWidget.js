// Hook & Chain — Home Screen orders widget for Scriptable.
// Small (2x2) and Medium (4x2). Paste this into a new Scriptable script,
// or use Copy Scriptable Code in the studio so the shop details are already filled in.

const PROJECT_ID = "YOUR_PROJECT_ID";
const DATABASE_ID = "YOUR_DATABASE_ID";
const API_KEY = "YOUR_API_KEY";
const FEED_TOKEN = "YOUR_FEED_TOKEN";
const STUDIO_URL = "https://hookandchain.co/admin";

const CREAM = new Color("#F5F0E8");
const INK = new Color("#1C1814");
const GOLD = new Color("#7A5D33");
const MUTED = new Color("#6B5D4F");
const HOLD = new Color("#92400E");
const RULE = new Color("#DDD3C4");

const CACHE_NAME = "hook-chain-orders-widget.json";

function cacheFile() {
  const fm = FileManager.local();
  return fm.joinPath(fm.documentsDirectory(), CACHE_NAME);
}

function readCache() {
  try {
    const fm = FileManager.local();
    const path = cacheFile();
    if (!fm.fileExists(path)) return null;
    return JSON.parse(fm.readString(path));
  } catch (_) {
    return null;
  }
}

function writeCache(feed) {
  try {
    const fm = FileManager.local();
    fm.writeString(cacheFile(), JSON.stringify(feed));
  } catch (_) {}
}

function firestoreValue(node) {
  if (node == null) return null;
  if (node.stringValue !== undefined) return node.stringValue;
  if (node.integerValue !== undefined) return Number(node.integerValue);
  if (node.doubleValue !== undefined) return Number(node.doubleValue);
  if (node.booleanValue !== undefined) return Boolean(node.booleanValue);
  if (node.timestampValue !== undefined) return node.timestampValue;
  if (node.nullValue !== undefined) return null;
  if (node.arrayValue) return (node.arrayValue.values || []).map(firestoreValue);
  if (node.mapValue) {
    const out = {};
    const fields = node.mapValue.fields || {};
    Object.keys(fields).forEach((key) => {
      out[key] = firestoreValue(fields[key]);
    });
    return out;
  }
  return null;
}

function parseFeed(document) {
  const fields = document && document.fields ? document.fields : {};
  const list = (name) => {
    const value = firestoreValue(fields[name]);
    return Array.isArray(value) ? value : [];
  };
  return {
    updatedAt: firestoreValue(fields.updatedAt) || "",
    inProgressCount: Number(firestoreValue(fields.inProgressCount) || 0),
    onHoldCount: Number(firestoreValue(fields.onHoldCount) || 0),
    inProgress: list("inProgress"),
    onHold: list("onHold"),
    fromCache: false
  };
}

async function loadFeed() {
  const configured = PROJECT_ID && DATABASE_ID && API_KEY && FEED_TOKEN
    && PROJECT_ID.indexOf("YOUR_") !== 0
    && FEED_TOKEN.indexOf("YOUR_") !== 0;
  if (configured) {
    const url = "https://firestore.googleapis.com/v1/projects/"
      + encodeURIComponent(PROJECT_ID)
      + "/databases/" + encodeURIComponent(DATABASE_ID)
      + "/documents/widgetFeeds/" + encodeURIComponent(FEED_TOKEN)
      + "?key=" + encodeURIComponent(API_KEY);
    try {
      const req = new Request(url);
      req.timeoutInterval = 12;
      const json = await req.loadJSON();
      if (json && json.fields) {
        const feed = parseFeed(json);
        writeCache(feed);
        return feed;
      }
    } catch (_) {}
  }
  const cached = readCache();
  if (cached) {
    cached.fromCache = true;
    return cached;
  }
  return {
    updatedAt: "",
    inProgressCount: 0,
    onHoldCount: 0,
    inProgress: [],
    onHold: [],
    fromCache: false,
    missing: true
  };
}

function updatedLabel(feed) {
  if (feed.missing) return "Open the studio to set this widget up";
  if (!feed.updatedAt) return feed.fromCache ? "Showing the last orders saved on this phone" : "No update yet";
  const date = new Date(feed.updatedAt);
  if (!Number.isFinite(date.getTime())) return feed.fromCache ? "Last saved orders" : "Updated";
  const time = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return (feed.fromCache ? "Last saved " : "Updated ") + time;
}

function orderLine(card, hold) {
  const who = card.customerFirstName ? " · " + card.customerFirstName : "";
  const title = (card.bagName || "Custom bag") + who;
  let detail = card.statusLabel || "";
  if (hold && card.holdNote) detail = card.holdNote;
  else if (!hold && card.dueLabel) detail = (detail ? detail + " · " : "") + "Due " + card.dueLabel;
  return { title: title, detail: detail };
}

function addCountRow(stack, label, count, color) {
  const row = stack.addStack();
  row.centerAlignContent();
  const name = row.addText(label);
  name.font = Font.mediumSystemFont(11);
  name.textColor = MUTED;
  row.addSpacer();
  const n = row.addText(String(count));
  n.font = Font.boldSystemFont(22);
  n.textColor = color;
}

function addOrder(stack, card, hold) {
  const line = orderLine(card, hold);
  const title = stack.addText(line.title);
  title.font = Font.mediumSystemFont(11);
  title.textColor = INK;
  title.lineLimit = 1;
  if (line.detail) {
    const detail = stack.addText(line.detail);
    detail.font = Font.regularSystemFont(10);
    detail.textColor = MUTED;
    detail.lineLimit = 1;
  }
}

function emptyCopy(count, hold) {
  if (count > 0) return "";
  return hold ? "None on hold" : "None being made";
}

function buildSmall(feed) {
  const w = new ListWidget();
  w.backgroundColor = CREAM;
  w.setPadding(12, 12, 12, 12);
  w.url = STUDIO_URL;

  const brand = w.addText("HOOK & CHAIN");
  brand.font = Font.semiboldSystemFont(9);
  brand.textColor = GOLD;
  w.addSpacer(6);

  addCountRow(w, "Being Made", feed.inProgressCount, INK);
  w.addSpacer(2);
  addCountRow(w, "On Hold", feed.onHoldCount, HOLD);
  w.addSpacer(8);

  const preview = []
    .concat((feed.inProgress || []).slice(0, 2).map((card) => ({ card: card, hold: false })))
    .concat((feed.onHold || []).slice(0, Math.max(0, 2 - Math.min(2, (feed.inProgress || []).length))).map((card) => ({ card: card, hold: true })))
    .slice(0, 2);

  if (preview.length === 0) {
    const empty = w.addText(feed.inProgressCount + feed.onHoldCount === 0 ? "No open bag orders" : "Open the studio for the list");
    empty.font = Font.regularSystemFont(11);
    empty.textColor = MUTED;
  } else {
    preview.slice(0, 2).forEach((item, index) => {
      if (index) w.addSpacer(3);
      const line = orderLine(item.card, item.hold);
      const title = w.addText(line.title);
      title.font = Font.mediumSystemFont(11);
      title.textColor = INK;
      title.lineLimit = 1;
    });
  }
  w.addSpacer();
  return w;
}

function addSection(column, title, count, orders, hold, limit) {
  const head = column.addStack();
  head.centerAlignContent();
  const label = head.addText(title.toUpperCase());
  label.font = Font.semiboldSystemFont(10);
  label.textColor = GOLD;
  head.addSpacer();
  const n = head.addText(String(count));
  n.font = Font.boldSystemFont(16);
  n.textColor = hold ? HOLD : INK;
  column.addSpacer(6);

  const shown = (orders || []).slice(0, limit);
  if (shown.length === 0) {
    const empty = column.addText(emptyCopy(count, hold));
    empty.font = Font.regularSystemFont(11);
    empty.textColor = MUTED;
  } else {
    shown.forEach((card, index) => {
      if (index) column.addSpacer(5);
      addOrder(column, card, hold);
    });
  }
}

function buildMedium(feed) {
  const w = new ListWidget();
  w.backgroundColor = CREAM;
  w.setPadding(12, 14, 10, 14);
  w.url = STUDIO_URL;

  const brand = w.addText("HOOK & CHAIN  ·  ORDERS");
  brand.font = Font.semiboldSystemFont(9);
  brand.textColor = GOLD;
  w.addSpacer(8);

  const cols = w.addStack();
  cols.layoutHorizontally();
  cols.topAlignContent();

  const left = cols.addStack();
  left.layoutVertically();
  addSection(left, "Being Made", feed.inProgressCount, feed.inProgress, false, 4);

  cols.addSpacer(12);
  const rule = cols.addStack();
  rule.size = new Size(1, 92);
  rule.backgroundColor = RULE;
  cols.addSpacer(12);

  const right = cols.addStack();
  right.layoutVertically();
  addSection(right, "On Hold", feed.onHoldCount, feed.onHold, true, 3);

  w.addSpacer();
  const foot = w.addText(updatedLabel(feed));
  foot.font = Font.regularSystemFont(9);
  foot.textColor = MUTED;
  return w;
}

const feed = await loadFeed();
const family = config.widgetFamily || "medium";
const widget = family === "small" ? buildSmall(feed) : buildMedium(feed);

if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  if (family === "small") await widget.presentSmall();
  else await widget.presentMedium();
}
Script.complete();

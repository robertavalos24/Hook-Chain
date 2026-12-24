/**
 * Loaded before the built server by studioServer.ts: the server's database becomes one in memory. The
 * check fills it, breaks it and looks into it with messages: { seed }, { failNextSaves }, { refuseSaves } (all of
 * them, only the one with this number, or with { afterTaking } all but the first few), { refuseReads } (all of them,
 * those of one collection, or only the one with this number), { hang } (it gives no answer; "outside": the mailbox and
 * every other address don't), { put } (what somebody else saves now), { meanwhile } (the same, right after the next look
 * at a record), { refusals }, { taken }, { looks }, { saved }, { paths }, { everything }. With { later } its clock is so
 * many seconds ahead, because the server keeps some answers for a while. { whileCharging } is a message for later: it
 * comes while the next card is charged.
 * Nothing leaves the server either: an email lands in a list ({ mails }), and Square is played by
 * pretendSquare.cjs ({ squareAsked }, { squareTook }, { squareOrder }, { squareRefuses } what it is asked to do, or
 * answers everything with a number, as 503, or is "silent", { cards } for what goes wrong with a card, { payPage } when
 * a customer pays on Square's own page, { linksCancelled }). A photo at Cloudinary comes at once. Any other address is
 * out of reach; { elsewhere } says what was sent there. With { hurry } the server waits so many times faster, and with
 * { hour } it does what it does every hour.
 */
const Module = require("module");
const { memoryDb } = require("./memoryDb.ts");
const { pretendSquare } = require("./pretendSquare.cjs");

let memory = memoryDb();
let settings = {};
// The server keeps hold of the first database it is given, so that one always asks the newest memory.
const db = {
  settings: (given) => memory.db.settings((settings = given)),
  collection: (name) => memory.db.collection(name),
  getAll: (...records) => memory.db.getAll(...records),
  listCollections: () => memory.db.listCollections(),
  batch: () => memory.db.batch(),
  runTransaction: (work) => memory.db.runTransaction(work)
};

let answer = null; // while the mailbox and every other address take what they are sent without a word: what they wait for
let speak = () => {};

let mails = [];
const mailbox = {
  sendMail: async ({ to, subject, text, html }) => {
    mails.push({ to, subject, text, html });
    await answer;
  }
};

let square = pretendSquare();
let whileCharging = null;
let elsewhere = [];
globalThis.fetch = async (url, options = {}) => {
  const { hostname, pathname, searchParams } = new URL(String(url));
  const body = options.body ? JSON.parse(options.body) : undefined;
  await new Promise((soon) => setImmediate(soon)); // like the database, nobody answers in the same instant
  if (/^connect\.squareup(sandbox)?\.com$/.test(hostname)) {
    if (whileCharging && pathname === "/v2/payments") {
      const message = whileCharging;
      whileCharging = null;
      obey(message);
    }
    return square.answer(options.method || "GET", pathname, body, searchParams.get("cursor"));
  }
  if (hostname === "res.cloudinary.com") return new Response(`A picture of ${pathname}`, { headers: { "content-type": "image/webp" } });
  elsewhere.push({ url: String(url), body });
  await answer;
  throw new Error(`The checks can't reach ${hostname}`);
};

let ahead = 0;
const clock = Date.now;
Date.now = () => clock() + ahead * 1000;
// `new Date()` asks the computer itself, so it has to be told as well.
globalThis.Date = new Proxy(Date, { construct: (Real, given, made) => Reflect.construct(Real, given.length ? given : [Real.now()], made) });

// While something gives no answer, waiting for it goes faster.
let hurry = 1;
const HURRY = { everything: 50, saves: 50, outside: 10 };
const wait = globalThis.setTimeout;
globalThis.setTimeout = (what, ms, ...rest) => wait(what, ms / hurry, ...rest);

const hourly = [];
const repeat = globalThis.setInterval;
globalThis.setInterval = (what, ms, ...rest) => {
  if (ms === 3600_000) hourly.push(what);
  return repeat(what, ms, ...rest);
};

const load = Module._load;
Module._load = function (name, ...rest) {
  const real = load.call(this, name, ...rest);
  if (name === "firebase-admin/firestore") return { ...real, getFirestore: () => db };
  if (name === "nodemailer") return { ...real, createTransport: () => mailbox };
  return real;
};

// The server goes with its check, however that one ends.
process.on("disconnect", () => process.exit());

function obey({ seed, failNextSaves, refuseSaves, afterTaking, refuseReads, hang, put, meanwhile, later, squareOrder, squareRefuses, cards, ...message }) {
  // A new shop starts with an empty mailbox, and a Square that was never asked anything.
  if (seed) {
    (memory = memoryDb(seed)).db.settings(settings);
    mails = [];
    square = pretendSquare();
    elsewhere = [];
    whileCharging = null;
  }
  if (squareOrder) square.keep(squareOrder);
  if (hang !== undefined) {
    speak();
    answer = hang === "outside" ? new Promise((resolve) => (speak = resolve)) : null;
    memory.hang(answer ? "" : hang);
    hurry = HURRY[hang] || 1;
  }
  if (squareRefuses !== undefined) square.refuse(squareRefuses);
  if (cards) square.cards(cards);
  if (failNextSaves) memory.failNextSaves(failNextSaves);
  if (refuseSaves !== undefined) memory.refuseSaves(refuseSaves, afterTaking);
  if (refuseReads !== undefined) memory.refuseReads(refuseReads);
  if (put) memory.put(put);
  if (meanwhile) memory.meanwhile(meanwhile);
  if (message.whileCharging) whileCharging = message.whileCharging;
  if (later !== undefined) ahead = later;
  if (message.hurry) hurry = message.hurry;
  if (message.hour) hourly.forEach((what) => what());
}

process.on("message", ({ id, ...message }) => {
  obey(message);
  const answers = {
    saved: () => memory.saved(message.saved),
    paths: () => memory.paths(),
    everything: () => memory.everything(),
    refusals: () => memory.refusals(),
    taken: () => memory.taken(),
    looks: () => memory.looks(),
    mails: () => mails,
    squareAsked: () => square.asked,
    squareTook: () => square.taken(),
    linksCancelled: () => square.cancelled,
    payPage: () => square.payPage(message.payPage),
    elsewhere: () => elsewhere
  };
  const asked = Object.keys(answers).find((question) => message[question]);
  process.send({ id, answer: asked ? answers[asked]() : true });
});

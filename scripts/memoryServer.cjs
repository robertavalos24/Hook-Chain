/**
 * Loaded before the built server by studioServer.ts: the server's database becomes one in memory. The
 * check fills it, breaks it and looks into it with messages: { seed }, { failNextSaves }, { refuseSaves } (all of
 * them, only the one with this number, or with { afterTaking } all but the first few), { refuseReads } (all of them,
 * those of one collection, or only the one with this number), { hang } (it gives no answer), { put } (what
 * somebody else saves now), { meanwhile } (the same, right after the next look at a record), { refusals }, { taken }, { looks }, { saved },
 * { paths }, { everything }. With { later } its clock is so many seconds ahead, because the server keeps some answers
 * for a while.
 * Nothing leaves the server either: an email lands in a list ({ mails }), and Square is played by
 * pretendSquare.cjs ({ squareAsked }, { squareTook }, { squareOrder }, { squareRefuses }, { cards } for what goes wrong
 * with a card, { linksCancelled }). Any other address is out of reach; { elsewhere } says what was sent there.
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
  listCollections: () => memory.db.listCollections(),
  batch: () => memory.db.batch(),
  runTransaction: (work) => memory.db.runTransaction(work)
};

let mails = [];
const mailbox = { sendMail: async ({ to, subject, text, html }) => void mails.push({ to, subject, text, html }) };

let square = pretendSquare();
let elsewhere = [];
globalThis.fetch = async (url, options = {}) => {
  const { hostname, pathname } = new URL(String(url));
  const body = options.body ? JSON.parse(options.body) : undefined;
  if (/^connect\.squareup(sandbox)?\.com$/.test(hostname)) return square.answer(options.method || "GET", pathname, body);
  elsewhere.push({ url: String(url), body });
  throw new Error(`The checks can't reach ${hostname}`);
};

let ahead = 0;
const clock = Date.now;
Date.now = () => clock() + ahead * 1000;

// While the database gives no answer, waiting for it goes 50 times as fast.
let hurry = 1;
const wait = globalThis.setTimeout;
globalThis.setTimeout = (what, ms, ...rest) => wait(what, ms / hurry, ...rest);

const load = Module._load;
Module._load = function (name, ...rest) {
  const real = load.call(this, name, ...rest);
  if (name === "firebase-admin/firestore") return { ...real, getFirestore: () => db };
  if (name === "nodemailer") return { ...real, createTransport: () => mailbox };
  return real;
};

// The server goes with its check, however that one ends.
process.on("disconnect", () => process.exit());

process.on("message", (message) => {
  const { id, seed, failNextSaves, refuseSaves, afterTaking, refuseReads, hang, put, meanwhile, later, squareOrder, squareRefuses, cards } = message;
  // A new shop starts with an empty mailbox, and a Square that was never asked anything.
  if (seed) {
    (memory = memoryDb(seed)).db.settings(settings);
    mails = [];
    square = pretendSquare();
    elsewhere = [];
  }
  if (squareOrder) square.keep(squareOrder);
  if (hang !== undefined) (memory.hang(hang), (hurry = hang ? 50 : 1));
  if (squareRefuses !== undefined) square.refuse(squareRefuses);
  if (cards) square.cards(cards);
  if (failNextSaves) memory.failNextSaves(failNextSaves);
  if (refuseSaves !== undefined) memory.refuseSaves(refuseSaves, afterTaking);
  if (refuseReads !== undefined) memory.refuseReads(refuseReads);
  if (put) memory.put(put);
  if (meanwhile) memory.meanwhile(meanwhile);
  if (later !== undefined) ahead = later;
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
    elsewhere: () => elsewhere
  };
  const asked = Object.keys(answers).find((question) => message[question]);
  process.send({ id, answer: asked ? answers[asked]() : true });
});

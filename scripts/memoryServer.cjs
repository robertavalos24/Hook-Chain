/**
 * Loaded before the built server by studioServer.ts: the server's database becomes one in memory. The
 * check fills it, breaks it and looks into it with messages: { seed }, { failNextSaves }, { refuseSaves },
 * { refusals }, { saved }, { paths }.
 * Nothing leaves the server either: an email lands in a list ({ mails }), and Square is played by
 * pretendSquare.cjs ({ squareAsked }, { squareOrder }, { squareRefuses }, { linksCancelled }). Any other address is out of reach.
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
  batch: () => memory.db.batch(),
  runTransaction: (work) => memory.db.runTransaction(work)
};

let mails = [];
const mailbox = { sendMail: async ({ to, subject, text, html }) => void mails.push({ to, subject, text, html }) };

let square = pretendSquare();
globalThis.fetch = async (url, options = {}) => {
  const { hostname, pathname } = new URL(String(url));
  if (!/^connect\.squareup(sandbox)?\.com$/.test(hostname)) throw new Error(`The checks can't reach ${hostname}`);
  return square.answer(options.method || "GET", pathname, options.body ? JSON.parse(options.body) : undefined);
};

const load = Module._load;
Module._load = function (name, ...rest) {
  const real = load.call(this, name, ...rest);
  if (name === "firebase-admin/firestore") return { ...real, getFirestore: () => db };
  if (name === "nodemailer") return { ...real, createTransport: () => mailbox };
  return real;
};

process.on("message", ({ id, seed, failNextSaves, refuseSaves, refusals, saved, paths, mails: sent, squareAsked, squareOrder, squareRefuses, linksCancelled }) => {
  // A new shop starts with an empty mailbox, and a Square that was never asked anything.
  if (seed) {
    (memory = memoryDb(seed)).db.settings(settings);
    mails = [];
    square = pretendSquare();
  }
  if (squareOrder) square.keep(squareOrder);
  if (squareRefuses !== undefined) square.refuse(squareRefuses);
  if (failNextSaves) memory.failNextSaves(failNextSaves);
  if (refuseSaves !== undefined) memory.refuseSaves(refuseSaves);
  process.send({
    id,
    answer: saved ? memory.saved(saved) : paths ? memory.paths() : refusals ? memory.refusals() : sent ? mails : squareAsked ? square.asked : linksCancelled ? square.cancelled : true
  });
});

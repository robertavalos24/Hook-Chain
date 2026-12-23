/**
 * Loaded before the built server by studioServer.ts: the server's database becomes one in memory. The
 * check fills it, breaks it and looks into it with messages: { seed }, { failNextSaves }, { refuseSaves },
 * { refusals }, { saved }, { paths }.
 */
const Module = require("module");
const { memoryDb } = require("./memoryDb.ts");

let memory = memoryDb();
let settings = {};
// The server keeps hold of the first database it is given, so that one always asks the newest memory.
const db = {
  settings: (given) => memory.db.settings((settings = given)),
  collection: (name) => memory.db.collection(name),
  batch: () => memory.db.batch(),
  runTransaction: (work) => memory.db.runTransaction(work)
};

const load = Module._load;
Module._load = function (name, ...rest) {
  const real = load.call(this, name, ...rest);
  return name === "firebase-admin/firestore" ? { ...real, getFirestore: () => db } : real;
};

process.on("message", ({ id, seed, failNextSaves, refuseSaves, refusals, saved, paths }) => {
  if (seed) (memory = memoryDb(seed)).db.settings(settings);
  if (failNextSaves) memory.failNextSaves(failNextSaves);
  if (refuseSaves !== undefined) memory.refuseSaves(refuseSaves);
  process.send({ id, answer: saved ? memory.saved(saved) : paths ? memory.paths() : refusals ? memory.refusals() : true });
});

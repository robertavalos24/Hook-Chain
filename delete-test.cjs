const { initializeApp, getApps, getApp } = require("firebase/app");
const { getFirestore, collection, getDocs, deleteDoc, doc } = require("firebase/firestore");
const fs = require("fs");

const cfg = JSON.parse(fs.readFileSync("firebase-applet-config.json", "utf8"));
const app = getApps().length ? getApp() : initializeApp(cfg);
const db = getFirestore(app, cfg.firestoreDatabaseId);

async function run() {
  const snapshot = await getDocs(collection(db, "commissionVariations"));
  for (const d of snapshot.docs) {
    if (d.data().name === "Test" || d.data().name === "Tortoise Shell Handle") {
      await deleteDoc(doc(db, "commissionVariations", d.id));
      console.log("Deleted", d.id);
    }
  }
  process.exit(0);
}
run();

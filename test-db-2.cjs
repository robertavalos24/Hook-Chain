const { initializeApp, getApps, getApp } = require("firebase/app");
const { getFirestore, collection, addDoc, getDocs } = require("firebase/firestore");
const fs = require("fs");

const cfg = JSON.parse(fs.readFileSync("firebase-applet-config.json", "utf8"));
const app = getApps().length ? getApp() : initializeApp(cfg);
const db = getFirestore(app, cfg.firestoreDatabaseId);

async function test() {
  try {
    const docRef = await addDoc(collection(db, "commissionVariations"), {
      name: "Test", surcharge: 10, isActive: true
    });
    console.log("Success:", docRef.id);
  } catch (err) {
    console.error("Error:", err.message);
  }
  process.exit(0);
}
test();

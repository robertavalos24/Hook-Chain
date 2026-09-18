const { initializeApp } = require("firebase/app");
const { getFirestore, collection, getDocs, getDoc, doc } = require("firebase/firestore");
const fs = require("fs");

const config = JSON.parse(fs.readFileSync("./firebase-applet-config.json", "utf-8"));
const app = initializeApp({
  projectId: config.projectId,
  appId: config.appId,
  apiKey: config.apiKey,
  authDomain: config.authDomain,
  storageBucket: config.storageBucket
});
const db = getFirestore(app, config.firestoreDatabaseId);

async function run() {
  const materials = [];
  const snapshot = await getDocs(collection(db, "Materials"));
  snapshot.forEach(d => {
    const data = d.data();
    if (data.name && data.name.includes("Chelsea")) {
      materials.push({ id: d.id, ...data });
    }
  });
  console.log(JSON.stringify(materials, null, 2));
}
run().then(() => process.exit(0)).catch(console.error);

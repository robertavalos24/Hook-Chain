const fs = require("fs");
const { initializeApp } = require("firebase/app");
const { getFirestore, doc, getDoc } = require("firebase/firestore");

const config = JSON.parse(fs.readFileSync("./firebase-applet-config.json", "utf-8"));
const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function run() {
  const docRef = doc(db, "materials", "m1788376770018");
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    console.log("CHELSEA DOUBLE:");
    console.log(docSnap.data().imageUrl);
    console.log(docSnap.data().galleryImages);
  } else {
    console.log("No such document!");
  }
}
run().then(() => process.exit(0)).catch(console.error);

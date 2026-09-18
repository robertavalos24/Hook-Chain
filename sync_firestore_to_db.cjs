const fs = require("fs");
const { initializeApp } = require("firebase/app");
const { getFirestore, collection, getDocs } = require("firebase/firestore");

const config = JSON.parse(fs.readFileSync("./firebase-applet-config.json", "utf-8"));
const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function run() {
  console.log("Fetching from Firestore...");
  const snapshot = await getDocs(collection(db, "materials"));
  const firestoreMaterials = [];
  snapshot.forEach(doc => {
    firestoreMaterials.push({ id: doc.id, ...doc.data() });
  });

  console.log(`Fetched ${firestoreMaterials.length} materials from Firestore.`);
  
  const dbPath = "./data/database.json";
  const localDb = JSON.parse(fs.readFileSync(dbPath, "utf-8"));
  
  // Update local materials that exist in Firestore
  const newMaterials = localDb.materials.map(localMat => {
    const fsMat = firestoreMaterials.find(m => m.id === localMat.id);
    if (fsMat) {
      // Merge Firestore data over local data
      return { ...localMat, ...fsMat };
    }
    return localMat;
  });
  
  // Add any new ones from Firestore
  for (const fsMat of firestoreMaterials) {
    if (!newMaterials.find(m => m.id === fsMat.id)) {
      newMaterials.push(fsMat);
    }
  }
  
  localDb.materials = newMaterials;
  
  fs.writeFileSync(dbPath, JSON.stringify(localDb, null, 2));
  console.log("Updated data/database.json successfully.");
}

run().then(() => process.exit(0)).catch(console.error);

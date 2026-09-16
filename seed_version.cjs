const admin = require('firebase-admin');
const fs = require('fs');

async function seed() {
  const cfgPath = "firebase-applet-config.json";
  if (fs.existsSync(cfgPath)) {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    
    // In AI Studio, default credential is automatically picked up
    admin.initializeApp({
      credential: admin.credential.applicationDefault(),
      projectId: cfg.projectId
    });
    
    // The admin SDK uses string passing for databaseId
    const db = admin.firestore();
    db.settings({ databaseId: cfg.firestoreDatabaseId });
    
    await db.collection("settings").doc("config").set({
      version: "v1.0.5",
      lastUpdated: new Date().toISOString()
    }, { merge: true });
    
    console.log("Successfully seeded settings/config with version v1.0.5");
    process.exit(0);
  }
}
seed();

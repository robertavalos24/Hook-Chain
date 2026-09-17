const admin = require('firebase-admin');
const fs = require('fs');

async function check() {
  const cfgPath = "firebase-applet-config.json";
  if (fs.existsSync(cfgPath)) {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    admin.initializeApp({
      credential: admin.credential.applicationDefault(),
      projectId: cfg.projectId
    });
    const db = admin.firestore();
    db.settings({ databaseId: cfg.firestoreDatabaseId });
    const snap = await db.collection("markets").get();
    if (!snap.empty) {
       console.log("Markets found:");
       snap.forEach(doc => console.log(doc.id, doc.data()));
    } else {
       console.log("No markets in Firestore.");
    }
    process.exit(0);
  }
}
check();

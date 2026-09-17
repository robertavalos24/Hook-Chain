const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const regex = /app\.get\("\/api\/bags", async \(req, res\) => \{[\s\S]*?res\.status\(500\)\.json\(\{ error: "Failed to fetch bags" \}\);\s*\}\s*\}\);/;
const replacement = `app.get("/api/bags", async (req, res) => {
  try {
    const db = getFirestoreInstance();
    if (db) {
      const snapshot = await getDocs(collection(db, "materials"));
      const materials = [];
      snapshot.forEach(doc => {
        materials.push({ id: doc.id, ...doc.data() });
      });
      const bags = materials.filter(m => m.retailType === "ready-made" || m.category === "Ready-Made Items" || m.category === "Ready-Made");
      return res.json({ success: true, data: bags });
    } else {
      const localDb = await getStoredDatabase();
      const materials = localDb.materials || [];
      const bags = materials.filter(m => m.retailType === "ready-made" || m.category === "Ready-Made Items" || m.category === "Ready-Made");
      return res.json({ success: true, data: bags });
    }
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch bags" });
  }
});`;

code = code.replace(regex, replacement);
fs.writeFileSync('server.ts', code);
console.log("Patched /api/bags in server.ts");

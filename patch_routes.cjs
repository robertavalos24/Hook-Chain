const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const routes = `
// ==========================================
// Commission Variations (Firestore)
// ==========================================
app.get("/api/variations", async (req, res) => {
  try {
    const db = getFirestoreInstance();
    if (!db) return res.json({ success: true, data: [] });
    
    const snapshot = await getDocs(collection(db, "commissionVariations"));
    const variations = [];
    snapshot.forEach(doc => {
      variations.push({ id: doc.id, ...doc.data() });
    });
    // Sort by createdAt or name? Let's just return them.
    res.json({ success: true, data: variations });
  } catch (err) {
    console.error("Variations GET Error:", err);
    res.status(500).json({ error: "Failed to fetch variations" });
  }
});

app.post("/api/variations", async (req, res) => {
  try {
    const { name, surcharge, isActive } = req.body;
    const db = getFirestoreInstance();
    if (!db) return res.status(500).json({ error: "No DB" });

    const newVar = {
      name: String(name || ""),
      surcharge: Number(surcharge || 0),
      isActive: Boolean(isActive),
      createdAt: new Date().toISOString()
    };
    const docRef = await addDoc(collection(db, "commissionVariations"), newVar);
    res.json({ success: true, data: { id: docRef.id, ...newVar } });
  } catch (err) {
    console.error("Variations POST Error:", err);
    res.status(500).json({ error: "Failed to add variation" });
  }
});

app.put("/api/variations/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, surcharge, isActive } = req.body;
    const db = getFirestoreInstance();
    if (!db) return res.status(500).json({ error: "No DB" });

    const docRef = doc(db, "commissionVariations", id);
    const updateData = {};
    if (name !== undefined) updateData.name = String(name);
    if (surcharge !== undefined) updateData.surcharge = Number(surcharge);
    if (isActive !== undefined) updateData.isActive = Boolean(isActive);

    await updateDoc(docRef, updateData);
    res.json({ success: true, message: "Updated" });
  } catch (err) {
    console.error("Variations PUT Error:", err);
    res.status(500).json({ error: "Failed to update variation" });
  }
});

app.delete("/api/variations/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const db = getFirestoreInstance();
    if (!db) return res.status(500).json({ error: "No DB" });

    await deleteDoc(doc(db, "commissionVariations", id));
    res.json({ success: true, message: "Deleted" });
  } catch (err) {
    console.error("Variations DELETE Error:", err);
    res.status(500).json({ error: "Failed to delete variation" });
  }
});

`;

const insertPoint = code.indexOf('// ==========================================');
if (insertPoint !== -1) {
    code = code.slice(0, insertPoint) + routes + code.slice(insertPoint);
    fs.writeFileSync('server.ts', code);
    console.log("Added variation routes to server.ts");
}

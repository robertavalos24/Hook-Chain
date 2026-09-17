const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');
if (!code.includes('app.get("/api/markets"')) {
  const newEndpoint = `
app.get("/api/markets", async (req, res) => {
  try {
    const db = await getStoredDatabase();
    res.json({ success: true, data: db.markets || [] });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch markets" });
  }
});
`;
  code = code.replace('app.get("/api/db/state",', newEndpoint + '\napp.get("/api/db/state",');
  fs.writeFileSync('server.ts', code);
  console.log("Added /api/markets endpoint");
} else {
  console.log("Endpoint already exists");
}

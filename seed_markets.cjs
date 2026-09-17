const fs = require('fs');
const path = require('path');
const dbFile = path.join(process.cwd(), 'data', 'database.json');

let data = {};
if (fs.existsSync(dbFile)) {
  data = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
}

data.markets = [
  { id: "dallas-farmers", name: "Dallas Farmers Market" },
  { id: "market-local", name: "Local Pop-up Market" },
  { id: "studio-walkin", name: "Studio Walk-in" }
];

fs.writeFileSync(dbFile, JSON.stringify(data, null, 2));
console.log("Seeded markets");

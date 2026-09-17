const fs = require('fs');
const path = require('path');
const dbFile = path.join(process.cwd(), 'data', 'database.json');
let data = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
data.markets = [];
fs.writeFileSync(dbFile, JSON.stringify(data, null, 2));
console.log("Cleared injected markets");

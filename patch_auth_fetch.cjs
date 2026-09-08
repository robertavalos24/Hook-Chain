const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const authCheck = 'localStorage.getItem("hc_admin_authenticated")==="true"';

// Patch the initial Promise.all fetches
const collectionsToProtect = ["orders", "customers", "vipSubscribers", "markets", "expenses", "appSettings", "bagPhotos"];

for (const coll of collectionsToProtect) {
  const rmCall = `rm(Ur.${coll}).catch`;
  const replacement = `(${authCheck}?rm(Ur.${coll}):Promise.resolve({docs:[]})).catch`;
  code = code.split(rmCall).join(replacement);
  
  const onCall = `n.on${coll.charAt(0).toUpperCase() + coll.slice(1)}&&`;
  const onReplacement = `(${authCheck}&&${onCall})`;
  code = code.split(onCall).join(onReplacement);
}

fs.writeFileSync('assets/index-DvHwwmCa.js', code);
console.log("Patched fetching to respect admin auth!");

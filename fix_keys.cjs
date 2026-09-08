const fs = require('fs');
let code = fs.readFileSync('J9_raw.js', 'utf8');

const mapNames = ["Ne.map", "Bs.recipes.map", "Wn.map", "Qn.map", "pt.map"];
mapNames.forEach(name => {
  let idx = code.indexOf(name);
  if(idx !== -1) {
    let snippet = code.substring(idx, idx + 1000);
    console.log("---- " + name + " ----");
    // print the outer jsxDEV call arguments
    console.log(snippet.substring(0, 300));
  }
});

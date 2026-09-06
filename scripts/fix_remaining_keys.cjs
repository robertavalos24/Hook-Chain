const fs = require("fs");
let b = fs.readFileSync("assets/index-DvHwwmCa.js", "utf8");

b = b.replace(/t\.jsxDEV\("div",\{key:n,className:"flex-1 admin-page-transition"/g, 
              'C.createElement("div",{key:n,className:"flex-1 admin-page-transition"');

fs.writeFileSync("assets/index-DvHwwmCa.js", b);

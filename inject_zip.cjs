const fs = require("fs");
const original = fs.readFileSync("assets/index-DvHwwmCa.js", "utf8");
const start = original.indexOf("function yse() {");
const end = original.indexOf("}const $0=", start);
const updatedYse = fs.readFileSync("yse_updated.js", "utf8");
const finalCode = original.substring(0, start) + updatedYse + original.substring(end + 1);
fs.writeFileSync("assets/index-DvHwwmCa.js", finalCode);
fs.writeFileSync("dist/assets/index-DvHwwmCa.js", finalCode);
console.log("Injected updated yse into index-DvHwwmCa.js");

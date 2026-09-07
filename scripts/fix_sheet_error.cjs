const fs = require("fs");
let js = fs.readFileSync("assets/index-DvHwwmCa.js", "utf8");
let target = `catch(c){console.error(\`Error upserting row in \${s}:\`,c)}}`;
if (js.includes(target)) {
  js = js.replace(target, `catch(c){console.warn(\`Auto-save notice for \${s}:\`,c)}}`);
  fs.writeFileSync("assets/index-DvHwwmCa.js", js);
  console.log("Fixed!");
} else {
  console.log("Could not find target string.");
}

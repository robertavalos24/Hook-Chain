const fs = require("fs");
const html = fs.readFileSync("/tmp/psi.html", "utf8");
console.log("File length:", html.length);
console.log("Includes score:", html.includes("score"));
const scripts = html.match(/<script[\s\S]*?<\/script>/gi) || [];
console.log("Scripts count:", scripts.length);
for (const s of scripts) {
  if (s.includes("JSON") || s.includes("lighthouse") || s.includes("audit") || s.includes("result")) {
    console.log("Found relevant script:", s.slice(0, 200));
  }
}

const fs = require("fs");
let raw = fs.readFileSync("/tmp/psi_data.json", "utf8").trim();

// Find matching closing bracket for top-level array
if (raw.startsWith("[")) {
  let depth = 0;
  let inString = false;
  let escape = false;
  let endIdx = -1;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (c === "\\") {
      escape = true;
      continue;
    }
    if (c === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (c === "[") depth++;
      else if (c === "]") {
        depth--;
        if (depth === 0) {
          endIdx = i;
          break;
        }
      }
    }
  }
  if (endIdx !== -1) {
    raw = raw.substring(0, endIdx + 1);
  }
}

let data;
try {
  data = JSON.parse(raw);
} catch (e) {
  console.log("Parse failed:", e.message);
  process.exit(1);
}


console.log("data is array?", Array.isArray(data), "length:", data.length);
console.log("data[0]:", data[0]);
console.log("data[1]:", data[1]);
console.log("data[2]:", data[2]);
console.log("data[3]:", data[3]);
console.log("data[4] is array?", Array.isArray(data[4]), "length:", data[4]?.length);
if (data[4] && data[4][0]) {
  console.log("data[4][0] preview:", JSON.stringify(data[4][0]).slice(0, 300));
}
if (data[4] && data[4][1]) {
  console.log("data[4][1] preview:", JSON.stringify(data[4][1]).slice(0, 300));
}
// Find strings in data that mention lighthouse, score, audit, or report
function findInterestingStrings(obj, depth = 0) {
  if (depth > 10) return;
  if (typeof obj === "string") {
    if (obj.includes("lighthouse") || obj.includes("categories") || obj.includes("audits") || obj.includes("Performance")) {
      console.log("Interesting string found (length " + obj.length + "):", obj.slice(0, 200));
      if (obj.startsWith("{")) {
        try {
          const parsed = JSON.parse(obj);
          console.log("Parsed nested JSON keys:", Object.keys(parsed));
          if (parsed.lighthouseResult) {
            console.log("FOUND LIGHTHOUSE RESULT!");
            fs.writeFileSync("/tmp/lighthouse_result.json", JSON.stringify(parsed.lighthouseResult, null, 2));
          } else if (parsed.categories) {
            console.log("FOUND CATEGORIES!");
            fs.writeFileSync("/tmp/lighthouse_result.json", JSON.stringify(parsed, null, 2));
          }
        } catch(e) {}
      }
    }
    return;
  }
  if (Array.isArray(obj)) {
    for (const item of obj) findInterestingStrings(item, depth + 1);
  } else if (obj && typeof obj === "object") {
    for (const key of Object.keys(obj)) findInterestingStrings(obj[key], depth + 1);
  }
}
findInterestingStrings(data);







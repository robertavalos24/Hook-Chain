const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(
  /const rawOutput = response\?\.text \|\| "";[\s\S]*?console\.log\("Gemini raw response text:", rawOutput\);/,
  `const rawOutput = response?.text || "";
    console.log("Gemini raw response text:", rawOutput);
    
    if (!rawOutput) {
       return res.status(503).json({ error: "Amazon scraper is currently unavailable due to API rate limits (RESOURCE_EXHAUSTED). Please try again later." });
    }`
);

fs.writeFileSync('server.ts', code);
console.log('Fixed server fallback');

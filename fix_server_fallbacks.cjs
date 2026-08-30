const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const regex = /let response: any;[\s\S]*?console\.log\("Gemini raw response text:", rawOutput\);/;

const replacement = `
    let response: any;
    const modelsToTry = ["gemini-3.7-flash", "gemini-3.6-flash", "gemini-3.1-flash-lite"];
    let lastErr: any = null;
    
    for (const model of modelsToTry) {
      try {
        console.log(\`Calling \${model}...\`);
        response = await runModel(model);
        if (response) break;
      } catch (err: any) {
        lastErr = err;
        console.warn(\`\${model} failed:\`, err.message || JSON.stringify(err));
      }
    }
    
    if (!response && lastErr) {
      console.error("All Gemini models failed:", lastErr.message || JSON.stringify(lastErr));
    }
    
    const rawOutput = response?.text || "";
    console.log("Gemini raw response text:", rawOutput);
`;

code = code.replace(regex, replacement.trim());

fs.writeFileSync('server.ts', code);
console.log('Fixed fallbacks');

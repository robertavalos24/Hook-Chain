const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(/let response: any;[\s\S]*?console\.log\("Gemini raw response text:", rawOutput\);/,
`    let response: any;
    try {
      console.log("Calling gemini-3.6-flash...");
      response = await runModel("gemini-3.6-flash");
    } catch (err: any) {
      console.warn("Gemini model failed:", err.message || err);
    }
    
    const rawOutput = response?.text || "";
    console.log("Gemini raw response text:", rawOutput);`
);

// also fix the wait time in runModel so it's not ridiculous
code = code.replace(/let waitTime = errStr\.includes\('429'\) \|\| errStr\.includes\('RESOURCE_EXHAUSTED'\) \? 30000 : 4000;/,
`          let waitTime = errStr.includes('429') || errStr.includes('RESOURCE_EXHAUSTED') ? 5000 : 4000;`
);

code = code.replace(/if \(waitTime > 45000\) waitTime = 45000; \/\/ cap wait time/, 
`          if (waitTime > 10000) waitTime = 10000; // Cap at 10s so we don't hang the UI forever`
);

fs.writeFileSync('server.ts', code);

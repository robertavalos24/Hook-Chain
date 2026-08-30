const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');

// Ensure we have getAIClient
if (!content.includes('function getAIClient')) {
  // It shouldn't get here because my sed command did something, but let's check
}

content = content.replace(/let aiClient: any = null;\nfunction getAIClient\(\) \{[\s\S]*?\/\/ Removed top-level ai\(\{/m, `
let aiClient: any = null;
function getAIClient() {
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY || 'MISSING_KEY',
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        }
      }
    });
  }
  return aiClient;
}
`);

content = content.replace(/await ai\.models\.generateContent/g, "await getAIClient().models.generateContent");

fs.writeFileSync('server.ts', content);

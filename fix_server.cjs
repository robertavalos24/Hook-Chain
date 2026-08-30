const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');

content = content.replace(/let aiClient: any = null;\s*function getAIClient\(\) \{[\s\S]*?\/\/\s*Removed top-level ai\(\{/, `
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

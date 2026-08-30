const { GoogleGenAI } = require("@google/genai");
require("dotenv").config();

async function test() {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const response = await ai.models.generateContent({
    model: "gemini-1.5-flash",
    contents: `Hello, are you there?`
  });
  console.log(response.text);
}
test().catch(console.error);

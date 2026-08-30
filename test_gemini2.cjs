const { GoogleGenAI, Type } = require("@google/genai");
require("dotenv").config();

async function test() {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const response = await ai.models.generateContent({
    model: "gemini-3.6-flash",
    contents: `You are an expert yarn detail extractor.
Lookup the Amazon listing for: https://www.amazon.com/dp/B07R7Q8Z4D (ASIN: B07R7Q8Z4D)
Extract the yarn specifications and return a single raw JSON object with these EXACT keys:
name, brand, unitCost, packageQuantity, unit, gramsPerUnit, lengthMeters, color
`,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json"
    }
  });
  console.log(response.text);
}
test().catch(console.error);

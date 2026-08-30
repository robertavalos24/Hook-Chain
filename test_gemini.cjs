const { GoogleGenAI } = require("@google/genai");
require("dotenv").config();

async function test() {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `You are an expert yarn detail extractor.
Lookup the Amazon listing for: https://www.amazon.com/dp/B07R7Q8Z4D (ASIN: B07R7Q8Z4D)
Extract the yarn specifications and return a single raw JSON object:
{
  "name": "CRITICAL: Ultra-short item name. Just the Color or Object.",
  "brand": "Brand/manufacturer name",
  "unitCost": Raw decimal price without tax (e.g. 9.99),
  "priceWithTax": Raw decimal price with tax calculated at 8.25% (e.g. 10.81),
  "unit": "skeins",
  "gramsPerUnit": Weight of one roll/skein in grams,
  "lengthYards": Length in yards per roll/skein,
  "lengthMeters": Length in meters per roll/skein,
  "packageQuantity": Total items in pack/listing (default 1),
  "color": "Specific colorway",
  "imageUrl": "Main image URL"
}`,
    config: {
      tools: [{ googleSearch: {} }]
    }
  });
  console.log(response.text);
}
test().catch(console.error);

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini SDK with User-Agent header for telemetry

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

// API Routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Amazon Yarn Parser Endpoint using Gemini
app.post("/api/yarn/parse-amazon", async (req, res) => {
  const { url } = req.body;
  if (!url) {
    return res.status(400).json({ error: "Missing required field: url" });
  }

  try {
    new URL(url);
  } catch (e) {
    return res.status(400).json({ error: "Invalid URL format" });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({ error: "Gemini API key is not configured in the server environment." });
  }

  console.log("Attempting to parse Amazon yarn link:", url);

  // Extract ASIN if present
  const asinMatch = url.match(/(?:dp|gp\/product|d)\/([A-Za-z0-9]{10})/i);
  const asin = asinMatch ? asinMatch[1] : '';
  const canonicalAmazonUrl = asin ? `https://www.amazon.com/dp/${asin}` : url;

  try {
    let rawHtml = "";
    let extractedImage = "";
    let extractedTitle = "";
    let extractedPrice = 0;

    try {
      const fetchResponse = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
          "Cache-Control": "max-age=0"
        }
      });
      if (fetchResponse.ok) {
        rawHtml = await fetchResponse.text();

        // Extract main image directly if present in HTML
        const dynamicImgMatch = rawHtml.match(/data-a-dynamic-image=["'](\{&quot;https:[^"']+\})["']/i) || 
                                rawHtml.match(/data-a-dynamic-image=["'](\{[^"']+\})["']/i);
        if (dynamicImgMatch) {
          try {
            const decoded = dynamicImgMatch[1].replace(/&quot;/g, '"');
            const imgObj = JSON.parse(decoded);
            const urls = Object.keys(imgObj);
            if (urls.length > 0) extractedImage = urls[0];
          } catch (_) {}
        }

        if (!extractedImage) {
          const hiresMatch = rawHtml.match(/data-old-hires=["'](https:\/\/[^"']+)["']/i) ||
                             rawHtml.match(/id=["']landingImage["'][^>]*src=["'](https:\/\/[^"']+)["']/i) ||
                             rawHtml.match(/class=["'][^"']*a-dynamic-image[^"']*["'][^>]*src=["'](https:\/\/[^"']+)["']/i);
          if (hiresMatch) {
            extractedImage = hiresMatch[1];
          }
        }

        // Extract title
        const titleMatch = rawHtml.match(/<span[^>]*id=["']productTitle["'][^>]*>([\s\S]*?)<\/span>/i);
        if (titleMatch) {
          extractedTitle = titleMatch[1].trim();
        }

        // Extract price from common Amazon tags
        const priceMatch = rawHtml.match(/<span[^>]*class=["'][^"']*a-offscreen[^"']*["'][^>]*>\$([0-9]+\.[0-9]{2})<\/span>/i);
        if (priceMatch) {
          extractedPrice = parseFloat(priceMatch[1]) || 0;
        }
      }
    } catch (fetchErr) {
      console.warn("Direct fetch failed, relying on Gemini search:", fetchErr);
    }

    const cleanHtmlText = rawHtml
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
      .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, "")
      .replace(/<\/?[a-z][a-z0-9]*[^<>]*>/gi, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 16000);

    const hasGoodHtml = cleanHtmlText.length > 300 && !cleanHtmlText.includes("Robot Check") && !cleanHtmlText.includes("Captcha");

    let promptText = "";
    let toolsConfig: any = [];

    if (hasGoodHtml) {
      promptText = `You are an expert yarn inventory detail extractor.
Analyze the following Amazon product page text to extract precise crafting yarn specifications:
---
${cleanHtmlText}
---
${extractedTitle ? `Extracted Product Title: ${extractedTitle}` : ''}
${extractedPrice > 0 ? `Extracted Price: $${extractedPrice}` : ''}
${extractedImage ? `Extracted Main Image URL: ${extractedImage}` : ''}

Output a single raw JSON object with the following fields:
{
  "name": "Clean product title of the yarn (e.g. 'T-Shirt Yarn' or 'Chunky T-Shirt Yarn')",
  "brand": "Brand manufacturer name (e.g. 'Belsibo', 'Fox Yarn', 'Hoooked', 'Cheetah', etc.)",
  "unitCost": Raw listing price as a decimal number (without sales tax, e.g. 9.99),
  "unit": "skeins",
  "gramsPerUnit": Weight of one roll/skein in grams (e.g. 200, 250, 400). If given in ounces, convert to grams (1 oz = 28.35g),
  "lengthYards": Length in yards per roll/skein (e.g. 65.33, 100, 120),
  "lengthMeters": Length in meters per roll/skein (if only yards is known, yards * 0.9144),
  "packageQuantity": Number of skeins/rolls included in this listing price (default 1),
  "color": "Specific yarn colorway name (e.g. 'Wine Red', 'Sage Green', 'Natural Cream', 'Coffee')",
  "description": "Concise summary of yarn texture, fiber content (e.g., 100% polyester / recycled cotton), and best uses",
  "imageUrl": "${extractedImage || 'First/main high-res preview photo URL of the yarn'}",
  "yarnType": "T-Shirt Yarn"
}`;
    } else {
      promptText = `You are an expert yarn detail extractor.
Lookup the Amazon listing for: ${canonicalAmazonUrl} (ASIN: ${asin || 'unknown'})
${extractedImage ? `Image hint: ${extractedImage}` : ''}
Extract the yarn specifications and return a single raw JSON object:
{
  "name": "Clean product title (e.g. 'T-Shirt Yarn')",
  "brand": "Yarn brand name (e.g. 'Belsibo', 'Hoooked', 'Lion Brand')",
  "unitCost": Raw decimal price of the listing on Amazon (e.g. 9.99),
  "unit": "skeins",
  "gramsPerUnit": Weight in grams per skein/roll (e.g. 200, 250, 400),
  "lengthYards": Length in yards per skein/roll (e.g. 65.33, 100),
  "lengthMeters": Length in meters per skein/roll,
  "packageQuantity": Number of skeins in this pack (default 1),
  "color": "Specific colorway name (e.g. 'Wine Red', 'Navy Blue')",
  "description": "Fiber composition, thickness, and craft use",
  "imageUrl": "First/main preview photo URL",
  "yarnType": "T-Shirt Yarn"
}`;
      toolsConfig = [{ googleSearch: {} }];
    }

    const runModel = async (modelName: string) => {
      const configObj: any = {};
      if (toolsConfig.length > 0) {
        configObj.tools = toolsConfig;
      } else {
        configObj.responseMimeType = "application/json";
        configObj.responseSchema = {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            brand: { type: Type.STRING },
            unitCost: { type: Type.NUMBER },
            unit: { type: Type.STRING },
            gramsPerUnit: { type: Type.NUMBER },
            lengthYards: { type: Type.NUMBER },
            lengthMeters: { type: Type.NUMBER },
            packageQuantity: { type: Type.NUMBER },
            color: { type: Type.STRING },
            description: { type: Type.STRING },
            imageUrl: { type: Type.STRING },
            yarnType: { type: Type.STRING }
          },
          required: ["name", "brand", "unitCost"]
        };
      }

      return await getAIClient().models.generateContent({
        model: modelName,
        contents: promptText,
        config: configObj
      });
    };

    let response: any;
    try {
      console.log("Calling gemini-3.7-flash...");
      response = await runModel("gemini-3.7-flash");
    } catch (err: any) {
      console.warn("gemini-3.7-flash fallback to gemini-3.1-flash-lite:", err.message || err);
      try {
        response = await runModel("gemini-3.1-flash-lite");
      } catch (err2: any) {
        console.warn("gemini-3.1-flash-lite fallback to gemini-flash-latest:", err2.message || err2);
        try {
          response = await runModel("gemini-flash-latest");
        } catch (err3: any) {
          console.warn("All Gemini models failed:", err3.message || err3);
        }
      }
    }

    const rawOutput = response?.text || "";
    console.log("Gemini raw response text:", rawOutput);

    // Extract JSON safely from response
    let parsedData: any = {};
    try {
      if (rawOutput) {
        const jsonMatch = rawOutput.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsedData = JSON.parse(jsonMatch[0]);
        } else {
          parsedData = JSON.parse(rawOutput.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim());
        }
      }
    } catch (parseErr) {
      console.warn("Failed to parse JSON from Gemini:", parseErr);
    }

    // Attach Amazon link
    parsedData.link = canonicalAmazonUrl;
    parsedData.category = "Yarn";

    if (!parsedData.name && extractedTitle) {
      parsedData.name = extractedTitle;
    }

    // Set default or extracted image if Gemini didn't find one
    if ((!parsedData.imageUrl || !parsedData.imageUrl.startsWith("http")) && extractedImage) {
      parsedData.imageUrl = extractedImage;
    }

    // Set extracted price if Gemini missed it
    if ((!parsedData.unitCost || isNaN(parsedData.unitCost) || parsedData.unitCost <= 0) && extractedPrice > 0) {
      parsedData.unitCost = extractedPrice;
    }

    // Standard Sales Tax addition (e.g. 8.25% estimated sales tax)
    const TAX_RATE = 1.0825; // 8.25% sales tax
    if (parsedData.unitCost) {
      const originalCost = parsedData.unitCost;
      parsedData.unitCost = parseFloat((originalCost * TAX_RATE).toFixed(2));
      console.log(`Computed price with tax: original = ${originalCost}, withTax = ${parsedData.unitCost}`);
    }

    // Convert length in yards to meters if only yards is provided
    if (parsedData.lengthYards && !parsedData.lengthMeters) {
      parsedData.lengthMeters = parseFloat((parsedData.lengthYards * 0.9144).toFixed(2));
    } else if (parsedData.lengthMeters && !parsedData.lengthYards) {
      parsedData.lengthYards = parseFloat((parsedData.lengthMeters / 0.9144).toFixed(2));
    }

    // Include color directly inside name if provided (e.g. "T-Shirt Yarn (Wine Red)")
    if (parsedData.color && parsedData.name) {
      const colorLower = parsedData.color.toLowerCase();
      const nameLower = parsedData.name.toLowerCase();
      if (!nameLower.includes(colorLower)) {
        parsedData.name = `${parsedData.name} (${parsedData.color})`;
      }
    }

    console.log("Extracted Yarn details successfully:", parsedData);
    res.json(parsedData);
  } catch (err: any) {
    console.error("Gemini Amazon Parsing Error:", err);
    res.status(500).json({ error: err.message || "Failed to auto-import yarn details from Amazon." });
  }
});

// Configure Nodemailer Transporter
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER || 'hookanchain@gmail.com',
    pass: process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, ''),
  },
});

app.post("/api/email/send", async (req, res) => {
  const { to, subject, body, text, html, bcc } = req.body;

  if (!to || !subject || (!body && !text && !html)) {
    return res.status(400).json({ error: "Missing required fields: to, subject, and body/html" });
  }

  if (!process.env.GMAIL_APP_PASSWORD) {
    console.warn("Email warning: GMAIL_APP_PASSWORD is not configured in environment.");
    return res.status(500).json({ 
      error: "Email system is not configured. Please add your Gmail App Password to the environment variables." 
    });
  }

  const recipients = Array.isArray(to) ? to.filter(Boolean).join(", ") : to;
  const contentText = body || text || "";
  const contentHtml = html || (contentText ? contentText.replace(/\n/g, "<br>") : undefined);

  try {
    const info = await transporter.sendMail({
      from: `"Hook & Chain" <${process.env.GMAIL_USER || 'hookanchain@gmail.com'}>`,
      to: recipients,
      bcc,
      subject,
      text: contentText,
      html: contentHtml,
    });

    console.log("Email sent successfully to:", recipients, "MessageId:", info.messageId);
    res.json({ success: true, message: "Email sent successfully", messageId: info.messageId });
  } catch (error: any) {
    console.error("Error sending email:", error);
    res.status(500).json({ success: false, error: error.message || "Failed to send email" });
  }
});

async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // Note: express v5 uses *all instead of *
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

import Stripe from 'stripe';

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());
const PORT = Number(process.env.PORT) || 3000;

function getAIClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing");
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
}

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
  "imageUrl": "${extractedImage || 'Main image URL'}"
}`;
    } else {
      promptText = `You are an expert yarn detail extractor.
Lookup the Amazon listing for: ${canonicalAmazonUrl} (ASIN: ${asin || 'unknown'})
${extractedImage ? `Image hint: ${extractedImage}` : ''}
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
  "imageUrl": "${extractedImage || 'Main image URL'}"
}`;
      toolsConfig = [{ googleSearch: {} }];
    }    const runModel = async (modelName: string) => {
      const configObj: any = {
        systemInstruction: "You are an expert inventory tracker. Your ONLY job is to extract clean, ultra-short identifiers from messy Amazon SEO titles. For yarn, the 'name' field MUST ONLY BE THE COLOR (e.g., 'Beige', 'Denim Blue', 'Dark Green'). For hardware, it MUST ONLY BE THE OBJECT (e.g. 'Purse Frame'). NEVER include words like 'Yarn', 'Pack', 'Crochet', 'Thick', 'DIY' in the name field. Be merciless in shortening the name."
      };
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

      let retries = 3;
      while (retries > 0) {
        try {
          return await getAIClient().models.generateContent({
        model: modelName,
        contents: promptText,
        config: configObj
      });
        } catch (e) {
          retries--;
          const errStr = e.message || JSON.stringify(e) || '';
          if (retries === 0 || (!errStr.includes('503') && !errStr.includes('429') && !errStr.includes('UNAVAILABLE') && !errStr.includes('RESOURCE_EXHAUSTED'))) throw e;
          
                    let waitTime = errStr.includes('429') || errStr.includes('RESOURCE_EXHAUSTED') ? 5000 : 4000;
          const retryMatch = errStr.match(/Please retry in (\d+)s/i) || errStr.match(/retryDelay":"(\d+)s"/i);
          if (retryMatch && parseInt(retryMatch[1]) > 0) {
            waitTime = (parseInt(retryMatch[1]) + 2) * 1000;
          }
                    if (waitTime > 10000) waitTime = 10000; // Cap at 10s so we don't hang the UI forever

           console.warn(`High demand or rate limit. Retrying in ${waitTime/1000} seconds...`);
          await new Promise(r => setTimeout(r, waitTime));
        }
      }
    };

        let response: any;
    const modelsToTry = ["gemini-3.7-flash", "gemini-3.6-flash", "gemini-3.1-flash-lite"];
    let lastErr: any = null;
    
    for (const model of modelsToTry) {
      try {
        console.log(`Calling ${model}...`);
        response = await runModel(model);
        if (response) break;
      } catch (err: any) {
        lastErr = err;
        console.warn(`${model} failed:`, err.message || JSON.stringify(err));
      }
    }
    
    if (!response && lastErr) {
      console.error("All Gemini models failed:", lastErr.message || JSON.stringify(lastErr));
    }
    
    const rawOutput = response?.text || "";
    console.log("Gemini raw response text:", rawOutput);
    
    if (!rawOutput) {
       return res.status(503).json({ error: "Amazon scraper is currently unavailable due to API rate limits (RESOURCE_EXHAUSTED). Please try again later." });
    }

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
      const rawCost = parsedData.unitCost;
      parsedData.rawPriceWithoutTax = rawCost;
      parsedData.unitCost = parseFloat((rawCost * TAX_RATE).toFixed(2));
       console.log(`Computed price with tax: raw = ${rawCost}, withTax = ${parsedData.unitCost}`);
    } else if (parsedData.priceWithTax) {
      parsedData.unitCost = parsedData.priceWithTax;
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


let stripeClient: Stripe | null = null;
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    return null;
  }
  if (!stripeClient) {
    stripeClient = new Stripe(key, { apiVersion: '2026-08-26.dahlia' as any });
  }
  return stripeClient;
}

app.post('/api/create-checkout-session', async (req, res) => {
  try {
    const { items, successUrl, cancelUrl } = req.body;
    
    const stripe = getStripe();
    if (!stripe) {
      return res.status(200).json({ error: 'Stripe payments are temporarily disabled.' });
    }
    
    if (!items || !items.length) {
      return res.status(400).json({ error: 'Items array is required' });
    }
    
    const lineItems = items.map((item: any) => ({
      price_data: {
        currency: 'usd',
        product_data: {
          name: item.name,
          images: item.image ? [item.image] : [],
        },
        unit_amount: Math.round(item.price * 100),
      },
      quantity: item.quantity || 1,
    }));

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: lineItems,
      mode: 'payment',
      success_url: successUrl || `${req.headers.origin}/customer/checkout/success`,
      cancel_url: cancelUrl || `${req.headers.origin}/customer`,
    });

    res.json({ url: session.url });
  } catch (error: any) {
    console.error('Stripe Checkout Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Configure Nodemailer Transporter with fallback support
function createGmailTransporter(user: string, rawPass?: string) {
  const cleanPass = rawPass ? rawPass.replace(/\s+/g, '') : '';
  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: user.trim(),
      pass: cleanPass,
    },
  });
}

app.post("/api/email/send", async (req, res) => {
  const { to, subject, body, text, html, bcc } = req.body;

  if (!to || !subject || (!body && !text && !html)) {
    return res.status(400).json({ error: "Missing required fields: to, subject, and body/html" });
  }

  const primaryAppPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '');
  const backupAppPassword = process.env.GMAIL_BACKUP_APP_PASSWORD?.replace(/\s+/g, '');

  if (!primaryAppPassword && !backupAppPassword) {
    console.warn("Email warning: GMAIL_APP_PASSWORD is not configured in environment.");
    return res.status(500).json({ 
      error: "Email system is not configured. Please add your Gmail 16-character App Password to the environment variables." 
    });
  }

  const recipients = Array.isArray(to) ? to.filter(Boolean).join(", ") : to;
  const contentText = body || text || "";
  const contentHtml = html || (contentText ? contentText.replace(/\n/g, "<br>") : undefined);

  // Build candidate configurations pairing specific accounts with their specific app passwords
  const primaryUser = process.env.GMAIL_USER || 'hookanchain@gmail.com';
  const backupUser = process.env.GMAIL_BACKUP_USER || 'robertavalos24@gmail.com';

  const candidates: { user: string, pass: string | undefined }[] = [];
  
  // Add primary if it has a password
  if (primaryAppPassword) {
    candidates.push({ user: primaryUser, pass: primaryAppPassword });
  }

  // Add backup if it has a password and is distinct from primary
  if (backupAppPassword && backupUser !== primaryUser) {
    candidates.push({ user: backupUser, pass: backupAppPassword });
  }
  
  // Legacy fallback: If no backup password is provided but a primary exists, 
  // try the primary password on the default backup email just in case (previous behavior)
  if (!backupAppPassword && primaryAppPassword && primaryUser !== 'robertavalos24@gmail.com') {
    candidates.push({ user: 'robertavalos24@gmail.com', pass: primaryAppPassword });
  }

  let lastError: any = null;
  let sent = false;

  for (const sender of candidates) {
    try {
      if (!sender.pass) continue;
      const transporter = createGmailTransporter(sender.user, sender.pass);
      const info = await transporter.sendMail({
        from: `"Hook & Chain" <${sender.user}>`,
        replyTo: 'hookanchain@gmail.com',
        to: recipients,
        bcc,
        subject,
        text: contentText,
        html: contentHtml,
      });

      console.log(`Email sent successfully via ${sender.user} to:`, recipients, "MessageId:", info.messageId);
      sent = true;
      return res.json({ success: true, message: `Email sent successfully via ${sender.user}`, messageId: info.messageId });
    } catch (error: any) {
      console.log(`Note: SMTP connection for ${sender.user} was not successful: ${error.message || error}`);
      lastError = error;
      // If error is not auth-related, don't try other candidates
      const isAuthError = error.code === 'EAUTH' || 
                          error.responseCode === 535 || 
                          (error.message && (error.message.includes('535') || error.message.includes('Invalid login')));
      if (!isAuthError) {
        break;
      }
    }
  }

  if (!sent) {
    console.log("All SMTP dispatch attempts resolved without success. Last error detail:", lastError);
    let errorMessage = lastError?.message || "All SMTP options were exhausted";
    return res.status(500).json({ success: false, error: errorMessage, candidatesTried: candidates.map(c => c.user) });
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

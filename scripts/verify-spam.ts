/**
 * Checks the contact-form spam filter. Run: npm run test:spam
 */
import assert from "assert";
import { looksLikeSpam, spamReasons } from "../src/lib/spamCheck";

const real = [
  { name: "Maria Lopez", email: "maria@example.com", message: "Hi! Do you have the Sam Clutch in emerald green? I'd love one for my sister's birthday in March.", elapsedMs: 40000 },
  { name: "Jordan", email: "jordan@example.com", message: "Can I pick up my bag Saturday afternoon?", elapsedMs: 9000 },
  { name: "Ana Torres", email: "ana@example.org", message: "I saw your bags at the Deep Ellum market. Do you ship to Austin? Here's a photo of the colour I mean: https://imgur.com/abc", elapsedMs: 60000 },
  { name: "José", email: "jose@example.net", message: "¿Hacen bolsas personalizadas? Me encanta la Chelsea.", elapsedMs: 20000 },
];
for (const m of real) assert.ok(!looksLikeSpam(m), `real message flagged: ${m.message} -> ${spamReasons(m)}`);

const spam = [
  { name: "Mike", email: "mike@example.com", message: "Hello, we noticed your website is not on the first page of Google. Our SEO services can boost your traffic.", elapsedMs: 30000 },
  { name: "Lisa", email: "l@x.com", message: "Get quality backlinks and guest posts: https://a.com https://b.com", elapsedMs: 30000 },
  { name: "Bot", email: "b@x.com", message: "hi", honeypot: "http://spam.example" },
  { name: "Fast", email: "f@x.com", message: "Interested in your bags", elapsedMs: 800 },
  { name: "Crypto King", email: "c@x.com", message: "Bitcoin investment opportunity, WhatsApp: +1 555 0100", elapsedMs: 30000 },
  { name: "Иван", email: "i@x.ru", message: "Здравствуйте, предлагаем продвижение сайта в поисковых системах недорого", elapsedMs: 30000 },
  { name: "Dear", email: "d@x.com", message: "Dear business owner, we offer web design services and digital marketing services.", elapsedMs: 30000 },
];
for (const m of spam) assert.ok(looksLikeSpam(m), `spam not caught: ${m.message}`);

console.log("spam filter checks passed");

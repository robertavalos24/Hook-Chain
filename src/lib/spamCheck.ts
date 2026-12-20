/**
 * Spots the junk that bots send through contact forms: SEO and marketing pitches,
 * link drops, crypto and loan offers, and forms filled in faster than a person can type.
 * A message that trips it is quietly dropped (the bot is told it worked).
 */

export interface SpamInput {
  name?: string;
  email?: string;
  message?: string;
  /** Hidden field real visitors never see or fill in */
  honeypot?: string;
  /** Milliseconds between the form appearing and being sent (if known) */
  elapsedMs?: number;
}

const PITCH_PATTERNS: RegExp[] = [
  /\bseo\b/i,
  /search engine (optimi[sz]ation|ranking)/i,
  /\b(back ?links?|guest posts?|link building|domain authority)\b/i,
  /(rank|ranking) (your|ur) (website|site|business)/i,
  /(increase|boost|drive) (your )?(website )?(traffic|sales|leads|rankings?)/i,
  /\b(web ?design|website redesign|app development) (services|agency|company)\b/i,
  /\b(digital|social media|email) marketing (services|agency|expert)\b/i,
  /\bfirst page of google\b/i,
  /\b(crypto|bitcoin|btc|forex|nft|investment opportunity|trading signals)\b/i,
  /\b(casino|betting|viagra|cialis|porn|xxx|escort|onlyfans)\b/i,
  /\b(business|personal) loans?\b|\bloan offer\b|\bfunding approved\b/i,
  /\b(virtual assistant|outsourc(e|ing)|lead generation|cold email)\b/i,
  /\bwhatsapp\s*:?\s*\+?\d/i,
  /\bunsubscribe\b|\bopt[- ]out\b/i,
  /\b(dear (sir|madam|business owner)|hello (sir|dear))\b/i,
  /\bwe (noticed|found) (that )?your (website|site)\b/i,
  /\byour website (has|is|could)\b/i,
  /\b(ai|chatgpt) (chatbot|automation) for your\b/i
];

export function spamReasons(input: SpamInput): string[] {
  const reasons: string[] = [];
  const name = String(input.name || '');
  const message = String(input.message || '');
  const email = String(input.email || '').toLowerCase();
  const all = `${name}\n${message}`;

  if (String(input.honeypot || '').trim()) reasons.push('hidden field filled in');
  if (typeof input.elapsedMs === 'number' && input.elapsedMs >= 0 && input.elapsedMs < 3000) reasons.push('sent too fast');

  // A full web address counts once (not once for https:// and again for its domain)
  const links = (message.match(/(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|net|org|io|ru|xyz|top|info|biz|shop|site|online)\b/gi) || []).length;
  if (links >= 2) reasons.push('several links');
  if (/https?:\/\/|www\./i.test(name)) reasons.push('link in name');
  if (/\[url=|<a\s+href|\[link/i.test(message)) reasons.push('link code');

  const pitches = PITCH_PATTERNS.filter((re) => re.test(all)).length;
  if (pitches >= 2 || (pitches >= 1 && links >= 1)) reasons.push('sales pitch');

  const letters = all.replace(/[^\p{L}]/gu, '');
  const latin = all.replace(/[^A-Za-zÀ-ÿ]/g, '');
  if (letters.length > 20 && latin.length / letters.length < 0.5) reasons.push('mostly non-Latin text');

  if (/^[a-z]{12,}$/i.test(name.replace(/\s/g, '')) && !/[aeiou]{1}/i.test(name.slice(0, 6))) reasons.push('random name');
  if (/(@|\.)(mailinator|guerrillamail|10minutemail|tempmail|yopmail|trashmail)\./.test(email)) reasons.push('throwaway email');

  return reasons;
}

export function looksLikeSpam(input: SpamInput): boolean {
  return spamReasons(input).length > 0;
}

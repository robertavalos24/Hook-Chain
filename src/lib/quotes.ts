/** What the studio calls a saved quote, and whether a search finds it. */
import { customerRealName } from './customerName';

/** The short number on a quote's row: "#1AB2CD". */
export const quoteNumber = (quote: { id?: unknown }): string => `#${String(quote.id || '').slice(-6).toUpperCase()}`;

/** "Quote #1AB2CD for Ana Ruiz", or without the name when the customer gave none. */
export function quoteName(quote: any): string {
  const name = customerRealName(quote);
  return `Quote ${quoteNumber(quote)}${name ? ` for ${name}` : ''}`;
}

/** Whether a quote matches what was typed in the search: its number, or words on its row. "#" is only for numbers. */
export function matchesQuoteSearch(quote: any, query: string): boolean {
  const q = String(query || '').trim().toLowerCase();
  const typed = q.replace(/^#/, '');
  if (!typed) return true;
  // The number in the records holds almost any two or three digits, so it takes a good part of it to mean this quote.
  const numbers = typed.length > 3 ? [quote?.id] : [];
  const words = q === typed ? [
    customerRealName(quote) || 'No name', quote?.customerEmail, quote?.customerPhone,
    quote?.styleName, quote?.yarnDisplayLabel || quote?.yarnColorName, quote?.notes
  ] : [];
  return [...numbers, ...words].some((value) => String(value || '').toLowerCase().includes(typed));
}

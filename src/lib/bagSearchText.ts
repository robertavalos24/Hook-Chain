import { bagDetails } from './bagDetails';
import { stripBagNameArticle } from './publicMedia';

/**
 * The words a crochet bag gets in search results and link previews. The server and the
 * shop page both read these, so Google sees the same text before and after the app loads.
 */

type BagStockText = 'In stock.' | 'On hold.' | 'Sold out; we can make you another.';

const bagName = (bag: any) => stripBagNameArticle(String(bag?.name || '').replace(/^The\s+/i, '')).trim() || 'Handcrafted Crochet Bag';

/** Adds the words shoppers search for, unless the name already has them. */
export function bagSearchName(bag: any): string {
  const name = bagName(bag);
  return /crochet/i.test(name) ? name : `${name} Crochet Bag`;
}

export function bagSearchTitle(bag: any, price: number): string {
  return `${bagSearchName(bag)}${price > 0 ? ` — $${price.toFixed(2)}` : ''} | Hook & Chain • Dallas`;
}

/** The bag in plain sentences, built from its details instead of the studio's stock notes. */
export function bagSearchSummary(bag: any): string {
  const details = bagDetails(bag);
  const row = (label: string) => details.rows.find((r) => r.label === label)?.value || '';
  const style = row('Silhouette') || bagName(bag);
  const colour = row('Colour').replace(/\s*\([A-Z]\)\s*$/, '');
  const opening = `${/crochet/i.test(style) ? style : `${style} crochet bag`}${colour ? ` in ${colour}` : ''}, made by hand in Dallas, Texas.`;

  // Records without a description get a stock sentence that only repeats the opening.
  const isStockSentence = /^Crocheted by hand from T-shirt yarn|handmade crochet bag from Hook & Chain/i.test(details.prose);
  const finishes = row('Finishes').toLowerCase();
  const about = isStockSentence
    ? `T-shirt yarn${finishes ? `, ${finishes}` : ''}.`
    : details.prose.replace(/\s+/g, ' ').trim().replace(/([^.!?])$/, '$1.');

  return stripBagNameArticle([opening, about, details.size && `Size: ${details.size}.`].filter(Boolean).join(' '));
}

export function bagSearchDescription(bag: any, stock: BagStockText): string {
  const summary = bagSearchSummary(bag);
  const short = summary.length > 200 ? `${summary.slice(0, 200).replace(/\s+\S*$/, '')}…` : summary;
  return `${short} ${stock} Free shipping or Dallas studio pickup.`;
}

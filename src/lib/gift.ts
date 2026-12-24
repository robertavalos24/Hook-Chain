/** Gift add-on: a gift bag and a handwritten note. Shared by the shop and the server so the price always matches. */
export const GIFT_FEE = 10;
export const GIFT_FEE_LABEL = 'Gift wrap & note';

/** A gift note as it is kept: plain text, one short paragraph. */
export const cleanGiftNote = (typed: unknown): string =>
  String(typed || '')
    .replace(/[\u0000-\u001f\u007f\s]+/g, ' ')
    .trim()
    .slice(0, 200);

/** What an order's notes say when it is a gift. */
export const giftLine = (note: string): string => `${GIFT_FEE_LABEL} (+$${GIFT_FEE})${note ? ` - note: "${note}"` : ''}`;

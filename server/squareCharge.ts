/**
 * Charges a card through Square, once. The sale's number is Square's key for the payment: asked again with it,
 * Square gives back the payment it has already taken and charges nothing.
 */
export interface SquareAccount {
  baseUrl: string;
  accessToken: string;
  locationId: string;
}

export interface CardPayment {
  /** The sale's number, at most 40 characters. The payment carries it in Square too. */
  orderId: string;
  /** What Square's card form made of the card. It is good for one payment. */
  sourceId: string;
  amount: number;
  /** Where Square sends its own receipt. */
  email?: string;
  note: string;
}

export type CardResult =
  | { card: "charged"; paymentId: string; receiptUrl: string }
  | { card: "not charged"; reason: string }
  /** Nobody knows. It is safe to ask again with the same number. */
  | { card: "unclear" };

/** Not a clear no. Square has seen the card or the number before, and may have charged it then, or it has trouble itself. */
const NOT_A_NO = ["CARD_TOKEN_USED", "SOURCE_USED", "IDEMPOTENCY_KEY_REUSED", "TEMPORARY_ERROR"];
/** Refusals that are about how busy things are, not about the card. */
const TRY_LATER = [408, 409, 429];

/** Square writes its reasons for developers. These are the ones the person with the card can do something about. */
const IN_WORDS: Array<[RegExp, string]> = [
  [/CVV/, "The card's security code doesn't match."],
  [/ADDRESS_VERIFICATION|AVS|POSTAL_CODE/, "The ZIP code doesn't match the card."],
  [/INSUFFICIENT_FUNDS/, "There isn't enough money on the card."],
  [/CARD_EXPIRED|EXPIRATION/, "The card has expired, or its date was typed wrong."],
  [/TOKEN_EXPIRED|SOURCE_EXPIRED/, "That took too long. Type the card in again."],
  [/PAN_FAILURE|INVALID_ACCOUNT|INVALID_CARD/, "The card number isn't right."],
  [/SUPPORTED/, "That kind of card can't be used here."]
];

function refusalInWords({ category, code, detail }: any): string {
  const known = IN_WORDS.find(([codes]) => codes.test(String(code)));
  if (known) return known[1];
  // Anything that isn't about the card is about how the shop is set up with Square: whoever looks into it needs Square's words
  return category === "PAYMENT_METHOD_ERROR" ? "The card was declined. Try another one." : `Square refused the payment: ${detail || code}`;
}

export async function chargeCard(
  square: SquareAccount,
  payment: CardPayment,
  { send = fetch, answerWithin = 20_000 }: { send?: typeof fetch; answerWithin?: number } = {}
): Promise<CardResult> {
  const ask = async (): Promise<CardResult> => {
    const answer = await send(`${square.baseUrl}/v2/payments`, {
      method: "POST",
      headers: { "Square-Version": "2024-05-15", Authorization: `Bearer ${square.accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        source_id: payment.sourceId,
        idempotency_key: payment.orderId,
        reference_id: payment.orderId,
        amount_money: { amount: Math.round(payment.amount * 100), currency: "USD" },
        location_id: square.locationId,
        buyer_email_address: payment.email || undefined,
        note: payment.note.slice(0, 500)
      }),
      signal: AbortSignal.timeout(answerWithin)
    });
    const { payment: made, errors } = (await answer.json()) as any;
    if (answer.ok && made?.id && !errors) return { card: "charged", paymentId: String(made.id), receiptUrl: String(made.receipt_url || "") };
    const [no] = Array.isArray(errors) ? errors : [];
    const saidNo = no && answer.status >= 400 && answer.status < 500 && !TRY_LATER.includes(answer.status) && !NOT_A_NO.includes(no.code);
    return saidNo ? { card: "not charged", reason: refusalInWords(no) } : { card: "unclear" };
  };
  const noAnswer = (err: any): CardResult => {
    console.warn(`[Square] No answer about ${payment.orderId}:`, err?.message || err);
    return { card: "unclear" };
  };
  const first = await ask().catch(noAnswer);
  return first.card === "unclear" ? ask().catch(noAnswer) : first;
}

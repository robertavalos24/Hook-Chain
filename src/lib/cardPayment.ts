/**
 * Paying on the website. The customer presses once and their card is charged once: an order has its number before it
 * is sent, so when the answer gets lost the same order is sent again, until somebody knows what became of it.
 */
import { newOrderNumber, type WebsiteOrder } from './orderNumber';
import { readReply } from './studioSave';
import { within } from './timeLimit';

/** Where each kind of order is paid. */
const PAID_AT: Record<WebsiteOrder, string> = {
  ready: '/api/ready-made/checkout',
  again: '/api/ready-made/remake-checkout',
  custom: '/api/commission/checkout',
  leather: '/api/leather/checkout',
  preorder: '/api/leather/preorder'
};

/** A paid order, as the shop answers it. */
export interface PaidOrder {
  orderId: string;
  bagName?: string;
  receiptUrl?: string;
  /** What is still to pay, for a deposit. */
  balanceDue?: number;
  /** False when the shop's records didn't take it. The studio gets it by email then and writes it down by hand. */
  saved?: boolean;
}

export interface Payment {
  kind: WebsiteOrder;
  /** Square's card form, or a wallet's button. */
  method: { tokenize(): Promise<any> };
  /** The wallet's name, such as "Google Pay". A typed card has none. */
  wallet?: string;
  /** What is bought, by whom, and for how much. */
  order: Record<string, unknown>;
  onPaid(order: PaidOrder): void;
  /** Every preorder place is taken. Without this the customer reads the shop's own sentence about it. */
  onFull?(): void;
}

export interface PaymentState {
  /**
   * reading: the card is read, or the wallet's window is open. charging: the order is sent. checking: the answer didn't
   * come or wasn't clear, and the shop is asked again. unclear: still nobody knows, and the customer can ask once more.
   */
  step: 'idle' | 'reading' | 'charging' | 'checking' | 'unclear';
  /** What stands in the way, in words for the customer. */
  problem: string;
}

/** What Square made of the card, good for one payment. Or what to tell the customer when there is nothing to charge. */
async function read({ method, wallet }: Payment): Promise<{ token: string } | { problem: string }> {
  const closed = `${wallet} closed before the payment went through. Nothing was charged. Try again or pay by card.`;
  try {
    // Asked for in the moment of the press: a wallet only opens its window then, and may stay open for a while
    const reading = method.tokenize();
    const { status, token, errors } = await (wallet ? reading : within(30_000, reading));
    if (status === 'OK' && token) return { token };
    if (wallet) return { problem: closed };
    // Square calls each box of an empty form "not valid"
    const isEmpty = ['cardNumber', 'cvv', 'expirationDate'].every((box) => errors?.some((error: any) => error?.field === box));
    const reasons = (errors || []).map((error: any) => String(error?.message || '').replace(/\.$/, '')).filter(Boolean);
    return { problem: reasons.length && !isEmpty ? `Check your card details: ${reasons.join(', ')}.` : 'Enter your card number, expiry date and security code.' };
  } catch (err: any) {
    console.warn('[Checkout] The card or wallet could not be read:', err);
    if (/afterpay/i.test(String(err?.name))) return { problem: 'Afterpay isn’t available for this total. Please pay by card instead.' };
    return { problem: wallet ? closed : 'The card couldn’t be read. Nothing was charged. Try again, or message us and we’ll help.' };
  }
}

/** The payments of one checkout, one at a time. `show` is told whenever something changes. */
export function createPayments(show: (state: PaymentState) => void) {
  let step: PaymentState['step'] = 'idle';
  let presses = 0;
  let unsettled: { payment: Payment; body: Record<string, unknown> } | undefined;

  const go = (next: PaymentState['step'], problem = '') => {
    step = next;
    show({ step, problem });
  };

  /** Sends the order after each of these pauses in seconds, until there is a clear answer. */
  const settle = async ({ payment, body }: NonNullable<typeof unsettled>, pauses: number[], otherwise = '') => {
    for (const pause of pauses) {
      if (pause) await new Promise((done) => setTimeout(done, pause * 1000));
      const { ok, body: answer } = await readReply(
        fetch(PAID_AT[payment.kind], {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          // `again`: it was sent before, and the card may have been charged for it
          body: JSON.stringify(step === 'charging' ? body : { ...body, again: true }),
          signal: AbortSignal.timeout?.(60_000)
        })
      );
      if (ok && answer.orderId) {
        go('idle');
        return payment.onPaid(answer);
      }
      if (answer?.card === 'not charged') {
        const isFull = answer.full && payment.onFull;
        go('idle', isFull ? '' : answer.error);
        return isFull && payment.onFull();
      }
      go('checking');
    }
    go('unclear', otherwise);
  };

  return {
    /** One press on "Pay" or on a wallet's button. While a payment is under way or unsettled, it does nothing. */
    async pay(payment: Payment) {
      if (step !== 'idle') return;
      const press = ++presses;
      go('reading');
      const card = await read(payment);
      if (press !== presses) return;
      if ('problem' in card) return go('idle', card.problem);
      unsettled = { payment, body: { ...payment.order, orderId: newOrderNumber(payment.kind), sourceId: card.token } };
      go('charging');
      await settle(unsettled, [0, 2, 6]);
    },
    async checkAgain() {
      if (step !== 'unclear') return;
      go('checking');
      await settle(unsettled, [0], 'Still no answer. Try again in a minute, or message us.');
    },
    /** The page's own reason why it can't be paid yet. */
    say(problem: string) {
      if (step === 'idle') go('idle', problem);
    },
    /** The checkout is closed. A card that was still being read isn't charged any more; an order that is sent is seen through. */
    giveUp() {
      if (step !== 'reading') return;
      presses++;
      go('idle');
    }
  };
}

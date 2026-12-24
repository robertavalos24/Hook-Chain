import { useEffect, useRef, useState } from 'react';
import { initializeSquarePayments } from '../utils/squarePayment';
import { createPayments, type Payment, type PaymentState } from './cardPayment';
import { within } from './timeLimit';

/** Something the page still asks for: whether it is missing, what to say about it, and the box to put the cursor in. */
export type Need = [isMissing: boolean, problem: string, box: string];

/** What an email box can lack. */
export const emailNeeds = (email: string, box: string): Need[] => [
  [!email.trim(), 'Add your email so we can send your receipt.', box],
  [!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()), 'That email address doesn’t look right. Please check it.', box]
];

interface Options {
  /** What is being bought, as an id. Empty while nothing can be paid. The card form is put in once for each. */
  opened: string;
  /** What is due today, and what the wallets call it. */
  due: number;
  label: string;
  /** The places in the page for Square's card form, and for the wallet buttons that Square draws. */
  places: { card: string; google: string; afterpay?: string };
  /** In the order of the page: the first one that is missing is asked for. */
  needs: Need[];
  /** Something else is going on with it, such as a hold. Nothing can be paid meanwhile. */
  isPaused?: boolean;
  payment: Omit<Payment, 'method' | 'wallet'>;
}

const NO_WALLETS = { apple: false, google: false, afterpay: false };
const BUTTON: Partial<Record<PaymentState['step'], string>> = {
  reading: 'Processing payment…',
  charging: 'Processing payment…',
  checking: 'Checking your payment…',
  unclear: 'Check my payment'
};

/** Square's card form and wallet buttons in a checkout, and the payment made with them. */
export function useCheckout(options: Options) {
  const [{ step, problem }, show] = useState<PaymentState>({ step: 'idle', problem: '' });
  const [payments] = useState(() => createPayments(show));
  const [form, setForm] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [wallets, setWallets] = useState(NO_WALLETS);
  const [tries, setTries] = useState(0);
  const card = useRef<any>(null);
  const applePay = useRef<(() => void) | null>(null);
  // The buttons are put in once; what they pay is what the page says at the moment they are pressed
  const page = useRef(options);
  page.current = options;

  const total = () => ({ amount: page.current.due.toFixed(2), label: page.current.label });

  /** Whether it can be paid for. If not, the customer reads why, and the cursor goes to the box that is still empty. */
  const hasEverything = () => {
    const { needs, due } = page.current;
    const [, missing, box] = needs.find(([isMissing]) => isMissing) || [];
    if (!missing && due > 0) return true;
    payments.say(missing || 'This code takes off the whole price, so there’s nothing to pay here. Message us and we’ll set your order up.');
    const place = box && document.getElementById(box);
    if (place) {
      place.scrollIntoView({ behavior: 'smooth', block: 'center' });
      place.focus({ preventScroll: true });
    }
    return false;
  };

  const pay = (method: Payment['method'], wallet?: string) => {
    const { due, payment, isPaused } = page.current;
    if (!isPaused && hasEverything()) void payments.pay({ ...payment, order: { ...payment.order, amount: due }, method, wallet });
  };

  // Once the customer changes something, an earlier "add your…" no longer applies
  const typed = JSON.stringify([options.payment.order, options.needs]);
  useEffect(() => payments.say(''), [typed]);

  const missing = options.needs.find(([isMissing, sentence]) => isMissing && sentence === problem)?.[2];

  const { opened } = options;
  useEffect(() => {
    if (!opened) return;
    let isOpen = true;
    const { places } = page.current;
    const parts: any[] = [];
    const takeOut = (part: any) => void Promise.resolve().then(() => part.destroy?.()).catch(() => {});
    /** Keeps what Square made, to take it out again. Once the checkout is closed, nothing more is put in the page. */
    const keep = async (making: Promise<any>) => {
      const part = await making;
      if (!isOpen) {
        takeOut(part);
        throw new Error('The checkout was closed.');
      }
      parts.push(part);
      return part;
    };

    const putIn = async () => {
      const square = (await initializeSquarePayments()).payments;
      const form = await keep(
        square.card({
          style: {
            input: { backgroundColor: '#FFFFFF', color: '#1C1814', fontSize: '16px' },
            'input::placeholder': { color: '#A8A29E' },
            '.input-container.is-focus': { borderColor: '#7A5D33' }
          }
        })
      );
      await within(30_000, form.attach(`#${places.card}`));
      if (!isOpen) return;
      card.current = form;
      setForm('ready');

      const request = (more = {}) => {
        const asked = square.paymentRequest({ countryCode: 'US', currencyCode: 'USD', total: total(), ...more });
        let shown = JSON.stringify(total());
        /** What a press on a wallet's button does. Its window has to show what is due at that moment. */
        const paying = (name: string, wallet: any) => () =>
          pay({
            tokenize: () => {
              if (shown !== JSON.stringify(total()) && !asked.update({ total: total() })) throw new Error('The wallet kept the old amount.');
              shown = JSON.stringify(total());
              return wallet.tokenize();
            }
          }, name);
        return { asked, paying };
      };
      /** A wallet is offered where Square and the device allow it, and for an amount it takes. Elsewhere its button isn't there. */
      const offer = async (name: keyof typeof NO_WALLETS, make: () => Promise<unknown>) => {
        try {
          await make();
          if (isOpen) setWallets((all) => ({ ...all, [name]: true }));
        } catch (err) {
          console.info(`[Checkout] No ${name} here:`, err);
        }
      };
      const onPress = (place: string, press: () => void) => {
        const button = document.getElementById(place);
        button?.addEventListener('click', press);
        parts.push({ destroy: () => button?.removeEventListener('click', press) });
      };

      await offer('apple', async () => {
        const { asked, paying } = request();
        applePay.current = paying('Apple Pay', await keep(square.applePay(asked)));
      });
      await offer('google', async () => {
        const { asked, paying } = request();
        const wallet = await keep(square.googlePay(asked));
        await wallet.attach(`#${places.google}`, { buttonSizeMode: 'fill', buttonColor: 'black' });
        onPress(places.google, paying('Google Pay', wallet));
      });
      if (!places.afterpay) return;
      await offer('afterpay', async () => {
        const { asked, paying } = request({ requestShippingContact: true });
        asked.addEventListener?.('afterpay_shippingaddresschanged', () => ({
          shippingOptions: [{ id: 'free-delivery', amount: '0.00', label: 'Free shipping or Dallas pickup', taxLineItems: [{ amount: '0.00', label: 'Tax' }], total: total() }]
        }));
        const wallet = await keep(square.afterpayClearpay(asked));
        await wallet.attach(`#${places.afterpay}`);
        onPress(places.afterpay!, paying('Afterpay', wallet));
      });
    };

    payments.say('');
    setForm('loading');
    setWallets(NO_WALLETS);
    putIn().catch((err) => {
      if (!isOpen) return;
      console.warn('[Checkout] The card form did not load:', err);
      setForm('failed');
    });

    return () => {
      isOpen = false;
      payments.giveUp();
      card.current = null;
      applePay.current = null;
      parts.forEach(takeOut);
    };
  }, [opened, tries]);

  return {
    /** Whether Square's card form is there. */
    form,
    loadFormAgain: () => setTries((n) => n + 1),
    /** The wallets that can be used here. */
    wallets,
    payWithApple: () => applePay.current?.(),
    /** The pay button: pays with the typed card, or looks into a payment nobody knows about yet. */
    submit: () => (step === 'unclear' ? void payments.checkAgain() : card.current && pay(card.current)),
    /** What the pay button says while there is a payment. */
    buttonText: BUTTON[step],
    step,
    problem,
    /** The box that `problem` asks for, when it asks for one. */
    missing,
    say: payments.say,
    hasEverything,
    /** Nothing can be pressed. */
    isBusy: step === 'reading' || step === 'charging' || step === 'checking',
    /** The order is on its way: the checkout stays open and as it is, so that nobody has to wonder whether they paid. */
    isUnderWay: step === 'charging' || step === 'checking' || step === 'unclear'
  };
}

export type Checkout = ReturnType<typeof useCheckout>;

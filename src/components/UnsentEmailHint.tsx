import { unsentStatusEmail } from '../lib/orderStatusEmail';

interface Props {
  order: any;
  /** Opens the customer's email, with the one that didn't go already chosen. */
  onOpen: (order: any) => void;
  className?: string;
}

/** Shows on an order whose automatic "Ready for pickup" or tracking email didn't go out. */
export default function UnsentEmailHint({ order, onOpen, className = '' }: Props) {
  const kind = unsentStatusEmail(order);
  if (!kind) return null;
  return (
    <button
      type="button"
      data-testid={`order-email-hint-${order.id}`}
      onClick={() => onOpen(order)}
      className={`block mt-0.5 text-left text-rose-800 underline underline-offset-2 cursor-pointer ${className}`}
    >
      {kind === 'pickup' ? "The pickup email didn't send" : "The tracking email didn't send"}
    </button>
  );
}

const fs = require('fs');
let content = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf-8');

const stripeImport = `import { loadStripe } from '@stripe/stripe-js';\n`;
if (!content.includes('loadStripe')) {
  content = content.replace(`import React,`, stripeImport + `import React,`);
}

const checkoutFn = `
  const handleStripePayment = async (orderItem: any, orderId: string, orderData: any) => {
    try {
      const stripePubKey = import.meta.env.VITE_STRIPE_PUBLIC_KEY;
      if (!stripePubKey) return false; // Fallback to normal flow if no stripe

      const response = await fetch('/api/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: [orderItem],
          successUrl: \`\${window.location.origin}/?orderSuccess=\${orderId}\`,
          cancelUrl: \`\${window.location.origin}/\`,
        }),
      });

      const session = await response.json();
      if (session.error) {
        console.error('Stripe error:', session.error);
        return false;
      }

      if (session.url) {
        window.location.href = session.url;
        return true;
      }
      return false;
    } catch (e) {
      console.error('Failed to initiate stripe checkout', e);
      return false;
    }
  };
`;

if (!content.includes('handleStripePayment')) {
  content = content.replace('const handleReadyMadeSubmit =', checkoutFn + '\n  const handleReadyMadeSubmit =');
}

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', content);

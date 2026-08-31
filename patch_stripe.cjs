const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf-8');

const stripeImport = `import Stripe from 'stripe';\n`;
if (!content.includes('import Stripe')) {
  content = stripeImport + content;
}

const stripeInit = `
let stripeClient: Stripe | null = null;
export function getStripe(): Stripe {
  if (!stripeClient) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      throw new Error('STRIPE_SECRET_KEY environment variable is required');
    }
    stripeClient = new Stripe(key, { apiVersion: '2023-10-16' });
  }
  return stripeClient;
}

app.post('/api/create-checkout-session', async (req, res) => {
  try {
    const { items, successUrl, cancelUrl } = req.body;
    
    if (!items || !items.length) {
      return res.status(400).json({ error: 'Items array is required' });
    }

    const stripe = getStripe();
    
    const lineItems = items.map((item: any) => ({
      price_data: {
        currency: 'usd',
        product_data: {
          name: item.name,
          images: item.image ? [item.image] : [],
        },
        unit_amount: Math.round(item.price * 100),
      },
      quantity: item.quantity || 1,
    }));

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: lineItems,
      mode: 'payment',
      success_url: successUrl || \`\${req.headers.origin}/customer/checkout/success\`,
      cancel_url: cancelUrl || \`\${req.headers.origin}/customer\`,
    });

    res.json({ url: session.url });
  } catch (error: any) {
    console.error('Stripe Checkout Error:', error);
    res.status(500).json({ error: error.message });
  }
});
`;

if (!content.includes('/api/create-checkout-session')) {
  content = content.replace('// Configure Nodemailer Transporter', stripeInit + '\n// Configure Nodemailer Transporter');
}

fs.writeFileSync('server.ts', content);

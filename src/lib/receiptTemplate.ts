import { normalizeOrderPayments } from './orderPayments';

export interface ReceiptOrderData {
  id?: string;
  orderId?: string;
  orderNumber?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  recipeName?: string;
  recipeId?: string;
  bagName?: string;
  yarnColorName?: string;
  yarnColor?: string;
  totalPrice?: number;
  totalAmount?: number;
  customPrice?: number;
  amount?: number;
  total?: number;
  amountPaid?: number;
  depositAmount?: number;
  depositPaid?: number | boolean;
  balanceDue?: number;
  remainingBalance?: number;
  paymentStatus?: string;
  deliveryMethod?: string;
  shippingAddress?: string;
  shippingFee?: number;
  createdAt?: string;
  date?: string;
  items?: Array<{ name?: string; itemName?: string; quantity?: number; price?: number; color?: string }>;
  isCustom?: boolean;
  orderType?: string;
  receiptUrl?: string;
  tenderType?: string;
}

export function generatePatronReceiptHtml(order: ReceiptOrderData): string {
  const displayId = order.orderNumber || order.orderId || order.id || `HC-${Date.now().toString(36).toUpperCase()}`;
  const customerName = order.customerName || 'Valued Patron';
  const orderDate = order.createdAt || order.date
    ? new Date(order.createdAt || order.date || '').toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      })
    : new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  // Calculate total, deposit paid, and remaining balance from unified payment normalization
  const normalizedPayments = normalizeOrderPayments(order);
  const total = normalizedPayments.total;
  const depositPaidAmount = normalizedPayments.amountPaid > 0 ? normalizedPayments.amountPaid : total;
  const remainingBalanceAmount =
    normalizedPayments.amountPaid > 0 ? normalizedPayments.balanceDue : 0;
  const hasBalanceDue = remainingBalanceAmount > 0.009;
  const shippingFee = Number(order.shippingFee ?? 0);
  const deliveryMethod = (order.deliveryMethod || 'Studio Pickup (Dallas, TX 75219)').toLowerCase();
  const isShipping = deliveryMethod.includes('ship') || deliveryMethod.includes('courier');

  // Determine line items
  const lineItems: Array<{ name: string; detail: string; quantity: number; price: number }> = [];
  if (Array.isArray(order.items) && order.items.length > 0) {
    order.items.forEach((it) => {
      lineItems.push({
        name: String(it.name || it.itemName || 'Handcrafted Artisan Piece').replace(/^The\s+/i, ''),
        detail: it.color ? `Colorway: ${it.color}` : (order.yarnColorName || 'Bespoke Palette'),
        quantity: it.quantity || 1,
        price: Number(it.price || total)
      });
    });
  } else {
    lineItems.push({
      name: String(order.bagName || order.recipeName || order.recipeId || 'Signature Handcrafted Bag').replace(/^The\s+/i, ''),
      detail: order.yarnColorName || order.yarnColor ? `Colorway: ${order.yarnColorName || order.yarnColor}` : 'Bespoke Atelier Commission',
      quantity: 1,
      price: total > 0 ? (total - shippingFee > 0 ? total - shippingFee : total) : 0
    });
  }

  const itemsHtml = lineItems
    .map(
      (item) => `
        <tr>
          <td style="padding: 14px 0; border-bottom: 1px solid #E7E5E4;">
            <div style="font-family: 'Playfair Display', Georgia, serif; font-size: 15px; font-weight: 600; color: #1C1917;">
              ${item.name}
            </div>
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; color: #78716C; margin-top: 3px;">
              ${item.detail} &bull; Qty: ${item.quantity}
            </div>
          </td>
          <td style="padding: 14px 0; border-bottom: 1px solid #E7E5E4; text-align: right; vertical-align: top; font-family: 'Space Grotesk', 'Courier New', monospace; font-size: 14px; font-weight: 600; color: #1C1917;">
            $${item.price.toFixed(2)}
          </td>
        </tr>
      `
    )
    .join('');

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Hook &amp; Chain Atelier Receipt</title>
</head>
<body style="margin: 0; padding: 0; background-color: #FAF8F5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1C1917; -webkit-font-smoothing: antialiased; line-height: 1.5;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #FAF8F5; width: 100%;">
    <tr>
      <td align="center" style="padding: 36px 16px;">
        <!-- Container -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 580px; background-color: #FFFFFF; border: 1px solid #E7E5E4; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(28, 25, 23, 0.04);">
          
          <!-- Atelier Header Banner -->
          <tr>
            <td style="padding: 36px 36px 24px 36px; border-bottom: 1px solid #F5F5F4; text-align: center; background-color: #FAF9F6;">
              <div style="font-family: 'Space Grotesk', 'Courier New', monospace; font-size: 11px; letter-spacing: 0.28em; text-transform: uppercase; color: #008080; font-weight: 600; margin-bottom: 8px;">
                Dallas, Texas 75219 &bull; Slow-Fashion Atelier
              </div>
              <h1 style="margin: 0; font-family: 'Playfair Display', Georgia, serif; font-size: 28px; font-weight: 400; letter-spacing: -0.02em; color: #1C1917;">
                Hook &amp; Chain
              </h1>
              <p style="margin: 8px 0 0 0; font-family: 'Playfair Display', Georgia, serif; font-style: italic; font-size: 13px; color: #78716C;">
                Handcrafted Bespoke &amp; Ready-Made Fiber Heirlooms
              </p>
            </td>
          </tr>

          <!-- Receipt Confirmation Greeting -->
          <tr>
            <td style="padding: 32px 36px 20px 36px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td>
                    <span style="display: inline-block; padding: 4px 10px; border-radius: 9999px; background-color: #F0FDF4; border: 1px solid #BBF7D0; color: #166534; font-family: 'Space Grotesk', monospace; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 14px;">
                      &bull; Payment Confirmed &bull;
                    </span>
                    <h2 style="margin: 0 0 8px 0; font-family: 'Playfair Display', Georgia, serif; font-size: 22px; font-weight: 500; color: #1C1917;">
                      Thank you for your order, ${customerName}
                    </h2>
                    <p style="margin: 0; font-size: 13px; color: #57534E; line-height: 1.6;">
                      We have received your payment and secured your order record in our studio queue. Every stitch is crafted by hand in our Dallas studio with deliberate care and timeless fiber craftsmanship.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Order Summary Meta Grid -->
          <tr>
            <td style="padding: 0 36px 20px 36px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #FAF8F5; border: 1px solid #E7E5E4; border-radius: 8px; padding: 14px 16px;">
                <tr>
                  <td width="50%" style="vertical-align: top; padding: 4px 8px 4px 0;">
                    <div style="font-family: 'Space Grotesk', monospace; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #78716C;">
                      Order Reference
                    </div>
                    <div style="font-family: 'Space Grotesk', monospace; font-size: 13px; font-weight: 600; color: #1C1917; margin-top: 2px;">
                      #${displayId}
                    </div>
                  </td>
                  <td width="50%" style="vertical-align: top; padding: 4px 0 4px 8px;">
                    <div style="font-family: 'Space Grotesk', monospace; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #78716C;">
                      Date Placed
                    </div>
                    <div style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; font-size: 13px; font-weight: 500; color: #1C1917; margin-top: 2px;">
                      ${orderDate}
                    </div>
                  </td>
                </tr>
                <tr>
                  <td width="50%" style="vertical-align: top; padding: 10px 8px 4px 0; border-top: 1px solid #E7E5E4;">
                    <div style="font-family: 'Space Grotesk', monospace; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #78716C;">
                      Fulfillment Method
                    </div>
                    <div style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; font-size: 13px; font-weight: 500; color: #1C1917; margin-top: 2px;">
                      ${isShipping ? 'Courier Delivery' : 'Dallas Studio Pickup (75219)'}
                    </div>
                  </td>
                  <td width="50%" style="vertical-align: top; padding: 10px 0 4px 8px; border-top: 1px solid #E7E5E4;">
                    <div style="font-family: 'Space Grotesk', monospace; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #78716C;">
                      Payment Status
                    </div>
                    <div style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; font-size: 13px; font-weight: 600; color: ${hasBalanceDue ? '#B45309' : '#008080'}; margin-top: 2px;">
                      ${hasBalanceDue ? `Deposit Paid ($${depositPaidAmount.toFixed(2)})` : 'Paid In Full'}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Items Table -->
          <tr>
            <td style="padding: 0 36px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <thead>
                  <tr style="border-bottom: 2px solid #1C1917;">
                    <th align="left" style="padding-bottom: 8px; font-family: 'Space Grotesk', monospace; font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #78716C;">
                      Piece / Colorway
                    </th>
                    <th align="right" style="padding-bottom: 8px; font-family: 'Space Grotesk', monospace; font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #78716C;">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  ${itemsHtml}
                </tbody>
              </table>
            </td>
          </tr>

          <!-- Financial Breakdown -->
          <tr>
            <td style="padding: 16px 36px 24px 36px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                ${
                  shippingFee > 0
                    ? `
                  <tr>
                    <td style="padding: 4px 0; font-size: 13px; color: #78716C;">Subtotal</td>
                    <td align="right" style="padding: 4px 0; font-family: 'Space Grotesk', monospace; font-size: 13px; color: #1C1917;">
                      $${(total - shippingFee).toFixed(2)}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 4px 0; font-size: 13px; color: #78716C;">Shipping &amp; Protective Packaging</td>
                    <td align="right" style="padding: 4px 0; font-family: 'Space Grotesk', monospace; font-size: 13px; color: #1C1917;">
                      $${shippingFee.toFixed(2)}
                    </td>
                  </tr>
                `
                    : ''
                }
                <tr>
                  <td style="padding: 10px 0 0 0; font-family: 'Playfair Display', Georgia, serif; font-size: 18px; font-weight: 600; color: #1C1917; border-top: 1px solid #1C1917;">
                    ${hasBalanceDue ? 'Order Total' : 'Total Paid'}
                  </td>
                  <td align="right" style="padding: 10px 0 0 0; font-family: 'Space Grotesk', monospace; font-size: 20px; font-weight: 700; color: #008080; border-top: 1px solid #1C1917;">
                    $${total.toFixed(2)}
                  </td>
                </tr>
                ${
                  hasBalanceDue
                    ? `
                  <tr>
                    <td style="padding: 6px 0 2px 0; font-size: 13px; font-weight: 600; color: #008080;">Deposit Paid</td>
                    <td align="right" style="padding: 6px 0 2px 0; font-family: 'Space Grotesk', monospace; font-size: 14px; font-weight: 700; color: #008080;">
                      $${depositPaidAmount.toFixed(2)}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 2px 0 0 0; font-size: 13px; font-weight: 600; color: #B45309;">Remaining Balance Due</td>
                    <td align="right" style="padding: 2px 0 0 0; font-family: 'Space Grotesk', monospace; font-size: 14px; font-weight: 700; color: #B45309;">
                      $${remainingBalanceAmount.toFixed(2)}
                    </td>
                  </tr>
                `
                    : ''
                }
              </table>
            </td>
          </tr>

          <!-- Production Turnaround Notice -->
          <tr>
            <td style="padding: 0 36px 24px 36px;">
              <div style="background-color: #FAF8F5; border-left: 3px solid #008080; padding: 14px 16px; border-radius: 0 8px 8px 0;">
                <div style="font-family: 'Playfair Display', Georgia, serif; font-size: 14px; font-weight: 600; color: #1C1917; margin-bottom: 4px;">
                  Production Timeline &amp; Turnaround
                </div>
                <div style="font-size: 12px; color: #57534E; line-height: 1.6;">
                  For bespoke and made-to-order commissions, we uphold a deliberate <strong>~5–7 business days production turnaround</strong> from initial stitch casting to final tension calibration and blocking. Ready-made pieces include free shipping or Dallas studio pickup and ship within 3–5 business days.
                </div>
              </div>
            </td>
          </tr>

          <!-- Fiber & Care Guidelines -->
          <tr>
            <td style="padding: 0 36px 32px 36px;">
              <div style="border: 1px dashed #D6D3D1; background-color: #FAF9F6; padding: 16px; border-radius: 8px;">
                <div style="font-family: 'Space Grotesk', monospace; font-size: 11px; text-transform: uppercase; letter-spacing: 0.15em; color: #92400E; font-weight: 600; margin-bottom: 6px;">
                  Fiber &amp; Care Guidelines
                </div>
                <p style="margin: 0; font-size: 12px; color: #57534E; line-height: 1.65;">
                  To ensure the longevity of your handcrafted piece, we recommend gentle spot-cleaning, air-drying flat, and manual re-shaping.
                </p>
                <p style="margin: 6px 0 0 0; font-size: 11px; color: #78716C; font-style: italic;">
                  Avoid machine washing, direct heat, or wringing out fiber cords to preserve structural integrity and tension.
                </p>
              </div>
            </td>
          </tr>

          <!-- Atelier Footer -->
          <tr>
            <td style="padding: 24px 36px; background-color: #1C1917; text-align: center; color: #FAF8F5;">
              <div style="font-family: 'Playfair Display', Georgia, serif; font-size: 16px; font-weight: 400; letter-spacing: 0.05em; margin-bottom: 6px;">
                Hook &amp; Chain Atelier
              </div>
              <div style="font-size: 11px; color: #A8A29E; line-height: 1.6;">
                Dallas, Texas 75219 &bull; Independent Slow-Fashion Studio<br>
                LGBTQ+ &amp; Latinx Owned &bull; Transgender-Safe Space<br>
                Inquiries: <a href="mailto:hookanchain@gmail.com" style="color: #5EEAD4; text-decoration: none;">hookanchain@gmail.com</a>
              </div>
              <div style="margin-top: 14px; font-family: 'Space Grotesk', monospace; font-size: 10px; color: #78716C; letter-spacing: 0.1em; text-transform: uppercase;">
                hookandchain.co &bull; All Rights Reserved
              </div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

export function generatePatronReceiptPlainText(order: ReceiptOrderData): string {
  const displayId = order.orderNumber || order.orderId || order.id || 'N/A';
  const customerName = order.customerName || 'Valued Patron';
  const normalizedPayments = normalizeOrderPayments(order);
  const total = normalizedPayments.total;
  const depositPaidAmount = normalizedPayments.amountPaid > 0 ? normalizedPayments.amountPaid : total;
  const remainingBalanceAmount =
    normalizedPayments.amountPaid > 0 ? normalizedPayments.balanceDue : 0;
  const hasBalanceDue = remainingBalanceAmount > 0.009;
  const deliveryMethod = order.deliveryMethod || 'Dallas Studio Pickup (75219)';

  return `
HOOK & CHAIN ATELIER
Dallas, Texas 75219 | Slow-Fashion Studio
hookandchain.co

OFFICIAL PATRON RECEIPT - PAYMENT CONFIRMED
---------------------------------------------------------
Order Reference: #${displayId}
Customer: ${customerName}
Delivery Method: ${deliveryMethod}
Order Total: $${total.toFixed(2)}
Deposit Paid: $${depositPaidAmount.toFixed(2)}${hasBalanceDue ? `\nRemaining Balance: $${remainingBalanceAmount.toFixed(2)}` : ''}

Piece: ${String(order.bagName || order.recipeName || 'Handcrafted Artisan Bag').replace(/^The\s+/i, '')}
Colorway: ${order.yarnColorName || order.yarnColor || 'Bespoke Palette'}

PRODUCTION TIMELINE:
For bespoke and made-to-order commissions, we uphold a deliberate ~5–7 business days production turnaround. Ready-made pieces include free shipping or Dallas studio pickup and ship within 3–5 business days.

FIBER & CARE GUIDELINES:
To ensure the longevity of your handcrafted piece, we recommend gentle spot-cleaning, air-drying flat, and manual re-shaping.

Questions or custom studio inquiries?
Email: hookanchain@gmail.com
Dallas, TX 75219
  `.trim();
}

/** Link to the buyer review page for this order. */
export function reviewLinkFor(order: ReceiptOrderData): string {
  const id = String(order.id || order.orderId || '').trim();
  return `https://hookandchain.co/review/${encodeURIComponent(id)}`;
}

export function generateReviewRequestHtml(order: ReceiptOrderData): string {
  const customerName = order.customerName || 'Valued Patron';
  const displayId = order.orderNumber || order.orderId || order.id || 'N/A';
  const pieceName = String(order.bagName || order.recipeName || 'handcrafted Hook & Chain piece').replace(/^The\s+/i, '');

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>How is your new bag? - Hook & Chain</title>
</head>
<body style="margin: 0; padding: 0; background-color: #FAF8F5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1C1917; line-height: 1.6;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #FAF8F5; width: 100%;">
    <tr>
      <td align="center" style="padding: 36px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 580px; background-color: #FFFFFF; border: 1px solid #E7E5E4; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(28, 25, 23, 0.04);">
          <tr>
            <td style="padding: 36px 36px 24px 36px; border-bottom: 1px solid #F5F5F4; text-align: center; background-color: #FAF9F6;">
              <div style="font-family: 'Space Grotesk', monospace; font-size: 11px; letter-spacing: 0.28em; text-transform: uppercase; color: #008080; font-weight: 600; margin-bottom: 8px;">
                Dallas, Texas 75219 &bull; Slow-Fashion Atelier
              </div>
              <h1 style="margin: 0; font-family: 'Playfair Display', Georgia, serif; font-size: 26px; font-weight: 400; color: #1C1917;">
                Hook &amp; Chain
              </h1>
              <p style="margin: 6px 0 0 0; font-family: 'Playfair Display', Georgia, serif; font-style: italic; font-size: 13px; color: #78716C;">
                Deliberate Craftsmanship &bull; Order #${displayId}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding: 32px 36px;">
              <h2 style="margin: 0 0 14px 0; font-family: 'Playfair Display', Georgia, serif; font-size: 20px; font-weight: 500; color: #1C1917;">
                How is your new ${pieceName}, ${customerName}?
              </h2>
              <p style="margin: 0 0 16px 0; font-size: 13px; color: #57534E; line-height: 1.7;">
                We hope your piece arrived safely and has quickly found a cherished place in your wardrobe. Every stitch was cast by hand in our Dallas workshop with careful tension and structural integrity.
              </p>
              <div style="background-color: #FAF8F5; border-left: 3px solid #008080; padding: 16px; border-radius: 0 8px 8px 0; margin-bottom: 24px;">
                <p style="margin: 0; font-size: 13px; color: #1C1917; font-weight: 500;">
                  As an independent artisan atelier, patron photos and feedback mean the world to us.
                </p>
                <p style="margin: 8px 0 0 0; font-size: 12px; color: #78716C;">
                  If you have a quick moment, leave a short review. It appears on the shop once we’ve read it. You can also reply to this email with a photo of your bag in action.
                </p>
                <p style="margin: 18px 0 0;">
                  <a href="${reviewLinkFor(order)}" style="display: inline-block; background-color: #1C1814; color: #F5F0E8; text-decoration: none; padding: 12px 26px; font-size: 13px; letter-spacing: 0.12em; text-transform: uppercase;">Leave a review</a>
                </p>
              </div>
              <p style="margin: 0; font-size: 12px; color: #78716C;">
                Thank you for supporting deliberate, independent slow fashion.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding: 24px 36px; background-color: #1C1917; text-align: center; color: #FAF8F5;">
              <div style="font-family: 'Playfair Display', Georgia, serif; font-size: 14px; margin-bottom: 6px;">
                Hook &amp; Chain Atelier
              </div>
              <div style="font-size: 11px; color: #A8A29E; line-height: 1.6;">
                Dallas, Texas 75219 &bull; Inquiries: hookanchain@gmail.com
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

export function generateReviewRequestPlainText(order: ReceiptOrderData): string {
  const customerName = order.customerName || 'Valued Patron';
  const displayId = order.orderNumber || order.orderId || order.id || 'N/A';
  const pieceName = String(order.bagName || order.recipeName || 'handcrafted Hook & Chain piece').replace(/^The\s+/i, '');

  return `
HOOK & CHAIN ATELIER
Dallas, Texas 75219 | Slow-Fashion Studio
hookandchain.co

Order Reference: #${displayId}

Hi ${customerName},

We hope you are loving your new ${pieceName}!

Every stitch was cast by hand in our Dallas studio with deliberate care and craftsmanship. As an independent artisan workshop, patron reviews and photos mean the world to us.

If you have a quick moment, leave a short review here:
${reviewLinkFor(order)}

You can also reply to this email with a photo of your bag in action.

Thank you for supporting slow fashion,
Hook & Chain Atelier
Dallas, TX 75219
  `.trim();
}


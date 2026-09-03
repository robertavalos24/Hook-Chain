import { Order, Recipe, Material } from '../types';

export interface OwnerNotificationData {
  to: string[];
  subject: string;
  text: string;
  html: string;
}

export interface CustomerNotificationData {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export const DEFAULT_OWNER_EMAILS = ['hookanchain@gmail.com', 'robertavalos24@gmail.com'];

function escapeHtml(str: string): string {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Builds rich text and HTML email content to notify the customer
 * when their 48-hour reservation hold is created.
 */
export function buildCustomerReservationEmail(
  order: Order,
  recipe?: Recipe,
  material?: Material
): CustomerNotificationData {
  const isReadyMade = !recipe && Boolean(material) || order.notes?.toLowerCase().includes('ready-made') || order.yarnColorName === 'As Shown';
  const bagName = (order as any).bagName || recipe?.name || material?.name || 'Handcrafted Bag';
  const orderRef = (order.id || '').slice(-6).toUpperCase();
  const rawCustomerName = order.customerName?.trim() || 'Valued Customer';
  const customerName = escapeHtml(rawCustomerName);
  const customerEmail = order.customerEmail?.trim() || (order.customerContact?.includes('@') ? order.customerContact.trim() : '');

  const colorway = order.yarnColorName || (order as any).yarnColor || (isReadyMade ? 'As Shown' : 'Custom');
  const isShipping = order.deliveryMethod === 'shipping';
  const shippingFee = Number(order.shippingFee) || (isShipping ? 10 : 0);

  let basePrice = 0;
  if (order.customPrice !== undefined && order.customPrice !== null) {
    basePrice = Number(order.customPrice);
  } else if (material) {
    basePrice = (material.retailSurcharge || 0) + (material.unitCost || 0);
  } else if (recipe?.retailPrice) {
    basePrice = typeof recipe.retailPrice === 'number' ? recipe.retailPrice : (parseFloat(String(recipe.retailPrice)) || 0);
  }
  const totalPrice = basePrice + shippingFee;

  const expiryDateFormatted = order.reservationExpiresAt
    ? new Date(order.reservationExpiresAt).toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      })
    : '48 Hours from now';

  const subject = `⏳ 48-Hour Hold Confirmed: Your Handcrafted ${bagName} is on hold!`;

  const text = `
========================================
⏳ 48-HOUR RESERVATION HOLD CONFIRMED
========================================

Hi ${rawCustomerName},

Thank you for choosing Hook & Chain! We have placed your one-of-a-kind handcrafted bag on a complimentary 48-hour reservation hold.

HOLD SUMMARY:
• Hold Reference: #${orderRef}
• Bag Model: ${bagName}
• Colorway / Selection: ${colorway}
• Hold Expires: ${expiryDateFormatted}
• Fulfillment: ${isShipping ? 'Shipping (+$10.00 Flat Rate)' : 'Local Pickup (Free)'}
• Amount Due Upon Pickup/Checkout: $${totalPrice.toFixed(2)}

ZERO OBLIGATION / NO UPFRONT CHARGE:
This piece has been set aside exclusively under your name. No payment was collected today. You can pay when picking up in person, or reach out to us if you need to finalize delivery.

${order.notes ? `YOUR NOTES:\n"${order.notes}"\n` : ''}
If you have any questions or need more time, simply reply to this email!

With care,
Hook & Chain Handcrafted Studio
hookanchain@gmail.com
`.trim();

  const logoUrl = "https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/LOGO.jpg";
  const iconUrl = "https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/ICON.jpg";

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f7f6f4; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #292524; -webkit-font-smoothing: antialiased;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #f7f6f4; padding: 24px 12px;">
    <tr>
      <td align="center">
        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e7e5e4; box-shadow: 0 4px 12px rgba(0,0,0,0.04);">
          
          <!-- Logo Brand Header -->
          <tr>
            <td style="background-color: #ffffff; padding: 24px 32px; text-align: center; border-bottom: 1px solid #f5f5f4;">
              <a href="#" style="text-decoration: none; display: inline-block;">
                <img src="${logoUrl}" onerror="this.src='https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/logo.svg'" alt="Hook &amp; Chain" style="display: block; max-height: 52px; height: 52px; width: auto; margin: 0 auto; border: 0;" />
              </a>
              <div style="font-family: Georgia, serif; font-size: 13px; font-weight: 600; letter-spacing: 0.15em; color: #78350f; text-transform: uppercase; margin-top: 6px;">
                Handcrafted Studio
              </div>
            </td>
          </tr>

          <!-- Header Banner -->
          <tr>
            <td style="background-color: #78350f; padding: 28px 32px; text-align: left;">
              <table width="100%" border="0" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <span style="display: inline-block; background-color: #fde68a; color: #78350f; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; padding: 4px 10px; border-radius: 6px; margin-bottom: 8px;">
                      48-Hour Reservation Hold
                    </span>
                    <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 700; letter-spacing: -0.02em;">
                      Your Bag is on Hold!
                    </h1>
                    <p style="margin: 4px 0 0 0; color: #fef3c7; font-size: 13px;">
                      Hold Reference <strong style="color: #ffffff;">#${orderRef}</strong> &bull; Held for ${customerName}
                    </p>
                  </td>
                  <td align="right" style="vertical-align: top;">
                    <span style="font-size: 34px;">⏳</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Expiration Callout Bar -->
          <tr>
            <td style="background-color: #fffbeb; padding: 14px 32px; border-bottom: 1px solid #fde68a;">
              <p style="margin: 0; font-size: 13px; font-weight: 600; color: #92400e;">
                ⏰ Exclusively reserved for you until: <strong style="color: #78350f;">${escapeHtml(expiryDateFormatted)}</strong>
              </p>
            </td>
          </tr>

          <!-- Main Content Body -->
          <tr>
            <td style="padding: 28px 32px;">
              <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.5; color: #44403c;">
                Hi <strong>${customerName}</strong>,
              </p>
              <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #57534e;">
                Great news! We have set aside your handcrafted <strong>${escapeHtml(bagName)}</strong> in our studio. No upfront payment was required today—your bag is securely locked under your name for the next 48 hours.
              </p>

              <!-- Bag Details Box -->
              <div style="background-color: #fafaf9; border: 1px solid #e7e5e4; border-radius: 12px; padding: 18px 20px; margin-bottom: 24px;">
                <h3 style="margin: 0 0 12px 0; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: #78716c; font-weight: 700; border-bottom: 1px solid #e7e5e4; padding-bottom: 6px;">
                  👜 Reserved Item Details
                </h3>
                <table width="100%" border="0" cellspacing="0" cellpadding="0" style="font-size: 14px;">
                  <tr>
                    <td style="padding: 5px 0; color: #78716c; width: 140px;">Bag Model:</td>
                    <td style="padding: 5px 0; color: #1c1917; font-weight: 700;">${escapeHtml(bagName)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 5px 0; color: #78716c;">Colorway:</td>
                    <td style="padding: 5px 0; color: #1c1917; font-weight: 600;">${escapeHtml(colorway)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 5px 0; color: #78716c;">Fulfillment:</td>
                    <td style="padding: 5px 0; color: #1c1917; font-weight: 600;">
                      ${isShipping ? '🚚 Shipping (+$10.00 Flat Rate)' : '🛍️ Local Pickup (Free)'}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0 0 0; color: #78716c; font-weight: 600; border-top: 1px dashed #e7e5e4;">Total Due at Pickup:</td>
                    <td style="padding: 8px 0 0 0; color: #78350f; font-weight: 800; font-size: 16px; border-top: 1px dashed #e7e5e4;">
                      $${totalPrice.toFixed(2)}
                    </td>
                  </tr>
                </table>
              </div>

              <!-- Next Steps -->
              <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 14px 18px; margin-bottom: 20px;">
                <p style="margin: 0 0 4px 0; font-size: 12px; font-weight: 700; color: #166534; text-transform: uppercase; letter-spacing: 0.05em;">
                  ✨ Next Steps
                </p>
                <p style="margin: 0; font-size: 13px; color: #14532d; line-height: 1.5;">
                  We will hold this bag until <strong>${escapeHtml(expiryDateFormatted)}</strong>. You can arrange pickup with us, or reply directly to this email to coordinate shipping/payment.
                </p>
              </div>

              <!-- Live Order Progress Tracker Button -->
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-bottom: 24px; text-align: center;">
                <tr>
                  <td align="center">
                    <a href="https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/?mode=track&orderId=${order.id}" target="_blank" style="display: inline-block; background-color: #78350f; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 14px 28px; border-radius: 10px; box-shadow: 0 2px 5px rgba(120,53,15,0.2);">
                      🔍 Track Your Reservation &amp; Hold Live &rarr;
                    </a>
                    <p style="margin: 8px 0 0 0; font-size: 12px; color: #78716c;">
                      Reference Code: <strong style="color: #1c1917; font-family: monospace;">#${orderRef}</strong>
                    </p>
                  </td>
                </tr>
              </table>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #fafaf9; border-top: 1px solid #e7e5e4; padding: 20px 32px; text-align: center;">
              
              <div style="margin-bottom: 12px;">
                <img src="${iconUrl}" onerror="this.src='https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/icon.svg'" alt="H&C" style="display: inline-block; height: 32px; width: 32px; border-radius: 50%;" />
              </div>
              <p style="margin: 0 0 4px 0; font-size: 13px; font-weight: 600; color: #44403c;">
                Hook &amp; Chain Handcrafted Studio
              </p>
              <p style="margin: 0; font-size: 12px; color: #a8a29e;">
                Questions? Reply to this email or reach us at <a href="mailto:hookanchain@gmail.com" style="color: #78350f; text-decoration: none; font-weight: 600;">hookanchain@gmail.com</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`.trim();

  return {
    to: customerEmail,
    subject,
    text,
    html
  };
}

/**
 * Builds rich text and HTML email content to notify the owners
 * when any order (custom commission or ready-made bag) is placed.
 */
export function buildOwnerOrderNotification(
  order: Order,
  recipe?: Recipe,
  material?: Material,
  ownerEmails: string[] = DEFAULT_OWNER_EMAILS,
  materials?: Material[]
): OwnerNotificationData {
  const isReadyMade = !recipe && Boolean(material) || order.notes?.toLowerCase().includes('ready-made') || order.yarnColorName === 'As Shown';
  const bagName = (order as any).bagName || recipe?.name || material?.name || 'Handcrafted Bag';
  const orderRef = (order.id || '').slice(-6).toUpperCase();
  const orderDate = order.date || new Date().toISOString().split('T')[0];

  // Determine Customer Contacts
  const rawCustomerName = order.customerName?.trim() || 'Anonymous Customer';
  const customerName = escapeHtml(rawCustomerName);
  const customerEmail = order.customerEmail?.trim() || (order.customerContact?.includes('@') ? order.customerContact.trim() : '');
  const customerPhone = (order as any).customerPhone || (!order.customerContact?.includes('@') && order.customerContact?.trim() ? order.customerContact.trim() : '');

  // Fulfillment & Pricing
  const isShipping = order.deliveryMethod === 'shipping';
  const shippingFee = Number(order.shippingFee) || (isShipping ? 10 : 0);
  
  let basePrice = 0;
  if (order.customPrice !== undefined && order.customPrice !== null) {
    basePrice = Number(order.customPrice);
  } else if ((order as any).finalPrice !== undefined && (order as any).finalPrice !== null) {
    basePrice = Number((order as any).finalPrice);
  } else if (recipe?.retailPrice) {
    basePrice = typeof recipe.retailPrice === 'number' ? recipe.retailPrice : (parseFloat(String(recipe.retailPrice)) || 0);
  } else if (material) {
    basePrice = (material.retailSurcharge || 0) + (material.unitCost || 0);
  }
  const totalPrice = basePrice + shippingFee;

  const colorway = order.yarnColorName || (order as any).yarnColor || (isReadyMade ? 'As Shown' : 'Custom');
  const yarnType = order.yarnType || material?.yarnType || '';

  // Subject line & type tag
  const isReservation = Boolean(order.isReservation);
  const expiryFormatted = order.reservationExpiresAt
    ? new Date(order.reservationExpiresAt).toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      })
    : '48 Hours';

  const orderTypeTag = isReservation 
    ? '48-Hour Hold Reservation'
    : (isReadyMade ? 'Ready-Made Bag' : 'Custom Commission');

  // Check material deficits for owner warning alert
  let deficitAlertHtml = '';
  let deficitAlertText = '';
  if (recipe && materials && materials.length > 0) {
    const materialsNeeded = order.actualMaterials || recipe.materials || [];
    const missing: string[] = [];
    materialsNeeded.forEach(rm => {
      const mat = materials.find(m => m.id === rm.materialId);
      if (mat) {
        const availableStock = mat.stock || 0;
        if (availableStock < rm.quantity) {
          missing.push(`${mat.name} (Short by ${(rm.quantity - availableStock).toFixed(1)} ${mat.unit || 'units'})`);
        }
      } else {
        missing.push(`Unknown Material: ${rm.materialId}`);
      }
    });
    if (missing.length > 0) {
      deficitAlertText = `⚠️ WARNING: This order has missing/deficit materials:\n${missing.map(m => `  - ${m}`).join('\n')}\n\n`;
      deficitAlertHtml = `
        <div style="background-color: #fef2f2; border: 1px solid #fca5a5; border-left: 4px solid #ef4444; border-radius: 8px; padding: 12px 16px; margin-bottom: 24px;">
          <p style="margin: 0 0 4px 0; font-size: 12px; font-weight: 700; text-transform: uppercase; color: #b91c1c; letter-spacing: 0.05em;">
            ⚠️ Missing / Deficit Materials Alert
          </p>
          <ul style="margin: 0; padding-left: 20px; font-size: 13px; color: #991b1b; line-height: 1.5; margin-top: 6px;">
            ${missing.map(m => `<li>${escapeHtml(m)}</li>`).join('')}
          </ul>
        </div>
      `;
    }
  }

  const subject = isReservation
    ? `⏳ 48-Hour Hold Reservation (#${orderRef}): ${bagName} reserved by ${rawCustomerName}`
    : `🎉 New ${orderTypeTag} Order (#${orderRef}): ${bagName} by ${rawCustomerName}`;

  // Plain text email body
  const text = `
${deficitAlertText}========================================
${isReservation ? '⏳ NEW 48-HOUR HOLD RESERVATION — HOOK & CHAIN' : '✨ NEW ORDER RECEIVED — HOOK & CHAIN ✨'}
========================================

${isReservation ? `HOLD STATUS: ACTIVE (Expires: ${expiryFormatted})
` : ''}ORDER SUMMARY:
• Order Reference: #${orderRef}
• Date: ${orderDate}
• Category: ${orderTypeTag}
• Initial Status: ${order.status || (isReservation ? 'Unpaid & Complete' : (order.deliveryMethod === 'pickup' && isReadyMade ? 'Unpaid Complete' : 'Placed'))}
${isReservation ? `• Hold Expiration: ${expiryFormatted}\n` : ''}
CUSTOMER DETAILS:
• Name: ${customerName}
• Email: ${customerEmail || 'Not provided'}
• Phone / Social: ${customerPhone || order.customerContact || 'Not provided'}
• Fulfillment: ${isShipping ? 'Shipping (+$10.00 Flat Rate)' : 'Local Pickup (Free)'}
${isShipping && order.shippingAddress ? `• Shipping Address:\n  ${order.shippingAddress}\n` : ''}
BAG DETAILS:
• Item Name: ${bagName}
• Yarn Colorway / Selection: ${colorway}
${yarnType ? `• Yarn Type: ${yarnType}\n` : ''}
${order.actualMaterials && order.actualMaterials.length > 0 ? `• Custom Materials / Hardware:\n${order.actualMaterials.map(m => `  - ${m.roleName || m.materialId} (Qty: ${m.quantity})`).join('\n')}\n` : ''}
PRICING:
• Bag Subtotal: $${basePrice.toFixed(2)}
• Shipping Fee: $${shippingFee.toFixed(2)}
• Total Amount: $${totalPrice.toFixed(2)} ${isReservation ? '(Due upon pickup/checkout)' : ''}

${order.notes ? `CUSTOMER NOTES / INSTRUCTIONS:\n"${order.notes}"\n` : ''}
========================================
You can view, release, or finalize this reservation anytime inside your Hook & Chain Admin Orders dashboard.
`.trim();

  // Polished responsive HTML email body
  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f7f6f4; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #292524; -webkit-font-smoothing: antialiased;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #f7f6f4; padding: 24px 12px;">
    <tr>
      <td align="center">
        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e7e5e4; box-shadow: 0 4px 12px rgba(0,0,0,0.04);">
          
          <!-- Header Banner -->
          <tr>
            <td style="background-color: ${isReservation ? '#78350f' : '#1c1917'}; padding: 28px 32px; text-align: left;">
              <table width="100%" border="0" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <span style="display: inline-block; background-color: ${isReservation ? '#fde68a' : '#f59e0b'}; color: ${isReservation ? '#78350f' : '#1c1917'}; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; padding: 4px 10px; border-radius: 6px; margin-bottom: 8px;">
                      ${orderTypeTag}
                    </span>
                    <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 700; letter-spacing: -0.02em;">
                      ${isReservation ? 'New 48-Hour Hold Placed!' : 'New Order Received!'}
                    </h1>
                    <p style="margin: 4px 0 0 0; color: ${isReservation ? '#fef3c7' : '#a8a29e'}; font-size: 13px;">
                      Order Reference <strong style="color: #ffffff;">#${orderRef}</strong> &bull; ${orderDate}
                    </p>
                  </td>
                  <td align="right" style="vertical-align: top;">
                    <span style="font-size: 32px;">${isReservation ? '⏳' : '🧶'}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Status / Expiration Highlight Bar -->
          <tr>
            <td style="background-color: ${isReservation ? '#fffbeb' : (order.status === 'Unpaid Complete' ? '#ecfdf5' : '#eff6ff')}; padding: 12px 32px; border-bottom: 1px solid ${isReservation ? '#fde68a' : (order.status === 'Unpaid Complete' ? '#a7f3d0' : '#bfdbfe')};">
              <p style="margin: 0; font-size: 13px; font-weight: 600; color: ${isReservation ? '#92400e' : (order.status === 'Unpaid Complete' ? '#065f46' : '#1e40af')};">
                ${isReservation 
                  ? `⏳ 48-Hour Reservation Hold Active (Expires: ${escapeHtml(expiryFormatted)})` 
                  : (order.status === 'Unpaid Complete' 
                    ? '📍 Status: Unpaid Complete (Ready for Local Pickup)' 
                    : `📋 Status: ${order.status || 'Placed'}`)}
              </p>
            </td>
          </tr>

          <!-- Main Content Body -->
          <tr>
            <td style="padding: 28px 32px;">
              ${deficitAlertHtml}
              <!-- Customer Section -->
              <h2 style="margin: 0 0 12px 0; font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: #78716c; font-weight: 700; border-bottom: 1px solid #f5f5f4; padding-bottom: 6px;">
                👤 Customer Information
              </h2>
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-bottom: 24px; font-size: 14px;">
                <tr>
                  <td style="padding: 6px 0; color: #78716c; width: 140px; font-weight: 500;">Customer Name:</td>
                  <td style="padding: 6px 0; color: #1c1917; font-weight: 700;">${customerName}</td>
                </tr>
                ${customerEmail ? `
                <tr>
                  <td style="padding: 6px 0; color: #78716c; font-weight: 500;">Email Address:</td>
                  <td style="padding: 6px 0; color: #1c1917;"><a href="mailto:${customerEmail}" style="color: #4f46e5; text-decoration: none; font-weight: 600;">${customerEmail}</a></td>
                </tr>` : ''}
                ${customerPhone ? `
                <tr>
                  <td style="padding: 6px 0; color: #78716c; font-weight: 500;">Phone / Contact:</td>
                  <td style="padding: 6px 0; color: #1c1917; font-weight: 600;">${customerPhone}</td>
                </tr>` : ''}
                <tr>
                  <td style="padding: 6px 0; color: #78716c; font-weight: 500;">Fulfillment:</td>
                  <td style="padding: 6px 0; color: #1c1917; font-weight: 700;">
                    ${isShipping ? '🚚 Shipping (+$10.00 Flat Rate)' : '🛍️ Local Pickup (Free)'}
                  </td>
                </tr>
                ${isShipping && order.shippingAddress ? `
                <tr>
                  <td style="padding: 6px 0; color: #78716c; font-weight: 500; vertical-align: top;">Shipping Address:</td>
                  <td style="padding: 6px 0; color: #1c1917; font-weight: 600; line-height: 1.4;">
                    <div style="background-color: #fafaf9; border: 1px solid #e7e5e4; border-radius: 8px; padding: 10px 12px; margin-top: 2px;">
                      ${order.shippingAddress.replace(/\n/g, '<br>')}
                    </div>
                  </td>
                </tr>` : ''}
              </table>

              <!-- Bag Details Section -->
              <h2 style="margin: 0 0 12px 0; font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: #78716c; font-weight: 700; border-bottom: 1px solid #f5f5f4; padding-bottom: 6px;">
                👜 Bag & Design Details
              </h2>
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-bottom: 24px; font-size: 14px;">
                <tr>
                  <td style="padding: 6px 0; color: #78716c; width: 140px; font-weight: 500;">Bag Model:</td>
                  <td style="padding: 6px 0; color: #1c1917; font-weight: 700; font-size: 15px;">${escapeHtml(bagName)}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #78716c; font-weight: 500;">Yarn Colorway:</td>
                  <td style="padding: 6px 0; color: #1c1917; font-weight: 600;">${escapeHtml(colorway)}</td>
                </tr>
                ${yarnType ? `
                <tr>
                  <td style="padding: 6px 0; color: #78716c; font-weight: 500;">Yarn Type:</td>
                  <td style="padding: 6px 0; color: #1c1917;">${escapeHtml(yarnType)}</td>
                </tr>` : ''}
                ${order.actualMaterials && order.actualMaterials.length > 0 ? `
                <tr>
                  <td style="padding: 6px 0; color: #78716c; font-weight: 500; vertical-align: top;">Hardware / Addons:</td>
                  <td style="padding: 6px 0; color: #1c1917;">
                    ${order.actualMaterials.map(m => `<span style="display: inline-block; background-color: #f5f5f4; border: 1px solid #e7e5e4; border-radius: 4px; padding: 2px 6px; font-size: 12px; margin: 2px 4px 2px 0;">${escapeHtml(m.roleName || m.materialId)} (Qty: ${m.quantity})</span>`).join('')}
                  </td>
                </tr>` : ''}
              </table>

              ${order.notes ? `
              <!-- Notes Section -->
              <div style="background-color: #fffbeb; border: 1px solid #fef3c7; border-left: 4px solid #f59e0b; border-radius: 8px; padding: 12px 16px; margin-bottom: 24px;">
                <p style="margin: 0 0 4px 0; font-size: 12px; font-weight: 700; text-transform: uppercase; color: #92400e; letter-spacing: 0.05em;">
                  Customer Notes / Special Requests
                </p>
                <p style="margin: 0; font-size: 13px; color: #78350f; line-height: 1.5; font-style: italic;">
                  "${escapeHtml(order.notes)}"
                </p>
              </div>` : ''}

              <!-- Pricing Summary Card -->
              <div style="background-color: #fafaf9; border: 1px solid #e7e5e4; border-radius: 12px; padding: 16px 20px;">
                <table width="100%" border="0" cellspacing="0" cellpadding="0" style="font-size: 14px;">
                  <tr>
                    <td style="padding: 4px 0; color: #78716c;">Bag Subtotal:</td>
                    <td align="right" style="padding: 4px 0; color: #1c1917; font-weight: 600;">$${basePrice.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 4px 0; color: #78716c;">Shipping Fee:</td>
                    <td align="right" style="padding: 4px 0; color: #1c1917; font-weight: 600;">${shippingFee > 0 ? `$${shippingFee.toFixed(2)}` : 'Free'}</td>
                  </tr>
                  <tr>
                    <td style="padding: 10px 0 0 0; color: #1c1917; font-weight: 700; font-size: 16px; border-top: 1px solid #e7e5e4;">Total Amount:</td>
                    <td align="right" style="padding: 10px 0 0 0; color: #1c1917; font-weight: 800; font-size: 18px; border-top: 1px solid #e7e5e4;">$${totalPrice.toFixed(2)} ${isReservation ? '<span style="font-size: 12px; font-weight: normal; color: #78716c;">(On Hold)</span>' : ''}</td>
                  </tr>
                </table>
              </div>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #fafaf9; border-top: 1px solid #e7e5e4; padding: 20px 32px; text-align: center;">
              <p style="margin: 0; font-size: 12px; color: #a8a29e;">
                This automated notification was sent to <strong>${ownerEmails.join(', ')}</strong> by Hook & Chain Studio.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`.trim();

  return {
    to: ownerEmails,
    subject,
    text,
    html
  };
}

export function buildCustomerEmailHtml(bodyText: string): string {
  const formattedBody = escapeHtml(bodyText).replace(/\n/g, '<br>');
  const logoUrl = "https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/LOGO.jpg";
  const iconUrl = "https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/ICON.jpg";

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Hook & Chain Atelier</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f5f5f4; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #f5f5f4; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" max-width="600" border="0" cellspacing="0" cellpadding="0" style="background-color: #ffffff; max-width: 600px; margin: 0 auto; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03); border: 1px solid #e7e5e4;">
          <!-- Logo Brand Header -->
          <tr>
            <td style="background-color: #ffffff; padding: 24px 32px; text-align: center; border-bottom: 1px solid #f5f5f4;">
              <a href="#" style="text-decoration: none; display: inline-block;">
                <img src="${logoUrl}" onerror="this.src='https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/logo.svg'" alt="Hook &amp; Chain" style="display: block; max-height: 52px; height: 52px; width: auto; margin: 0 auto; border: 0;" />
              </a>
              <div style="font-family: Georgia, serif; font-size: 13px; font-weight: 600; letter-spacing: 0.15em; color: #78350f; text-transform: uppercase; margin-top: 6px;">
                Handcrafted Studio
              </div>
            </td>
          </tr>
          <!-- Main Content Body -->
          <tr>
            <td style="padding: 32px; font-size: 15px; line-height: 1.6; color: #44403c;">
              ${formattedBody}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color: #fafaf9; border-top: 1px solid #e7e5e4; padding: 24px 32px; text-align: center;">
              
              <div style="margin-bottom: 12px;">
                <img src="${iconUrl}" onerror="this.src='https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/icon.svg'" alt="H&C" style="display: inline-block; height: 32px; width: 32px; border-radius: 50%;" />
              </div>
              <p style="margin: 0 0 12px 0; font-size: 13px; color: #78716c; font-weight: 600;">
                Thank you for supporting handmade craftsmanship!
              </p>
              <p style="margin: 0; font-size: 12px; color: #a8a29e;">
                &copy; ${new Date().getFullYear()} Hook & Chain Atelier. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Builds a rich, professional HTML email for standard order placement confirmations
 * featuring the business logo and formatted order receipt details.
 */
export function buildCustomerOrderConfirmationEmail(
  order: Order,
  recipe?: Recipe,
  material?: Material
): CustomerNotificationData {
  const isReadyMade = !recipe && Boolean(material) || order.notes?.toLowerCase().includes('ready-made') || order.yarnColorName === 'As Shown';
  const bagName = (order as any).bagName || recipe?.name || material?.name || 'Handcrafted Bag';
  const orderRef = (order.id || '').slice(-6).toUpperCase();
  const rawCustomerName = order.customerName?.trim() || 'Valued Customer';
  const customerName = escapeHtml(rawCustomerName);
  const customerEmail = order.customerEmail?.trim() || (order.customerContact?.includes('@') ? order.customerContact.trim() : '');

  const colorway = order.yarnColorName || (order as any).yarnColor || (isReadyMade ? 'As Shown' : 'Custom Selection');
  const isShipping = order.deliveryMethod === 'shipping';
  const shippingFee = Number(order.shippingFee) || (isShipping ? 10 : 0);

  let basePrice = 0;
  if (order.customPrice !== undefined && order.customPrice !== null) {
    basePrice = Number(order.customPrice);
  } else if (material) {
    basePrice = (material.retailSurcharge || 0) + (material.unitCost || 0);
  } else if (recipe?.retailPrice) {
    basePrice = typeof recipe.retailPrice === 'number' ? recipe.retailPrice : (parseFloat(String(recipe.retailPrice)) || 0);
  }
  const totalPrice = basePrice + shippingFee;

  const subject = `🧶 Order Confirmed: Your handcrafted ${bagName} is in our queue!`;

  const text = `
========================================
🧶 ORDER PLACED SUCCESSFULLY
========================================

Hi ${rawCustomerName},

Thank you for your order with Hook & Chain! We are thrilled to handcrafted your customized piece.

ORDER SUMMARY:
• Order Reference: #${orderRef}
• Bag Model: ${bagName}
• Colorway: ${colorway}
• Fulfillment: ${isShipping ? 'Shipping (+$10.00 Flat Rate)' : 'Local Pickup (Free)'}
• Total Cost: $${totalPrice.toFixed(2)}

${order.notes ? `YOUR NOTES:\n"${order.notes}"\n` : ''}
We take pride in every single stitch. We will automatically notify you with another email update as soon as we start crocheting your bag!

If you have any questions or need to make adjustments, reply to this email!

With care,
Hook & Chain Handcrafted Studio
hookanchain@gmail.com
`.trim();

  const logoUrl = "https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/LOGO.jpg";
  const iconUrl = "https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/ICON.jpg";

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f7f6f4; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #292524; -webkit-font-smoothing: antialiased;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #f7f6f4; padding: 24px 12px;">
    <tr>
      <td align="center">
        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e7e5e4; box-shadow: 0 4px 12px rgba(0,0,0,0.04);">
          
          <!-- Logo Brand Header -->
          <tr>
            <td style="background-color: #ffffff; padding: 24px 32px; text-align: center; border-bottom: 1px solid #f5f5f4;">
              <a href="#" style="text-decoration: none; display: inline-block;">
                <img src="${logoUrl}" onerror="this.src='https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/logo.svg'" alt="Hook &amp; Chain" style="display: block; max-height: 52px; height: 52px; width: auto; margin: 0 auto; border: 0;" />
              </a>
              <div style="font-family: Georgia, serif; font-size: 13px; font-weight: 600; letter-spacing: 0.15em; color: #78350f; text-transform: uppercase; margin-top: 6px;">
                Handcrafted Studio
              </div>
            </td>
          </tr>

          <!-- Banner -->
          <tr>
            <td style="background-color: #1c1917; padding: 28px 32px; text-align: left;">
              <table width="100%" border="0" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <span style="display: inline-block; background-color: #fde68a; color: #78350f; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; padding: 4px 10px; border-radius: 6px; margin-bottom: 8px;">
                      Order Received
                    </span>
                    <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 700; letter-spacing: -0.02em;">
                      Your Order is Confirmed!
                    </h1>
                    <p style="margin: 4px 0 0 0; color: #d6d3d1; font-size: 13px;">
                      Reference ID: <strong style="color: #ffffff;">#${orderRef}</strong> &bull; Thank you for your support
                    </p>
                  </td>
                  <td align="right" style="vertical-align: top;">
                    <span style="font-size: 34px;">🧶</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content Body -->
          <tr>
            <td style="padding: 28px 32px;">
              <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.5; color: #44403c;">
                Hi <strong>${customerName}</strong>,
              </p>
              <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #57534e;">
                Thank you so much for shopping with us! We have received your order for the handcrafted <strong>${escapeHtml(bagName)}</strong>. We're getting our yarn and crochet hooks ready to weave your bag to absolute perfection.
              </p>

              <!-- Progress Workflow Tracker -->
              <div style="background-color: #fafaf9; border: 1px solid #e7e5e4; border-radius: 12px; padding: 16px 20px; margin-bottom: 24px; text-align: center;">
                <table width="100%" border="0" cellspacing="0" cellpadding="0">
                  <tr>
                    <td align="center" style="width: 25%;">
                      <div style="width: 24px; height: 24px; line-height: 24px; border-radius: 50%; background-color: #78350f; color: #ffffff; font-size: 11px; font-weight: bold; margin-bottom: 6px;">1</div>
                      <span style="font-size: 11px; font-weight: 700; color: #78350f;">Placed</span>
                    </td>
                    <td style="vertical-align: middle; padding-bottom: 18px;"><div style="height: 2px; background-color: #e7e5e4;"></div></td>
                    <td align="center" style="width: 25%;">
                      <div style="width: 24px; height: 24px; line-height: 24px; border-radius: 50%; background-color: #e7e5e4; color: #78716c; font-size: 11px; font-weight: bold; margin-bottom: 6px;">2</div>
                      <span style="font-size: 11px; font-weight: 500; color: #78716c;">Crocheting</span>
                    </td>
                    <td style="vertical-align: middle; padding-bottom: 18px;"><div style="height: 2px; background-color: #e7e5e4;"></div></td>
                    <td align="center" style="width: 25%;">
                      <div style="width: 24px; height: 24px; line-height: 24px; border-radius: 50%; background-color: #e7e5e4; color: #78716c; font-size: 11px; font-weight: bold; margin-bottom: 6px;">3</div>
                      <span style="font-size: 11px; font-weight: 500; color: #78716c;">Finished</span>
                    </td>
                  </tr>
                </table>
              </div>

              <!-- Bag Details Box -->
              <div style="background-color: #fafaf9; border: 1px solid #e7e5e4; border-radius: 12px; padding: 18px 20px; margin-bottom: 24px;">
                <h3 style="margin: 0 0 12px 0; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: #78716c; font-weight: 700; border-bottom: 1px solid #e7e5e4; padding-bottom: 6px;">
                  👜 Order Details
                </h3>
                <table width="100%" border="0" cellspacing="0" cellpadding="0" style="font-size: 14px;">
                  <tr>
                    <td style="padding: 5px 0; color: #78716c; width: 140px;">Bag Model:</td>
                    <td style="padding: 5px 0; color: #1c1917; font-weight: 700;">${escapeHtml(bagName)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 5px 0; color: #78716c;">Colorway:</td>
                    <td style="padding: 5px 0; color: #1c1917; font-weight: 600;">${escapeHtml(colorway)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 5px 0; color: #78716c;">Fulfillment:</td>
                    <td style="padding: 5px 0; color: #1c1917; font-weight: 600;">
                      ${isShipping ? '🚚 Shipping (+$10.00 Flat Rate)' : '🛍️ Local Pickup (Free)'}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0 0 0; color: #78716c; font-weight: 600; border-top: 1px dashed #e7e5e4;">Total Cost:</td>
                    <td style="padding: 8px 0 0 0; color: #78350f; font-weight: 800; font-size: 16px; border-top: 1px dashed #e7e5e4;">
                      $${totalPrice.toFixed(2)}
                    </td>
                  </tr>
                </table>
              </div>

              ${order.notes ? `
              <!-- Notes -->
              <div style="background-color: #fffbeb; border: 1px solid #fde68a; border-radius: 12px; padding: 14px 18px; margin-bottom: 20px; font-style: italic;">
                <p style="margin: 0 0 4px 0; font-size: 11px; font-weight: 700; color: #92400e; text-transform: uppercase;">Your Notes:</p>
                <p style="margin: 0; font-size: 13px; color: #78350f;">"${escapeHtml(order.notes)}"</p>
              </div>` : ''}

              <!-- What's next info card -->
              <div style="background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 12px; padding: 14px 18px; margin-bottom: 20px;">
                <p style="margin: 0 0 4px 0; font-size: 12px; font-weight: 700; color: #1e40af; text-transform: uppercase; letter-spacing: 0.05em;">
                  ✨ Handcrafting Quality
                </p>
                <p style="margin: 0; font-size: 13px; color: #1e3a8a; line-height: 1.5;">
                  We craft each piece stitch-by-stitch to ensure robust, luxury durability. We will email you automatically once we begin working on your piece and when it is finished!
                </p>
              </div>

              <!-- Live Order Progress Tracker Button -->
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-bottom: 24px; text-align: center;">
                <tr>
                  <td align="center">
                    <a href="https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/?mode=track&orderId=${order.id}" target="_blank" style="display: inline-block; background-color: #1c1917; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 14px 28px; border-radius: 10px; box-shadow: 0 2px 5px rgba(0,0,0,0.15);">
                      🔍 Track Your Order Live &rarr;
                    </a>
                    <p style="margin: 8px 0 0 0; font-size: 12px; color: #78716c;">
                      Order Reference: <strong style="color: #1c1917; font-family: monospace;">#${orderRef}</strong>
                    </p>
                  </td>
                </tr>
              </table>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #fafaf9; border-top: 1px solid #e7e5e4; padding: 20px 32px; text-align: center;">
              
              <div style="margin-bottom: 12px;">
                <img src="${iconUrl}" onerror="this.src='https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/icon.svg'" alt="H&C" style="display: inline-block; height: 32px; width: 32px; border-radius: 50%;" />
              </div>
              <p style="margin: 0 0 4px 0; font-size: 13px; font-weight: 600; color: #44403c;">
                Hook &amp; Chain Handcrafted Studio
              </p>
              <p style="margin: 0; font-size: 12px; color: #a8a29e;">
                Questions or changes? Simply reply to this email or contact <a href="mailto:hookanchain@gmail.com" style="color: #78350f; text-decoration: none; font-weight: 600;">hookanchain@gmail.com</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`.trim();

  return {
    to: customerEmail,
    subject,
    text,
    html
  };
}

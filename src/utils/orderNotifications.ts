import { Order, Recipe, Material } from '../types';

export interface OwnerNotificationData {
  to: string[];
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
 * Builds rich text and HTML email content to notify the owners
 * when any order (custom commission or ready-made bag) is placed.
 */
export function buildOwnerOrderNotification(
  order: Order,
  recipe?: Recipe,
  material?: Material,
  ownerEmails: string[] = DEFAULT_OWNER_EMAILS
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

  // Subject line
  const orderTypeTag = isReadyMade ? 'Ready-Made Bag' : 'Custom Commission';
  const subject = `🎉 New ${orderTypeTag} Order (#${orderRef}): ${bagName} by ${rawCustomerName}`;

  // Plain text email body
  const text = `
========================================
✨ NEW ORDER RECEIVED — HOOK & CHAIN ✨
========================================

ORDER SUMMARY:
• Order Reference: #${orderRef}
• Date: ${orderDate}
• Category: ${orderTypeTag}
• Initial Status: ${order.status || (order.deliveryMethod === 'pickup' && isReadyMade ? 'Unpaid Complete' : 'Placed')}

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
• Total Order Amount: $${totalPrice.toFixed(2)}

${order.notes ? `CUSTOMER NOTES / INSTRUCTIONS:\n"${order.notes}"\n` : ''}
========================================
You can view and manage this order anytime inside your Hook & Chain Admin Orders dashboard.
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
            <td style="background-color: #1c1917; padding: 28px 32px; text-align: left;">
              <table width="100%" border="0" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <span style="display: inline-block; background-color: #f59e0b; color: #1c1917; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; padding: 4px 10px; border-radius: 6px; margin-bottom: 8px;">
                      ${orderTypeTag}
                    </span>
                    <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 700; letter-spacing: -0.02em;">
                      New Order Received!
                    </h1>
                    <p style="margin: 4px 0 0 0; color: #a8a29e; font-size: 13px;">
                      Order Reference <strong style="color: #f5f5f4;">#${orderRef}</strong> &bull; ${orderDate}
                    </p>
                  </td>
                  <td align="right" style="vertical-align: top;">
                    <span style="font-size: 32px;">🧶</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Status Highlight Bar -->
          <tr>
            <td style="background-color: ${order.status === 'Unpaid Complete' ? '#ecfdf5' : '#eff6ff'}; padding: 12px 32px; border-bottom: 1px solid ${order.status === 'Unpaid Complete' ? '#a7f3d0' : '#bfdbfe'};">
              <p style="margin: 0; font-size: 13px; font-weight: 600; color: ${order.status === 'Unpaid Complete' ? '#065f46' : '#1e40af'};">
                ${order.status === 'Unpaid Complete' 
                  ? '📍 Status: Unpaid Complete (Ready for Local Pickup)' 
                  : `📋 Status: ${order.status || 'Placed'}`}
              </p>
            </td>
          </tr>

          <!-- Main Content Body -->
          <tr>
            <td style="padding: 28px 32px;">
              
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
                    <td align="right" style="padding: 10px 0 0 0; color: #1c1917; font-weight: 800; font-size: 18px; border-top: 1px solid #e7e5e4;">$${totalPrice.toFixed(2)}</td>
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

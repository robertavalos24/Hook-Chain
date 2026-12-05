"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.onOrderUpdatedReceipt = exports.onOrderCreatedReceipt = void 0;
const app_1 = require("firebase-admin/app");
const firestore_1 = require("firebase-admin/firestore");
const firestore_2 = require("firebase-functions/v2/firestore");
const nodemailer = __importStar(require("nodemailer"));
// Initialize Firebase Admin SDK
if (!(0, app_1.getApps)().length) {
    (0, app_1.initializeApp)();
}
const db = (0, firestore_1.getFirestore)();
const STUDIO_OWNER_INBOXES = ['robertavalos24@gmail.com', 'hookanchain@gmail.com', 'hookandchain@gmail.com'];
function resolvePatronEmail(order) {
    const candidates = [order?.customerEmail, order?.email, order?.customerContact];
    for (const candidate of candidates) {
        const trimmed = String(candidate || '').trim();
        if (!trimmed.includes('@'))
            continue;
        if (STUDIO_OWNER_INBOXES.includes(trimmed.toLowerCase()))
            continue;
        return trimmed;
    }
    return null;
}
function generateReceiptHtml(order) {
    const displayId = order.orderNumber || order.orderId || order.id || `HC-${Date.now().toString(36).toUpperCase()}`;
    const customerName = order.customerName || 'Valued Patron';
    const orderDate = order.createdAt
        ? new Date(order.createdAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
        : new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const total = Number(order.totalPrice ?? order.totalAmount ?? order.customPrice ?? order.amount ?? 0);
    const shippingFee = Number(order.shippingFee ?? 0);
    const deliveryMethod = (order.deliveryMethod || 'Studio Pickup (Dallas, TX 75219)').toLowerCase();
    const isShipping = deliveryMethod.includes('ship') || deliveryMethod.includes('courier');
    const lineItems = [];
    if (Array.isArray(order.items) && order.items.length > 0) {
        order.items.forEach((it) => {
            lineItems.push({
                name: it.name || it.itemName || 'Handcrafted Artisan Piece',
                detail: it.color ? `Colorway: ${it.color}` : (order.yarnColorName || 'Bespoke Palette'),
                quantity: it.quantity || 1,
                price: Number(it.price || total)
            });
        });
    }
    else {
        lineItems.push({
            name: order.bagName || order.recipeName || order.recipeId || 'Signature Handcrafted Bag',
            detail: order.yarnColorName || order.yarnColor ? `Colorway: ${order.yarnColorName || order.yarnColor}` : 'Bespoke Atelier Commission',
            quantity: 1,
            price: total > 0 ? (total - shippingFee > 0 ? total - shippingFee : total) : 0
        });
    }
    const itemsHtml = lineItems
        .map((item) => `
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
      `)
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
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 580px; background-color: #FFFFFF; border: 1px solid #E7E5E4; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(28, 25, 23, 0.04);">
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
          <tr>
            <td style="padding: 0 36px 20px 36px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #FAF8F5; border: 1px solid #E7E5E4; border-radius: 8px; padding: 14px 16px;">
                <tr>
                  <td width="50%" style="vertical-align: top; padding: 4px 8px 4px 0;">
                    <div style="font-family: 'Space Grotesk', monospace; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #78716C;">Order Reference</div>
                    <div style="font-family: 'Space Grotesk', monospace; font-size: 13px; font-weight: 600; color: #1C1917; margin-top: 2px;">#${displayId}</div>
                  </td>
                  <td width="50%" style="vertical-align: top; padding: 4px 0 4px 8px;">
                    <div style="font-family: 'Space Grotesk', monospace; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #78716C;">Date Placed</div>
                    <div style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; font-size: 13px; font-weight: 500; color: #1C1917; margin-top: 2px;">${orderDate}</div>
                  </td>
                </tr>
                <tr>
                  <td width="50%" style="vertical-align: top; padding: 10px 8px 4px 0; border-top: 1px solid #E7E5E4;">
                    <div style="font-family: 'Space Grotesk', monospace; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #78716C;">Fulfillment Method</div>
                    <div style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; font-size: 13px; font-weight: 500; color: #1C1917; margin-top: 2px;">${isShipping ? 'Courier Delivery' : 'Dallas Studio Pickup (75219)'}</div>
                  </td>
                  <td width="50%" style="vertical-align: top; padding: 10px 0 4px 8px; border-top: 1px solid #E7E5E4;">
                    <div style="font-family: 'Space Grotesk', monospace; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #78716C;">Payment Status</div>
                    <div style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; font-size: 13px; font-weight: 600; color: #008080; margin-top: 2px;">Paid In Full</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 0 36px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <thead>
                  <tr style="border-bottom: 2px solid #1C1917;">
                    <th align="left" style="padding-bottom: 8px; font-family: 'Space Grotesk', monospace; font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #78716C;">Piece / Colorway</th>
                    <th align="right" style="padding-bottom: 8px; font-family: 'Space Grotesk', monospace; font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #78716C;">Amount</th>
                  </tr>
                </thead>
                <tbody>${itemsHtml}</tbody>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 16px 36px 24px 36px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                ${shippingFee > 0 ? `
                  <tr>
                    <td style="padding: 4px 0; font-size: 13px; color: #78716C;">Subtotal</td>
                    <td align="right" style="padding: 4px 0; font-family: 'Space Grotesk', monospace; font-size: 13px; color: #1C1917;">$${(total - shippingFee).toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 4px 0; font-size: 13px; color: #78716C;">Shipping &amp; Packaging</td>
                    <td align="right" style="padding: 4px 0; font-family: 'Space Grotesk', monospace; font-size: 13px; color: #1C1917;">$${shippingFee.toFixed(2)}</td>
                  </tr>
                ` : ''}
                <tr>
                  <td style="padding: 10px 0 0 0; font-family: 'Playfair Display', Georgia, serif; font-size: 18px; font-weight: 600; color: #1C1917; border-top: 1px solid #1C1917;">Total Paid</td>
                  <td align="right" style="padding: 10px 0 0 0; font-family: 'Space Grotesk', monospace; font-size: 20px; font-weight: 700; color: #008080; border-top: 1px solid #1C1917;">$${total.toFixed(2)}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 0 36px 24px 36px;">
              <div style="background-color: #FAF8F5; border-left: 3px solid #008080; padding: 14px 16px; border-radius: 0 8px 8px 0;">
                <div style="font-family: 'Playfair Display', Georgia, serif; font-size: 14px; font-weight: 600; color: #1C1917; margin-bottom: 4px;">Production Timeline &amp; Turnaround</div>
                <div style="font-size: 12px; color: #57534E; line-height: 1.6;">
                  For bespoke and made-to-order commissions, we uphold a deliberate <strong>~5–7 business days production turnaround</strong> from initial stitch casting to final tension calibration and blocking. Ready-made pieces ship or prepare for Dallas studio pickup within 1–2 business days.
                </div>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding: 0 36px 32px 36px;">
              <div style="border: 1px dashed #D6D3D1; background-color: #FAF9F6; padding: 16px; border-radius: 8px;">
                <div style="font-family: 'Space Grotesk', monospace; font-size: 11px; text-transform: uppercase; letter-spacing: 0.15em; color: #92400E; font-weight: 600; margin-bottom: 6px;">Fiber &amp; Care Guidelines</div>
                <p style="margin: 0; font-size: 12px; color: #57534E; line-height: 1.65;">
                  To ensure the longevity of your handcrafted piece, we recommend gentle spot-cleaning, air-drying flat, and manual re-shaping.
                </p>
                <p style="margin: 6px 0 0 0; font-size: 11px; color: #78716C; font-style: italic;">
                  Avoid machine washing, direct heat, or wringing out fiber cords to preserve structural integrity and tension.
                </p>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding: 24px 36px; background-color: #1C1917; text-align: center; color: #FAF8F5;">
              <div style="font-family: 'Playfair Display', Georgia, serif; font-size: 16px; font-weight: 400; letter-spacing: 0.05em; margin-bottom: 6px;">Hook &amp; Chain Atelier</div>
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
function getMailTransporter() {
    const user = (process.env.SMTP_USER || process.env.GMAIL_USER || 'hookanchain@gmail.com').toLowerCase().trim();
    const pass = (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim();
    return nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 587,
        secure: false,
        auth: { user, pass }
    });
}
async function handleOrderReceiptDispatch(orderId, orderData) {
    // Confirmation email is sent once by the Cloud Run server. This copy used to send another receipt.
    console.log(`[Patron Receipt] Skipping Firebase receipt for order ${orderId}. The website server sends the single confirmation.`);
    return;
    const status = (orderData.status || '').toLowerCase().trim();
    const isPaid = status === 'paid' || status === 'paid & complete' || status === 'completed' || status === 'paid in full';
    if (!isPaid) {
        return;
    }
    // Idempotency: Prevent duplicate receipt emails
    if (orderData.receiptDispatched) {
        console.log(`[Patron Receipt] Order ${orderId} already has receiptDispatched=true. Skipping.`);
        return;
    }
    const customerEmail = resolvePatronEmail(orderData);
    if (!customerEmail) {
        console.log(`[Patron Receipt] Order ${orderId} has no customer email outside the studio inbox. Skipping.`);
        return;
    }
    const senderUser = (process.env.SMTP_USER || process.env.GMAIL_USER || 'hookanchain@gmail.com').toLowerCase().trim();
    const senderPass = (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim();
    if (!senderPass) {
        console.warn(`[Patron Receipt] SMTP password not set. Unable to dispatch email for order ${orderId}.`);
        return;
    }
    // Lock flag first to prevent duplicate concurrent triggers
    await db.collection('orders').doc(orderId).update({
        receiptDispatched: true,
        receiptDispatchedAt: new Date().toISOString()
    });
    const transporter = getMailTransporter();
    const subject = `Receipt: Your Hook & Chain Atelier Order #${orderData.orderNumber || orderId.slice(-8).toUpperCase()}`;
    const html = generateReceiptHtml(orderData);
    try {
        await transporter.sendMail({
            from: `"Hook & Chain Atelier" <${senderUser}>`,
            replyTo: 'hookanchain@gmail.com',
            to: customerEmail,
            subject,
            html
        });
        console.log(`[Patron Receipt] Successfully sent receipt for order ${orderId} to ${customerEmail}`);
    }
    catch (err) {
        console.error(`[Patron Receipt] Failed to dispatch receipt email for order ${orderId}:`, err);
    }
}
async function handleReviewRequestDispatch(orderId, orderData) {
    const status = (orderData.status || '').toLowerCase().trim();
    const isDeliveredOrComplete = status === 'delivered' || status === 'completed' || status === 'paid & complete';
    if (!isDeliveredOrComplete) {
        return;
    }
    // Strict deduplication check: each order triggers only one review request
    if (orderData.reviewRequestDispatched || orderData.reviewSent || orderData.reviewRequestDispatchedAt) {
        console.log(`[Review Request] Order ${orderId} already had a review request sent. Duplicate blocked.`);
        return;
    }
    // Cross-trigger idempotency lock in Firestore
    const lockRef = db.collection('review_dispatches').doc(orderId);
    const lockSnap = await lockRef.get();
    if (lockSnap.exists) {
        console.log(`[Review Request] Order ${orderId} review_dispatches record already exists. Duplicate blocked.`);
        return;
    }
    const customerEmail = resolvePatronEmail(orderData);
    if (!customerEmail) {
        console.log(`[Review Request] Order ${orderId} has no customer email outside the studio inbox. Skipping.`);
        return;
    }
    const senderUser = (process.env.SMTP_USER || process.env.GMAIL_USER || 'hookanchain@gmail.com').toLowerCase().trim();
    const senderPass = (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim();
    if (!senderPass) {
        console.warn(`[Review Request] SMTP password not set. Unable to dispatch review email for order ${orderId}.`);
        return;
    }
    let claimed = false;
    try {
        claimed = await db.runTransaction(async (transaction) => {
            const existing = await transaction.get(lockRef);
            if (existing.exists)
                return false;
            transaction.set(lockRef, {
                orderId,
                customerEmail,
                dispatchedAt: new Date().toISOString()
            });
            return true;
        });
    }
    catch (lockErr) {
        console.warn(`[Review Request] Refusing to send for order ${orderId} without an exclusive lock.`, lockErr);
        return;
    }
    if (!claimed) {
        console.log(`[Review Request] Order ${orderId} review_dispatches record already exists. Duplicate blocked.`);
        return;
    }
    // Lock review flag immediately in Firestore so subsequent order updates cannot trigger duplicates
    await db.collection('orders').doc(orderId).update({
        reviewRequestDispatched: true,
        reviewRequestDispatchedAt: new Date().toISOString()
    }).catch(() => { });
    const transporter = getMailTransporter();
    const customerName = orderData.customerName || 'Valued Patron';
    const displayId = orderData.orderNumber || orderId.slice(-8).toUpperCase();
    const pieceName = orderData.bagName || orderData.recipeName || 'handcrafted Hook & Chain piece';
    const subject = `How is your new bag? Share a photo with us! (#${displayId})`;
    const html = `
    <div style="font-family: Georgia, serif; max-width: 580px; margin: 0 auto; padding: 24px; color: #1C1917; background-color: #FAF8F5;">
      <h2 style="color: #008080; border-bottom: 1px solid #E7E5E4; padding-bottom: 10px;">Hook &amp; Chain Atelier</h2>
      <p>Hi ${customerName},</p>
      <p>We hope you are loving your new ${pieceName}!</p>
      <p>As an independent slow-fashion artisan studio, customer reviews and photos mean the world to us. If you have a quick moment, we would love to see a photo of your bag in action or hear your thoughts!</p>
      <div style="background-color: #FFFFFF; padding: 14px 16px; border-radius: 8px; border-left: 3px solid #008080; margin: 16px 0;">
        <p style="margin: 0; font-size: 13px; color: #57534E;">Simply reply directly to this email with a photo or review note to share with our Dallas atelier.</p>
      </div>
      <p style="font-size: 12px; color: #78716C;">Thank you for supporting handcrafted slow fashion,<br><strong>Hook &amp; Chain Atelier</strong><br>Dallas, TX 75219</p>
    </div>
  `;
    try {
        await transporter.sendMail({
            from: `"Hook & Chain Atelier" <${senderUser}>`,
            replyTo: 'hookanchain@gmail.com',
            to: customerEmail,
            subject,
            html
        });
        console.log(`[Review Request] Successfully dispatched review invitation for order ${orderId} to customer: ${customerEmail}`);
    }
    catch (err) {
        console.error(`[Review Request] Failed to dispatch review email for order ${orderId}:`, err);
    }
}
/**
 * Cloud Function Trigger: Listen to created documents in `orders`
 */
exports.onOrderCreatedReceipt = (0, firestore_2.onDocumentCreated)('orders/{orderId}', async (event) => {
    const snap = event.data;
    if (!snap)
        return;
    const orderId = event.params.orderId;
    const data = snap.data();
    await handleOrderReceiptDispatch(orderId, data);
});
/**
 * Cloud Function Trigger: Listen to updated documents in `orders`
 */
exports.onOrderUpdatedReceipt = (0, firestore_2.onDocumentUpdated)('orders/{orderId}', async (event) => {
    const snap = event.data?.after;
    if (!snap)
        return;
    const orderId = event.params.orderId;
    const data = snap.data();
    await handleOrderReceiptDispatch(orderId, data);
    await handleReviewRequestDispatch(orderId, data);
});
//# sourceMappingURL=index.js.map
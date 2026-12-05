import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/v2/firestore';

const SHOP_DATABASE_ID = 'ai-studio-hookandchain-6365ff2c-ba3b-4dcb-9bea-7a2afcd350e4';

/**
 * Kept so a functions deploy does not ask to delete an existing function.
 * Sends no email. The website server sends the single order confirmation.
 */
export const onOrderCreatedReceipt = onDocumentCreated({
  document: 'orders/{orderId}',
  database: SHOP_DATABASE_ID
}, async (event) => {
  const orderId = event.params.orderId;
  console.log(`[Order created] ${orderId}. No email sent from Firebase. The website sends the one order confirmation.`);
});

/**
 * Kept so a functions deploy does not ask to delete an existing function.
 * Sends no email, including no review request.
 */
export const onOrderUpdatedReceipt = onDocumentUpdated({
  document: 'orders/{orderId}',
  database: SHOP_DATABASE_ID
}, async (event) => {
  const orderId = event.params.orderId;
  console.log(`[Order updated] ${orderId}. No email sent from Firebase. The website sends the one order confirmation.`);
});

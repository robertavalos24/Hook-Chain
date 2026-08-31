const fs = require('fs');
let content = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf-8');

// Update handleSubmit
content = content.replace('const handleSubmit = (e: React.FormEvent) => {', 'const handleSubmit = async (e: React.FormEvent) => {');
if (!content.includes('await handleStripePayment')) {
    content = content.replace(
`    setSubmittedOrder({
      orderId: createdOrder.id,`,
`    const stripeSuccess = await handleStripePayment(
      {
        name: configuredBagTitle,
        price: finalPrice + shippingFee,
        image: activeDisplayPhoto?.startsWith('http') ? activeDisplayPhoto : undefined,
      },
      createdOrder.id,
      createdOrder
    );
    if (stripeSuccess) return;

    setSubmittedOrder({
      orderId: createdOrder.id,`
    );
}

// Update handleReadyMadeSubmit
content = content.replace('const handleReadyMadeSubmit = (e: React.FormEvent) => {', 'const handleReadyMadeSubmit = async (e: React.FormEvent) => {');
if (content.includes('const rPrice = (checkoutBag.retailSurcharge || 0) + (checkoutBag.unitCost || 0);')) {
  // Fix the price calculation for ready made bags! 
  // User said "do not add materials cost plus sale price"
  content = content.replace(
    'const rPrice = (checkoutBag.retailSurcharge || 0) + (checkoutBag.unitCost || 0);',
    'const rPrice = (checkoutBag.retailSurcharge && checkoutBag.retailSurcharge > 0) ? checkoutBag.retailSurcharge : (checkoutBag.unitCost || 0);'
  );
}

if (!content.includes('stripeSuccessRM')) {
    content = content.replace(
`    setSubmittedOrder({
      orderId: createdOrder.id,
      recipeName: checkoutBag.name,`,
`    const rPriceFixed = (checkoutBag.retailSurcharge && checkoutBag.retailSurcharge > 0) ? checkoutBag.retailSurcharge : (checkoutBag.unitCost || 0);
    const stripeSuccessRM = await handleStripePayment(
      {
        name: checkoutBag.name,
        price: rPriceFixed + shippingFee,
        image: checkoutBag.imageUrl?.startsWith('http') ? checkoutBag.imageUrl : undefined,
      },
      createdOrder.id,
      createdOrder
    );
    if (stripeSuccessRM) return;

    setSubmittedOrder({
      orderId: createdOrder.id,
      recipeName: checkoutBag.name,`
    );
}

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', content);

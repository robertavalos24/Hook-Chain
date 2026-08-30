const fs = require('fs');
let code = fs.readFileSync('src/components/Orders.tsx', 'utf8');

const hookTarget = /sendCustomerEmail\n\s+\} = useAppContext\(\);/;
const hookReplace = `sendCustomerEmail,
    emailTemplatePlaced,
    emailTemplateCrocheting,
    emailTemplateCompleted
  } = useAppContext();`;
code = code.replace(hookTarget, hookReplace);

const handleEmailTarget = /const handleEmailClick = \(order: Order\) => \{[\s\S]*?setCopiedEmailText\(false\);\n\s+\};/;
const handleEmailReplace = `const handleEmailClick = (order: Order) => {
    const recipe = recipes.find(r => r.id === order.recipeId);
    const recipeName = recipe?.name || 'Custom Bag';
    const colorway = getOrderColorDisplay(order);

    setEmailModalOrder(order);

    let subject = '';
    let body = '';

    if (order.status === 'Completed') {
      subject = \`✨ Your Handcrafted \${recipeName} is Ready!\`;
      body = emailTemplateCompleted;
    } else if (order.status === 'Placed') {
      subject = \`🧶 Order Received: Your Handcrafted \${recipeName}!\`;
      body = emailTemplatePlaced;
    } else {
      subject = \`🧶 Update on your handcrafted \${recipeName}: We've started crocheting!\`;
      body = emailTemplateCrocheting;
    }

    body = body
      .replace(/\\{\\{customerName\\}\\}/g, order.customerName || 'there')
      .replace(/\\{\\{recipeName\\}\\}/g, recipeName)
      .replace(/\\{\\{yarnColor\\}\\}/g, order.yarnColorName || colorway || 'Custom Selection')
      .replace(/\\{\\{orderId\\}\\}/g, order.id.slice(-6).toUpperCase());

    setEmailSubject(subject);
    setEmailBody(body);
    setEmailSendStatus(null);
    setCopiedEmailText(false);
  };`;
code = code.replace(handleEmailTarget, handleEmailReplace);

fs.writeFileSync('src/components/Orders.tsx', code);

const fs = require('fs');
let code = fs.readFileSync('src/store.tsx', 'utf8');

// 1. AppContextType update
const interfaceTarget = /emailTemplateCrocheting: string;\n\s+setEmailTemplateCrocheting: \(val: string\) => void;/;
const interfaceReplacement = `emailTemplateCrocheting: string;
  setEmailTemplateCrocheting: (val: string) => void;
  emailTemplateCompleted: string;
  setEmailTemplateCompleted: (val: string) => void;`;
code = code.replace(interfaceTarget, interfaceReplacement);

// 2. State update
const stateTarget = /const \[emailTemplateCrocheting, setEmailTemplateCrocheting\] = useState<string>\(\(\) => \{[\s\S]*?\}\);/;
const stateReplacement = `const [emailTemplateCrocheting, setEmailTemplateCrocheting] = useState<string>(() => {
    return localStorage.getItem('hc_email_crocheting') || \`Hi {{customerName}},\\n\\nGreat news! We have officially started crocheting your custom handcrafted bag:\\n• Bag Model: {{recipeName}}\\n• Color / Yarn: {{yarnColor}}\\n• Order ID: #{{orderId}}\\n\\nWe take great care in handcrafting every stitch to perfection. We will notify you as soon as your order is completed and ready!\\n\\nThank you so much for your support!\`;
  });
  
  const [emailTemplateCompleted, setEmailTemplateCompleted] = useState<string>(() => {
    return localStorage.getItem('hc_email_completed') || \`Hi {{customerName}},\\n\\nYour handcrafted {{recipeName}} is completely finished and ready for you!\\n\\nOrder ID: #{{orderId}}\\n\\nThank you so much for supporting our business. We hope you love your new bag!\\n\\nBest,\\nHook & Chain\`;
  });

  useEffect(() => {
    localStorage.setItem('hc_email_completed', emailTemplateCompleted);
  }, [emailTemplateCompleted]);`;
code = code.replace(stateTarget, stateReplacement);

// 3. Provider Update
const providerTarget = /emailTemplateCrocheting, setEmailTemplateCrocheting,/;
const providerReplacement = `emailTemplateCrocheting, setEmailTemplateCrocheting, emailTemplateCompleted, setEmailTemplateCompleted,`;
code = code.replace(providerTarget, providerReplacement);

// 4. updateOrderStatus
const updateOrderStatusTarget = /if \(status === 'Crocheting' && autoSendCrochetEmail && o\.customerContact && o\.customerContact\.includes\('@'\)\) \{\n\s+sendCustomerEmail\(id\);\n\s+\}/;
const updateOrderStatusReplace = `if (status === 'Crocheting' && autoSendCrochetEmail && o.customerContact && o.customerContact.includes('@')) {
          sendCustomerEmail(id, { isCrocheting: true });
        }
        if (status === 'Completed' && autoSendCrochetEmail && o.customerContact && o.customerContact.includes('@')) {
          sendCustomerEmail(id, { isCompleted: true });
        }`;
code = code.replace(updateOrderStatusTarget, updateOrderStatusReplace);

// 5. sendCustomerEmail signature and body update
const sendEmailTarget = /const sendCustomerEmail = async \(orderId: string, customOptions\?: \{ to\?: string; subject\?: string; body\?: string \}\): Promise<\{ success: boolean; message: string; mailtoUrl\?: string \}> => \{[\s\S]*?const defaultSubject = \`🧶 Update on your handcrafted \$\{recipeName\}: We've started crocheting!\`;[\s\S]*?const defaultBody = emailTemplateCrocheting[\s\S]*?\.replace\(\/\\\\\{\\\\\{orderId\\\\\}\\\\}\/g, order\.id\.slice\(-6\)\.toUpperCase\(\)\);/g;

const sendEmailReplace = `const sendCustomerEmail = async (orderId: string, customOptions?: { to?: string; subject?: string; body?: string; isCompleted?: boolean; isCrocheting?: boolean }): Promise<{ success: boolean; message: string; mailtoUrl?: string }> => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return { success: false, message: 'Order not found.' };

    const recipe = recipes.find(r => r.id === order.recipeId);
    const recipeName = recipe?.name || 'Custom Bag';
    const customerEmail = customOptions?.to || (order.customerContact && order.customerContact.includes('@') ? order.customerContact.trim() : '');

    let defaultSubject = customOptions?.isCompleted ? \`✨ Your Handcrafted \${recipeName} is Ready!\` : \`🧶 Update on your handcrafted \${recipeName}: We've started crocheting!\`;
    
    let template = customOptions?.isCompleted ? emailTemplateCompleted : emailTemplateCrocheting;
    
    const defaultBody = template
      .replace(/\\{\\{customerName\\}\\}/g, order.customerName || 'there')
      .replace(/\\{\\{recipeName\\}\\}/g, recipeName)
      .replace(/\\{\\{yarnColor\\}\\}/g, order.yarnColorName || 'Custom Selection')
      .replace(/\\{\\{orderId\\}\\}/g, order.id.slice(-6).toUpperCase());`;

code = code.replace(sendEmailTarget, sendEmailReplace);

fs.writeFileSync('src/store.tsx', code);

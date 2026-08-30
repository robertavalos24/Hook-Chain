const fs = require('fs');
let code = fs.readFileSync('src/store.tsx', 'utf8');

const interfaceTarget = /paymentLink: string;\s+setPaymentLink: \(link: string\) => void;/;
const interfaceReplacement = `paymentLink: string;
  setPaymentLink: (link: string) => void;
  emailTemplatePlaced: string;
  setEmailTemplatePlaced: (val: string) => void;
  emailTemplateCrocheting: string;
  setEmailTemplateCrocheting: (val: string) => void;`;

code = code.replace(interfaceTarget, interfaceReplacement);

const stateTarget = /const \[paymentLink, setPaymentLink\] = useState<string>\(\(\) => \{\s+return localStorage\.getItem\('hc_payment_link'\) \|\| "";\s+\}\);/;
const stateReplacement = `const [paymentLink, setPaymentLink] = useState<string>(() => {
    return localStorage.getItem('hc_payment_link') || "";
  });
  
  const [emailTemplatePlaced, setEmailTemplatePlaced] = useState<string>(() => {
    return localStorage.getItem('hc_email_placed') || \`Hi {{customerName}},\\n\\nWe have received your order for the handcrafted {{recipeName}} (Color/Yarn: {{yarnColor}})!\\n\\nOrder ID: #{{orderId}}\\n\\nWe will reach out with another update as soon as we start crocheting your bag. Thank you so much for your support!\\n\\nBest,\\nHook & Chain\`;
  });
  
  const [emailTemplateCrocheting, setEmailTemplateCrocheting] = useState<string>(() => {
    return localStorage.getItem('hc_email_crocheting') || \`Hi {{customerName}},\\n\\nGreat news! We have officially started crocheting your custom handcrafted bag:\\n• Bag Model: {{recipeName}}\\n• Color / Yarn: {{yarnColor}}\\n• Order ID: #{{orderId}}\\n\\nWe take great care in handcrafting every stitch to perfection. We will notify you as soon as your order is completed and ready!\\n\\nThank you so much for your support!\`;
  });

  useEffect(() => {
    localStorage.setItem('hc_email_placed', emailTemplatePlaced);
  }, [emailTemplatePlaced]);
  
  useEffect(() => {
    localStorage.setItem('hc_email_crocheting', emailTemplateCrocheting);
  }, [emailTemplateCrocheting]);`;

code = code.replace(stateTarget, stateReplacement);

const contextTarget = /gasUrl, setGasUrl, paymentLink, setPaymentLink,/;
const contextReplacement = `gasUrl, setGasUrl, paymentLink, setPaymentLink, emailTemplatePlaced, setEmailTemplatePlaced, emailTemplateCrocheting, setEmailTemplateCrocheting,`;

code = code.replace(contextTarget, contextReplacement);

fs.writeFileSync('src/store.tsx', code);

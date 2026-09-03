const fs = require('fs');

let content = fs.readFileSync('src/store.tsx', 'utf-8');

const searchHtml = `    const isReceipt = customOptions?.isReceipt;

    let defaultSubject = \`🧶 Update on your handcrafted \${recipeName}: We've started crocheting!\`;
    let defaultBody = emailTemplateCrocheting;
    let customHtml = '';`;

const replaceHtml = `    const isReceipt = customOptions?.isReceipt;

    let defaultSubject = \`🧶 Update on your handcrafted \${recipeName}: We've started crocheting!\`;
    let defaultBody = emailTemplateCrocheting;
    let customHtml = '';

    const buildBrandedHtml = (bodyText: string) => {
      // Use absolute URLs for images in emails so they load in email clients
      const baseUrl = window.location.origin;
      return \`
        <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #fdfcfb; color: #333; border-radius: 8px; border: 1px solid #eaeaea;">
          <div style="text-align: center; margin-bottom: 24px;">
            <img src="\${baseUrl}/LOGO.jpg" alt="Hook & Chain Logo" style="height: 80px; object-fit: contain; margin-bottom: 12px; display: inline-block;" onerror="this.src='\${baseUrl}/logo.svg'" />
          </div>
          
          <div style="background-color: #ffffff; padding: 30px; border-radius: 8px; border: 1px solid #f0f0f0; line-height: 1.6; font-size: 15px;">
            \${bodyText.split('\\n').map(p => \`<p style="margin-top: 0; margin-bottom: 16px;">\${p}</p>\`).join('')}
          </div>
          
          <div style="text-align: center; margin-top: 32px; border-top: 1px solid #f0f0f0; padding-top: 20px;">
            <img src="\${baseUrl}/ICON.jpg" alt="H&C Icon" style="height: 40px; width: 40px; border-radius: 50%; object-fit: contain; margin-bottom: 16px; display: inline-block;" onerror="this.src='\${baseUrl}/icon.svg'" />
            <p style="font-size: 12px; color: #888; margin: 0;">Handcrafted Slow Fashion</p>
            <p style="font-size: 12px; color: #888; margin: 4px 0 0 0;">© \${new Date().getFullYear()} Hook & Chain. All rights reserved.</p>
          </div>
        </div>
      \`;
    };`;

if (content.includes("let defaultSubject = `🧶 Update on your handcrafted ${recipeName}: We've started crocheting!`;")) {
    content = content.replace(searchHtml, replaceHtml);
    console.log("Patched buildBrandedHtml");
} else {
    console.log("Could not find html block");
}

const searchSend = `    try {
      const response = await fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          to: customerEmail, 
          bcc: isReceipt && ownerNotificationEmails.length > 0 ? ownerNotificationEmails.join(',') : undefined,
          subject, 
          body, 
          html 
        })
      });`;

const replaceSend = `    try {
      // Build branded HTML if customHtml isn't provided (e.g. from reservations which might have their own formatting)
      const finalHtml = customHtml || (html || buildBrandedHtml(body));

      const response = await fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          to: customerEmail, 
          bcc: isReceipt && ownerNotificationEmails.length > 0 ? ownerNotificationEmails.join(',') : undefined,
          subject, 
          body, 
          html: finalHtml 
        })
      });`;

if (content.includes("body: JSON.stringify({ ")) {
    content = content.replace(searchSend, replaceSend);
    console.log("Patched sendCustomerEmail payload");
}

fs.writeFileSync('src/store.tsx', content);

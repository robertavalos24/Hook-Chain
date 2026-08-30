const fs = require('fs');
let code = fs.readFileSync('src/store.tsx', 'utf8');

const regex = /try \{\s+const res = await syncToGas\('sendEmail', \{[\s\S]*?catch \(err\) \{\s+return \{ \s+success: false, \s+message: 'Could not connect to Google Apps Script email service.',\s+mailtoUrl \s+\};\s+\}/;

const replaceStr = `try {
      const response = await fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: customerEmail, subject, body })
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to send email');
      }

      return { success: true, message: 'Email notification sent successfully via backend!', mailtoUrl };
    } catch (e: any) {
      console.error('Email API Error:', e);
      return { 
        success: false, 
        message: e.message || 'Failed to send email via backend API. You can use the fallback button.', 
        mailtoUrl 
      };
    }`;

code = code.replace(regex, replaceStr);
fs.writeFileSync('src/store.tsx', code);

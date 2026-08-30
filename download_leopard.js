const fs = require('fs');
const https = require('https');
https.get('https://www.transparenttextures.com/patterns/leopard-pattern.png', (res) => {
  const chunks = [];
  res.on('data', (c) => chunks.push(c));
  res.on('end', () => {
    const buffer = Buffer.concat(chunks);
    const base64 = 'data:image/png;base64,' + buffer.toString('base64');
    fs.writeFileSync('leopard_b64.txt', base64);
    console.log("Downloaded leopard pattern");
  });
});

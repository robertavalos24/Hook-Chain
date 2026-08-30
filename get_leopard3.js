import https from 'https';
import fs from 'fs';

const url = 'https://architextures.org/img/textures/leopard-print.jpg';

https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
  const chunks = [];
  res.on('data', c => chunks.push(c));
  res.on('end', () => {
    const buf = Buffer.concat(chunks);
    const b64 = 'data:image/jpeg;base64,' + buf.toString('base64');
    fs.writeFileSync('leopard3_b64.txt', b64);
    console.log("Downloaded valid leopard 3 size: ", b64.length);
  });
}).on('error', err => console.log(err));

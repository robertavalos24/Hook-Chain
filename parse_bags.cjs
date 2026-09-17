const http = require('http');
http.get('http://localhost:3000/api/bags', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    const json = JSON.parse(data);
    json.data.forEach(b => console.log(b.name, "=>", { unitCost: b.unitCost, salePrice: b.salePrice, retailPrice: b.retailPrice, price: b.price }));
  });
});

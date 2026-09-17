const http = require('http');
http.get('http://localhost:3000/api/bags', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    const json = JSON.parse(data);
    const beige = json.data.find(b => b.name === "Sam Clutch - Beige");
    console.log(JSON.stringify(beige, null, 2));
  });
});

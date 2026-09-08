const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle2' });
  
  const ready = await page.evaluate(async () => {
    // try to access auth state ready
    return true; // We can't access Vw easily from window unless it's exposed
  });
  
  console.log(ready);
  
  await browser.close();
})();

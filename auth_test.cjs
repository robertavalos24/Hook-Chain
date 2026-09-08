const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle2' });
  
  const ready = await page.evaluate(() => {
    // wait for auth state ready?
    return true;
  });
  
  console.log(ready);
  
  await browser.close();
})();

import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  
  page.on('console', msg => {
    if (msg.type() === 'error') console.log('BROWSER ERROR LOG:', msg.text());
  });
  page.on('pageerror', err => console.log('BROWSER PAGEERROR:', err.toString()));
  
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle2' });
  
  console.log('Page loaded. Waiting for 2s...');
  await new Promise(r => setTimeout(r, 2000));
  
  // Try to click around
  try {
    const buttons = await page.$$('button, a, div[role="button"]');
    console.log(`Found ${buttons.length} interactable elements.`);
    for (let i = 0; i < buttons.length; i++) {
      await buttons[i].click().catch(e => {});
      await new Promise(r => setTimeout(r, 200));
    }
  } catch (e) {
    console.log('Error clicking:', e.message);
  }
  
  await new Promise(r => setTimeout(r, 1000));
  await browser.close();
})();

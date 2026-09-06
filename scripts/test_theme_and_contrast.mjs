import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch({
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    headless: 'new'
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 900 });

  // Test 1: Light Mode Check
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('hc_admin_authenticated', 'true');
    localStorage.setItem('chunky_crochet_app_mode_v3', 'light');
  });

  await page.goto('http://localhost:3000/?mode=admin#admin/dashboard', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 1500));

  await page.screenshot({ path: 'test_dashboard_light.png' });
  console.log('Saved test_dashboard_light.png');

  // Check if theme toggle button exists in DOM
  const hasToggle = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const toggle = btns.find(b => 
      b.getAttribute('aria-label')?.toLowerCase().includes('mode') ||
      b.title?.toLowerCase().includes('mode') ||
      b.innerText?.toLowerCase().includes('mode')
    );
    return !!toggle;
  });
  console.log('Theme toggle button found in Light Mode:', hasToggle);

  // Test 2: Toggle to Dark Mode
  const toggled = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const toggle = btns.find(b => 
      b.getAttribute('aria-label')?.toLowerCase().includes('mode') ||
      b.title?.toLowerCase().includes('mode') ||
      b.innerText?.toLowerCase().includes('mode')
    );
    if (toggle) {
      toggle.click();
      return true;
    }
    return false;
  });
  console.log('Clicked toggle button:', toggled);
  await new Promise(r => setTimeout(r, 1000));

  const isDarkNow = await page.evaluate(() => {
    return document.documentElement.classList.contains('dark') ||
           document.documentElement.getAttribute('data-mode') === 'dark';
  });
  console.log('Switched to Dark Mode via toggle:', isDarkNow);

  await page.screenshot({ path: 'test_dashboard_dark.png' });
  console.log('Saved test_dashboard_dark.png');

  await browser.close();
})();

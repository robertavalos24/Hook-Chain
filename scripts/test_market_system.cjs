const http = require('http');
const fs = require('fs');

async function runTests() {
  console.log('🚀 Starting Market Pages & System Integration Tests...\n');
  let passed = 0;
  let total = 0;

  function assert(condition, message) {
    total++;
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
    }
  }

  // Test 1: Bundle Syntax
  try {
    const { execSync } = require('child_process');
    execSync('node -c assets/index-DvHwwmCa.js');
    assert(true, 'assets/index-DvHwwmCa.js passes Node syntax check');
  } catch (err) {
    assert(false, `assets/index-DvHwwmCa.js syntax error: ${err.message}`);
  }

  // Test 2: Bundle Structure & Fragment wrappers
  const bundle = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');
  assert(bundle.includes('return C.createElement(C.Fragment,null,t.jsxDEV("div",{className:`min-h-screen'), 'MarketMode (KP) returns Fragment-wrapped JSX');
  assert(bundle.includes('return C.createElement(C.Fragment,null,X==="market-mode"?'), 'MarketTracker (Tse) returns Fragment-wrapped JSX');
  assert(bundle.includes('DonationTicketModal'), 'DonationTicketModal exists in bundle');
  assert(bundle.includes('Official Tax Ticket') && bundle.includes('In-Kind Donation & Tax Write-Off'), 'Tax write-off ticket generator is present');

  // Test 3: Branding integrity check
  assert(!bundle.toLowerCase().includes('roberta avalos'), 'No "Roberta Avalos" in production bundle');
  assert(!bundle.toLowerCase().includes('hook & chain atelier'), 'No "Hook & Chain Atelier" in production bundle');
  assert(!bundle.toLowerCase().includes('hook and chain atelier'), 'No "Hook and Chain Atelier" in production bundle');

  const indexHtml = fs.readFileSync('index.html', 'utf8');
  assert(!indexHtml.toLowerCase().includes('roberta avalos'), 'No "Roberta Avalos" in index.html');
  assert(!indexHtml.includes('Hook & Chain Atelier'), 'No "Hook & Chain Atelier" in index.html branding');

  // Test 4: Server Health check
  const healthRes = await fetch('http://localhost:3000/api/health').then(r => r.json()).catch(e => ({ error: e.message }));
  assert(healthRes.status === 'ok', 'Server /api/health responds with status: ok');

  // Test 5: Square POS Sale Simulation
  const squareRes = await fetch('http://localhost:3000/api/square/simulate-sale', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      bagName: 'The Westside Market Tote',
      amount: 65,
      quantity: 1,
      marketId: 'mkt-westside-artisan-2026',
      marketName: 'Westside Artisan Makers Market',
      tenderType: 'SQUARE_TAP',
      customerName: 'Market Tester',
      customerEmail: 'test@example.com'
    })
  }).then(r => r.json()).catch(e => ({ error: e.message }));
  assert(squareRes.success === true, 'Square POS simulation responds with success');

  // Test 6: Square Recent Sales endpoint
  const recentRes = await fetch('http://localhost:3000/api/square/recent-sales').then(r => r.json()).catch(e => ({ error: e.message }));
  assert(Array.isArray(recentRes.sales), 'Square /api/square/recent-sales returns sales array');

  // Test 7: Email endpoint validation
  const emailRes = await fetch('http://localhost:3000/api/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      to: 'robertavalos24@gmail.com',
      subject: 'Hook & Chain - Market Test Email',
      body: 'Testing market update notifications and receipt dispatch.',
      html: '<div style="padding: 20px; font-family: sans-serif;"><h2>Hook & Chain</h2><p>Market update verified.</p></div>'
    })
  }).then(r => r.json()).catch(e => ({ error: e.message }));
  assert(emailRes.success === true || emailRes.queued === true || (emailRes.message && emailRes.message.includes('queued')), 'Email send endpoint accepts and handles dispatch');

  console.log(`\n📊 Test Summary: ${passed} / ${total} tests passed!`);
  if (passed === total) {
    console.log('🎉 ALL MARKET PAGES & INTEGRATION TESTS PASSED PERFECTLY!\n');
    process.exit(0);
  } else {
    console.error('⚠️ Some tests failed.');
    process.exit(1);
  }
}

runTests();

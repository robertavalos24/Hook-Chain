const fs = require('fs');
let code = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');

const target = `    fetch('/api/markets')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setMarkets(data.data);
          if (data.data.length > 0) {
            setMarketName(data.data[0].name);
            setMarketId(data.data[0].id);
          }
        }
      })
      .catch(err => console.error("Failed to load markets", err));`;

const replacement = `    try {
      const globalMarkets = (window as any).__appMarkets;
      const stored = JSON.parse(localStorage.getItem("hc_markets") || "[]");
      const combined = (globalMarkets && globalMarkets.length > 0) ? globalMarkets : stored;
      const active = combined.filter((m: any) => m.status !== 'cancelled' && m.status !== 'completed');
      
      setMarkets(active);
      if (active.length > 0) {
        setMarketName(active[0].name);
        setMarketId(active[0].id);
      }
    } catch (err) {
      console.warn("Failed to load markets", err);
    }`;

code = code.replace(target, replacement);
fs.writeFileSync('src/MarketsRegisterManager.tsx', code);
console.log("Patched!");

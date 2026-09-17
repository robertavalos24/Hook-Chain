const fs = require('fs');
let code = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');

if (!code.includes('const [markets, setMarkets]')) {
  code = code.replace(
    'const [marketId, setMarketId] = useState<string>("market-local");',
    'const [marketId, setMarketId] = useState<string>("market-local");\n  const [markets, setMarkets] = useState<any[]>([]);'
  );
}

if (!code.includes("fetch('/api/markets')")) {
  code = code.replace(
    "fetchInventory();",
    `fetchInventory();
    fetch('/api/markets')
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
      .catch(err => console.error("Failed to load markets", err));`
  );
}

const inputRegex = /<input\s+type="text"\s+value=\{marketName\}\s+onChange=\{\(e\) => setMarketName\(e\.target\.value\)\}\s+className="bg-transparent border-b border-stone-300 text-stone-500 font-bold text-sm focus:outline-none focus:border-stone-900 transition-colors w-40"\s+\/>/m;

const replacement = `{markets.length > 0 ? (
                  <select
                    value={marketId}
                    onChange={(e) => {
                      const selected = markets.find(m => String(m.id) === e.target.value);
                      if (selected) {
                        setMarketId(selected.id);
                        setMarketName(selected.name);
                      }
                    }}
                    className="bg-transparent border-b border-stone-300 text-stone-900 font-bold text-sm focus:outline-none focus:border-stone-900 transition-colors w-40 cursor-pointer"
                  >
                    {markets.map(m => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                ) : (
                  <input 
                    type="text" 
                    value={marketName}
                    onChange={(e) => setMarketName(e.target.value)}
                    className="bg-transparent border-b border-stone-300 text-stone-500 font-bold text-sm focus:outline-none focus:border-stone-900 transition-colors w-40"
                  />
                )}`;

if (code.match(inputRegex)) {
  code = code.replace(inputRegex, replacement);
  fs.writeFileSync('src/MarketsRegisterManager.tsx', code);
  console.log("Patched MarketsRegisterManager.tsx");
} else {
  console.log("Could not find the input rendering block in MarketsRegisterManager");
}

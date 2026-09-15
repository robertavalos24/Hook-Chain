const fs = require('fs');

let code = fs.readFileSync('src/CommissionBuilderModal.tsx', 'utf8');

// 1. Change State type
code = code.replace(
    'const [customerHandleStyles, setCustomerHandleStyles] = useState<{id:string, name:string, priceDelta:number}[]>([]);',
    'const [customerHandleStyles, setCustomerHandleStyles] = useState<{id:string, name:string, surcharge:number, isActive:boolean}[]>([]);'
);

// 2. Change Loading Logic
const oldLoad = `  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("hc_customer_handle_styles");
      if (stored) {
        try { setCustomerHandleStyles(JSON.parse(stored)); } catch {}
      } else {
        setCustomerHandleStyles([
          { id: "crochet", name: "Hand-Crocheted Matching Strap", priceDelta: 0 },
          { id: "resin", name: "Chunky Acrylic Resin Chain", priceDelta: 18 },
          { id: "metal_chain", name: "Crossbody Curb Metal Chain", priceDelta: 15 },
          { id: "leather", name: "Genuine Vachetta Leather Strap", priceDelta: 22 }
        ]);
      }
    }
  }, []);`;

const newLoad = `  useEffect(() => {
    if (typeof window !== "undefined") {
      fetch("/api/variations")
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data) {
            // Only load active variations for the customer UI
            setCustomerHandleStyles(data.data.filter(v => v.isActive));
          }
        })
        .catch(err => console.error("Failed to load variations:", err));
    }
  }, []);`;

code = code.replace(oldLoad, newLoad);

// 3. Change math `priceDelta` to `surcharge`
code = code.replace(
    'let strapDelta = customerHandleStyles.find(s => s.id === selectedStrap)?.priceDelta || 0;',
    'let strapDelta = customerHandleStyles.find(s => s.id === selectedStrap)?.surcharge || 0;'
);

code = code.replace(
    '{s.priceDelta > 0 && <span className="text-xs font-bold text-stone-500 ml-2">+$${s.priceDelta}</span>}',
    '{s.surcharge > 0 && <span className="text-xs font-bold text-stone-500 ml-2">+$${s.surcharge}</span>}'
);

// Because I'm not sure exactly what the render markup is for priceDelta in this file, I'll use regex.
code = code.replace(/s\.priceDelta/g, 's.surcharge');

fs.writeFileSync('src/CommissionBuilderModal.tsx', code);
console.log("Patched CommissionBuilderModal.tsx");

const fs = require('fs');
let code = fs.readFileSync('src/CommissionBuilderModal.tsx', 'utf8');

const oldLoad = `  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("hc_customer_handle_styles");
      if (stored) {
        setCustomerHandleStyles(JSON.parse(stored));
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

if (code.includes('localStorage.getItem("hc_customer_handle_styles")')) {
    code = code.replace(oldLoad, newLoad);
} else {
    console.log("Could not find oldLoad string exactly.");
}

const oldStrapOptions = `  // Available Strap / Handle Options
  const strapOptions = useMemo(() => {
    return [
      { id: "crochet", name: "Hand-Crocheted Matching Strap", icon: "🧶", priceDelta: 0, desc: "Seamless knit strap matching your yarn colorway" },
      { id: "resin", name: "Chunky Acrylic Resin Chain", icon: "🔗", priceDelta: 18, desc: "Statement tortoiseshell/amber resin links" },
      { id: "metal_chain", name: "Crossbody Curb Metal Chain", icon: "⛓️", priceDelta: 15, desc: "Premium 48-inch matching metal finish chain" },
      { id: "leather", name: "Genuine Vachetta Leather Strap", icon: "🏷️", priceDelta: 22, desc: "Artisan burnished edge leather shoulder strap" }
    ];
  }, []);`;

if (code.includes('const strapOptions = useMemo')) {
    code = code.replace(oldStrapOptions, "");
}

fs.writeFileSync('src/CommissionBuilderModal.tsx', code);
console.log("Patched CommissionBuilderModal.tsx part 2");

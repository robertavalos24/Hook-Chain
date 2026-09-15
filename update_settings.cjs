const fs = require('fs');

let code = fs.readFileSync('src/StudioSettingsHub.tsx', 'utf8');

// 1. Change type of customerHandleStyles
code = code.replace(
    'const [customerHandleStyles, setCustomerHandleStyles] = useState<{id:string, name:string, priceDelta:number}[]>([]);',
    'const [customerHandleStyles, setCustomerHandleStyles] = useState<{id:string, name:string, surcharge:number, isActive:boolean}[]>([]);'
);

// 2. Remove localStorage loading for customerHandleStyles
const oldLoadingLogic = `      const storedHandleStyles = localStorage.getItem("hc_customer_handle_styles");
      if (storedHandleStyles) {
        try { setCustomerHandleStyles(JSON.parse(storedHandleStyles)); } catch {}
      } else {
        setCustomerHandleStyles([
          { id: "crochet", name: "Hand-Crocheted Matching Strap", priceDelta: 0 },
          { id: "resin", name: "Chunky Acrylic Resin Chain", priceDelta: 18 },
          { id: "metal_chain", name: "Crossbody Curb Metal Chain", priceDelta: 15 },
          { id: "leather", name: "Genuine Vachetta Leather Strap", priceDelta: 22 }
        ]);
      }`;

const newLoadingLogic = `      // Fetch Commission Variations (Handles)
      fetch("/api/variations")
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data) {
            setCustomerHandleStyles(data.data);
          }
        })
        .catch(err => console.error("Failed to load variations:", err));`;

code = code.replace(oldLoadingLogic, newLoadingLogic);

// 3. Remove localStorage saving for customerHandleStyles
code = code.replace('    localStorage.setItem("hc_customer_handle_styles", JSON.stringify(customerHandleStyles));\n', '');


fs.writeFileSync('src/StudioSettingsHub.tsx', code);
console.log("Updated StudioSettingsHub.tsx state and loading logic");

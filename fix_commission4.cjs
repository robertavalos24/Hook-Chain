const fs = require('fs');
let txt = fs.readFileSync('src/CommissionBuilderModal.tsx', 'utf8');

// The function handleCreateOrder starts here:
const funcStart = txt.indexOf('const handleCreateOrder = async (e: React.FormEvent) => {');
const funcEnd = txt.indexOf('setIsSubmitting(false);\n    }\n  };') + 'setIsSubmitting(false);\n    }\n  };'.length;

const funcReplacement = `const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName || !customerEmail) {
      setSubmitError("Please provide name and email.");
      return;
    }
    
    setIsSubmitting(true);
    setSubmitError(null);

    const commissionOrder = {
      orderId: \`comm_\${Date.now()}\`,
      customerName,
      customerEmail,
      customerPhone,
      customNotes,
      base: selectedBase,
      chelseaVariation: selectedBase === "chelsea" ? chelseaVariation : undefined,
      clutchStitch: selectedBase === "clutch" ? clutchStitchOption : undefined,
      clutchHandle: selectedBase === "clutch" ? clutchHandleStyle : undefined,
      clutchFringe: selectedBase === "clutch" ? clutchFringe : undefined,
      clutchSequins: selectedBase === "clutch" ? clutchSequins : undefined,
      accessoryRedSparkle,
      yarnId: activeYarn?.id || "",
      yarnName: activeYarn?.name || "",
      hardware: hardwareOptions.find(h => h.id === selectedHardware)?.name || "",
      strap: customerHandleStyles.find(s => s.id === selectedStrap)?.name || "",
      pricing,
      payFull,
      timestamp: new Date().toISOString(),
      status: "pending_payment",
      materials: (() => {
        const activeRecipe = selectedBase === "clutch" ? clutchRecipeData : chelseaRecipeData;
        if (!activeRecipe || !activeRecipe.materials) return [];
        return activeRecipe.materials.filter(m => m.isIncluded !== false).map(m => ({
          materialId: m.materialId,
          quantity: m.quantity
        }));
      })()
    };

    try {
      const res = await fetch("/api/pos/invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderDetails: commissionOrder,
          gateway: "square" // Hardcoded to square
        })
      });
      
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to generate remote invoice.");
      }
      
      window.location.href = data.url;
      return;
      
    } catch (err: any) {
      console.error("Failed to submit custom commission:", err);
      setSubmitError(err.message || "Gateway connection failed.");
    } finally {
      setIsSubmitting(false);
    }
  };`;

txt = txt.substring(0, funcStart) + funcReplacement + txt.substring(funcEnd);
fs.writeFileSync('src/CommissionBuilderModal.tsx', txt);

import * as React from 'react';
import { useState, useMemo, useEffect } from "react";
import * as ReactDOM from "react-dom/client";

export interface CommissionBuilderProps {
  isOpen?: boolean;
  onClose?: () => void;
  onSuccess?: (order: any) => void;
  initialBase?: string;
  materials?: any[];
  recipes?: any[];
}

export const CommissionBuilderModal: React.FC<CommissionBuilderProps> = ({
  isOpen = true,
  onClose,
  onSuccess,
  initialBase = "clutch",
  materials = [],
  recipes = []
}) => {
  if (!isOpen) return null;

  // Step state
  const [currentStep, setCurrentStep] = useState<number>(1);
  
  // Resolve preferred default base bag if not specifically overridden
  const defaultStoredBag = typeof window !== "undefined" ? localStorage.getItem("hc_default_base_bag") : null;
  const initialBaseResolved = useMemo(() => {
    if (initialBase && initialBase !== "chelsea") return initialBase.toLowerCase();
    if (!defaultStoredBag) return "clutch";
    const lower = defaultStoredBag.toLowerCase();
    if (lower.includes("chelsea")) return "chelsea";
    if (lower.includes("custom")) return "custom";
    return "chelsea";
  }, [initialBase, defaultStoredBag]);

  const [selectedBase, setSelectedBase] = useState<string>(initialBaseResolved);
  
  // Variations
  // For Clutch: stitch option: "tight" | "loose", handle style: "top" | "inlayed" | "none"
  const [chelseaVariation, setChelseaVariation] = useState<string>(() => {
    if (defaultStoredBag?.toLowerCase().includes("mini")) return "mini";
    if (defaultStoredBag?.toLowerCase().includes("double")) return "double";
    return "regular";
  });
  const [clutchStitchOption, setClutchStitchOption] = useState<string>("tight");
  const [clutchHandleStyle, setClutchHandleStyle] = useState<string>("top");
  const [clutchFringe, setClutchFringe] = useState<boolean>(false);
  const [clutchSequins, setClutchSequins] = useState<boolean>(false);
  
  // Price Animation State
  const [priceChanged, setPriceChanged] = useState<boolean>(false);
  const getEmbellishmentCostUI = (keyword, fallback) => {
    if (!materials || !Array.isArray(materials)) return fallback;
    // Exclude Ready-Made Items so we don't accidentally grab a finished bag named "Clutch with Fringe"
    const mat = materials.find(m => 
      m.name && 
      m.name.toLowerCase().includes(keyword.toLowerCase()) && 
      m.category !== "Ready-Made Items" &&
      m.retailType !== "ready-made"
    );
    if (mat) {
      return parseFloat(String(mat.cost || mat.unitCost || 0)) + parseFloat(String(mat.retailSurcharge || mat.premiumSurcharge || mat.priceDelta || 0));
    }
    return fallback;
  };

  // Mobile Sticky Summary State
  const [showMobileSummary, setShowMobileSummary] = useState<boolean>(false);

  // Yarn selection
  const [selectedYarnId, setSelectedYarnId] = useState<string>("");
  const [selectedYarnTier, setSelectedYarnTier] = useState<string>("standard");

  // Get active master recipes to determine overrides
  const { chelseaRecipeData, clutchRecipeData } = useMemo(() => {
    let storedRecipes: any[] = [];
    try {
      const raw = localStorage.getItem("hc_recipes");
      if (raw) storedRecipes = JSON.parse(raw);
    } catch {}
    const source = (recipes && recipes.length > 0) ? recipes : storedRecipes;
    
    return {
      chelseaRecipeData: source.find((r: any) => r && r.name && (r.name.toLowerCase() === "the chelsea" || r.name.toLowerCase() === "chelsea")),
      clutchRecipeData: source.find((r: any) => r && r.name && (r.name.toLowerCase().includes("sam") || r.name.toLowerCase().includes("clutch")))
    };
  }, [recipes]);

  // Hardware Finish (Gold, Antique Brass, Matte Black, Silver)
  const [selectedHardware, setSelectedHardware] = useState<string>("Gold");

  const handleSelectBase = (base: string) => {
    setSelectedBase(base);
    if (base === "chelsea") {
      const defaultVar = chelseaRecipeData?.defaultVariation;
      if (defaultVar === "MINI") setChelseaVariation("mini");
      else if (defaultVar === "Double") setChelseaVariation("double");
      else if (defaultVar === "Regular") setChelseaVariation("regular");
    } else if (base === "clutch") {
      const defaultVar = clutchRecipeData?.defaultVariation;
      if (defaultVar && defaultVar.toLowerCase().includes("tight")) setClutchStitchOption("tight");
      else if (defaultVar && defaultVar.toLowerCase().includes("loose")) setClutchStitchOption("loose");
    }
  };

  // External Handle & Straps
  const [selectedStrap, setSelectedStrap] = useState<string>("crochet");

  // Customer & Payment Details
  const [customerName, setCustomerName] = useState<string>("");
  const [customerEmail, setCustomerEmail] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [customNotes, setCustomNotes] = useState<string>("");
  const [payFull, setPayFull] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [orderComplete, setOrderComplete] = useState<any>(null);

  const [accessoryRedSparkle, setAccessoryRedSparkle] = useState<boolean>(false);

  // Active Yarn from Materials list
  const availableYarns = useMemo(() => {
    const list = Array.isArray(materials) && materials.length > 0
      ? materials.filter(m => 
          (m.category === "Yarn" || m.category === "yarn") && 
          (m.stock === undefined || Number(m.stock) > 0) &&
          !m.name.toLowerCase().includes("red sparkle") &&
          !m.category.toLowerCase().includes("accessory")
        )
      : [
          { id: "yarn-beige", name: "Natural Oat Beige (Cotton Cord)", supplier: "Standard Line", color: "#d2b48c", stock: 8, tier: "standard", priceDelta: 0 },
          { id: "yarn-olive", name: "Earthy Olive Green", supplier: "Standard Line", color: "#556b2f", stock: 6, tier: "standard", priceDelta: 0 },
          { id: "yarn-terracotta", name: "Warm Terracotta Rust", supplier: "Standard Line", color: "#cc4e2e", stock: 4, tier: "standard", priceDelta: 0 },
          { id: "yarn-midnight", name: "Midnight Charcoal", supplier: "Standard Line", color: "#222222", stock: 5, tier: "standard", priceDelta: 0 },
          { id: "yarn-cloud", name: "Cloud White", supplier: "Standard Line", color: "#f8f9fa", stock: 7, tier: "standard", priceDelta: 0 },
          { id: "yarn-velvet-plum", name: "Velvet Plum Silk-Blend (Manufacturer B)", supplier: "Manufacturer B (Specialty)", color: "#4a154b", stock: 3, tier: "specialty", priceDelta: 20 },
          { id: "yarn-metallic-gold", name: "Gilded Champagne Cord (Manufacturer B)", supplier: "Manufacturer B (Specialty)", color: "#d4af37", stock: 4, tier: "specialty", priceDelta: 20 },
        ];
    return list;
  }, [materials]);

  // Set default yarn
  useEffect(() => {
    if (availableYarns.length > 0 && !selectedYarnId) {
      setSelectedYarnId(availableYarns[0].id);
    }
  }, [availableYarns, selectedYarnId]);

  const activeYarn = useMemo(() => {
    return availableYarns.find(y => y.id === selectedYarnId) || availableYarns[0];
  }, [availableYarns, selectedYarnId]);

  // Available Hardware Finishes
  const hardwareOptions = useMemo(() => {
    return [
      { id: "Gold", name: "Polished Gold", icon: "✨", color: "#d4af37", priceDelta: 0 },
      { id: "Antique Brass", name: "Antique Brass", icon: "🏺", color: "#b58d3d", priceDelta: 0 },
      { id: "Matte Black", name: "Matte Black", icon: "🖤", color: "#2b2b2b", priceDelta: 0 },
      { id: "Silver", name: "Silver Chrome", icon: "⚪", color: "#c0c0c0", priceDelta: 0 }
    ];
  }, []);

  const [customerHandleStyles, setCustomerHandleStyles] = useState<{id:string, name:string, surcharge:number, isActive:boolean, imageUrl?:string}[]>([]);
  const [selectedHandleYarnId, setSelectedHandleYarnId] = useState<string>("");

  useEffect(() => {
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
  }, []);



  // Base Prices & Pricing Math
  const pricing = useMemo(() => {
    const activeRecipe = selectedBase === "clutch" ? clutchRecipeData : chelseaRecipeData;
    let safeBasePrice = activeRecipe?.retailPrice ? (parseFloat(String(activeRecipe.retailPrice)) || 0) : (selectedBase === "clutch" ? 95 : 135);

    let variationDelta = 0;
    if (selectedBase === "chelsea") {
      if (chelseaVariation === "mini") variationDelta = -20;
      if (chelseaVariation === "double") variationDelta = 35;
    }

    // Material Add-Ons
    const yarnDelta = parseFloat(String(activeYarn?.cost || activeYarn?.unitCost || activeYarn?.retailSurcharge || activeYarn?.premiumSurcharge || activeYarn?.priceDelta || 0));
    let strapDelta = customerHandleStyles.find(s => s.id === selectedStrap)?.surcharge || 0;
    
    if (selectedHandleYarnId) {
       const handleYarn = availableYarns.find(y => y.id === selectedHandleYarnId);
       if (handleYarn) {
         const handleSurcharge = parseFloat(String(handleYarn.cost || handleYarn.unitCost || handleYarn.retailSurcharge || handleYarn.premiumSurcharge || handleYarn.priceDelta || 0));
         strapDelta += Math.ceil(handleSurcharge * 0.5);
       }
    }
    const hardwareDelta = 0;
    let embellishmentDelta = 0;
    
    // Helper to calculate dynamic material cost
    const getEmbellishmentCost = (keyword, fallback) => {
    if (!materials || !Array.isArray(materials)) return fallback;
    // Exclude Ready-Made Items so we don't accidentally grab a finished bag named "Clutch with Fringe"
    const mat = materials.find(m => 
      m.name && 
      m.name.toLowerCase().includes(keyword.toLowerCase()) && 
      m.category !== "Ready-Made Items" &&
      m.retailType !== "ready-made"
    );
    if (mat) {
      return parseFloat(String(mat.cost || mat.unitCost || 0)) + parseFloat(String(mat.retailSurcharge || mat.premiumSurcharge || mat.priceDelta || 0));
    }
    return fallback;
  };

    if (selectedBase === "clutch") {
      if (clutchFringe) embellishmentDelta += getEmbellishmentCost("fringe", 40);
      if (clutchSequins) embellishmentDelta += getEmbellishmentCost("sequins", 20);
    }
    if (accessoryRedSparkle) {
      embellishmentDelta += getEmbellishmentCost("red sparkle", 10);
    }
    
    const safeMaterialCosts = yarnDelta + strapDelta + hardwareDelta + embellishmentDelta + variationDelta;
    const safeSurcharge = activeRecipe?.surcharge ? (parseFloat(String(activeRecipe.surcharge)) || 0) : 0;
    const totalPrice = safeBasePrice + safeMaterialCosts + safeSurcharge;
    const depositAmount = Math.round(totalPrice * 0.5);
    const balanceAmount = totalPrice - depositAmount;

    return {
      basePrice: safeBasePrice,
      variationDelta,
      yarnDelta,
      strapDelta,
      hardwareDelta,
      embellishmentDelta,
      safeMaterialCosts,
      safeSurcharge,
      totalPrice,
      depositAmount,
      balanceAmount
    };
  }, [selectedBase, chelseaVariation, clutchStitchOption, clutchHandleStyle, clutchFringe, clutchSequins, activeYarn, selectedStrap, customerHandleStyles, selectedHandleYarnId, availableYarns, chelseaRecipeData, clutchRecipeData]);

  useEffect(() => {
    setPriceChanged(true);
    const timer = setTimeout(() => setPriceChanged(false), 500);
    return () => clearTimeout(timer);
  }, [pricing.totalPrice]);

  // Module 6 #1: Yarn Skein Consumption Calculator
  const skeinCalculation = useMemo(() => {
    let requiredSkeins = 3.0;
    if (selectedBase === "chelsea") {
      if (chelseaVariation === "mini") requiredSkeins = 2.0;
      else if (chelseaVariation === "double") requiredSkeins = 5.0;
      else requiredSkeins = 3.0;
    } else {
      if (clutchStitchOption === "tight") requiredSkeins = 2.0;
      else requiredSkeins = 2.5;
    }

    const stock = activeYarn ? (Number(activeYarn.stock) || Number(activeYarn.quantity) || 6) : 0;
    const isLowStock = stock < requiredSkeins;

    return {
      requiredSkeins,
      stock,
      isLowStock,
      sufficient: stock >= requiredSkeins
    };
  }, [selectedBase, chelseaVariation, clutchStitchOption, activeYarn]);

  // Dynamic Image preview based on saved variation photos and user selection
  const previewImage = useMemo(() => {
    // 1. If a handle variation with an image is selected, swap to it immediately.
    if (selectedStrap) {
      const selectedVariation = customerHandleStyles.find(s => s.id === selectedStrap);
      if (selectedVariation && selectedVariation.imageUrl) {
        return selectedVariation.imageUrl;
      }
    }

    let storedRecipes: any[] = [];
    let photoCache: Record<string, any> = {};
    try {
      const raw = localStorage.getItem("hc_recipes");
      if (raw) storedRecipes = JSON.parse(raw);
    } catch {}
    try {
      const cacheRaw = localStorage.getItem("hc_recipe_photos");
      if (cacheRaw) photoCache = JSON.parse(cacheRaw);
    } catch {}

    const source = (recipes && recipes.length > 0) ? recipes : storedRecipes;

    if (selectedBase === "chelsea") {
      const chelseaRecipe = source.find((r: any) => r && r.name && (r.name.toLowerCase() === "the chelsea" || r.name.toLowerCase() === "chelsea"));
      if (currentStep === 1 && chelseaRecipe?.coverImageOverride) {
        return chelseaRecipe.coverImageOverride;
      }
      
      const cached = photoCache["The Chelsea"] || photoCache["Chelsea"] || (chelseaRecipe ? photoCache[chelseaRecipe.id] : null) || {};
      const photos: Record<string, string> = {
        ...(chelseaRecipe?.variationPhotos || {}),
        ...(cached.variationPhotos || cached || {})
      };

      if (chelseaVariation === "mini") {
        return photos["MINI"] || source.find((r: any) => r.name?.toLowerCase().includes("mini"))?.imageUrl || "/Chelsea MINI_beige.jpg";
      }
      if (chelseaVariation === "double") {
        return photos["Double"] || source.find((r: any) => r.name?.toLowerCase().includes("double"))?.imageUrl || "/Chelsea Double_beige.jpg";
      }
      return photos["Regular"] || cached.imageUrl || chelseaRecipe?.imageUrl || "/Chelsea_beige.jpg";
    } else {
      const samRecipe = source.find((r: any) => r && r.name && (r.name.toLowerCase().includes("sam") || r.name.toLowerCase().includes("clutch")));
      if (currentStep === 1 && samRecipe?.coverImageOverride) {
        return samRecipe.coverImageOverride;
      }

      const cached = photoCache["The Sam Clutch"] || photoCache["Sam Clutch"] || (samRecipe ? photoCache[samRecipe.id] : null) || {};
      const photos: Record<string, string> = {
        ...(samRecipe?.variationPhotos || {}),
        ...(cached.variationPhotos || cached || {})
      };

      const baseStitchStr = clutchStitchOption === "tight" ? "Tight Stitch" : "Loose Stitch";
      let baseString = `${baseStitchStr} - ${clutchHandleStyle}`;
      let embellishmentSuffix = "";
      
      if (clutchFringe && clutchSequins) embellishmentSuffix = " with Fringe and Sequins";
      else if (clutchFringe) embellishmentSuffix = " with Fringe";
      else if (clutchSequins) embellishmentSuffix = " with Sequins";

      const idealString = `${baseString}${embellishmentSuffix}`;

      // Smart fallback: try ideal match first, then base match, then fallback keywords
      if (photos[idealString]) return photos[idealString];
      if (photos[baseString]) return photos[baseString];

      if (clutchStitchOption === "loose") {
        return photos["Loose Stitch (Flexible & More Storage)"] || photos["Loose Stitch (Flexible)"] || photos["Loose Stitch"] || Object.entries(photos).find(([k]) => k.toLowerCase().includes("loose stitch"))?.[1] || "/Sam Clutch_soft_beige.jpg";
      }
      return photos["Tight Stitch (Rigid Body)"] || photos["Tight Stitch (Rigid)"] || photos["Tight Stitch"] || Object.entries(photos).find(([k]) => k.toLowerCase().includes("tight stitch"))?.[1] || cached.imageUrl || samRecipe?.imageUrl || "/Sam Clutch_beige.jpg";
    }
  }, [selectedBase, chelseaVariation, clutchStitchOption, clutchHandleStyle, clutchFringe, clutchSequins, recipes, currentStep, selectedStrap, customerHandleStyles]);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerEmail || !customerName) return;

    setIsSubmitting(true);

    const isHookAndChainDomain = typeof window !== "undefined" && window.location.hostname.includes("hookandchain.co");
    const amountToCharge = payFull ? pricing.totalPrice : pricing.depositAmount;

    let embellishmentsStr = "";
    if (selectedBase === "clutch") {
      if (clutchFringe && clutchSequins && accessoryRedSparkle) embellishmentsStr = " | +Fringe, +Sequins, +Red Sparkle";
      else if (clutchFringe && clutchSequins) embellishmentsStr = " | +Fringe, +Sequins";
      else if (clutchFringe && accessoryRedSparkle) embellishmentsStr = " | +Fringe, +Red Sparkle";
      else if (clutchSequins && accessoryRedSparkle) embellishmentsStr = " | +Sequins, +Red Sparkle";
      else if (clutchFringe) embellishmentsStr = " | +Fringe";
      else if (clutchSequins) embellishmentsStr = " | +Sequins";
      else if (accessoryRedSparkle) embellishmentsStr = " | +Red Sparkle";
    } else {
      if (accessoryRedSparkle) embellishmentsStr = " | +Red Sparkle";
    }

    const commissionOrder = {
      id: `comm_${Date.now().toString(36)}`,
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim().toLowerCase(),
      customerPhone: customerPhone.trim(),
      notes: customNotes.trim(),
      baseModel: selectedBase === "clutch" ? "Sam Clutch" : "The Chelsea Oval Tote",
      variation: selectedBase === "chelsea" 
        ? `${chelseaVariation === "mini" ? "Chelsea MINI" : chelseaVariation === "double" ? "Chelsea Double" : "Chelsea Regular"}${embellishmentsStr}`
        : `${clutchStitchOption === "tight" ? "Tight Stitch (Rigid Body)" : "Loose Stitch (Flexible & More Storage)"}${embellishmentsStr}`,
      stitchOption: selectedBase === "clutch" ? clutchStitchOption : null,
      handleStyle: selectedStrap,
      embellishments: selectedBase === "clutch" ? { fringe: clutchFringe, sequins: clutchSequins, redSparkle: accessoryRedSparkle } : { redSparkle: accessoryRedSparkle },
      yarnColor: activeYarn?.name || "Natural Beige",
      yarnSupplier: activeYarn?.supplier || "Standard Line",
      hardwareFinish: selectedHardware,
      strapHandle: (() => {
        const handleName = customerHandleStyles.find(s => s.id === selectedStrap)?.name || "Matching Crochet Strap";
        const handleYarn = selectedHandleYarnId ? availableYarns.find(y => y.id === selectedHandleYarnId) : null;
        if (handleYarn) return `${handleName} (${handleYarn.color || handleYarn.name})`;
        return handleName;
      })(),
      requiredSkeins: skeinCalculation.requiredSkeins,
      retailPrice: pricing.totalPrice,
      amount: amountToCharge,
      depositAmount: pricing.depositAmount,
      balanceDue: pricing.balanceAmount,
      depositPaid: !payFull,
      fullyPaid: payFull,
      isCommission: true,
      status: "In Progress",
      milestones: [
        { title: "Order Accepted & Deposit Recorded", timestamp: new Date().toISOString(), completed: true },
        { title: "Yarn Allocated & Swatch Tension Tested", timestamp: null, completed: false },
        { title: "Base & Body Crocheted", timestamp: null, completed: false },
        { title: "Hardware Mounted & Quality Inspected", timestamp: null, completed: false },
        { title: "Packaged with Satin Dust Bag & Shipped", timestamp: null, completed: false }
      ],
      createdAt: new Date().toISOString(),
      isSandboxTest: !isHookAndChainDomain,
      domainOrigin: typeof window !== "undefined" ? window.location.hostname : "unknown",
      materialsDeductionPayload: (() => {
        const activeRecipe = selectedBase === "clutch" ? clutchRecipeData : chelseaRecipeData;
        if (!activeRecipe || !activeRecipe.materials) return [];
        return activeRecipe.materials.filter(m => m.isIncluded !== false).map(m => ({
          materialId: m.materialId,
          quantity: m.quantity
        }));
      })()
    };

    try {
      // Save locally or to server
      if (typeof window !== "undefined") {
        const stored = localStorage.getItem("hc_orders");
        const orders = stored ? JSON.parse(stored) : [];
        orders.unshift(commissionOrder);
        localStorage.setItem("hc_orders", JSON.stringify(orders));

        // Also trigger sync
        try {
          await fetch("/api/db/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              collection: isHookAndChainDomain ? "orders" : "test_orders",
              id: commissionOrder.id,
              data: commissionOrder
            })
          });
        } catch {}
      }

      setOrderComplete(commissionOrder);
      if (onSuccess) onSuccess(commissionOrder);
    } catch (err) {
      console.error("Failed to submit custom commission:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div 
      id="hc-commission-builder-overlay"
      className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-sm overflow-y-auto"
      style={{ fontFamily: "-apple-system, BlinkMacSystemFont, 'Plus Jakarta Sans', Roboto, sans-serif" }}
    >
      <div 
        id="hc-commission-builder-modal"
        className="bg-white text-stone-900 w-full max-w-4xl rounded-2xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[92vh] relative animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="bg-stone-950 text-white px-5 py-4 flex items-center justify-between border-b border-stone-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-xl">
              🧶
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-amber-400">Artisan Studio • Bespoke Intake</div>
              <h2 className="text-lg font-extrabold text-white">"À La Carte" Custom Commission Builder</h2>
            </div>
          </div>
          <div
                        className={`p-4 rounded-xl border text-left transition-all flex flex-col justify-between ${
                          selectedBase === "clutch"
                            ? "border-amber-500 bg-amber-50/50 ring-2 ring-amber-500/20"
                            : "border-stone-200 bg-white"
                        }`}
                      >
                        <div 
                          className="cursor-pointer hover:opacity-80"
                          onClick={() => handleSelectBase("clutch")}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-stone-900 text-sm">The Sam Clutch</span>
                            <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-700">From $95</span>
                          </div>
                          <p className="text-xs text-stone-500 mt-2 line-clamp-2">
                            Clean geometric handheld clutch featuring an ergonomic oval cutout handle and magnetic closure plate.
                          </p>
                        </div>
                        {selectedBase === "clutch" ? (
                          <div className="mt-3 pt-3 border-t border-amber-200/60 space-y-1.5" onClick={(e) => e.stopPropagation()}>
                            <div className="text-[11px] font-bold text-stone-800">Select Stitch Tension:</div>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setClutchStitchOption("tight");
                                }}
                                className={`p-2 rounded-lg text-xs font-bold text-left border cursor-pointer transition-all ${
                                  clutchStitchOption === "tight"
                                    ? "bg-amber-500 text-stone-950 border-amber-600 ring-2 ring-amber-400/40 shadow-xs"
                                    : "bg-white text-stone-700 border-stone-300 hover:border-amber-400"
                                }`}
                              >
                                <div>Tight Stitch</div>
                                <div className="text-[10px] font-medium opacity-80">Rigid Body • Standard</div>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setClutchStitchOption("loose");
                                }}
                                className={`p-2 rounded-lg text-xs font-bold text-left border cursor-pointer transition-all ${
                                  clutchStitchOption === "loose"
                                    ? "bg-amber-500 text-stone-950 border-amber-600 ring-2 ring-amber-400/40 shadow-xs"
                                    : "bg-white text-stone-700 border-stone-300 hover:border-amber-400"
                                }`}
                              >
                                <div>Loose Stitch</div>
                                <div className="text-[10px] font-medium opacity-80">Flexible • Standard</div>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-3 text-[11px] font-bold text-amber-700">
                            Select Sam Clutch →
                          </div>
                        )}
                      </div>
                      <button 
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-400 hover:text-white flex items-center justify-center font-bold text-sm transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Steps Breadcrumb */}
        {!orderComplete && (
          <div className="bg-stone-50 border-b border-stone-200 px-5 py-2.5 flex items-center justify-between gap-1 overflow-x-auto scrollbar-none shrink-0 text-xs">
            {[
              { num: 1, label: "Base Silhouette" },
              { num: 2, label: selectedBase === "clutch" ? "Stitch Option" : "Size Variation" },
              { num: 3, label: "Yarn & Fiber Tier" },
              { num: 4, label: "Hardware Finish" },
              { num: 5, label: "Handle & Straps" },
              { num: 6, label: "Review & Deposit" }
            ].map(s => (
              <button
                key={s.num}
                type="button"
                onClick={() => setCurrentStep(s.num)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold whitespace-nowrap cursor-pointer transition-all ${
                  currentStep === s.num
                    ? "bg-amber-500 text-stone-950 shadow-xs"
                    : currentStep > s.num
                    ? "bg-stone-200 text-stone-800 hover:bg-stone-300"
                    : "text-stone-400 hover:text-stone-700"
                }`}
              >
                <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${
                  currentStep === s.num ? "bg-stone-950 text-amber-400" : "bg-stone-300 text-stone-700"
                }`}>
                  {s.num}
                </span>
                <span>{s.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Body content */}
        <div className="overflow-y-auto p-5 pb-24 lg:pb-5 flex-1 space-y-6">
          {orderComplete ? (
            /* Order Confirmation View */
            <div className="py-8 text-center max-w-lg mx-auto space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 border-2 border-emerald-300 flex items-center justify-center text-3xl mx-auto shadow-sm">
                ✓
              </div>
              <h3 className="text-2xl font-black text-stone-900">Custom Commission Received!</h3>
              
              {orderComplete.isSandboxTest && (
                <div className="inline-block px-3 py-1 bg-amber-100 text-amber-900 border border-amber-300 rounded-full text-xs font-bold tracking-wider uppercase">
                  [SANDBOX TEST - $0 CHARGED]
                </div>
              )}

              <p className="text-stone-600 text-sm leading-relaxed">
                Thank you, <strong>{orderComplete.customerName}</strong>. Your bespoke commission has been accepted into the workshop queue.
                We have emailed a receipt and tracking link to <strong>{orderComplete.customerEmail}</strong>.
              </p>

              <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 text-left text-xs space-y-2">
                <div className="flex justify-between pb-2 border-b border-stone-200 font-bold text-sm">
                  <span>{orderComplete.baseModel} ({orderComplete.variation})</span>
                  <span>${orderComplete.retailPrice}</span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>Yarn Color:</span>
                  <span className="font-semibold text-stone-800">{orderComplete.yarnColor}</span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>Hardware Finish:</span>
                  <span className="font-semibold text-stone-800">{orderComplete.hardwareFinish}</span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>Handle / Strap:</span>
                  <span className="font-semibold text-stone-800">{orderComplete.strapHandle}</span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>Calculated Yarn Consumption:</span>
                  <span className="font-semibold text-stone-800">{orderComplete.requiredSkeins} skeins</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-stone-200 font-extrabold text-stone-900 text-sm">
                  <span>{orderComplete.fullyPaid ? "Total Paid (100%):" : "50% Upfront Deposit Paid:"}</span>
                  <span className="text-emerald-700">${orderComplete.amount}</span>
                </div>
                {!orderComplete.fullyPaid && (
                  <div className="flex justify-between text-stone-500">
                    <span>Remaining Balance Due Upon Completion:</span>
                    <span>${orderComplete.balanceDue}</span>
                  </div>
                )}
              </div>

              <div className="pt-4 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-sm cursor-pointer shadow-sm transition-all"
                >
                  Return to Storefront
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Dynamic Interactive Configuration */}
              <div className="lg:col-span-7 space-y-6 order-2 lg:order-1">
                {/* STEP 1: Base Silhouette */}
                {currentStep === 1 && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-base font-bold text-stone-900">Step 1: Choose Your Base Silhouette</h3>
                      <p className="text-xs text-stone-500">Filtered strictly from your master workshop patterns.</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div
                        className={`p-4 rounded-xl border text-left transition-all flex flex-col justify-between ${
                          selectedBase === "clutch"
                            ? "border-amber-500 bg-amber-50/50 ring-2 ring-amber-500/20"
                            : "border-stone-200 bg-white"
                        }`}
                      >
                        <div 
                          className="cursor-pointer hover:opacity-80"
                          onClick={() => handleSelectBase("clutch")}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-stone-900 text-sm">The Sam Clutch</span>
                            <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-700">From $95</span>
                          </div>
                          <p className="text-xs text-stone-500 mt-2 line-clamp-2">
                            Clean geometric handheld clutch featuring an ergonomic oval cutout handle and magnetic closure plate.
                          </p>
                        </div>
                        {selectedBase === "clutch" ? (
                          <div className="mt-3 pt-3 border-t border-amber-200/60 space-y-1.5" onClick={(e) => e.stopPropagation()}>
                            <div className="text-[11px] font-bold text-stone-800">Select Stitch Tension:</div>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setClutchStitchOption("tight");
                                }}
                                className={`p-2 rounded-lg text-xs font-bold text-left border cursor-pointer transition-all ${
                                  clutchStitchOption === "tight"
                                    ? "bg-amber-500 text-stone-950 border-amber-600 ring-2 ring-amber-400/40 shadow-xs"
                                    : "bg-white text-stone-700 border-stone-300 hover:border-amber-400"
                                }`}
                              >
                                <div>Tight Stitch</div>
                                <div className="text-[10px] font-medium opacity-80">Rigid Body • Standard</div>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setClutchStitchOption("loose");
                                }}
                                className={`p-2 rounded-lg text-xs font-bold text-left border cursor-pointer transition-all ${
                                  clutchStitchOption === "loose"
                                    ? "bg-amber-500 text-stone-950 border-amber-600 ring-2 ring-amber-400/40 shadow-xs"
                                    : "bg-white text-stone-700 border-stone-300 hover:border-amber-400"
                                }`}
                              >
                                <div>Loose Stitch</div>
                                <div className="text-[10px] font-medium opacity-80">Flexible • Standard</div>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-3 text-[11px] font-bold text-amber-700">
                            Select Sam Clutch →
                          </div>
                        )}
                      </div>
                      
                      <button
                        type="button"
                        onClick={() => handleSelectBase("chelsea")}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                          selectedBase === "chelsea"
                            ? "border-amber-500 bg-amber-50/50 ring-2 ring-amber-500/20"
                            : "border-stone-200 hover:border-stone-300 bg-white"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-stone-900 text-sm">The Chelsea</span>
                            <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-700">From $135</span>
                          </div>
                          <p className="text-xs text-stone-500 mt-2 line-clamp-2">
                            Signature curved oval tote with reinforced seamless base, architectural knit loop handle, and corner tassel accent.
                          </p>
                        </div>
                        <div className="mt-3 text-[11px] font-bold text-amber-700">
                          {selectedBase === "chelsea" ? "✓ Selected Silhouette" : "Select The Chelsea →"}
                        </div>
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 2: Variations & Stitch Option */}
                {currentStep === 2 && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-base font-bold text-stone-900">
                        {selectedBase === "chelsea" ? "Step 2: Size & Capacity Variation" : "Step 2: Stitch Tension & Flexibility"}
                      </h3>
                      <p className="text-xs text-stone-500">
                        {selectedBase === "chelsea"
                          ? "Select size tier (sizing options exclusive to Chelsea)."
                          : "Select stitch option (exclusive to Clutch: sizing options removed)."}
                      </p>
                    </div>

                    {selectedBase === "chelsea" ? (
                      <div className="space-y-6">
                        <div className="space-y-2.5">
                          {[
                            { id: "regular", name: "Chelsea Standard (Regular)", desc: "13.5\" W x 10\" H x 5\" D • The everyday carry favorite", delta: 0, tag: "Standard" },
                            { id: "mini", name: "Chelsea MINI (Petite)", desc: "9.5\" W x 7\" H x 3.5\" D • Compact evening & essentials carry", delta: -20, tag: "-$20.00" },
                            { id: "double", name: "Chelsea Double (Oversized)", desc: "16\" W x 12.5\" H x 6\" D • Heavy-duty dual-strand market carry", delta: 35, tag: "+$35.00" }
                          ].map(v => (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => setChelseaVariation(v.id)}
                              className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between cursor-pointer transition-all ${
                                chelseaVariation === v.id
                                  ? "border-amber-500 bg-amber-50/50 ring-1 ring-amber-500"
                                  : "border-stone-200 hover:border-stone-300 bg-white"
                              }`}
                            >
                              <div>
                                <div className="font-bold text-stone-900 text-sm">{v.name}</div>
                                <div className="text-xs text-stone-500 mt-0.5">{v.desc}</div>
                              </div>
                              <span className={`px-2 py-1 rounded-md text-xs font-extrabold shrink-0 ${
                                v.delta > 0 ? "bg-amber-100 text-amber-900" : v.delta < 0 ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-600"
                              }`}>
                                {v.tag}
                              </span>
                            </button>
                          ))}
                        </div>

                        <div className="space-y-2.5">
                          <div className="text-sm font-bold text-stone-900">Embellishments & Add-Ons</div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className={`flex flex-col items-start p-4 rounded-xl border cursor-pointer transition-all ${
                              accessoryRedSparkle
                                ? "border-amber-500 bg-amber-50/50 ring-2 ring-amber-500/20"
                                : "border-stone-200 hover:border-stone-300 bg-white"
                            }`}>
                              <div className="flex items-center justify-between w-full mb-2">
                                <div className="w-5 h-5 rounded-full border border-stone-300 flex items-center justify-center shrink-0">
                                  {accessoryRedSparkle && <div className="w-3 h-3 bg-amber-500 rounded-full" />}
                                </div>
                                <span className="text-amber-800 font-bold text-xs bg-amber-100 px-2 py-1 rounded-md">+$10</span>
                              </div>
                              <input
                                type="checkbox"
                                checked={accessoryRedSparkle}
                                onChange={(e) => setAccessoryRedSparkle(e.target.checked)}
                                className="sr-only"
                              />
                              <div>
                                <div className="font-bold text-stone-900 text-[13px]">Red Sparkle Accessory Yarn</div>
                                <div className="text-[10px] text-stone-500 mt-1 leading-relaxed">Woven in for subtle glimmer and shimmer across the bag.</div>
                              </div>
                            </label>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-5">
                        <div className="space-y-2.5">
                          <div className="text-sm font-bold text-stone-900">1. Select Stitch Tension</div>
                          {[
                            { id: "tight", name: "Tight Stitch (Rigid Body)", desc: "Dense structural ribbing that stands upright firmly; tailored architectural form.", delta: 0, tag: "Standard" },
                            { id: "loose", name: "Loose Stitch (Flexible & More Storage)", desc: "Supple textured loop weave with generous give and slouchy high capacity.", delta: 0, tag: "Standard" }
                          ].map(s => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setClutchStitchOption(s.id)}
                              className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between cursor-pointer transition-all ${
                                clutchStitchOption === s.id
                                  ? "border-amber-500 bg-amber-50/50 ring-1 ring-amber-500"
                                  : "border-stone-200 hover:border-stone-300 bg-white"
                              }`}
                            >
                              <div>
                                <div className="font-bold text-stone-900 text-sm">{s.name}</div>
                                <div className="text-xs text-stone-500 mt-0.5">{s.desc}</div>
                              </div>
                              <span className={`px-2 py-1 rounded-md text-xs font-extrabold shrink-0 ${
                                s.delta > 0 ? "bg-amber-100 text-amber-900" : "bg-stone-100 text-stone-600"
                              }`}>
                                {s.tag}
                              </span>
                            </button>
                          ))}
                        </div>

                        <div className="space-y-2.5">
                          <div className="text-sm font-bold text-stone-900">2. Select Carrying & Handle Style</div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <button
                              type="button"
                              onClick={() => setClutchHandleStyle("top")}
                              className={`p-3.5 rounded-xl border text-left flex flex-col justify-between cursor-pointer transition-all ${
                                clutchHandleStyle === "top"
                                  ? "border-amber-500 bg-amber-50/50 ring-1 ring-amber-500"
                                  : "border-stone-200 hover:border-stone-300 bg-white"
                              }`}
                            >
                              <div>
                                <div className="font-bold text-stone-900 text-sm">Top Handle</div>
                                <div className="text-xs text-stone-500 mt-0.5">Classic crocheted top loop handle for comfortable hand or forearm carry.</div>
                              </div>
                              <span className="mt-2 text-xs font-extrabold text-stone-600 bg-stone-100 px-2 py-0.5 rounded-md w-fit">Included ($0)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setClutchHandleStyle("none")}
                              className={`p-3.5 rounded-xl border text-left flex flex-col justify-between cursor-pointer transition-all ${
                                clutchHandleStyle === "none"
                                  ? "border-amber-500 bg-amber-50/50 ring-1 ring-amber-500"
                                  : "border-stone-200 hover:border-stone-300 bg-white"
                              }`}
                            >
                              <div>
                                <div className="font-bold text-stone-900 text-sm">No Handle (Pouch)</div>
                                <div className="text-xs text-stone-500 mt-0.5">Sleek minimalist handheld pouch with metal clasp frame and clean silhouette.</div>
                              </div>
                              <span className="mt-2 text-xs font-extrabold text-stone-600 bg-stone-100 px-2 py-0.5 rounded-md w-fit">Included ($0)</span>
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <div className="text-sm font-bold text-stone-900">3. Embellishments & Add-Ons</div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className={`flex flex-col items-start p-4 rounded-xl border cursor-pointer transition-all ${
                              clutchFringe
                                ? "border-amber-500 bg-amber-50/50 ring-2 ring-amber-500/20"
                                : "border-stone-200 hover:border-stone-300 bg-white"
                            }`}>
                              <div className="flex items-center justify-between w-full mb-2">
                                <div className="w-5 h-5 rounded-full border border-stone-300 flex items-center justify-center shrink-0">
                                  {clutchFringe && <div className="w-3 h-3 bg-amber-500 rounded-full" />}
                                </div>
                                {/* Dynamic Fringe Price */}
                                <span className="text-amber-800 font-bold text-xs bg-amber-100 px-2 py-1 rounded-md">+${getEmbellishmentCostUI("fringe", 40)}</span>
                              </div>
                              <input
                                type="checkbox"
                                checked={clutchFringe}
                                onChange={(e) => setClutchFringe(e.target.checked)}
                                className="sr-only"
                              />
                              <div>
                                <div className="font-bold text-stone-900 text-[13px]">Hand-Cut Fringe</div>
                                <div className="text-[10px] text-stone-500 mt-1 leading-relaxed">Cascading fringe layered along the bottom base edge for boho movement. +1 Day Crafting.</div>
                              </div>
                            </label>

                            <label className={`flex flex-col items-start p-4 rounded-xl border cursor-pointer transition-all ${
                              clutchSequins
                                ? "border-amber-500 bg-amber-50/50 ring-2 ring-amber-500/20"
                                : "border-stone-200 hover:border-stone-300 bg-white"
                            }`}>
                              <div className="flex items-center justify-between w-full mb-2">
                                <div className="w-5 h-5 rounded-full border border-stone-300 flex items-center justify-center shrink-0">
                                  {clutchSequins && <div className="w-3 h-3 bg-amber-500 rounded-full" />}
                                </div>
                                {/* Dynamic Sequins Price */}
                                <span className="text-amber-800 font-bold text-xs bg-amber-100 px-2 py-1 rounded-md">+${getEmbellishmentCostUI("sequins", 20)}</span>
                              </div>
                              <input
                                type="checkbox"
                                checked={clutchSequins}
                                onChange={(e) => setClutchSequins(e.target.checked)}
                                className="sr-only"
                              />
                              <div>
                                <div className="font-bold text-stone-900 text-[13px]">Hand-Sewn Sequins</div>
                                <div className="text-[10px] text-stone-500 mt-1 leading-relaxed">Premium light-catching sequins individually hand-sewn into the stitch pattern. +2 Days Crafting.</div>
                              </div>
                            </label>

                            <label className={`flex flex-col items-start p-4 rounded-xl border cursor-pointer transition-all ${
                              accessoryRedSparkle
                                ? "border-amber-500 bg-amber-50/50 ring-2 ring-amber-500/20"
                                : "border-stone-200 hover:border-stone-300 bg-white"
                            }`}>
                              <div className="flex items-center justify-between w-full mb-2">
                                <div className="w-5 h-5 rounded-full border border-stone-300 flex items-center justify-center shrink-0">
                                  {accessoryRedSparkle && <div className="w-3 h-3 bg-amber-500 rounded-full" />}
                                </div>
                                <span className="text-amber-800 font-bold text-xs bg-amber-100 px-2 py-1 rounded-md">+$10</span>
                              </div>
                              <input
                                type="checkbox"
                                checked={accessoryRedSparkle}
                                onChange={(e) => setAccessoryRedSparkle(e.target.checked)}
                                className="sr-only"
                              />
                              <div>
                                <div className="font-bold text-stone-900 text-[13px]">Red Sparkle Accessory Yarn</div>
                                <div className="text-[10px] text-stone-500 mt-1 leading-relaxed">Woven in for subtle glimmer and shimmer across the bag.</div>
                              </div>
                            </label>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* STEP 3: Yarn Color & Manufacturer Tier Pricing */}
                {currentStep === 3 && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-base font-bold text-stone-900">Step 3: Yarn Color & Manufacturer Tier Pricing</h3>
                      <p className="text-xs text-stone-500">Loaded strictly from your active in-stock Materials list.</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {availableYarns.map(y => {
                        const isSpecialty = y.supplier?.toLowerCase().includes("specialty") || y.supplier?.toLowerCase().includes("manufacturer b") || y.tier === "specialty" || (y.priceDelta || 0) > 0;
                        const isSelected = selectedYarnId === y.id;

                        return (
                          <button
                            key={y.id}
                            type="button"
                            onClick={() => {
                              setSelectedYarnId(y.id);
                              setSelectedYarnTier(isSpecialty ? "specialty" : "standard");
                            }}
                            className={`p-3 rounded-xl border text-left flex items-center gap-3 cursor-pointer transition-all ${
                              isSelected
                                ? "border-amber-500 bg-amber-50/50 ring-1 ring-amber-500"
                                : "border-stone-200 hover:border-stone-300 bg-white"
                            }`}
                          >
                            <span 
                              className="w-9 h-9 rounded-full border border-stone-300 shadow-inner shrink-0" 
                              style={{ backgroundColor: y.color || "#bda588" }}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="font-bold text-xs text-stone-900 truncate">{y.name}</div>
                              <div className="text-[11px] text-stone-500 flex items-center justify-between gap-1 mt-0.5">
                                <span>{y.supplier || "Standard Line"}</span>
                                <span className={`font-bold ${isSpecialty ? "text-amber-800" : "text-stone-600"}`}>
                                  {isSpecialty ? `+${Number(y.retailSurcharge || y.premiumSurcharge || y.priceDelta || 0)}.00 Tier` : "Included"}
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* STEP 4: Hardware Finish Matrix */}
                {currentStep === 4 && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-base font-bold text-stone-900">Step 4: Hardware Finish Matrix</h3>
                      <p className="text-xs text-stone-500">Solid metal rivet studs, clasps, feet, and logo medallion.</p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {hardwareOptions.map(h => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => setSelectedHardware(h.id)}
                          className={`p-3.5 rounded-xl border text-center flex flex-col items-center justify-center cursor-pointer transition-all ${
                            selectedHardware === h.id
                              ? "border-amber-500 bg-amber-50/50 ring-1 ring-amber-500"
                              : "border-stone-200 hover:border-stone-300 bg-white"
                          }`}
                        >
                          <span 
                            className="w-8 h-8 rounded-full border border-stone-300 shadow-inner mb-2 flex items-center justify-center text-sm"
                            style={{ backgroundColor: h.color }}
                          >
                            {h.icon}
                          </span>
                          <div className="font-bold text-xs text-stone-900">{h.name}</div>
                          <div className="text-[10px] text-stone-500 mt-0.5">Included</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* STEP 5: External Handle & Straps */}
                {currentStep === 5 && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-base font-bold text-stone-900">Step 5: External Handle & Straps</h3>
                      <p className="text-xs text-stone-500">Choose your carrying hardware and shoulder strap option.</p>
                    </div>

                    <div className="space-y-2.5">
                      {customerHandleStyles.length === 0 && (
                        <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl text-center">
                          <p className="text-sm font-bold text-stone-700">No handle options available</p>
                          <p className="text-xs text-stone-500 mt-1">Please contact the studio to select a custom strap.</p>
                        </div>
                      )}
                      {customerHandleStyles.map(s => (
                        <div key={s.id} className={`rounded-xl border overflow-hidden transition-all ${
                            selectedStrap === s.id
                              ? "border-amber-500 bg-amber-50/20 ring-1 ring-amber-500"
                              : "border-stone-200 bg-white"
                          }`}>
                          <button
                            type="button"
                            onClick={() => { setSelectedStrap(s.id); setSelectedHandleYarnId(""); }}
                            className={`w-full p-3.5 text-left flex items-center justify-between cursor-pointer ${
                              selectedStrap === s.id ? "bg-amber-50/50" : "hover:bg-stone-50"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span className="text-xl">👜</span>
                              <div>
                                <div className="font-bold text-stone-900 text-sm">{s.name}</div>
                              </div>
                            </div>
                            <span className={`px-2 py-1 rounded-md text-xs font-extrabold shrink-0 ${
                              s.surcharge > 0 ? "bg-amber-100 text-amber-900" : "bg-stone-100 text-stone-600"
                            }`}>
                              {s.surcharge > 0 ? `+${s.surcharge}.00` : "Included"}
                            </span>
                          </button>
                          
                          {/* Color Dropdown if this handle is selected and supports color (we assume all custom yarn handles support color, unless they are metal/resin which are hardcoded differently, but here we can just show it for all or if it doesn't say 'none'/'inlaid') */}
                          {selectedStrap === s.id && !s.id.includes("none") && !s.id.includes("inlaid") && (
                            <div className="p-3.5 border-t border-amber-500/20 bg-amber-50/10">
                              <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Handle Accent Color</label>
                              <select 
                                value={selectedHandleYarnId} 
                                onChange={(e) => setSelectedHandleYarnId(e.target.value)}
                                className="w-full bg-white text-stone-900 text-sm font-bold rounded-xl p-2.5 focus:outline-none border border-stone-200 shadow-sm"
                              >
                                <option value="">-- Match Body Color --</option>
                                {availableYarns.map(y => {
                                  const handleSurcharge = Number(y.retailSurcharge || y.premiumSurcharge || y.priceDelta || 0);
                                  const fractionalMarkup = Math.ceil(handleSurcharge * 0.5);
                                  return (
                                    <option key={y.id} value={y.id}>
                                      {y.name} {y.color ? `(${y.color})` : ''} {fractionalMarkup > 0 ? `(+${fractionalMarkup})` : ''}
                                    </option>
                                  );
                                })}
                              </select>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* STEP 6: Review, Deposit & Intake Form */}
                {/* STEP 6: Review & Finalize */}
                {currentStep === 6 && (
                  <form onSubmit={handleCreateOrder} className="space-y-4">
                    <div>
                      <h3 className="text-base font-bold text-stone-900">Step 6: Review & Artisan Intake</h3>
                      <p className="text-xs text-stone-500">Provide your contact details to begin handcrafted assembly.</p>
                    </div>

                    {/* BESPOKE RECEIPT */}
                    <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 shadow-sm mb-6">
                      <div className="flex items-center justify-between border-b border-stone-200 pb-3 mb-3">
                        <div className="font-black text-sm uppercase tracking-wide text-stone-900">Bespoke Build Summary</div>
                        <div className="text-lg font-black text-stone-900">${pricing.totalPrice}</div>
                      </div>
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between">
                          <span className="text-stone-500 font-medium">Silhouette Base:</span>
                          <span className="font-bold text-stone-900">{selectedBase === "clutch" ? "The Sam Clutch" : "The Chelsea Tote"}</span>
                        </div>
                        {selectedBase === "chelsea" ? (
                          <div className="flex justify-between">
                            <span className="text-stone-500 font-medium">Size Variation:</span>
                            <span className="font-bold text-stone-900">{chelseaVariation === "mini" ? "Chelsea MINI" : chelseaVariation === "double" ? "Chelsea Double" : "Chelsea Regular"}</span>
                          </div>
                        ) : (
                          <>
                            <div className="flex justify-between">
                              <span className="text-stone-500 font-medium">Stitch Tension:</span>
                              <span className="font-bold text-stone-900">{clutchStitchOption === "tight" ? "Tight Stitch (Rigid Body)" : "Loose Stitch (Flexible)"}</span>
                            </div>
                            
                          </>
                        )}
                        
                        {(clutchFringe || clutchSequins || accessoryRedSparkle) && (
                          <div className="flex justify-between">
                            <span className="text-stone-500 font-medium">Embellishments:</span>
                            <span className="font-bold text-stone-900">
                              {[clutchFringe && "Fringe", clutchSequins && "Sequins", accessoryRedSparkle && "Red Sparkle Accessory"].filter(Boolean).join(" & ")}
                            </span>
                          </div>
                        )}

                        <div className="flex justify-between">
                          <span className="text-stone-500 font-medium">Yarn Selection:</span>
                          <span className="font-bold text-stone-900">{activeYarn?.name || "Natural Beige"}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-stone-500 font-medium">Hardware Finish:</span>
                          <span className="font-bold text-stone-900">{selectedHardware}</span>
                        </div>
                      </div>
                      
                      {/* Dynamic Crafting Time Estimate */}
                      <div className="mt-3 pt-3 border-t border-stone-200 bg-amber-50/50 -mx-4 -mb-4 px-4 py-3 rounded-b-xl flex items-start gap-2">
                        <span className="text-amber-600 text-sm mt-0.5">⏱️</span>
                        <div>
                          <div className="font-bold text-xs text-amber-900">Estimated Crafting Time: {
                            (selectedBase === "clutch" ? 4 : 7) + (clutchFringe ? 1 : 0) + (clutchSequins ? 2 : 0) + (accessoryRedSparkle ? 1 : 0)
                          } Days</div>
                          <div className="text-[10px] text-amber-700/80 mt-0.5">Includes artisan hand-assembly{(clutchSequins || accessoryRedSparkle) ? ", hand-sewn embellishments," : ""} and final block testing.</div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Your Full Name *</label>
                        <input
                          type="text"
                          required
                          value={customerName}
                          onChange={e => setCustomerName(e.target.value)}
                          placeholder="e.g. Maya Lin"
                          className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Email Address *</label>
                          <input
                            type="email"
                            required
                            value={customerEmail}
                            onChange={e => setCustomerEmail(e.target.value)}
                            placeholder="maya@example.com"
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Phone (for order SMS updates)</label>
                          <input
                            type="tel"
                            value={customerPhone}
                            onChange={e => setCustomerPhone(e.target.value)}
                            placeholder="(555) 000-0000"
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Custom Notes / Special Sizing Instructions</label>
                        <textarea
                          rows={2}
                          value={customNotes}
                          onChange={e => setCustomNotes(e.target.value)}
                          placeholder="Any specific stitch tension or strap drop length requests..."
                          className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </div>

                      {/* Payment Gateway Toggle */}
                      <div className="pt-2 border-t border-stone-200">
                        <label className="block text-xs font-bold text-stone-700 uppercase mb-2">Select Payment Gateway</label>
                        <div className="grid grid-cols-2 gap-3 mb-4">
                          <button
                            type="button"
                            onClick={() => setSelectedGateway("square")}
                            className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                              selectedGateway === "square"
                                ? "border-amber-500 bg-amber-50 ring-1 ring-amber-500"
                                : "border-stone-200 bg-white"
                            }`}
                          >
                            <div className="text-xs font-extrabold text-stone-900 flex items-center gap-2">
                              <span>Square</span>
                            </div>
                            <div className="text-[10px] text-stone-500 mt-1">Apple Pay, Google Pay, Cards</div>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedGateway("stripe")}
                            className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                              selectedGateway === "stripe"
                                ? "border-[#ffb3c7] bg-[#fff0f3] ring-1 ring-[#ffb3c7]"
                                : "border-stone-200 bg-white"
                            }`}
                          >
                            <div className="text-xs font-extrabold text-stone-900 flex items-center gap-2">
                              <span>Stripe / Klarna</span>
                            </div>
                            <div className="text-[10px] text-stone-500 mt-1">Pay-in-4 Installments & Cards</div>
                          </button>
                        </div>
                        <label className="block text-xs font-bold text-stone-700 uppercase mb-2">Payment Terms</label>
                        <div className="grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => setPayFull(false)}
                            className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                              !payFull
                                ? "border-amber-500 bg-amber-50 ring-1 ring-amber-500"
                                : "border-stone-200 bg-white"
                            }`}
                          >
                            <div className="text-xs font-extrabold text-amber-900">50% Upfront Deposit</div>
                            <div className="text-lg font-black text-stone-900 mt-0.5">${pricing.depositAmount}</div>
                            <div className="text-[10px] text-stone-500 mt-1">Remaining ${pricing.balanceAmount} due on completion</div>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPayFull(true)}
                            className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                              payFull
                                ? "border-amber-500 bg-amber-50 ring-1 ring-amber-500"
                                : "border-stone-200 bg-white"
                            }`}
                          >
                            <div className="text-xs font-extrabold text-stone-900">Pay in Full (100%)</div>
                            <div className="text-lg font-black text-stone-900 mt-0.5">${pricing.totalPrice}</div>
                            <div className="text-[10px] text-stone-500 mt-1">No balance due at final delivery</div>
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-sm cursor-pointer shadow-md transition-all active:scale-[0.99] flex items-center justify-center gap-2 mt-4"
                      >
                        {isSubmitting ? (
                          <span>Submitting Bespoke Commission...</span>
                        ) : (
                          <span>
                            Book Custom Commission • ${payFull ? pricing.totalPrice : pricing.depositAmount}
                          </span>
                        )}
                      </button>
                    </div>
                  </form>
                )}

                {/* Bottom Navigation Controls */}
              </div>

              {/* Right Column: Step 6 Dynamic Visual Preview & Variation Gallery */}
              <div className="lg:col-span-5 bg-stone-50 rounded-2xl p-4 border border-stone-200 flex flex-col justify-between space-y-4 order-1 lg:order-2">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-stone-500">Live Bag Preview</span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-stone-200 text-stone-700">
                      {selectedBase === "chelsea" ? "The Chelsea" : "The Sam Clutch"}
                    </span>
                  </div>

                  {/* Variation Preview Image */}
                  <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-stone-200 border border-stone-300 shadow-inner flex items-center justify-center">
                    <img 
                      src={previewImage} 
                      alt="Bespoke Crochet Bag Preview"
                      className="w-full h-full object-cover transition-all duration-300"
                      onError={(e: any) => {
                        e.target.src = "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80";
                      }}
                    />
                    <div className="absolute bottom-2 left-2 right-2 bg-stone-900/80 backdrop-blur-xs text-white p-2 rounded-lg text-[11px] flex items-center justify-between">
                      <span className="font-bold truncate mr-2">
                        {selectedBase === "chelsea" 
                          ? (chelseaVariation === "mini" ? "Chelsea MINI" : chelseaVariation === "double" ? "Chelsea Double" : "Chelsea Regular")
                          : `${clutchStitchOption === "tight" ? "Tight Stitch" : "Loose Stitch"}`}
                      </span>
                      <span className="text-amber-300 font-bold shrink-0">{selectedHardware} Hardware</span>
                    </div>
                  </div>

                  {/* Artisan Disclaimer */}
                  <p className="text-[11.5px] text-stone-500 italic leading-snug mt-3">
                    "Handcrafted made-to-order piece. Display photo illustrates the chosen silhouette, structure, and hardware finish; your finished bag will be handcrafted in your selected yarn color ({activeYarn?.name || 'Natural'})."
                  </p>

                  {/* Module 6 #1: Skein Consumption Live Meter */}
                  <div className="mt-4 p-3 rounded-xl bg-white border border-stone-200 text-xs space-y-1.5 shadow-2xs">
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-stone-700 flex items-center gap-1.5">
                        <span>🧶</span>
                        <span>Yarn Skein Calculator</span>
                      </span>
                      <span className="text-amber-800 font-extrabold">{skeinCalculation.requiredSkeins} Skeins Required</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-stone-500">
                      <span>Workshop Stock: {skeinCalculation.stock} available</span>
                      <span className={`font-extrabold ${skeinCalculation.sufficient ? "text-emerald-700" : "text-rose-600"}`}>
                        {skeinCalculation.sufficient ? "✓ Ready to Craft" : "⚠️ Stock Alert"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Live Cost Matrix */}
                <div className="bg-white rounded-xl p-3.5 border border-stone-200 space-y-2 text-xs">
                  <div className="flex justify-between text-stone-600">
                    <span>Base Silhouette:</span>
                    <span>${pricing.basePrice}</span>
                  </div>
                  {pricing.variationDelta !== 0 && (
                    <div className="flex justify-between text-stone-600">
                      <span>Size / Stitch Option:</span>
                      <span>{pricing.variationDelta > 0 ? `+$${pricing.variationDelta}` : `-$${Math.abs(pricing.variationDelta)}`}</span>
                    </div>
                  )}
                  {pricing.embellishmentDelta > 0 && (
                    <div className="flex justify-between text-amber-800 font-medium">
                      <span>Embellishments (Add-Ons):</span>
                      <span>+${pricing.embellishmentDelta}</span>
                    </div>
                  )}
                  {pricing.yarnDelta > 0 && (
                    <div className="flex justify-between text-amber-800 font-medium">
                      <span>Specialty Yarn Tier:</span>
                      <span>+${pricing.yarnDelta}</span>
                    </div>
                  )}
                  {pricing.strapDelta > 0 && (
                    <div className="flex justify-between text-stone-600">
                      <span>Strap Upgrade:</span>
                      <span>+${pricing.strapDelta}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-stone-200 flex justify-between font-extrabold text-stone-900 text-sm">
                    <span>Total Custom Price:</span>
                    <span className={`text-amber-900 font-black transition-all duration-300 ${priceChanged ? 'text-emerald-500 scale-110 drop-shadow-sm' : ''}`}>${pricing.totalPrice}</span>
                  </div>
                  <div className="flex justify-between font-bold text-emerald-800 text-xs bg-emerald-50 p-2 rounded-lg border border-emerald-100">
                    <span>50% Upfront Deposit:</span>
                    <span className={`transition-all duration-300 ${priceChanged ? 'scale-110 drop-shadow-sm' : ''}`}>${pricing.depositAmount}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
        
        {/* Mobile Sticky Summary (only visible on small screens when not on step 6) */}
        {!orderComplete && currentStep < 6 && (
          <div className="lg:hidden absolute bottom-0 left-0 right-0 bg-stone-900 text-white p-3 border-t border-stone-800 flex items-center justify-between shadow-[0_-4px_12px_rgba(0,0,0,0.15)] z-20">
            <div>
              <div className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">Current Build</div>
              <div className="text-sm font-black text-amber-400">${pricing.totalPrice} <span className="text-[11px] font-medium text-stone-300 ml-1">({selectedBase === 'chelsea' ? 'Chelsea' : 'Sam Clutch'})</span></div>
            </div>
            <button
              type="button"
              onClick={() => setCurrentStep(prev => Math.min(6, prev + 1))}
              className="bg-amber-500 hover:bg-amber-400 text-stone-950 px-4 py-2 rounded-lg font-bold text-xs transition-colors shadow-sm"
            >
              Next Step →
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// Global mounting helper
declare global {
  interface Window {
    CommissionBuilderModal: typeof CommissionBuilderModal;
    renderCommissionBuilder: (containerOrId?: string | HTMLElement, props?: any) => void;
    openCommissionBuilder: (initialBase?: string) => void;
  }
}

window.renderCommissionBuilder = function (containerOrId?: string | HTMLElement, props: any = {}) {
  let el: HTMLElement | null = null;
  if (typeof containerOrId === "string") {
    el = document.getElementById(containerOrId);
  } else if (containerOrId instanceof HTMLElement) {
    el = containerOrId;
  }
  if (!el) {
    el = document.getElementById("hc-commission-builder-root");
    if (!el) {
      el = document.createElement("div");
      el.id = "hc-commission-builder-root";
      document.body.appendChild(el);
    }
  }
  const target = el as HTMLElement & { _reactRoot?: ReactDOM.Root };
  if (!target._reactRoot) {
    target._reactRoot = ReactDOM.createRoot(target);
  }
  target._reactRoot.render(
    React.createElement(CommissionBuilderModal, {
      ...props,
      isOpen: true,
      onClose: () => {
        if (target._reactRoot) {
          target._reactRoot.unmount();
          delete target._reactRoot;
        }
        if (props.onClose) props.onClose();
      }
    })
  );
};

window.openCommissionBuilder = function (initialBase?: string) {
  const materials = (window as any).__appContext?.materials || [];
  const recipes = (window as any).__appContext?.recipes || [];
  window.renderCommissionBuilder(undefined, { initialBase: initialBase || "chelsea", materials, recipes });
};

window.CommissionBuilderModal = CommissionBuilderModal;

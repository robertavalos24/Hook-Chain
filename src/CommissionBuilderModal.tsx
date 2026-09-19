import React, { useState, useEffect, useMemo } from "react";
import ReactDOM from "react-dom/client";

interface MaterialItem {
  id: string;
  name: string;
  stock: string | number;
  category: string;
  retailType?: string;
  cost?: number;
  unitCost?: number;
  priceDelta?: number;
  retailSurcharge?: number;
  premiumSurcharge?: number;
  supplier?: string;
  color?: string;
}

interface CommissionBuilderModalProps {
  onClose: () => void;
  onSuccess?: (order: any) => void;
}

export const CommissionBuilderModal: React.FC<CommissionBuilderModalProps> = ({ onClose, onSuccess }) => {
  // Global Materials & Data
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [chelseaRecipeData, setChelseaRecipeData] = useState<any>(null);
  const [clutchRecipeData, setClutchRecipeData] = useState<any>(null);

  useEffect(() => {
    // Attempt to load from localStorage first for offline/fast access
    try {
      const storedMaterials = localStorage.getItem("hc_materials");
      if (storedMaterials) {
        setMaterials(JSON.parse(storedMaterials));
      }
      const storedRecipes = localStorage.getItem("hc_recipes");
      if (storedRecipes) {
        const parsed = JSON.parse(storedRecipes);
        const live = Array.isArray(parsed) ? parsed.filter((r: any) => r.isProductionReady !== false && r.status !== "draft" && !r.isDraft && !r.isHidden) : [];
        setChelseaRecipeData(live.find((r: any) => r.id === "bag_chelsea" || r.id === "rec-chelsea-oval-tote" || r.name?.toLowerCase().includes("chelsea")) || null);
        setClutchRecipeData(live.find((r: any) => r.id === "bag_clutch" || r.id === "rec-sam-clutch-master" || r.name?.toLowerCase().includes("clutch")) || null);
      }
    } catch (e) {
      console.warn("Failed to load initial data from localStorage", e);
    }

    // Refresh from DB in background
    if (typeof window !== "undefined") {
      fetch("/api/materials")
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data) {
            setMaterials(data.data);
            localStorage.setItem("hc_materials", JSON.stringify(data.data));
          }
        }).catch(err => console.error("Materials load failed", err));

      fetch("/api/recipes")
        .then(res => res.json())
        .then(data => {
          if (data.success && Array.isArray(data.data)) {
            // Sort production recipes ascending by price, prioritizing Sam Clutch
            const sorted = [...data.data].sort((a: any, b: any) => {
              const pa = Number(a.retailPrice) || 0;
              const pb = Number(b.retailPrice) || 0;
              const aSam = String(a.name || "").toLowerCase().includes("clutch") || String(a.name || "").toLowerCase().includes("sam");
              const bSam = String(b.name || "").toLowerCase().includes("clutch") || String(b.name || "").toLowerCase().includes("sam");
              if (aSam && !bSam) return -1;
              if (!aSam && bSam) return 1;
              return pa - pb;
            });
            const live = sorted.filter((r: any) => r.isProductionReady !== false && r.status !== "draft" && !r.isDraft && !r.isHidden);
            setChelseaRecipeData(live.find((r: any) => r.id === "bag_chelsea" || r.id === "rec-chelsea-oval-tote" || r.name?.toLowerCase().includes("chelsea")) || null);
            setClutchRecipeData(live.find((r: any) => r.id === "bag_clutch" || r.id === "rec-sam-clutch-master" || r.name?.toLowerCase().includes("clutch") || r.name?.toLowerCase().includes("sam")) || null);
          }
        }).catch(err => console.error("Recipes load failed", err));
    }
  }, []);

  // UI State
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [priceChanged, setPriceChanged] = useState(false);
  const [isPhotoZoomed, setIsPhotoZoomed] = useState(false);

  // Configuration State
  const [selectedBase, setSelectedBase] = useState<"clutch" | "chelsea">("clutch");
  
  // Chelsea Variations
  const [chelseaVariation, setChelseaVariation] = useState<"standard" | "mini" | "double">("standard");
  
  // Clutch Variations
  const [clutchStitchOption, setClutchStitchOption] = useState<"standard" | "tight">("standard");
  const [clutchHandleStyle, setClutchHandleStyle] = useState<"oval" | "rounded">("oval");
  const [clutchFringe, setClutchFringe] = useState<boolean>(false);
  const [clutchSequins, setClutchSequins] = useState<boolean>(false);
  
  // Shared Configurations
  const [selectedYarnId, setSelectedYarnId] = useState<string>("");
  const [selectedHardware, setSelectedHardware] = useState<string>("Gold");
  const [selectedStrap, setSelectedStrap] = useState<string>("Standard");
  
  // Customer & Payment Details
  const [customerName, setCustomerName] = useState<string>("");
  const [customerEmail, setCustomerEmail] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [customNotes, setCustomNotes] = useState<string>("");
  const [payFull, setPayFull] = useState<boolean>(false);
  
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const availableYarns = useMemo(() => {
    return materials.filter(m => m.category === "Yarn" && (Number(m.stock) > 0 || String(m.stock).toLowerCase() === 'in stock'));
  }, [materials]);

  const activeYarn = useMemo(() => {
    return availableYarns.find(y => y.id === selectedYarnId) || availableYarns[0];
  }, [availableYarns, selectedYarnId]);

  // Derived Options (Could be pulled from recipes, but hardcoded here for UX builder speed)
  const hardwareOptions = ["Gold", "Silver", "Rose Gold", "Gunmetal", "Matte Black", "Antique Brass"];
  
  const [customerHandleStyles, setCustomerHandleStyles] = useState<{id:string, name:string, surcharge:number, isActive:boolean}[]>([]);
  
  useEffect(() => {
    if (typeof window !== "undefined") {
      fetch("/api/variations")
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data) {
            setCustomerHandleStyles(data.data.filter((v: any) => v.isActive));
          }
        })
        .catch(err => console.error("Failed to load variations:", err));
    }
  }, []);

  const [selectedHandleYarnId, setSelectedHandleYarnId] = useState<string>("");

  const activeHandleYarn = useMemo(() => {
    return availableYarns.find(y => y.id === selectedHandleYarnId) || availableYarns[0];
  }, [availableYarns, selectedHandleYarnId]);

  // Pricing Engine
  const pricing = useMemo(() => {
    let basePrice = 0;
    let variationDelta = 0;
    let yarnDelta = 0;
    let strapDelta = 0;
    let embellishmentDelta = 0;
    let safeSurcharge = 0;

    if (selectedBase === "chelsea") {
      basePrice = chelseaRecipeData?.retailPrice || 120;
      if (chelseaVariation === "mini") variationDelta = -20;
      if (chelseaVariation === "double") variationDelta = 45;
    } else {
      basePrice = clutchRecipeData?.retailPrice || 85;
      if (clutchFringe) embellishmentDelta += 15;
      if (clutchSequins) embellishmentDelta += 20;
      if (clutchStitchOption === "tight") safeSurcharge += 10;
    }

    if (activeYarn?.retailSurcharge) {
      yarnDelta += Number(activeYarn.retailSurcharge);
    }
    
    let activeStrapSurcharge = customerHandleStyles.find(s => s.id === selectedStrap)?.surcharge || 0;
    strapDelta += activeStrapSurcharge;

    const totalPrice = basePrice + variationDelta + yarnDelta + strapDelta + embellishmentDelta + safeSurcharge;
    
    // Deposit is typically 50%, or a flat fee. Let's use 50% for this builder.
    const depositAmount = Math.ceil(totalPrice * 0.5);

    return {
      basePrice,
      variationDelta,
      yarnDelta,
      strapDelta,
      embellishmentDelta,
      safeSurcharge,
      totalPrice,
      depositAmount
    };
  }, [selectedBase, chelseaVariation, clutchStitchOption, clutchHandleStyle, clutchFringe, clutchSequins, activeYarn, selectedStrap, customerHandleStyles, selectedHandleYarnId, availableYarns, chelseaRecipeData, clutchRecipeData]);

  useEffect(() => {
    setPriceChanged(true);
    const timer = setTimeout(() => setPriceChanged(false), 500);
    return () => clearTimeout(timer);
  }, [pricing.totalPrice]);

  // Module 6 #1: Yarn Skein Consumption Calculator
  const skeinCalculation = useMemo(() => {
    let baseSkeins = 0;
    if (selectedBase === "chelsea") {
      baseSkeins = chelseaVariation === "mini" ? 0.75 : chelseaVariation === "double" ? 1.8 : 1.25;
    } else {
      baseSkeins = 0.8; 
      if (clutchStitchOption === "tight") baseSkeins += 0.2;
      if (clutchFringe) baseSkeins += 0.3;
    }
    return Math.ceil(baseSkeins); 
  }, [selectedBase, chelseaVariation, clutchStitchOption, clutchFringe]);

  const [previewImage, setPreviewImage] = useState<string>("https://images.unsplash.com/photo-1620619894379-3733ccfb83e5?w=800&auto=format&fit=crop&q=80");

  useEffect(() => {
    if (selectedBase === "chelsea") {
      setPreviewImage(chelseaVariation === "mini" 
        ? "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?w=800&auto=format&fit=crop&q=80"
        : "https://images.unsplash.com/photo-1584916201218-f4242ceb4809?w=800&auto=format&fit=crop&q=80");
    } else {
      setPreviewImage("https://images.unsplash.com/photo-1591561954557-26941169b49e?w=800&auto=format&fit=crop&q=80");
    }
  }, [selectedBase, chelseaVariation]);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName || !customerEmail) {
      setSubmitError("Please provide name and email.");
      return;
    }
    
    setIsSubmitting(true);
    setSubmitError(null);

    const commissionOrder = {
      orderId: `comm_${Date.now()}`,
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
      yarn: activeYarn?.name,
      hardware: selectedHardware,
      strap: customerHandleStyles.find(s => s.id === selectedStrap)?.name || selectedStrap,
      totalPrice: pricing.totalPrice,
      depositPaid: payFull ? pricing.totalPrice : pricing.depositAmount,
      balanceDue: payFull ? 0 : (pricing.totalPrice - pricing.depositAmount),
      status: "Commission Pending",
      dateCreated: new Date().toISOString(),
      
      // Pass atomic inventory deductions for backend processing
      deductions: (() => {
         const deductions: any[] = [];
         if (activeYarn) {
           deductions.push({ id: activeYarn.id, name: activeYarn.name, quantity: skeinCalculation });
         }
         return deductions;
      })()
    };

    try {
      const res = await fetch("/api/pos/invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderDetails: commissionOrder,
          gateway: "square" // Hardcoded to square App Switch / Link
        })
      });
      
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to generate remote invoice.");
      }
      
      // Strict Square POS routing - No manual confirmation buttons
      window.location.href = data.url;
      return;
      
    } catch (err: any) {
      console.error("Failed to submit custom commission:", err);
      setSubmitError(err.message || "Gateway connection failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelectBase = (base: "clutch" | "chelsea") => {
    setSelectedBase(base);
    setStep(2);
  };

  return (
    <div className="fixed inset-0 z-[99999] flex justify-end bg-stone-900/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="w-full max-w-5xl bg-stone-50 h-full flex flex-col shadow-2xl animate-in slide-in-from-right-10 duration-500 rounded-l-3xl overflow-hidden font-sans relative">
        
        {/* Header */}
        <div className="px-8 py-5 border-b border-stone-200 bg-white flex justify-between items-center z-10 shrink-0">
          <div>
            <h2 className="text-xl font-black text-stone-900 tracking-tight">Bespoke Commission Builder</h2>
            <p className="text-xs font-bold text-stone-500 mt-0.5">Design a handcrafted custom bag</p>
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Builder Content Area */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 max-w-6xl mx-auto">
            
            {/* Left Column: Interactive Flow */}
            <div className="lg:col-span-7 flex flex-col order-2 lg:order-1">
              
              {/* Contextual Stepper */}
              <div className="mb-8 flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide shrink-0">
                {[
                  { num: 1, label: "Silhouette" },
                  { num: 2, label: "Structure" },
                  { num: 3, label: "Textiles" },
                  { num: 4, label: "Hardware" },
                  { num: 5, label: "Details" }
                ].map((s) => (
                  <button 
                    key={s.num}
                    onClick={() => s.num < step && setStep(s.num as any)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition-all ${
                      step === s.num 
                        ? 'bg-stone-900 text-white' 
                        : step > s.num 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer hover:bg-emerald-100'
                          : 'bg-stone-100 text-stone-400 opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${step === s.num ? 'bg-white/20' : step > s.num ? 'bg-emerald-200/50' : 'bg-stone-200'}`}>
                      {step > s.num ? '✓' : s.num}
                    </span>
                    {s.label}
                  </button>
                ))}
              </div>

              {/* Dynamic Steps */}
              <div className="flex-1">
                {step === 1 && (
                  <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <h3 className="text-lg font-black text-stone-900 mb-6">Select Base Silhouette</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      
                      {clutchRecipeData && clutchRecipeData.isProductionReady !== false && (
                        <div 
                          onClick={() => handleSelectBase("clutch")}
                          className={`hc-modal-container relative p-5 rounded-2xl cursor-pointer transition-all ${selectedBase === "clutch" ? 'ring-2 ring-stone-900 bg-stone-50' : 'hover:border-stone-400 bg-white'}`}
                        >
                          {selectedBase === "clutch" && <div className="absolute top-4 right-4 w-5 h-5 bg-stone-900 rounded-full flex items-center justify-center text-white text-xs">✓</div>}
                          <div className="w-12 h-12 bg-stone-200 rounded-xl mb-4 flex items-center justify-center text-xl">👜</div>
                          <h4 className="font-black text-stone-900 mb-1">The Sam Clutch</h4>
                          <p className="text-xs font-medium text-stone-500 leading-relaxed">Our signature structured clutch. Stiff, elegant, and timeless. Perfect for evening wear.</p>
                          <div className="mt-4 text-xs font-extrabold text-stone-400 uppercase tracking-wider">Starting at ${clutchRecipeData?.retailPrice || 85}</div>
                        </div>
                      )}

                      {chelseaRecipeData && chelseaRecipeData.isProductionReady !== false && (
                        <div 
                          onClick={() => handleSelectBase("chelsea")}
                          className={`hc-modal-container relative p-5 rounded-2xl cursor-pointer transition-all ${selectedBase === "chelsea" ? 'ring-2 ring-stone-900 bg-stone-50' : 'hover:border-stone-400 bg-white'}`}
                        >
                          {selectedBase === "chelsea" && <div className="absolute top-4 right-4 w-5 h-5 bg-stone-900 rounded-full flex items-center justify-center text-white text-xs">✓</div>}
                          <div className="w-12 h-12 bg-stone-200 rounded-xl mb-4 flex items-center justify-center text-xl">🛍️</div>
                          <h4 className="font-black text-stone-900 mb-1">The Chelsea</h4>
                          <p className="text-xs font-medium text-stone-500 leading-relaxed">A softer, slouchier handbag with a relaxed profile. Everyday versatile.</p>
                          <div className="mt-4 text-xs font-extrabold text-stone-400 uppercase tracking-wider">Starting at ${chelseaRecipeData?.retailPrice || 120}</div>
                        </div>
                      )}

                      {(!clutchRecipeData || clutchRecipeData.isProductionReady === false) && (!chelseaRecipeData || chelseaRecipeData.isProductionReady === false) && (
                        <div className="col-span-full py-10 text-center bg-stone-50 rounded-2xl border border-stone-200 p-6">
                          <p className="font-serif text-stone-900 font-bold text-base mb-1">Workshop Custom Silhouette Development</p>
                          <p className="text-xs text-stone-500 max-w-md mx-auto">All bespoke commission recipes are currently undergoing workshop refinement and testing. Please check back shortly for live booking.</p>
                        </div>
                      )}

                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <h3 className="text-lg font-black text-stone-900">Define Structure & Scale</h3>
                    
                    {selectedBase === "chelsea" ? (
                      <div className="space-y-3">
                        <label className="block text-xs font-extrabold text-stone-500 uppercase tracking-wider mb-2">Bag Scale</label>
                        {[
                          { id: "mini", name: "Mini / Petite", desc: "Compact everyday carry", price: -20 },
                          { id: "standard", name: "Standard", desc: "The original studio sizing", price: 0 },
                          { id: "double", name: "Double / Tote", desc: "Maximum capacity", price: 45 },
                        ].map(v => (
                           <div 
                             key={v.id}
                             onClick={() => setChelseaVariation(v.id as any)}
                             className={`hc-modal-container p-4 rounded-xl cursor-pointer border flex justify-between items-center transition-all ${chelseaVariation === v.id ? 'border-stone-900 bg-stone-50 ring-1 ring-stone-900' : 'border-stone-200 bg-white hover:border-stone-400'}`}
                           >
                             <div>
                               <div className="font-bold text-stone-900 text-sm">{v.name}</div>
                               <div className="text-xs text-stone-500 mt-0.5">{v.desc}</div>
                             </div>
                             <div className="text-xs font-black text-stone-400">
                               {v.price > 0 ? `+$${v.price}` : v.price < 0 ? `-$${Math.abs(v.price)}` : 'Included'}
                             </div>
                           </div>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-6">
                        <div className="space-y-3">
                          <label className="block text-xs font-extrabold text-stone-500 uppercase tracking-wider mb-2">Stitching Tension</label>
                          <div className="grid grid-cols-2 gap-3">
                            {[
                              { id: "standard", name: "Standard Tension", desc: "Classic rigid feel" },
                              { id: "tight", name: "Extra Tight (+ $10)", desc: "Maximum structural stiffness" },
                            ].map(v => (
                               <div 
                                 key={v.id}
                                 onClick={() => setClutchStitchOption(v.id as any)}
                                 className={`p-4 rounded-xl cursor-pointer border flex flex-col transition-all ${clutchStitchOption === v.id ? 'border-stone-900 bg-stone-50 ring-1 ring-stone-900' : 'border-stone-200 bg-white hover:border-stone-400'}`}
                               >
                                 <div className="font-bold text-stone-900 text-sm">{v.name}</div>
                                 <div className="text-[11px] text-stone-500 mt-1">{v.desc}</div>
                               </div>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-3">
                          <label className="block text-xs font-extrabold text-stone-500 uppercase tracking-wider mb-2">Integrated Handle Shape</label>
                          <div className="grid grid-cols-2 gap-3">
                            {[
                              { id: "oval", name: "Oval Cutout", icon: "⬭" },
                              { id: "rounded", name: "Soft Rounded", icon: "◠" },
                            ].map(v => (
                               <div 
                                 key={v.id}
                                 onClick={() => setClutchHandleStyle(v.id as any)}
                                 className={`p-3 rounded-xl cursor-pointer border flex items-center gap-3 transition-all ${clutchHandleStyle === v.id ? 'border-stone-900 bg-stone-50 ring-1 ring-stone-900' : 'border-stone-200 bg-white hover:border-stone-400'}`}
                               >
                                 <div className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center font-serif text-lg text-stone-600">{v.icon}</div>
                                 <div className="font-bold text-stone-900 text-sm">{v.name}</div>
                               </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-black text-stone-900">Select Textile & Colorway</h3>
                      <span className="text-[10px] font-bold px-2 py-1 bg-amber-100 text-amber-700 rounded-md">
                        Requires ~{skeinCalculation} skeins
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[50vh] overflow-y-auto pr-2 pb-4">
                      {availableYarns.map(yarn => (
                        <div 
                          key={yarn.id}
                          onClick={() => setSelectedYarnId(yarn.id)}
                          className={`relative p-3 rounded-xl border cursor-pointer transition-all hover:-translate-y-0.5 ${selectedYarnId === yarn.id ? 'border-stone-900 bg-stone-50 ring-1 ring-stone-900 shadow-sm' : 'border-stone-200 bg-white shadow-xs hover:shadow-sm'}`}
                        >
                          <div 
                            className="w-full aspect-square rounded-lg mb-3 shadow-inner border border-stone-200/50"
                            style={{ backgroundColor: yarn.color || '#e5e5e5' }}
                          ></div>
                          <div className="font-bold text-stone-900 text-xs leading-tight mb-1 truncate" title={yarn.name}>{yarn.name}</div>
                          <div className="flex items-center justify-between">
                             <span className="text-[10px] text-stone-500 font-medium">In Stock</span>
                             {Number(yarn.retailSurcharge) > 0 && (
                               <span className="text-[10px] font-extrabold text-amber-600">
                                 +${Number(yarn.retailSurcharge)}
                               </span>
                             )}
                          </div>
                        </div>
                      ))}
                      {availableYarns.length === 0 && (
                        <div className="col-span-3 p-8 text-center text-stone-400 font-medium border-2 border-dashed border-stone-200 rounded-xl">
                          No yarn available in studio inventory. Please add yarn materials in the admin dashboard.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <h3 className="text-lg font-black text-stone-900">Hardware & Finishes</h3>
                    
                    <div className="space-y-3">
                      <label className="block text-xs font-extrabold text-stone-500 uppercase tracking-wider mb-2">Hardware Finish</label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {hardwareOptions.map(hw => (
                          <div 
                            key={hw}
                            onClick={() => setSelectedHardware(hw)}
                            className={`px-3 py-2.5 rounded-xl border text-center cursor-pointer font-bold text-sm transition-all ${selectedHardware === hw ? 'border-stone-900 bg-stone-900 text-white shadow-md' : 'border-stone-200 bg-white text-stone-600 hover:border-stone-400'}`}
                          >
                            {hw}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <label className="block text-xs font-extrabold text-stone-500 uppercase tracking-wider mb-2">Strap / Handle Style</label>
                      <div className="space-y-2">
                        {customerHandleStyles.map(s => (
                          <div 
                            key={s.id}
                            onClick={() => setSelectedStrap(s.id)}
                            className={`p-3.5 rounded-xl border cursor-pointer flex justify-between items-center transition-all ${selectedStrap === s.id ? 'border-stone-900 bg-stone-50 ring-1 ring-stone-900' : 'border-stone-200 bg-white hover:border-stone-400'}`}
                          >
                            <span className="font-bold text-stone-900 text-sm">{s.name}</span>
                            {s.surcharge > 0 && <span className="text-xs font-extrabold text-stone-400 bg-stone-100 px-2 py-0.5 rounded-md">+{s.surcharge}</span>}
                          </div>
                        ))}
                        {customerHandleStyles.length === 0 && (
                          <div className="p-4 rounded-xl border border-stone-200 bg-stone-50 text-xs font-medium text-stone-500">
                            No custom strap styles configured. Using default integrated handles.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {step === 5 && (
                  <form onSubmit={handleCreateOrder} className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                      <h3 className="text-lg font-black text-stone-900">Finalization & Payment</h3>
                      
                      {selectedBase === "clutch" && (
                        <div className="space-y-3 pb-6 border-b border-stone-200">
                          <label className="block text-xs font-extrabold text-stone-500 uppercase tracking-wider mb-2">Additional Embellishments</label>
                          <label className="flex items-center gap-3 p-3 rounded-xl border border-stone-200 cursor-pointer hover:bg-stone-50 transition-colors">
                            <input type="checkbox" checked={clutchFringe} onChange={e => setClutchFringe(e.target.checked)} className="w-4 h-4 rounded text-stone-900 focus:ring-stone-900" />
                            <div className="flex-1">
                              <div className="font-bold text-sm text-stone-900">Add Base Fringe</div>
                              <div className="text-[11px] text-stone-500 mt-0.5">Dangling yarn fringe along the bottom edge</div>
                            </div>
                            <span className="text-xs font-extrabold text-stone-400">+$15</span>
                          </label>
                          <label className="flex items-center gap-3 p-3 rounded-xl border border-stone-200 cursor-pointer hover:bg-stone-50 transition-colors">
                            <input type="checkbox" checked={clutchSequins} onChange={e => setClutchSequins(e.target.checked)} className="w-4 h-4 rounded text-stone-900 focus:ring-stone-900" />
                            <div className="flex-1">
                              <div className="font-bold text-sm text-stone-900">Woven Sequins</div>
                              <div className="text-[11px] text-stone-500 mt-0.5">Scattered transparent sequins stitched into the body</div>
                            </div>
                            <span className="text-xs font-extrabold text-stone-400">+$20</span>
                          </label>
                        </div>
                      )}

                      <div className="space-y-4">
                        <label className="block text-xs font-extrabold text-stone-500 uppercase tracking-wider mb-2">Client Information</label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <input type="text" required placeholder="Full Name" value={customerName} onChange={e => setCustomerName(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-stone-50 border border-stone-200 text-sm font-bold text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-stone-400 focus:ring-1 focus:ring-stone-400 transition-all" />
                          <input type="email" required placeholder="Email Address" value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-stone-50 border border-stone-200 text-sm font-bold text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-stone-400 focus:ring-1 focus:ring-stone-400 transition-all" />
                        </div>
                        <input type="tel" placeholder="Phone Number (Optional)" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-stone-50 border border-stone-200 text-sm font-bold text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-stone-400 focus:ring-1 focus:ring-stone-400 transition-all" />
                        <textarea placeholder="Special Requests or Sizing Notes..." value={customNotes} onChange={e => setCustomNotes(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-stone-50 border border-stone-200 text-sm font-bold text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-stone-400 focus:ring-1 focus:ring-stone-400 transition-all min-h-[100px] resize-none" />
                      </div>

                      <div className="bg-stone-50 rounded-xl p-4 border border-stone-200 space-y-3">
                         <div className="flex justify-between items-center">
                           <span className="text-sm font-bold text-stone-900">Payment Option</span>
                         </div>
                         <div className="grid grid-cols-2 gap-3">
                           <div 
                             onClick={() => setPayFull(false)}
                             className={`p-3 rounded-xl border cursor-pointer transition-all ${!payFull ? 'border-stone-900 bg-white ring-1 ring-stone-900 shadow-sm' : 'border-stone-200 bg-transparent hover:bg-white'}`}
                           >
                             <div className="text-xs font-extrabold text-stone-500 uppercase tracking-wider mb-1">Deposit (50%)</div>
                             <div className="text-lg font-black text-stone-900">${pricing.depositAmount.toFixed(2)}</div>
                           </div>
                           <div 
                             onClick={() => setPayFull(true)}
                             className={`p-3 rounded-xl border cursor-pointer transition-all ${payFull ? 'border-stone-900 bg-white ring-1 ring-stone-900 shadow-sm' : 'border-stone-200 bg-transparent hover:bg-white'}`}
                           >
                             <div className="text-xs font-extrabold text-stone-500 uppercase tracking-wider mb-1">Pay In Full</div>
                             <div className="text-lg font-black text-stone-900">${pricing.totalPrice.toFixed(2)}</div>
                           </div>
                         </div>
                      </div>
                      
                      {submitError && <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-600 text-xs font-bold border border-red-200 shadow-sm animate-in fade-in">❌ {submitError}</div>}

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-sm cursor-pointer shadow-md transition-all active:scale-[0.99] flex items-center justify-center gap-2 mt-4"
                      >
                        {isSubmitting ? (
                          <span>Connecting to Square POS...</span>
                        ) : (
                          <span>
                            Book Custom Commission • ${payFull ? pricing.totalPrice : pricing.depositAmount}
                          </span>
                        )}
                      </button>
                  </form>
                )}

                {/* Bottom Navigation Controls */}
                {step < 4 && (
                  <div className="mt-8 pt-4 border-t border-stone-200/60 flex justify-between shrink-0">
                    <button 
                      onClick={() => setStep((s) => s > 1 ? s - 1 as any : 1)}
                      className={`px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${
                        step === 1 ? 'opacity-0 pointer-events-none' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                      }`}
                    >
                      ← Back
                    </button>
                    <button 
                      onClick={() => setStep((s) => s < 4 ? s + 1 as any : 4)}
                      className="px-6 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-black text-sm shadow-sm transition-all active:scale-95 flex items-center gap-2"
                    >
                      <span>Continue</span>
                      <span className="text-[10px] opacity-60">→</span>
                    </button>
                  </div>
                )}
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
                  
                  {/* Dynamic Fingerprint Preview Canvas */}
                  <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-stone-200 border border-stone-300 shadow-inner flex items-center justify-center">
                    <img 
                      src={previewImage} 
                      alt="Bespoke Bag Preview" 
                      className={`w-full h-full object-cover transition-all duration-700 ${isPhotoZoomed ? 'scale-150 cursor-zoom-out' : 'scale-100 cursor-zoom-in'}`}
                      onClick={() => setIsPhotoZoomed(!isPhotoZoomed)}
                    />
                    
                    {/* Overlaid configuration pills */}
                    <div className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-1.5 pointer-events-none">
                      <span className="px-2 py-1 bg-white/90 backdrop-blur border border-stone-200 rounded-md text-[9px] font-extrabold text-stone-900 truncate max-w-[45%] shadow-sm">
                        🧶 {activeYarn?.name || "Natural Cotton"}
                      </span>
                      {selectedBase === "chelsea" && chelseaVariation !== "standard" && (
                         <span className="px-2 py-1 bg-white/90 backdrop-blur border border-stone-200 rounded-md text-[9px] font-extrabold text-stone-900 shadow-sm">
                           📏 {chelseaVariation.charAt(0).toUpperCase() + chelseaVariation.slice(1)} Size
                         </span>
                      )}
                      {clutchFringe && (
                        <span className="px-2 py-1 bg-white/90 backdrop-blur border border-stone-200 rounded-md text-[9px] font-extrabold text-stone-900 shadow-sm">
                          ✨ Added Fringe
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-sm">
                  <div className="text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-2">Pricing Subtotal</div>
                  
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-stone-600">
                      <span>Base Silhouette ({selectedBase === "chelsea" ? "Chelsea" : "Sam Clutch"})</span>
                      <span>${pricing.basePrice.toFixed(2)}</span>
                    </div>
                    
                    {pricing.variationDelta !== 0 && (
                      <div className="flex justify-between text-stone-600">
                        <span>Scale Variation ({chelseaVariation})</span>
                        <span>{pricing.variationDelta > 0 ? '+' : ''}${pricing.variationDelta.toFixed(2)}</span>
                      </div>
                    )}
                    
                    {pricing.yarnDelta > 0 && (
                      <div className="flex justify-between text-stone-600">
                        <span>Premium Yarn Surcharge</span>
                        <span>+${pricing.yarnDelta.toFixed(2)}</span>
                      </div>
                    )}

                    {pricing.strapDelta > 0 && (
                      <div className="flex justify-between text-stone-600">
                        <span>Upgraded Strap / Handle</span>
                        <span>+${pricing.strapDelta.toFixed(2)}</span>
                      </div>
                    )}
                    
                    {pricing.embellishmentDelta > 0 && (
                      <div className="flex justify-between text-stone-600">
                        <span>Embellishments</span>
                        <span>+${pricing.embellishmentDelta.toFixed(2)}</span>
                      </div>
                    )}
                    
                    {pricing.safeSurcharge > 0 && (
                      <div className="flex justify-between text-stone-600">
                        <span>Artisan Surcharge</span>
                        <span>+${pricing.safeSurcharge.toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                  
                  <div className="mt-3 pt-3 border-t border-stone-100 flex items-center justify-between">
                    <span className="text-sm font-black text-stone-900">Total Price</span>
                    <span className={`text-xl font-black transition-colors duration-300 ${priceChanged ? 'text-emerald-500' : 'text-stone-900'}`}>
                      ${pricing.totalPrice.toFixed(2)}
                    </span>
                  </div>
                  
                  <div className="mt-4 bg-stone-50 p-2.5 rounded-lg border border-stone-100">
                    <div className="flex items-start gap-2">
                      <span className="text-amber-500 text-sm">⏳</span>
                      <div>
                        <div className="text-[10px] font-bold text-stone-900 uppercase">Current Production Time</div>
                        <div className="text-xs text-stone-600 mt-0.5">Please allow ~5-7 business days for custom hand-assembly prior to shipping.</div>
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
};

import * as React from 'react';
import { useState, useMemo, useEffect } from 'react';
import { X, Plus, Image as ImageIcon, Upload, Layers, ChevronDown, CheckCircle2, AlertTriangle } from 'lucide-react';
import { CLOUDINARY_CLOUD_NAME, getCloudinaryImageUrl, validateDirectImageUrl } from './utils/cloudinary';

interface Material {
  id: string;
  name: string;
  category?: string;
  unit?: string;
  cost?: number;
  unitCost?: number;
  priceDelta?: number;
  retailSurcharge?: number;
  premiumSurcharge?: number;
  color?: string;
  retailType?: string;
}

interface ReadyMadeBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventory: Material[];
  onAddBag: (bag: any) => void;
}

export const ReadyMadeBuilderModal: React.FC<ReadyMadeBuilderModalProps> = ({ isOpen, onClose, inventory, onAddBag }) => {
  const [activeStep, setActiveStep] = useState(1);
  const [defaultBase, setDefaultBase] = useState(() => {
    return (typeof window !== "undefined" ? localStorage.getItem("hc_default_base_bag") : null) || "Sam Clutch";
  });
  const [baseModel, setBaseModel] = useState(() => {
    return (typeof window !== "undefined" ? localStorage.getItem("hc_default_base_bag") : null) || "Sam Clutch";
  });
  const [yarnId, setYarnId] = useState("");
  const [handleType, setHandleType] = useState<"inlaid" | "top" | "shoulder" | "none">("inlaid");
  const [handleYarnId, setHandleYarnId] = useState("");
  
  const [productType, setProductType] = useState("Ready-Made Item");
  const [listingTitle, setListingTitle] = useState("");
  
  const [salePrice, setSalePrice] = useState<number | "">("");
  const [stockQty, setStockQty] = useState<number | string>(1);
  const [notes, setNotes] = useState("");
  
  const [photoUrl, setPhotoUrl] = useState("");
  const [galleryUrls, setGalleryUrls] = useState<string[]>([]);

  const [addonIds, setAddonIds] = useState<string[]>([]);

  const allBaseModels = useMemo(() => [
    { name: "Sam Clutch", label: "Sam Clutch", price: "$80", desc: "Handheld evening clutch" },
    { name: "Chelsea Regular", label: "The Chelsea", price: "$80", desc: "Flagship everyday tote" },
    { name: "Chelsea Mini", label: "Chelsea Mini", price: "$60", desc: "Petite compact shoulder carry" },
    { name: "Chelsea Double", label: "Chelsea Double", price: "$180", desc: "Oversized dual-yarn market carry" },
    { name: "Custom Bag", label: "Custom Silhouette", price: "$85+", desc: "Bespoke one-off pattern" }
  ], []);

  const sortedModels = useMemo(() => {
    return [...allBaseModels].sort((a, b) => {
      if (a.name === defaultBase) return -1;
      if (b.name === defaultBase) return 1;
      return 0;
    });
  }, [allBaseModels, defaultBase]);

  const handleSetDefaultBag = (e: React.MouseEvent, modelName: string) => {
    e.stopPropagation();
    setDefaultBase(modelName);
    localStorage.setItem("hc_default_base_bag", modelName);
    window.dispatchEvent(new CustomEvent("hc_default_base_bag_changed", { detail: modelName }));
  };

  const rawMaterials = useMemo(() => (inventory || []).filter(m => m.category !== "Ready-Made Items" && m.unit !== "bags" && m.retailType !== "ready-made" && !m.category?.toLowerCase().includes("ready")), [inventory]);
  const yarns = useMemo(() => rawMaterials.filter(m => (m.category || "").toLowerCase() === "yarn"), [rawMaterials]);
  
  const addonCategories = useMemo(() => {
    const groups = {};
    rawMaterials.forEach(m => {
      if ((m.category || "").toLowerCase() === "yarn") return;
      const cat = m.category || "Uncategorized Add-ons";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(m);
    });
    return Object.entries(groups).sort((a,b) => a[0].localeCompare(b[0])) as [string, Material[]][];
  }, [rawMaterials]);

  // Auto-generate listing title
  useEffect(() => {
    if (baseModel) {
      let title = baseModel;
      if (yarnId) {
        const yarn = yarns.find(y => y.id === yarnId);
        if (yarn && yarn.color) title = `${yarn.color} ${title}`;
        else if (yarn) title = `${yarn.name} ${title}`;
      }
      

      const addonNames = addonIds.map(id => rawMaterials.find(m => m.id === id)?.name).filter(Boolean);
      if (handleType !== "inlaid") {
        if (handleType === "none") {
          title += " (No Handle)";
        } else {
          const hy = yarns.find(y => y.id === handleYarnId);
          const hyName = hy ? (hy.color || hy.name) : "";
          title += ` w/ ${hyName} ${handleType === "top" ? "Top Handle" : "Shoulder Strap"}`;
        }
      }

      if (addonNames.length > 0) {
        title += ` w/ ${addonNames.join(", ")}`;
      }
      setListingTitle(title);
    }
  }, [baseModel, yarnId, yarns, addonIds, rawMaterials, handleType, handleYarnId]);

  const { defaultSalePrice, cogs, basePrice, totalSurcharges } = useMemo(() => {
    let cost = 0;
    let surcharges = 0;
    
    // Base cost heuristic matching Hook & Chain master catalog
    let base = 80;
    if (baseModel === "Chelsea Mini") base = 60;
    else if (baseModel === "Chelsea Double") base = 180;
    else if (baseModel === "Sam Clutch") base = 80;
    else if (baseModel === "Custom Bag") base = 85;

    const y = yarns.find(y => y.id === yarnId);
    if (y) {
       cost += Number(y.cost || y.unitCost || 0);
       surcharges += Number(y.retailSurcharge || y.premiumSurcharge || y.priceDelta || 0);
    }

    if (handleType === "top" || handleType === "shoulder") {
       const hy = yarns.find(y => y.id === handleYarnId);
       if (hy) {
         cost += Number(hy.cost || hy.unitCost || 0) * 0.5; // Handle uses approx half skein
         surcharges += Number(hy.retailSurcharge || hy.premiumSurcharge || hy.priceDelta || 0);
       }
    }

    addonIds.forEach(id => {
      const a = rawMaterials.find(m => m.id === id);
      if (a) {
         cost += Number(a.cost || a.unitCost || 0);
         surcharges += Number(a.retailSurcharge || a.premiumSurcharge || a.priceDelta || 0);
      }
    });

    const calculatedSalePrice = base + surcharges;
    return { defaultSalePrice: calculatedSalePrice, cogs: cost || (base * 0.3), basePrice: base, totalSurcharges: surcharges };
  }, [baseModel, yarnId, addonIds, yarns, rawMaterials, handleType, handleYarnId]);

  const currentSalePrice = typeof salePrice === 'number' && salePrice > 0 ? salePrice : 0;
  const profit = currentSalePrice > 0 ? currentSalePrice - cogs : 0;
  const margin = currentSalePrice > 0 ? (profit / currentSalePrice) * 100 : 0;

  const handleSave = () => {
    if (!listingTitle.trim()) {
      setActiveStep(5);
      setTimeout(() => {
        const input = document.getElementById("listingTitleInput");
        if (input) input.focus();
      }, 100);
      return;
    }

    if (salePrice === "" || Number(salePrice) <= 0) {
      alert("Retail Price is required and must be greater than zero.");
      setActiveStep(5);
      return;
    }

    const y = yarns.find(y => y.id === yarnId);
    const hy = yarns.find(y => y.id === handleYarnId);

    let baseSkeinQty = 2;
    if (baseModel === "Chelsea Mini") baseSkeinQty = 2;
    else if (baseModel === "Chelsea Double") baseSkeinQty = 4;
    else if (baseModel === "Sam Clutch") baseSkeinQty = 2;
    else if (baseModel === "Chelsea" || (baseModel && baseModel.toLowerCase().includes("chelsea"))) baseSkeinQty = 3;

    const numBags = Number(stockQty) || 1;
    const usedMaterials: any[] = [];
    if (y) {
      usedMaterials.push({
        id: `yarn-${y.id}`,
        materialId: y.id,
        name: y.name,
        quantity: baseSkeinQty * numBags,
        unitCost: Number(y.cost || y.unitCost || 0),
        unit: y.unit || "skeins",
        category: "Yarn",
        isYarn: true,
        isRecipeDefault: true
      });
    }

    if ((handleType === "top" || handleType === "shoulder") && hy) {
      usedMaterials.push({
        id: `handle-yarn-${hy.id}`,
        materialId: hy.id,
        name: hy.name,
        quantity: 1 * numBags,
        unitCost: Number(hy.cost || hy.unitCost || 0),
        unit: hy.unit || "skeins",
        category: "Yarn",
        isYarn: true,
        isRecipeDefault: false
      });
    }

    addonIds.forEach(id => {
      const a = rawMaterials.find(m => m.id === id);
      if (a) {
        usedMaterials.push({
          id: `addon-${a.id}`,
          materialId: a.id,
          name: a.name,
          quantity: 1 * numBags,
          unitCost: Number(a.cost || a.unitCost || 0),
          unit: a.unit || "pieces",
          category: a.category || "Hardware",
          isRecipeDefault: false
        });
      }
    });

    if (photoUrl && photoUrl.trim()) {
      const check = validateDirectImageUrl(photoUrl);
      if (!check.isValid) {
        alert(check.errorMessage || "Base64 images are strictly prohibited to prevent memory crashes. Use an http://, https://, or Cloudinary URL.");
        return;
      }
    }

    for (const gUrl of galleryUrls) {
      if (gUrl && gUrl.trim()) {
        const check = validateDirectImageUrl(gUrl);
        if (!check.isValid) {
          alert(check.errorMessage || "Base64 images are strictly prohibited. Use an http://, https://, or Cloudinary URL.");
          return;
        }
      }
    }

    const finalBag = {
      id: `ready_made_${Date.now()}`,
      name: listingTitle,
      category: "Ready-Made Items",
      retailType: "ready-made",
      unit: "bags",
      productType,
      baseModel,
      yarnId,
      handleStyle: handleType,
      handleColor: handleYarnId,
      unitCost: cogs,
      retailPrice: currentSalePrice,
      retailSurcharge: totalSurcharges,
      stock: numBags,
      notes,
      imageUrl: (photoUrl && photoUrl.trim()) ? validateDirectImageUrl(photoUrl).sanitizedUrl : (galleryUrls.length > 0 && galleryUrls[0].trim() ? validateDirectImageUrl(galleryUrls[0]).sanitizedUrl : undefined),
      galleryImages: galleryUrls.filter(u => u.trim() !== "").map(u => validateDirectImageUrl(u).sanitizedUrl || u),
      description: [
        baseModel ? `Base Item: ${baseModel}` : "",
        y ? `Color/Yarn: ${y.name}` : "",
        notes ? `Notes: ${notes}` : ""
      ].filter(Boolean).join("\n"),
      usedMaterials
    };

    onAddBag(finalBag);
  };

  if (!isOpen) return null;

  const SectionHeader = ({ step, title }: { step: number, title: string }) => (
    <div 
      className={`flex items-center justify-between p-4 cursor-pointer transition-colors ${activeStep === step ? 'bg-amber-50 border-b border-amber-100' : 'bg-white hover:bg-stone-50'}`}
      onClick={() => setActiveStep(step)}
    >
      <div className="flex items-center gap-3">
        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${activeStep === step ? 'bg-amber-500 text-white' : activeStep > step ? 'bg-emerald-500 text-white' : 'bg-stone-200 text-stone-500'}`}>
          {activeStep > step ? <CheckCircle2 size={14} /> : step}
        </div>
        <h3 className={`font-bold ${activeStep === step ? 'text-amber-900' : 'text-stone-700'}`}>{title}</h3>
      </div>
      <ChevronDown size={18} className={`text-stone-400 transition-transform ${activeStep === step ? 'rotate-180' : ''}`} />
    </div>
  );

  return (
    <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 shrink-0">
          <div>
            <h2 className="text-xl font-black text-stone-800 tracking-tight flex items-center gap-2">
              <Plus size={24} className="text-rose-600" /> Add Ready-Made Bag to Shop
            </h2>
            <p className="text-sm text-stone-500">A la carte bag builder</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-stone-100 rounded-full text-stone-400 transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Body */}
        
        {/* Main Content Area */}
        <div className="flex flex-col md:flex-row flex-1 overflow-y-auto md:overflow-hidden bg-stone-50">
          
          {/* Left: Scrollable Form */}
          <div className="flex-1 overflow-visible md:overflow-y-auto p-4 sm:p-6 space-y-4 border-b md:border-b-0 md:border-r border-stone-200 order-2 md:order-1">

          
          <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-stone-200">
            <SectionHeader step={1} title="Base Bag Model" />
            {activeStep === 1 && (
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between text-xs text-stone-500 pb-1">
                  <span>Choose silhouette ({defaultBase ? `Default: ${defaultBase}` : "Ordered by preference"}):</span>
                  <span className="text-[11px] font-semibold text-amber-700">★ Shown First by Default</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {sortedModels.map(model => {
                    const isDefault = model.name === defaultBase;
                    return (
                      <div
                        key={model.name}
                        onClick={() => { setBaseModel(model.name); setActiveStep(2); }}
                        className={`p-3.5 rounded-xl border text-center font-bold transition-all flex flex-col items-center justify-between gap-1.5 cursor-pointer relative group ${
                          baseModel === model.name 
                            ? 'border-amber-500 bg-amber-50 text-amber-900 ring-2 ring-amber-500/20 shadow-sm' 
                            : 'border-stone-200 hover:border-amber-300 text-stone-700 bg-white'
                        }`}
                      >
                        {isDefault && (
                          <span className="absolute -top-2.5 right-2 bg-amber-500 text-stone-950 text-[9px] font-black uppercase px-2 py-0.5 rounded-full shadow-xs flex items-center gap-0.5 tracking-wider">
                            ★ Default
                          </span>
                        )}
                        <span className="text-sm font-black pt-1">{model.label}</span>
                        <span className="text-[10px] text-stone-500 leading-tight line-clamp-1">{model.desc}</span>
                        <div className="w-full flex items-center justify-between gap-1 mt-1 pt-1 border-t border-stone-100/80">
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">Base {model.price}</span>
                          {!isDefault && (
                            <button
                              type="button"
                              onClick={(e) => handleSetDefaultBag(e, model.name)}
                              title="Make this the default base bag shown first"
                              className="text-[10px] text-stone-400 hover:text-amber-600 hover:bg-amber-100/60 px-1.5 py-0.5 rounded transition-colors"
                            >
                              Make 1st
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-stone-200">
            <SectionHeader step={2} title="Primary Yarn / Material" />
            {activeStep === 2 && (
              <div className="p-5">
                <select 
                  value={yarnId} 
                  onChange={(e) => { setYarnId(e.target.value); if(e.target.value) setActiveStep(3); }}
                  className="w-full bg-stone-50 text-stone-900 text-sm font-bold rounded-xl p-3 focus:outline-none border border-stone-200"
                >
                  <option value="">-- Select Yarn --</option>
                  {yarns.map(y => (
                    <option key={y.id} value={y.id}>{y.name} {y.color ? `(${y.color})` : ''}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-stone-200">
            <SectionHeader step={3} title="Handle Style & Color" />
            {activeStep === 3 && (
              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Select Handle Style</label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button 
                      onClick={() => { setHandleType("inlaid"); setHandleYarnId(""); }}
                      className={`p-3 rounded-xl border text-left flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors ${handleType === "inlaid" ? "border-amber-500 bg-amber-50/50" : "border-stone-200 hover:border-stone-300"}`}
                    >
                      <span className="font-bold text-xs text-stone-900">Inlaid / Body</span>
                    </button>
                    <button 
                      onClick={() => setHandleType("top")}
                      className={`p-3 rounded-xl border text-left flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors ${handleType === "top" ? "border-amber-500 bg-amber-50/50" : "border-stone-200 hover:border-stone-300"}`}
                    >
                      <span className="font-bold text-xs text-stone-900">Top Handle</span>
                    </button>
                    <button 
                      onClick={() => setHandleType("shoulder")}
                      className={`p-3 rounded-xl border text-left flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors ${handleType === "shoulder" ? "border-amber-500 bg-amber-50/50" : "border-stone-200 hover:border-stone-300"}`}
                    >
                      <span className="font-bold text-xs text-stone-900">Shoulder Strap</span>
                    </button>
                    <button 
                      onClick={() => { setHandleType("none"); setHandleYarnId(""); }}
                      className={`p-3 rounded-xl border text-left flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors ${handleType === "none" ? "border-amber-500 bg-amber-50/50" : "border-stone-200 hover:border-stone-300"}`}
                    >
                      <span className="font-bold text-xs text-stone-900">No Handle (Clutch)</span>
                    </button>
                  </div>
                </div>

                {(handleType === "top" || handleType === "shoulder") && (
                  <div className="pt-2">
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Handle Color (Yarn)</label>
                    <select 
                      value={handleYarnId} 
                      onChange={(e) => setHandleYarnId(e.target.value)}
                      className="w-full bg-stone-50 text-stone-900 text-sm font-bold rounded-xl p-3 focus:outline-none border border-stone-200"
                    >
                      <option value="">-- Match Body Color --</option>
                      {yarns.map(y => (
                        <option key={y.id} value={y.id}>{y.name} {y.color ? `(${y.color})` : ''}</option>
                      ))}
                    </select>
                  </div>
                )}
                
                <button onClick={() => setActiveStep(4)} className="w-full p-3 mt-4 bg-stone-900 text-white font-bold rounded-xl hover:bg-stone-800 transition-colors">
                  Continue to Hardware
                </button>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-stone-200">
            <SectionHeader step={4} title="Hardware & Add-ons" />
            {activeStep === 4 && (
              <div className="p-5 space-y-4">
                {addonCategories.map(([catName, items]) => (
                  <div key={catName}>
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-2">{catName}</label>
                    <div className="grid grid-cols-2 gap-2">
                      {items.map(a => (
                        <label key={a.id} className="flex items-center gap-2 p-3 rounded-xl border border-stone-200 hover:border-amber-400 bg-stone-50 cursor-pointer transition-colors">
                          <input 
                            type="checkbox" 
                            checked={addonIds.includes(a.id)}
                            onChange={(e) => {
                              if (e.target.checked) setAddonIds([...addonIds, a.id]);
                              else setAddonIds(addonIds.filter(id => id !== a.id));
                            }}
                            className="w-4 h-4 text-amber-600 rounded border-stone-300 focus:ring-amber-500"
                          />
                          <div className="flex flex-col flex-1 min-w-0">
                            <span className="text-xs font-bold text-stone-700 break-words whitespace-normal leading-tight">{a.name}</span>
                            {(a.cost || a.unitCost || a.retailSurcharge || a.premiumSurcharge) ? <span className="text-[10px] text-stone-500">+${(a.retailSurcharge || a.premiumSurcharge || a.priceDelta || a.cost || a.unitCost || 0)}</span> : null}
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
                <button onClick={() => setActiveStep(5)} className="w-full p-3 mt-2 bg-stone-900 text-white font-bold rounded-xl hover:bg-stone-800 transition-colors">
                  Continue to Details
                </button>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-stone-200">
            <SectionHeader step={5} title="Listing Details & Pricing" />
            {activeStep === 5 && (
              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-stone-600 uppercase mb-1">Listing Title</label>
                  <input id="listingTitleInput" type="text" value={listingTitle} onChange={(e) => setListingTitle(e.target.value)} className="w-full bg-stone-50 text-stone-900 text-sm font-bold rounded-xl p-3 border border-stone-200" />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-600 uppercase mb-1">Retail Price ($) *</label>
                    <input
                      type="number"
                      step="any"
                      min={1}
                      required
                      value={salePrice}
                      onChange={(e) => setSalePrice(e.target.value === "" ? "" : Number(e.target.value))}
                      placeholder="Enter Price (Required)"
                      className="w-full bg-stone-50 text-stone-900 text-sm font-bold rounded-xl p-3 border border-stone-200"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-600 uppercase mb-1">Stock Qty</label>
                    <input type="number" step="any" value={stockQty} onChange={(e) => setStockQty(e.target.value)} className="w-full bg-stone-50 text-stone-900 text-sm font-bold rounded-xl p-3 border border-stone-200" />
                  </div>
                </div>

                <div className="bg-amber-50/50 border border-amber-100 rounded-xl p-4 flex justify-between text-center items-center">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-stone-400">Retail</p>
                    <p className="font-black text-stone-900">${currentSalePrice.toFixed(2)}</p>
                  </div>
                  <div className="text-stone-300">-</div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-stone-400">COGS</p>
                    <p className="font-black text-stone-900">${cogs.toFixed(2)}</p>
                  </div>
                  <div className="text-stone-300">=</div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-stone-400">Net</p>
                    <p className="font-black text-emerald-600">+${profit.toFixed(2)}</p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-600 uppercase mb-1 flex items-center gap-2">
                    <ImageIcon size={14} className="text-stone-400" />
                    Main Photo URL (Cloudinary)
                  </label>
                  <input type="text" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} placeholder={`https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/... or image path`} className="w-full bg-stone-50 text-sm rounded-xl p-3 border border-stone-200" />
                </div>
                
                <div>
                  <label className="block text-xs font-bold text-stone-600 uppercase mb-2 flex items-center gap-2">
                    <Layers size={14} className="text-stone-400" />
                    Additional Gallery Photos (Angles)
                  </label>
                  <div className="space-y-2">
                    {galleryUrls.map((url, i) => (
                       <div key={i} className="flex gap-2 relative group">
                         <input type="text" value={url} onChange={(e) => {
                            const newUrls = [...galleryUrls];
                            newUrls[i] = e.target.value;
                            setGalleryUrls(newUrls);
                         }} placeholder={`https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/...`} className="flex-1 bg-stone-50 text-xs rounded-xl p-2.5 border border-stone-200 pr-10" />
                         <button type="button" onClick={() => setGalleryUrls(galleryUrls.filter((_, idx) => idx !== i))} className="absolute right-1 top-1/2 -translate-y-1/2 p-2 text-stone-400 hover:text-red-500 bg-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                           <X size={14}/>
                         </button>
                       </div>
                    ))}
                    <button type="button" onClick={() => setGalleryUrls([...galleryUrls, ""])} className="text-[11px] font-bold text-stone-500 hover:text-amber-700 bg-stone-100 hover:bg-amber-50 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5">
                      <Plus size={12} /> Add Gallery Photo
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-600 uppercase mb-1">Notes / Description (Optional)</label>
                  <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Any special details..." className="w-full bg-stone-50 text-sm rounded-xl p-3 border border-stone-200 h-20 resize-none" />
                </div>
              </div>
            )}

          </div>
          
          {/* Right: Live Recipe Preview Card */}
          <div className="w-full md:w-80 bg-white p-4 sm:p-6 overflow-visible md:overflow-y-auto shrink-0 order-1 md:order-2">
            <h3 className="text-xs font-black text-stone-400 uppercase tracking-wider mb-4">Live Recipe Preview</h3>
            
            <div className="border border-stone-200 rounded-xl overflow-hidden bg-stone-50 shadow-sm">
              <div className="aspect-square bg-stone-200 relative">
                {(photoUrl || galleryUrls[0]) ? (
                  <img src={photoUrl || galleryUrls[0]} alt="Preview" className="w-full h-full object-cover" />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-stone-400 p-6 text-center">
                    <ImageIcon size={32} className="mb-2 opacity-50" />
                    <span className="text-[10px] font-bold">No Image Provided</span>
                  </div>
                )}
                {/* Price Badge */}
                <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-md px-2.5 py-1 rounded-lg shadow-sm border border-stone-200/50">
                  <span className="font-black text-emerald-700 text-sm">${currentSalePrice.toFixed(2)}</span>
                </div>
              </div>
              
              <div className="p-4 space-y-4">
                <div>
                  <h4 className="font-black text-stone-900 leading-tight">{listingTitle || "Untitled Ready-Made"}</h4>
                  <p className="text-[10px] font-bold text-stone-500 mt-0.5">{baseModel}</p>
                </div>

                <div className="space-y-2 pt-3 border-t border-stone-200/60">
                  {yarnId && (
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full border border-stone-300 shrink-0" style={{ backgroundColor: yarns.find(y => y.id === yarnId)?.color || "#ccc" }} />
                      <span className="text-xs font-medium text-stone-600 truncate">{yarns.find(y => y.id === yarnId)?.name}</span>
                    </div>
                  )}

                  {handleType && (
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full border border-stone-300 shrink-0 flex items-center justify-center bg-stone-100">
                        <span className="text-[8px]">👜</span>
                      </div>
                      <span className="text-xs font-medium text-stone-600 truncate">
                        {handleType === "inlaid" ? "Inlaid / Body Handle" : handleType === "none" ? "No Handle" : handleType === "top" ? "Top Handle" : "Shoulder Strap"}
                        {(handleType === "top" || handleType === "shoulder") && handleYarnId && (
                          <span className="text-stone-400"> • {yarns.find(y => y.id === handleYarnId)?.name || "Matching"}</span>
                        )}
                      </span>
                    </div>
                  )}

                  {addonIds.length > 0 && (
                    <div className="flex items-start gap-2 pt-1">
                      <span className="text-xs font-bold text-stone-400 shrink-0 mt-0.5">+</span>
                      <div className="flex flex-wrap gap-1">
                        {addonIds.map((id, index) => (
                          <span key={`addon-${id}-${index}`} className="text-[9px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                            {rawMaterials.find(m => m.id === id)?.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-stone-200/60 space-y-1">
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="font-bold text-stone-500">Base:</span>
                    <span className="font-bold text-stone-700">${Number(basePrice || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="font-bold text-stone-500">Materials:</span>
                    <span className="font-bold text-stone-700">${Number(cogs || 0).toFixed(2)}</span>
                  </div>
                  {Number(totalSurcharges || 0) > 0 && (
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="font-bold text-stone-500">Surcharge:</span>
                    <span className="font-bold text-stone-700">${Number(totalSurcharges || 0).toFixed(2)}</span>
                  </div>
                  )}
                  <div className="flex justify-between items-center pt-2 border-t border-stone-100">
                    <span className="text-[10px] uppercase font-bold text-stone-400">Est. Profit Margin</span>
                    <span className={"text-xs font-black " + (margin > 50 ? "text-emerald-600" : margin > 30 ? "text-amber-600" : "text-rose-600")}>
                      {margin.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="mt-4 bg-sky-50 border border-sky-100 rounded-xl p-3">
              <p className="text-[10px] font-medium text-sky-800 leading-tight">
                <strong>Auto-Pricing Engine:</strong> Base price and COGS are automatically calculated from your raw material inventory costs.
              </p>
            </div>
          </div>
        </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-stone-200 bg-white flex items-center justify-end shrink-0 gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm font-bold text-stone-600 hover:text-stone-900">Cancel</button>
          <button onClick={handleSave} className="flex items-center gap-2 px-6 py-2.5 bg-stone-900 hover:bg-stone-800 text-white text-sm font-bold rounded-lg shadow-sm">
            <Plus size={16} /> Add to Inventory
          </button>
        </div>
      </div>
    </div>
  );
};

// Global Mount Function
if (typeof window !== "undefined") {
  (window as any).renderReadyMadeBuilderModal = function () {
    const existing = document.getElementById("hc-ready-made-builder-root");
    if (existing) return; // already open

    const container = document.createElement("div");
    container.id = "hc-ready-made-builder-root";
    document.body.appendChild(container);

    // Dynamic import of ReactDOM for standalone scripts
    import("react-dom/client").then((ReactDOM) => {
      const root = ReactDOM.createRoot(container);
      (container as any)._reactRoot = root;

      const handleClose = () => {
        root.unmount();
        container.remove();
      };

      const handleAddBag = async (bag: any) => {
        // Save to hc_materials global inventory with atomic material deductions
        try {
          const raw = localStorage.getItem("hc_materials");
          const mats = raw ? JSON.parse(raw) : [];

          // 1. Atomically deduct required raw materials from inventory and Firestore
          if (Array.isArray(bag.usedMaterials) && bag.usedMaterials.length > 0) {
            for (const item of bag.usedMaterials) {
              const mIdx = mats.findIndex((m: any) => m.id === item.materialId);
              if (mIdx !== -1) {
                const currentStock = Number(mats[mIdx].stock) || 0;
                const newStock = Math.max(0, currentStock - Number(item.quantity || 0));
                mats[mIdx].stock = newStock;

                // Sync atomic deduction to Firestore via backend database sync
                fetch("/api/db/sync", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    collection: "materials",
                    id: item.materialId,
                    data: { stock: newStock }
                  })
                }).catch(err => console.error("Firestore deduction sync error for " + item.materialId, err));
              }
            }
          }

          // 2. Add the finished ready-made bag to inventory
          mats.unshift(bag);
          localStorage.setItem("hc_materials", JSON.stringify(mats));
          
          // 3. Sync finished bag with live server database & Firestore so customers see it
          fetch("/api/db/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ collection: "materials", id: bag.id, data: bag })
          }).catch(err => console.error("Failed to sync ready made item", err));

          // 4. Trigger global refresh so React app updates the shop UI and materials view
          window.dispatchEvent(new CustomEvent("hc_materials_updated", { detail: mats }));
          window.dispatchEvent(new Event("storage"));
          
        } catch (e) {
          console.error("Failed to save ready made bag", e);
        }
        handleClose();
      };

      const loadInventory = () => {
        try {
          return JSON.parse(localStorage.getItem("hc_materials") || "[]");
        } catch(e) {
          return [];
        }
      };

      root.render(
        <React.StrictMode>
          <ReadyMadeBuilderModal 
            isOpen={true} 
            onClose={handleClose} 
            inventory={loadInventory()} 
            onAddBag={handleAddBag} 
          />
        </React.StrictMode>
      );
    });
  };
}

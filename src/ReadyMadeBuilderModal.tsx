import * as React from 'react';
import { useState, useMemo, useEffect } from 'react';
import { X, Plus, Image as ImageIcon, Upload, Layers, ChevronDown, CheckCircle2, AlertTriangle } from 'lucide-react';
import { validateDirectImageUrl } from './utils/cloudinary';
import { dollars } from './lib/money';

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
  // What is stopping the bag from being added. Shown next to the buttons, never in a browser box.
  const [problem, setProblem] = useState<string | null>(null);
  // Set when the preview's photo could not be loaded, so the pop-up can say so before the bag is added.
  const [previewBroken, setPreviewBroken] = useState(false);

  const allBaseModels = useMemo(() => [
    { name: "Sam Clutch", label: "Sam Clutch", price: "$80", desc: "Handheld evening clutch" },
    { name: "Chelsea Regular", label: "Chelsea", price: "$80", desc: "Flagship everyday tote" },
    { name: "Chelsea Mini", label: "Chelsea Mini", price: "$60", desc: "Petite compact shoulder carry" },
    { name: "Chelsea Double", label: "Chelsea Double", price: "$180", desc: "Oversized dual-yarn market carry" },
    { name: "Custom Bag", label: "Custom shape", price: "$85", desc: "Your own pattern" }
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
      const cat = m.category || "Other extras";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(m);
    });
    return Object.entries(groups).sort((a,b) => a[0].localeCompare(b[0])) as [string, Material[]][];
  }, [rawMaterials]);

  // The name the choices suggest. It goes into the box when a choice changes it, not when the lists are only read again:
  // a name that was typed stays.
  const suggestedName = useMemo(() => {
    let title = baseModel;
    if (yarnId) {
      const yarn = yarns.find(y => y.id === yarnId);
      if (yarn) title = `${yarn.color || yarn.name} ${title}`;
    }
    if (handleType === "none") {
      title += " (No Handle)";
    } else if (handleType !== "inlaid") {
      const hy = yarns.find(y => y.id === handleYarnId);
      const hyName = hy ? (hy.color || hy.name) : "";
      title += ` w/ ${hyName ? `${hyName} ` : ""}${handleType === "top" ? "Top Handle" : "Shoulder Strap"}`;
    }
    const addonNames = addonIds.map(id => rawMaterials.find(m => m.id === id)?.name).filter(Boolean);
    if (addonNames.length > 0) title += ` w/ ${addonNames.join(", ")}`;
    return title;
  }, [baseModel, yarnId, yarns, addonIds, rawMaterials, handleType, handleYarnId]);
  useEffect(() => {
    setListingTitle(suggestedName);
  }, [suggestedName]);

  useEffect(() => {
    setProblem(null);
  }, [listingTitle, salePrice, photoUrl, galleryUrls]);

  const previewPhoto = photoUrl || galleryUrls[0] || "";
  useEffect(() => {
    setPreviewBroken(false);
  }, [previewPhoto]);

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
  // A loss reads "-$12.00", never "+$-12.00".
  const profitText = `${profit < 0 ? "" : "+"}${dollars(profit)}`;

  // Says what is missing, opens the last step and puts the cursor in the box to fix.
  const stopFor = (message: string, inputId?: string) => {
    setProblem(message);
    setActiveStep(5);
    if (inputId) {
      setTimeout(() => {
        const input = document.getElementById(inputId);
        if (input) input.focus();
      }, 100);
    }
  };

  const handleSave = () => {
    if (!listingTitle.trim()) {
      stopFor("Add the bag's name.", "listingTitleInput");
      return;
    }

    if (salePrice === "" || Number(salePrice) <= 0) {
      stopFor("Add a price above $0.", "newBagPriceInput");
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
        stopFor(`Main photo: ${check.errorMessage || "that link can't be used. Paste a link that starts with https://."}`);
        return;
      }
    }

    for (const gUrl of galleryUrls) {
      if (gUrl && gUrl.trim()) {
        const check = validateDirectImageUrl(gUrl);
        if (!check.isValid) {
          stopFor(`One of the extra photos: ${check.errorMessage || "that link can't be used. Paste a link that starts with https://."}`);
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
      <div
        data-testid="newbag-builder"
        role="dialog"
        aria-modal="true"
        aria-label="Add a bag to the shop"
        className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 shrink-0">
          <div>
            <h2 className="text-xl font-black text-stone-800 tracking-tight flex items-center gap-2">
              <Plus size={24} className="text-[#7A5D33]" /> Add a bag to the shop
            </h2>
            <p className="text-sm text-stone-500">Pick the shape, yarn, handle and extras.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 hover:bg-stone-100 rounded-full text-stone-500 transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Body */}
        
        {/* Main Content Area */}
        <div className="flex flex-col lg:flex-row flex-1 overflow-y-auto lg:overflow-hidden bg-stone-50">
          
          {/* The steps. On a wide screen they scroll on their own, with the preview beside them. */}
          <div className="flex-1 min-w-0 overflow-visible lg:overflow-y-auto p-4 sm:p-6 space-y-4 border-b lg:border-b-0 lg:border-r border-stone-200">

          
          <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-stone-200">
            <SectionHeader step={1} title="Bag shape" />
            {activeStep === 1 && (
              <div className="p-5 space-y-3">
                <p className="text-xs text-stone-500 pb-1">
                  Pick a shape.{defaultBase ? ` ${defaultBase} is shown first.` : ""}
                </p>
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
                          <span className="absolute -top-2.5 right-2 bg-amber-500 text-stone-950 text-[9px] font-black px-2 py-0.5 rounded-full shadow-xs flex items-center gap-0.5">
                            Shown first
                          </span>
                        )}
                        <span className="text-sm font-black pt-1">{model.label}</span>
                        <span className="text-[10px] text-stone-500 leading-tight line-clamp-1">{model.desc}</span>
                        <div className="w-full flex items-center justify-between gap-1 mt-1 pt-1 border-t border-stone-100/80">
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">From {model.price}</span>
                          {!isDefault && (
                            <button
                              type="button"
                              onClick={(e) => handleSetDefaultBag(e, model.name)}
                              title="Show this shape first next time"
                              className="text-[10px] text-stone-400 hover:text-amber-600 hover:bg-amber-100/60 px-1.5 py-0.5 rounded transition-colors"
                            >
                              Show first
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
            <SectionHeader step={2} title="Yarn" />
            {activeStep === 2 && (
              <div className="p-5">
                <select 
                  value={yarnId} 
                  onChange={(e) => { setYarnId(e.target.value); if(e.target.value) setActiveStep(3); }}
                  className="w-full bg-stone-50 text-stone-900 text-sm font-bold rounded-xl p-3 focus:outline-none border border-stone-200"
                >
                  <option value="">Choose a yarn</option>
                  {yarns.map(y => (
                    <option key={y.id} value={y.id}>{y.name} {y.color ? `(${y.color})` : ''}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-stone-200">
            <SectionHeader step={3} title="Handle" />
            {activeStep === 3 && (
              <div className="p-5 space-y-4">
                <div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button 
                      onClick={() => { setHandleType("inlaid"); setHandleYarnId(""); }}
                      className={`p-3 rounded-xl border text-left flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors ${handleType === "inlaid" ? "border-amber-500 bg-amber-50/50" : "border-stone-200 hover:border-stone-300"}`}
                    >
                      <span className="font-bold text-xs text-stone-900">Built into the bag</span>
                    </button>
                    <button 
                      onClick={() => setHandleType("top")}
                      className={`p-3 rounded-xl border text-left flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors ${handleType === "top" ? "border-amber-500 bg-amber-50/50" : "border-stone-200 hover:border-stone-300"}`}
                    >
                      <span className="font-bold text-xs text-stone-900">Top handle</span>
                    </button>
                    <button 
                      onClick={() => setHandleType("shoulder")}
                      className={`p-3 rounded-xl border text-left flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors ${handleType === "shoulder" ? "border-amber-500 bg-amber-50/50" : "border-stone-200 hover:border-stone-300"}`}
                    >
                      <span className="font-bold text-xs text-stone-900">Shoulder strap</span>
                    </button>
                    <button 
                      onClick={() => { setHandleType("none"); setHandleYarnId(""); }}
                      className={`p-3 rounded-xl border text-left flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors ${handleType === "none" ? "border-amber-500 bg-amber-50/50" : "border-stone-200 hover:border-stone-300"}`}
                    >
                      <span className="font-bold text-xs text-stone-900">No handle (clutch)</span>
                    </button>
                  </div>
                </div>

                {(handleType === "top" || handleType === "shoulder") && (
                  <div className="pt-2">
                    <label className="block text-xs font-bold text-stone-500 mb-2">Handle colour</label>
                    <select 
                      value={handleYarnId} 
                      onChange={(e) => setHandleYarnId(e.target.value)}
                      className="w-full bg-stone-50 text-stone-900 text-sm font-bold rounded-xl p-3 focus:outline-none border border-stone-200"
                    >
                      <option value="">Same colour as the bag</option>
                      {yarns.map(y => (
                        <option key={y.id} value={y.id}>{y.name} {y.color ? `(${y.color})` : ''}</option>
                      ))}
                    </select>
                  </div>
                )}
                
                <button onClick={() => setActiveStep(4)} className="w-full p-3 mt-4 bg-stone-900 text-white font-bold rounded-xl hover:bg-stone-800 transition-colors">
                  Next: hardware and extras
                </button>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-stone-200">
            <SectionHeader step={4} title="Hardware and extras" />
            {activeStep === 4 && (
              <div className="p-5 space-y-4">
                {addonCategories.length === 0 && (
                  <p className="text-xs text-stone-500">
                    No hardware or extras yet. You can add them under Yarn colours &amp; supplies.
                  </p>
                )}
                {addonCategories.map(([catName, items]) => (
                  <div key={catName}>
                    <label className="block text-xs font-bold text-stone-500 mb-2">{catName.charAt(0).toUpperCase() + catName.slice(1)}</label>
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
                  Next: name, price and photos
                </button>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-stone-200">
            <SectionHeader step={5} title="Name, price and photos" />
            {activeStep === 5 && (
              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">Name in the shop</label>
                  <input id="listingTitleInput" type="text" value={listingTitle} onChange={(e) => setListingTitle(e.target.value)} className="w-full bg-stone-50 text-stone-900 text-sm font-bold rounded-xl p-3 border border-stone-200" />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="newBagPriceInput" className="block text-xs font-bold text-stone-600 mb-1">Price ($)</label>
                    <input
                      id="newBagPriceInput"
                      data-testid="newbag-price"
                      type="number"
                      step="any"
                      min={1}
                      required
                      value={salePrice}
                      onChange={(e) => setSalePrice(e.target.value === "" ? "" : Number(e.target.value))}
                      placeholder="For example 80"
                      className="w-full bg-stone-50 text-stone-900 text-sm font-bold rounded-xl p-3 border border-stone-200"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-600 mb-1">Number ready</label>
                    <input type="number" step="any" value={stockQty} onChange={(e) => setStockQty(e.target.value)} className="w-full bg-stone-50 text-stone-900 text-sm font-bold rounded-xl p-3 border border-stone-200" />
                  </div>
                </div>

                {currentSalePrice > 0 && (
                <div className="bg-amber-50/50 border border-amber-100 rounded-xl p-4 flex justify-between text-center items-center">
                  <div>
                    <p className="text-[10px] font-bold text-stone-500">Price</p>
                    <p className="font-black text-stone-900">{dollars(currentSalePrice)}</p>
                  </div>
                  <div className="text-stone-300">-</div>
                  <div>
                    <p className="text-[10px] font-bold text-stone-500">Cost to make</p>
                    <p className="font-black text-stone-900">{dollars(cogs)}</p>
                  </div>
                  <div className="text-stone-300">=</div>
                  <div>
                    <p className="text-[10px] font-bold text-stone-500">Profit</p>
                    <p className={"font-black " + (profit < 0 ? "text-rose-700" : "text-emerald-600")}>{profitText}</p>
                  </div>
                </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1 flex items-center gap-2">
                    <ImageIcon size={14} className="text-stone-400" />
                    Main photo link
                  </label>
                  <input type="text" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} placeholder="Paste the photo's link (it starts with https://)" className="w-full bg-stone-50 text-sm rounded-xl p-3 border border-stone-200" />
                </div>
                
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-2 flex items-center gap-2">
                    <Layers size={14} className="text-stone-400" />
                    More photos (other angles)
                  </label>
                  <div className="space-y-2">
                    {galleryUrls.map((url, i) => (
                       <div key={i} className="flex gap-2 relative group">
                         <input type="text" value={url} onChange={(e) => {
                            const newUrls = [...galleryUrls];
                            newUrls[i] = e.target.value;
                            setGalleryUrls(newUrls);
                         }} placeholder="Paste a photo link" className="flex-1 bg-stone-50 text-xs rounded-xl p-2.5 border border-stone-200 pr-10" />
                         <button type="button" aria-label="Remove this photo" title="Remove this photo" onClick={() => setGalleryUrls(galleryUrls.filter((_, idx) => idx !== i))} className="absolute right-1 top-1/2 -translate-y-1/2 p-2 text-stone-500 hover:text-red-600 bg-white rounded-lg">
                           <X size={14}/>
                         </button>
                       </div>
                    ))}
                    <button type="button" onClick={() => setGalleryUrls([...galleryUrls, ""])} className="text-[11px] font-bold text-stone-500 hover:text-amber-700 bg-stone-100 hover:bg-amber-50 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5">
                      <Plus size={12} /> Add another photo
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">Description (optional)</label>
                  <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything special about this bag" className="w-full bg-stone-50 text-sm rounded-xl p-3 border border-stone-200 h-20 resize-none" />
                </div>
              </div>
            )}

          </div>
          </div>

          {/* The preview: beside the steps on a wide screen, after them on a narrow one. */}
          <div className="w-full lg:w-80 bg-white p-4 sm:p-6 overflow-visible lg:overflow-y-auto shrink-0">
            <h3 className="text-xs font-black text-stone-500 mb-4">Preview</h3>
            
            <div className="border border-stone-200 rounded-xl overflow-hidden bg-stone-50 shadow-sm">
              <div className="aspect-square bg-stone-200 relative">
                {previewPhoto && !previewBroken ? (
                  <img src={previewPhoto} alt="The bag's main photo" onError={() => setPreviewBroken(true)} className="w-full h-full object-cover" />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-stone-500 p-6 text-center">
                    <ImageIcon size={32} className="mb-2 opacity-50" />
                    <span className="text-[11px] font-bold">{previewPhoto ? "That photo link doesn't open" : "No photo yet"}</span>
                  </div>
                )}
                {/* Price Badge */}
                <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-md px-2.5 py-1 rounded-lg shadow-sm border border-stone-200/50">
                  <span className={"font-black text-sm " + (currentSalePrice > 0 ? "text-emerald-700" : "text-stone-500")}>
                    {currentSalePrice > 0 ? dollars(currentSalePrice) : "No price yet"}
                  </span>
                </div>
              </div>
              
              <div className="p-4 space-y-4">
                <div>
                  <h4 data-testid="newbag-preview-name" className="font-black text-stone-900 leading-tight">{listingTitle || "No name yet"}</h4>
                  {baseModel !== listingTitle && <p className="text-[10px] font-bold text-stone-500 mt-0.5">{baseModel}</p>}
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
                      <div className="w-3 h-3 rounded-full border border-stone-300 shrink-0 bg-stone-100" />
                      <span className="text-xs font-medium text-stone-600 truncate">
                        {handleType === "inlaid" ? "Handle built into the bag" : handleType === "none" ? "No handle" : handleType === "top" ? "Top handle" : "Shoulder strap"}
                        {(handleType === "top" || handleType === "shoulder") && handleYarnId && (
                          <span className="text-stone-500">, {yarns.find(y => y.id === handleYarnId)?.name || "same colour"}</span>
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
                    <span className="font-bold text-stone-500">Base price</span>
                    <span className="font-bold text-stone-700">{dollars(basePrice)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="font-bold text-stone-500">Cost to make</span>
                    <span className="font-bold text-stone-700">{dollars(cogs)}</span>
                  </div>
                  {Number(totalSurcharges || 0) > 0 && (
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="font-bold text-stone-500">Added for yarn and extras</span>
                    <span className="font-bold text-stone-700">{dollars(totalSurcharges)}</span>
                  </div>
                  )}
                  <div className="flex justify-between items-center pt-2 border-t border-stone-100">
                    <span className="text-[10px] font-bold text-stone-500">Estimated profit margin</span>
                    {currentSalePrice > 0 ? (
                      <span className={"text-xs font-black " + (margin > 50 ? "text-emerald-600" : margin > 30 ? "text-amber-600" : "text-rose-600")}>
                        {margin.toFixed(1)}%
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-stone-500">Add a price to see it</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
            
            <div className="mt-4 bg-sky-50 border border-sky-100 rounded-xl p-3">
              <p className="text-[10px] font-medium text-sky-800 leading-tight">
                The base price comes from the bag shape. The cost to make is an estimate: the costs saved under Yarn colours &amp; supplies, or 30% of the base price when none are saved.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-4 border-t border-stone-200 bg-white flex flex-col sm:flex-row sm:items-center shrink-0 gap-3">
          {problem && (
            <p role="alert" data-testid="newbag-problem" className="sm:flex-1 min-w-0 text-sm font-semibold text-[#8F1D38]">
              {problem}
            </p>
          )}
          <div className="flex items-center justify-end gap-3 shrink-0 sm:ml-auto">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-bold text-stone-600 hover:text-stone-900">Cancel</button>
          <button onClick={handleSave} className="flex items-center gap-2 px-6 py-2.5 bg-stone-900 hover:bg-stone-800 text-white text-sm font-bold rounded-lg shadow-sm">
            <Plus size={16} /> Add to shop
          </button>
          </div>
        </div>
      </div>
    </div>
  );
};

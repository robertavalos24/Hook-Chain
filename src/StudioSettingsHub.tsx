import * as React from 'react';
import { useState, useEffect, useRef } from "react";
import * as ReactDOM from "react-dom/client";
import { 
  Settings, ShoppingBag, CreditCard, HardDrive, X, RefreshCw, Package, Plus, Trash2, 
  Bell, Truck, CheckCircle2, Download, Upload, Star, ChevronDown, ChevronUp,
  FileText, Send, Info, ShieldCheck, Mail, ArrowRight
} from "lucide-react";

export const StudioSettingsHub: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState("general");
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  
  const [appVersion, setAppVersion] = useState<string>((window as any).HC_APP_VERSION || "v1.0.5");

  // General Defaults
  const [storeName, setStoreName] = useState("Hook & Chain");
  const [depositPercent, setDepositPercent] = useState(50);
  const [laborRate, setLaborRate] = useState(45);
  const [maxCommissionSlots, setMaxCommissionSlots] = useState(10);
  const [acceptingCommissions, setAcceptingCommissions] = useState(true);

  // Default Base Bag Selection ("Chelsea Regular", "Chelsea Mini", "Chelsea Double", "Sam Clutch", "Custom Bag")
  const [defaultBaseBag, setDefaultBaseBag] = useState<string>("Chelsea Regular");

  // Material Categories
  const [materialCategories, setMaterialCategories] = useState<string[]>(["Yarn","Hardware","Chains & Straps","Lining & Fabric","Ready-Made Items","Accessories","Packaging","Other"]);
  const [newCategory, setNewCategory] = useState("");
  const [customerHandleStyles, setCustomerHandleStyles] = useState<{id:string, name:string, surcharge:number, isActive:boolean, imageUrl?:string}[]>([]);
  const [newHandleName, setNewHandleName] = useState("");
  const [newHandlePrice, setNewHandlePrice] = useState("");
  const [newHandleImage, setNewHandleImage] = useState("");

  // Shipping & Fulfillment Parameters
  const [standardShippingFee, setStandardShippingFee] = useState<number>(10.00);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState<number>(0.00);
  const [preferredCarrier, setPreferredCarrier] = useState<string>("Auto-Detect");
  const [studioWebsiteUrl, setStudioWebsiteUrl] = useState<string>("https://hookandchain.co");
  const [autoSendShippedEmail, setAutoSendShippedEmail] = useState<boolean>(true);
  const [autoSendReviewEmail, setAutoSendReviewEmail] = useState<boolean>(true);
  const [autoRestockMinutes, setAutoRestockMinutes] = useState<number>(10);

  // POS & Checkout
  const [taxRate, setTaxRate] = useState(0.00);

  // Alerts & Notifications
  const [ownerEmails, setOwnerEmails] = useState("");
  const [emailToggles, setEmailToggles] = useState({
    hc_email_placed: true,
    hc_email_crocheting: true,
    hc_email_completed: true,
    hc_email_delayed: true,
    hc_email_shipped: true,
    hc_email_review: true,
    hc_email_pickup: true,
    hc_email_care_guide: true,
    hc_email_res_reminder: true
  });

  // Expanded Email Template Editor State
  const [expandedTemplateId, setExpandedTemplateId] = useState<string | null>(null);
  const [emailTemplates, setEmailTemplates] = useState<{ [key: string]: { subject: string; body: string; description: string } }>({
    hc_email_placed: {
      description: "Triggered immediately when customer submits commission or order inquiry.",
      subject: "🧶 Hook & Chain - Order Received (#{order_number})",
      body: `Hi {customer_name},\n\nThank you for placing your order with Hook & Chain! We are thrilled to handcrafted your customized piece.\n\nORDER SUMMARY:\n• Order Reference: #{order_number}\n• Item: {item_name}\n• Details: {item_details}\n• Fulfillment: {fulfillment_method}\n\nWe take pride in every single stitch. We will automatically notify you as soon as we begin crocheting your item!\n\nWarmly,\nHook & Chain Handcrafted Studio`
    },
    hc_email_crocheting: {
      description: "Sent when artisan starts working on the item at the craft table.",
      subject: "🪡 Hook & Chain - Your item is on the hook! (#{order_number})",
      body: `Hi {customer_name},\n\nExciting news! We have pulled your yarn and started crocheting your handcrafted item (#{order_number}).\n\nEach stitch is carefully crafted by hand. We will share another update once quality inspection is complete!\n\nWith care,\nHook & Chain Studio`
    },
    hc_email_completed: {
      description: "Triggered when crafting finishes and final touches/hardware are attached.",
      subject: "✨ Hook & Chain - Your piece is finished! (#{order_number})",
      body: `Hi {customer_name},\n\nYour custom handcrafted piece (#{order_number}) has officially left the workshop table and passed our final quality inspection!\n\nWe are now preparing your order for packaging and fulfillment.\n\nWarmly,\nHook & Chain Studio`
    },
    hc_email_shipped: {
      description: "Dispatched with live tracking link when tracking number is entered.",
      subject: "📦 Hook & Chain - Your order is on its way! (#{order_number})",
      body: `Hi {customer_name},\n\nYour package is packed with care and shipped! Here are your shipping details:\n\n• Carrier: {carrier}\n• Tracking Number: {tracking_number}\n• Direct Tracking Link: {tracking_link}\n\nPlease allow 24-48 hours for the postal carrier to scan and update transit progress.\n\nWarmly,\nHook & Chain Studio`
    },
    hc_email_pickup: {
      description: "Sent for local studio pickup orders when item is ready.",
      subject: "📍 Hook & Chain - Ready for Local Pickup (#{order_number})",
      body: `Hi {customer_name},\n\nYour handcrafted item is boxed up and ready for studio pickup!\n\nPickup Address & Hours:\n• Studio: Hook & Chain Handcrafted Studio\n• Reference: Order #{order_number}\n\nPlease reply to this email to coordinate your preferred pickup window.\n\nWarmly,\nHook & Chain Studio`
    },
    hc_email_review: {
      description: "Follow-up survey and photo request sent after confirmed delivery.",
      subject: "⭐ How do you love your Hook & Chain piece? (#{order_number})",
      body: `Hi {customer_name},\n\nWe hope you are loving your new handcrafted Hook & Chain piece!\n\nAs an independent artisan, customer reviews and photos mean the world to us. If you have a quick moment, we would love to see a photo of your bag in action!\n\nThank you for supporting handcrafted craft,\nHook & Chain Handcrafted Studio`
    },
    hc_email_delayed: {
      description: "Optional courtesy notice if specialty yarn or high queue requires more time.",
      subject: "⏳ Hook & Chain - Order Crafting Window Update (#{order_number})",
      body: `Hi {customer_name},\n\nWe wanted to share a quick update regarding your handcrafted piece (#{order_number}).\n\nTo ensure our meticulous quality standards, your order will require a few additional days at the craft table. Thank you for your patience and appreciation for handmade artisan goods!\n\nWarmly,\nHook & Chain Studio`
    },
    hc_email_care_guide: {
      description: "Care and washing instructions for artisan cotton cord and silk blends.",
      subject: "🧺 Artisan Care Guide for your Hook & Chain bag",
      body: `Hi {customer_name},\n\nHere is your official Hook & Chain artisan care guide to keep your bag looking pristine:\n\n1. Spot clean with a damp cloth and mild soap.\n2. Reshape and lay flat to air dry; never tumble dry.\n3. Keep metal chains and hardware away from direct moisture.\n\nEnjoy your one-of-a-kind bag!\n\nHook & Chain Studio`
    },
    hc_email_res_reminder: {
      description: "Reminder sent before a temporary ready-made reservation hold expires.",
      subject: "⏰ Hook & Chain - Your Ready-Made bag hold is waiting",
      body: `Hi {customer_name},\n\nYour temporary cart hold for your ready-made Hook & Chain piece is still reserved. Unclaimed reservation holds are returned to active studio stock automatically after the hold window expires.\n\nComplete your order to guarantee your piece!\n\nHook & Chain Studio`
    }
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Available Base Bag Models
  const baseBagModels = [
    { id: "Chelsea Regular", name: "The Chelsea (Regular)", price: "$80", desc: "Flagship everyday tote - original silhouette" },
    { id: "Chelsea Mini", name: "Chelsea Mini", price: "$50", desc: "Petite compact shoulder bag for essentials" },
    { id: "Chelsea Double", name: "Chelsea Double", price: "$200", desc: "Oversized dual-yarn market tote for heavy duty" },
    { id: "Sam Clutch", name: "The Sam Clutch", price: "$80", desc: "Handheld evening clutch with top or inlay handle" },
    { id: "Custom Bag", name: "Custom Silhouette", price: "$85+", desc: "Bespoke one-off pattern customized per client request" }
  ];

  useEffect(() => {
    try {
      if (localStorage.getItem("hc_store_name")) setStoreName(localStorage.getItem("hc_store_name")!);
      if (localStorage.getItem("hc_commission_deposit_percent")) setDepositPercent(Number(localStorage.getItem("hc_commission_deposit_percent")));
      if (localStorage.getItem("hc_labor_rate")) setLaborRate(Number(localStorage.getItem("hc_labor_rate")));
      if (localStorage.getItem("hc_max_commission_slots")) setMaxCommissionSlots(Number(localStorage.getItem("hc_max_commission_slots")));
      if (localStorage.getItem("hc_accepting_commissions")) setAcceptingCommissions(localStorage.getItem("hc_accepting_commissions") !== "false");
      if (localStorage.getItem("hc_tax_rate")) setTaxRate(Number(localStorage.getItem("hc_tax_rate")));

      // Default base bag
      const storedDefaultBase = localStorage.getItem("hc_default_base_bag");
      if (storedDefaultBase) setDefaultBaseBag(storedDefaultBase);

      // Shipping & Fulfillment rules
      const storedShippingFee = localStorage.getItem("hc_standard_shipping_fee");
      if (storedShippingFee !== null && !isNaN(Number(storedShippingFee))) {
        setStandardShippingFee(Number(storedShippingFee));
      }
      const storedFreeShip = localStorage.getItem("hc_free_shipping_threshold");
      if (storedFreeShip !== null && !isNaN(Number(storedFreeShip))) {
        setFreeShippingThreshold(Number(storedFreeShip));
      }
      const storedCarrier = localStorage.getItem("hc_preferred_carrier");
      if (storedCarrier) setPreferredCarrier(storedCarrier);

      const storedUrl = localStorage.getItem("hc_studio_website_url");
      if (storedUrl) setStudioWebsiteUrl(storedUrl);

      const storedAutoShipped = localStorage.getItem("hc_auto_send_shipped_email");
      if (storedAutoShipped !== null) setAutoSendShippedEmail(storedAutoShipped !== "false");

      const storedAutoReview = localStorage.getItem("hc_auto_send_review_email");
      if (storedAutoReview !== null) setAutoSendReviewEmail(storedAutoReview !== "false");

      const storedAutoRestock = localStorage.getItem("hc_auto_restock_minutes");
      if (storedAutoRestock !== null && !isNaN(Number(storedAutoRestock))) {
        setAutoRestockMinutes(Number(storedAutoRestock));
      }

      if (localStorage.getItem("hc_owner_notification_emails")) {
        const parsed = JSON.parse(localStorage.getItem("hc_owner_notification_emails")!);
        setOwnerEmails(Array.isArray(parsed) ? parsed.join(", ") : parsed);
      }

      // Email templates
      const storedTemplates = localStorage.getItem("hc_email_templates");
      if (storedTemplates) {
        try {
          setEmailTemplates(prev => ({ ...prev, ...JSON.parse(storedTemplates) }));
        } catch {}
      }

      // Material Categories & Handle Styles
      const storedCategories = localStorage.getItem("hc_material_categories");
      if (storedCategories) {
        try { setMaterialCategories(JSON.parse(storedCategories)); } catch {}
      }
      // Fetch Commission Variations (Handles)
      fetch("/api/variations")
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data) {
            setCustomerHandleStyles(data.data);
          }
        })
        .catch(err => console.error("Failed to load variations:", err));

      const emailKeys = [
        'hc_email_placed', 'hc_email_crocheting', 'hc_email_completed',
        'hc_email_delayed', 'hc_email_shipped', 'hc_email_review',
        'hc_email_pickup', 'hc_email_care_guide', 'hc_email_res_reminder'
      ];
      
      const loadedToggles: any = {};
      let anyFound = false;
      emailKeys.forEach(k => {
        const val = localStorage.getItem(k);
        if (val !== null) {
          anyFound = true;
          loadedToggles[k] = val !== "false";
        } else {
          loadedToggles[k] = true;
        }
      });
      if (anyFound) {
        setEmailToggles(loadedToggles as any);
      }
    } catch (err) {
      console.error(err);
    }
    
    // Fetch global config
    fetch("/api/config/version")
      .then(r => r.json())
      .then(d => {
        if (d.success && d.version) setAppVersion(d.version);
      })
      .catch(console.warn);
      
  }, []);

  const handleSelectDefaultBaseBag = (modelName: string) => {
    setDefaultBaseBag(modelName);
    localStorage.setItem("hc_default_base_bag", modelName);
    window.dispatchEvent(new CustomEvent("hc_default_base_bag_changed", { detail: modelName }));
    setToast(`Default base bag set to "${modelName}" (Shown first)`);
    setTimeout(() => setToast(null), 3000);
  };

  const handleSave = () => {
    setIsSaving(true);
    setTimeout(() => {
      // General
      localStorage.setItem("hc_store_name", storeName);
      localStorage.setItem("hc_commission_deposit_percent", depositPercent.toString());
      localStorage.setItem("hc_labor_rate", laborRate.toString());
      localStorage.setItem("hc_max_commission_slots", maxCommissionSlots.toString());
      localStorage.setItem("hc_accepting_commissions", acceptingCommissions.toString());
      localStorage.setItem("hc_tax_rate", taxRate.toString());

      // Default base bag
      localStorage.setItem("hc_default_base_bag", defaultBaseBag);
    localStorage.setItem("hc_material_categories", JSON.stringify(materialCategories));

      // Shipping & Fulfillment rules
      localStorage.setItem("hc_standard_shipping_fee", standardShippingFee.toString());
      localStorage.setItem("hc_free_shipping_threshold", freeShippingThreshold.toString());
      localStorage.setItem("hc_preferred_carrier", preferredCarrier);
      localStorage.setItem("hc_studio_website_url", studioWebsiteUrl);
      localStorage.setItem("hc_auto_send_shipped_email", autoSendShippedEmail.toString());
      localStorage.setItem("hc_auto_send_review_email", autoSendReviewEmail.toString());
      localStorage.setItem("hc_auto_restock_minutes", autoRestockMinutes.toString());

      // Emails
      const emailsArray = ownerEmails.split(",").map(e => e.trim()).filter(Boolean);
      localStorage.setItem("hc_owner_notification_emails", JSON.stringify(emailsArray));

      Object.entries(emailToggles).forEach(([k, v]) => {
        localStorage.setItem(k, v.toString());
      });

      localStorage.setItem("hc_email_templates", JSON.stringify(emailTemplates));

      // Global context & custom events sync
      if ((window as any).__appContext) {
        if ((window as any).__appContext.setCommissionDepositPercent) (window as any).__appContext.setCommissionDepositPercent(depositPercent);
        if ((window as any).__appContext.setMaxCommissionSlots) (window as any).__appContext.setMaxCommissionSlots(maxCommissionSlots);
        if ((window as any).__appContext.setAcceptingCommissions) (window as any).__appContext.setAcceptingCommissions(acceptingCommissions);
        if ((window as any).__appContext.setStandardShippingFee) (window as any).__appContext.setStandardShippingFee(standardShippingFee);
        if ((window as any).__appContext.setFreeShippingThreshold) (window as any).__appContext.setFreeShippingThreshold(freeShippingThreshold);
      }

      window.dispatchEvent(new CustomEvent("hc_default_base_bag_changed", { detail: defaultBaseBag }));
      window.dispatchEvent(new CustomEvent("hc_settings_updated", { detail: { standardShippingFee, freeShippingThreshold, preferredCarrier, defaultBaseBag } }));

      // Save App Version to Backend
      fetch("/api/config/version", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: appVersion })
      }).catch(console.warn);

      setIsSaving(false);
      setToast("All settings & fulfillment rules saved successfully!");
      setTimeout(() => setToast(null), 3000);
    }, 500);
  };

  const handleExportBackup = () => {
    let materialsList = [];
    try {
      materialsList = JSON.parse(localStorage.getItem("hc_materials") || "[]");
    } catch {}

    const backupData = {
      version: "1.0.0",
      exportDate: new Date().toISOString(),
      storeName,
      depositPercent,
      laborRate,
      maxCommissionSlots,
      acceptingCommissions,
      taxRate,
      defaultBaseBag,
      shipping: {
        standardShippingFee,
        freeShippingThreshold,
        preferredCarrier,
        studioWebsiteUrl,
        autoSendShippedEmail,
        autoSendReviewEmail,
        autoRestockMinutes
      },
      ownerNotificationEmails: ownerEmails.split(",").map(e => e.trim()).filter(Boolean),
      emailToggles,
      emailTemplates,
      materials: materialsList
    };

    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `hook_and_chain_settings_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setToast("Studio backup JSON exported successfully!");
    setTimeout(() => setToast(null), 3000);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (data.storeName) setStoreName(data.storeName);
        if (data.depositPercent !== undefined) setDepositPercent(Number(data.depositPercent));
        if (data.laborRate !== undefined) setLaborRate(Number(data.laborRate));
        if (data.maxCommissionSlots !== undefined) setMaxCommissionSlots(Number(data.maxCommissionSlots));
        if (data.acceptingCommissions !== undefined) setAcceptingCommissions(Boolean(data.acceptingCommissions));
        if (data.defaultBaseBag) setDefaultBaseBag(data.defaultBaseBag);
        
        if (data.shipping) {
          if (data.shipping.standardShippingFee !== undefined) setStandardShippingFee(Number(data.shipping.standardShippingFee));
          if (data.shipping.freeShippingThreshold !== undefined) setFreeShippingThreshold(Number(data.shipping.freeShippingThreshold));
          if (data.shipping.preferredCarrier) setPreferredCarrier(data.shipping.preferredCarrier);
          if (data.shipping.studioWebsiteUrl) setStudioWebsiteUrl(data.shipping.studioWebsiteUrl);
          if (data.shipping.autoSendShippedEmail !== undefined) setAutoSendShippedEmail(Boolean(data.shipping.autoSendShippedEmail));
          if (data.shipping.autoSendReviewEmail !== undefined) setAutoSendReviewEmail(Boolean(data.shipping.autoSendReviewEmail));
          if (data.shipping.autoRestockMinutes !== undefined) setAutoRestockMinutes(Number(data.shipping.autoRestockMinutes));
        }

        if (data.materials && Array.isArray(data.materials)) {
          localStorage.setItem("hc_materials", JSON.stringify(data.materials));
          window.dispatchEvent(new CustomEvent("hc_materials_updated", { detail: data.materials }));
        }
        if (data.emailTemplates) {
          setEmailTemplates(prev => ({ ...prev, ...data.emailTemplates }));
        }

        setToast("Backup JSON loaded! Click 'Save Settings' to commit.");
        setTimeout(() => setToast(null), 3500);
      } catch (err) {
        console.warn("Failed to parse backup JSON file: " + String(err));
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const tabs = [
    { id: "general", label: "General", icon: <Settings size={16} /> },
    { id: "shipping", label: "Shipping & Fulfillment", icon: <Truck size={16} /> },
    { id: "alerts", label: "Alerts & Templates", icon: <Bell size={16} /> },
    { id: "pos", label: "POS & Checkout", icon: <CreditCard size={16} /> },
    { id: "materials", label: "Material Categories", icon: <Package size={16} /> },
    { id: "system", label: "System Backup", icon: <HardDrive size={16} /> },
  ];

  return (
    <>
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.15s ease-out forwards;
        }
        @media (max-width: 640px) {
          .hc-modal-container {
            height: 100dvh !important; max-height: 100dvh !important;
            border-radius: 0 !important;
          }
          .hc-layout-container {
            flex-direction: column !important;
          }
          .hc-sidebar {
            width: 100% !important;
            flex-direction: row !important;
            overflow-x: auto !important;
            white-space: nowrap !important;
            border-right: none !important;
            border-bottom: 1px solid #e7e5e4 !important;
            padding: 0.5rem !important;
            gap: 0.5rem !important;
          }
          .hc-sidebar::-webkit-scrollbar {
            display: none;
          }
        }
      `}</style>
      <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-0 sm:p-4">
        <div className="w-full max-w-4xl bg-stone-100 rounded-2xl shadow-2xl overflow-hidden flex flex-col hc-modal-container max-h-[92vh]">
          
          {/* Header */}
          <div className="px-6 py-4 bg-white border-b border-stone-200 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-900 flex items-center justify-center border border-amber-500/20">
                <Settings size={20} className="text-amber-800" />
              </div>
              <div>
                <h2 className="text-lg font-black text-stone-900 tracking-tight">Studio Settings Hub</h2>
                <p className="text-xs text-stone-500 font-medium">Mission Control, Shipping Rules & Global Defaults</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <div className="flex flex-1 overflow-hidden hc-layout-container">
            {/* Sidebar Tabs */}
            <div className="shrink-0 bg-white border-r border-stone-200 flex flex-col p-3 gap-1.5 hc-sidebar w-56">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold transition-colors whitespace-nowrap cursor-pointer text-left ${
                    activeTab === t.id
                      ? "bg-stone-900 text-amber-400 shadow-xs"
                      : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
              
              <div className="mt-auto pt-3 border-t border-stone-100 hidden sm:block">
                <div className="p-2.5 bg-amber-50/60 rounded-xl border border-amber-200/50">
                  <div className="flex items-center gap-1.5 text-amber-900 text-[11px] font-bold">
                    <Star size={12} className="text-amber-600 fill-amber-500" />
                    <span>Active Default Bag:</span>
                  </div>
                  <p className="text-xs font-black text-stone-800 mt-1 truncate">{defaultBaseBag}</p>
                </div>
              </div>
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <div className="max-w-3xl mx-auto space-y-6">
                
                {/* 1. GENERAL TAB */}
                {activeTab === "general" && (
                  <div className="space-y-6 animate-fadeIn">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-black text-stone-900">General Studio Defaults</h3>
                      <span className="text-xs text-stone-500">Global configurations</span>
                    </div>

                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Store Name</label>
                        <input type="text" value={storeName} onChange={(e) => setStoreName(e.target.value)} className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500" />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Default Deposit (%)</label>
                          <div className="relative">
                            <input type="number" min="0" max="100" value={depositPercent} onChange={(e) => setDepositPercent(Number(e.target.value))} className="w-full py-2 pl-3 pr-8 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500" />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 font-bold">%</span>
                          </div>
                          <p className="text-[10px] text-stone-500 mt-1">Upfront deposit required to start handcrafted commissions.</p>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Labor Rate ($/hr)</label>
                          <div className="relative">
                            <input type="number" min="0" value={laborRate} onChange={(e) => setLaborRate(Number(e.target.value))} className="w-full py-2 pl-8 pr-3 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500" />
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 font-bold">$</span>
                          </div>
                          <p className="text-[10px] text-stone-500 mt-1">Hourly bench fee used in COGS and recipe matrix calculations.</p>
                        </div>
                      </div>
                      
                      <hr className="border-stone-100 my-2" />
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Max Commission Slots</label>
                          <input type="number" min="0" value={maxCommissionSlots} onChange={(e) => setMaxCommissionSlots(Number(e.target.value))} className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500" />
                          <p className="text-[10px] text-stone-500 mt-1">Maximum orders you can take at once. Waitlist handles overflow.</p>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Public Intake Status</label>
                          <button 
                            type="button" 
                            onClick={() => setAcceptingCommissions(!acceptingCommissions)}
                            className={`w-full py-2 px-3 rounded-lg font-bold text-sm cursor-pointer shadow-xs transition-all ${
                              acceptingCommissions ? "bg-emerald-600 hover:bg-emerald-500 text-white" : "bg-stone-300 hover:bg-stone-400 text-stone-700"
                            }`}
                          >
                            {acceptingCommissions ? "✓ Open (Accepting)" : "✕ Closed (Paused)"}
                          </button>
                          <p className="text-[10px] text-stone-500 mt-1">Toggle whether customers can submit custom commission requests.</p>
                        </div>
                      </div>
                    </div>

                    {/* Default Base Bag Selection Card */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                            <Star size={16} className="text-amber-500 fill-amber-500" />
                            Default Base Bag Silhouette (Shown First)
                          </h4>
                          <p className="text-xs text-stone-500 mt-0.5">
                            Choose which base bag model is selected and displayed first by default in the Ready-Made Builder and Commission intake.
                          </p>
                        </div>
                        <span className="text-[11px] font-black uppercase px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                          {defaultBaseBag}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                        {baseBagModels.map((bag) => {
                          const isSelected = defaultBaseBag === bag.id;
                          return (
                            <div
                              key={bag.id}
                              onClick={() => handleSelectDefaultBaseBag(bag.id)}
                              className={`p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-1 relative ${
                                isSelected
                                  ? "border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/20 shadow-xs"
                                  : "border-stone-200 hover:border-amber-300 bg-stone-50/60"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-black text-stone-900 text-sm">{bag.name}</span>
                                <span className="text-xs font-extrabold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">{bag.price}</span>
                              </div>
                              <p className="text-[11px] text-stone-500 leading-tight">{bag.desc}</p>
                              <div className="flex items-center justify-between mt-1 pt-1 border-t border-stone-100">
                                <span className={`text-[10px] font-bold ${isSelected ? "text-amber-900" : "text-stone-400"}`}>
                                  {isSelected ? "★ Shown First by Default" : "Click to set as default"}
                                </span>
                                {isSelected && <CheckCircle2 size={14} className="text-amber-600" />}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Catalog & Inventory Notice Card */}
                    <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-900 flex items-center justify-center shrink-0 mt-0.5">
                          <ShoppingBag size={16} />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-stone-900">Ready-Made Bags & Materials Notice</div>
                          <p className="text-[11px] text-stone-500 mt-0.5">
                            Ready-made bags are added and managed directly in the <strong>Ready-Made Shop</strong> catalog, while raw materials live in the <strong>Materials</strong> workbench. Settings Hub is reserved exclusively for studio rules, global defaults, and email templates.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          window.location.hash = "#admin/ready-made";
                        }}
                        className="px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-bold hover:bg-stone-800 transition-colors shrink-0 cursor-pointer flex items-center gap-1.5 self-end sm:self-center"
                      >
                        <span>Go to Ready-Made Shop</span>
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                )}

                {/* 2. SHIPPING & FULFILLMENT TAB */}
                {activeTab === "shipping" && (
                  <div className="space-y-6 animate-fadeIn">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-black text-stone-900 flex items-center gap-2">
                          <Truck size={20} className="text-amber-600" />
                          Shipping & Fulfillment Parameters
                        </h3>
                        <p className="text-xs text-stone-500 mt-0.5">
                          Configure flat rates, free shipping thresholds, carrier detection, tracking links, and auto-fulfillment rules.
                        </p>
                      </div>
                      <span className="bg-sky-500/10 text-sky-700 text-xs px-2.5 py-1 rounded-full font-bold border border-sky-500/20">
                        ${standardShippingFee.toFixed(2)} Flat Rate
                      </span>
                    </div>

                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                            Standard Flat Rate Shipping Fee ($)
                          </label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 font-bold">$</span>
                            <input 
                              type="number" 
                              min="0" 
                              step="0.50" 
                              value={standardShippingFee} 
                              onChange={(e) => setStandardShippingFee(Math.max(0, parseFloat(e.target.value) || 0))} 
                              placeholder="10.00" 
                              className="w-full py-2 pl-8 pr-3 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500" 
                            />
                          </div>
                          <p className="text-[11px] text-stone-500 mt-1">
                            Applied to customer orders when "Shipping" delivery is selected. Enter 0 for free shipping by default.
                          </p>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                            Free Shipping Minimum Order ($)
                          </label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 font-bold">$</span>
                            <input 
                              type="number" 
                              min="0" 
                              step="5.00" 
                              value={freeShippingThreshold} 
                              onChange={(e) => setFreeShippingThreshold(Math.max(0, parseFloat(e.target.value) || 0))} 
                              placeholder="0.00" 
                              className="w-full py-2 pl-8 pr-3 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500" 
                            />
                          </div>
                          <p className="text-[11px] text-stone-500 mt-1">
                            Orders exceeding this amount receive automatic free shipping. Enter 0 to disable free shipping.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-stone-100">
                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                            Default Carrier
                          </label>
                          <select 
                            value={preferredCarrier} 
                            onChange={(e) => setPreferredCarrier(e.target.value)} 
                            className="w-full py-2 px-3 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
                          >
                            <option value="Auto-Detect">Auto-Detect from Tracking Number</option>
                            <option value="USPS">USPS (United States Postal Service)</option>
                            <option value="UPS">UPS (United Parcel Service)</option>
                            <option value="FedEx">FedEx</option>
                            <option value="DHL">DHL Express</option>
                            <option value="Local Pickup">Local Studio Pickup Only</option>
                          </select>
                          <p className="text-[11px] text-stone-500 mt-1">
                            When entering tracking codes (9400..., 1Z...), the system auto-detects USPS, UPS, FedEx, or DHL tracking URLs.
                          </p>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                            Studio Website / Base URL
                          </label>
                          <input 
                            type="url" 
                            value={studioWebsiteUrl} 
                            onChange={(e) => setStudioWebsiteUrl(e.target.value)} 
                            placeholder="https://hookandchain.co" 
                            className="w-full py-2 px-3 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500" 
                          />
                          <p className="text-[11px] text-stone-500 mt-1">
                            Used for customer parcel tracking links and photo review portals sent in fulfillment emails.
                          </p>
                        </div>
                      </div>

                      {/* Automated Fulfillment Triggers */}
                      <div className="pt-3 border-t border-stone-100 space-y-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                          Automated Fulfillment Triggers & Restock Rules
                        </h4>

                        <div className="flex items-center justify-between p-3.5 rounded-xl bg-stone-50 border border-stone-200">
                          <div className="pr-4">
                            <div className="font-bold text-sm text-stone-900">
                              Auto-Send "Your Item Is On Its Way!" Tracking Email
                            </div>
                            <p className="text-xs text-stone-500 mt-0.5">
                              Automatically dispatches the branded shipping confirmation with carrier detection and parcel tracking as soon as a tracking number is saved.
                            </p>
                          </div>
                          <button 
                            type="button" 
                            onClick={() => setAutoSendShippedEmail(!autoSendShippedEmail)}
                            className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                              autoSendShippedEmail ? "bg-emerald-600" : "bg-stone-300"
                            }`}
                          >
                            <span 
                              className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-xs transition-all ${
                                autoSendShippedEmail ? "left-6" : "left-1"
                              }`}
                            />
                          </button>
                        </div>

                        <div className="flex items-center justify-between p-3.5 rounded-xl bg-stone-50 border border-stone-200">
                          <div className="pr-4">
                            <div className="font-bold text-sm text-stone-900">
                              Post-Delivery Review & Photo Request Automation
                            </div>
                            <p className="text-xs text-stone-500 mt-0.5">
                              Automatically sends the customer a photo upload and review invitation upon confirmed delivery.
                            </p>
                          </div>
                          <button 
                            type="button" 
                            onClick={() => setAutoSendReviewEmail(!autoSendReviewEmail)}
                            className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                              autoSendReviewEmail ? "bg-emerald-600" : "bg-stone-300"
                            }`}
                          >
                            <span 
                              className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-xs transition-all ${
                                autoSendReviewEmail ? "left-6" : "left-1"
                              }`}
                            />
                          </button>
                        </div>

                        <div className="flex items-center justify-between p-3.5 rounded-xl bg-stone-50 border border-stone-200">
                          <div className="pr-4">
                            <div className="font-bold text-sm text-stone-900">
                              Unclaimed Reservation Auto-Restock Timer
                            </div>
                            <p className="text-xs text-stone-500 mt-0.5">
                              Minutes before an unclaimed ready-made cart hold is automatically released back to live shop stock.
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <input 
                              type="number" min="0" 
                              max="60" 
                              value={autoRestockMinutes} 
                              onChange={(e) => setAutoRestockMinutes(Math.max(1, Number(e.target.value) || 10))} 
                              className="w-16 py-1 px-2 text-sm font-bold text-center bg-white border border-stone-300 rounded-md"
                            />
                            <span className="text-xs text-stone-500 font-medium">min</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. ALERTS & TEMPLATES TAB */}
                {/* 4. ALERTS & TEMPLATES TAB */}
                {activeTab === "alerts" && (
                  <div className="space-y-6 animate-fadeIn">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-black text-stone-900">Alerts & Email Templates</h3>
                        <p className="text-xs text-stone-500">Owner order notifications, customer triggers, and editable templates.</p>
                      </div>
                    </div>

                    {/* Owner Notifications */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                          Owner Order Notification Emails (comma separated)
                        </label>
                        <input 
                           type="text" 
                           value={ownerEmails} 
                           onChange={(e) => setOwnerEmails(e.target.value)} 
                           placeholder="e.g. robertavalos24@gmail.com, hello@hookandchain.co" 
                           className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500" 
                        />
                        <p className="text-[10px] text-stone-500 mt-1.5 font-medium">
                          Receive instant email notifications whenever a customer submits a commission inquiry, cart hold, or direct purchase.
                        </p>
                      </div>
                      <div className="pt-1 flex items-center gap-3">
                        <button 
                           type="button"
                           onClick={async () => {
                             const emails = ownerEmails.split(",").map(e => e.trim()).filter(Boolean);
                             if (emails.length === 0) return console.warn("Please enter at least one email address first.");
                             try {
                               await fetch("/api/email/send", {
                                 method: "POST",
                                 headers: { "Content-Type": "application/json" },
                                 body: JSON.stringify({
                                   to: emails,
                                   subject: "🧶 [Hook & Chain Test] Order Notification System Active",
                                   text: "This is a test notification confirming that your Hook & Chain owner alert pipeline is fully operational."
                                 })
                               });
                               setToast("Test notification dispatched to owner email!");
                               setTimeout(() => setToast(null), 3000);
                             } catch (e) {
                               console.warn("Error sending test email: " + String(e));
                             }
                           }}
                           className="flex items-center gap-1.5 px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors"
                        >
                           <Send size={13} /> Send Test Alert
                        </button>
                        <span className="text-[11px] text-stone-400">Verifies your outgoing notification delivery</span>
                      </div>
                    </div>

                    {/* Customer Automation Toggles */}
                    <div className="space-y-3">
                      <h4 className="text-sm font-bold text-stone-900">Customer Automations & Triggers</h4>
                      <div className="bg-white border border-stone-200 rounded-xl shadow-xs divide-y divide-stone-100 overflow-hidden">
                        {[
                          { id: 'hc_email_placed', label: 'Order Placed (Receipt & Summary)' },
                          { id: 'hc_email_crocheting', label: 'Crafting Started (On The Hook)' },
                          { id: 'hc_email_completed', label: 'Order Completed (Quality Inspected)' },
                          { id: 'hc_email_shipped', label: 'Order Shipped (Tracking & Carrier Link)' },
                          { id: 'hc_email_pickup', label: 'Ready for Local Studio Pickup' },
                          { id: 'hc_email_review', label: 'Post-Delivery Review & Photo Request' },
                          { id: 'hc_email_delayed', label: 'Order Delay Notice (Extended Window)' },
                          { id: 'hc_email_care_guide', label: 'Artisan Bag Care Guide' },
                          { id: 'hc_email_res_reminder', label: 'Ready-Made Reservation Hold Reminder' }
                        ].map(toggle => (
                          <div key={toggle.id} className="p-3.5 flex items-center justify-between hover:bg-stone-50 transition-colors">
                            <div>
                              <span className="text-sm font-bold text-stone-800">{toggle.label}</span>
                              <p className="text-[11px] text-stone-400 mt-0.5">{emailTemplates[toggle.id]?.description}</p>
                            </div>
                            <button 
                              type="button" 
                              onClick={() => setEmailToggles(prev => ({ ...prev, [toggle.id]: !(prev as any)[toggle.id] }))}
                              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                                (emailToggles as any)[toggle.id] ? "bg-amber-500" : "bg-stone-300"
                              }`}
                            >
                              <span 
                                className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-xs transition-all ${
                                  (emailToggles as any)[toggle.id] ? "left-6" : "left-1"
                                }`}
                              />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Email Template Editor Accordion */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                          <FileText size={16} className="text-amber-600" />
                          Email Template Content & Message Customizer
                        </h4>
                        <span className="text-[11px] text-stone-500">Supports dynamic placeholders</span>
                      </div>

                      <div className="p-3 bg-amber-50/70 border border-amber-200/60 rounded-lg text-xs text-amber-900 flex items-start gap-2">
                        <Info size={16} className="text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <strong>Supported Variables:</strong> <code className="bg-white/80 px-1 py-0.5 rounded text-[11px] font-mono">{"{customer_name}"}</code>, <code className="bg-white/80 px-1 py-0.5 rounded text-[11px] font-mono">{"{order_number}"}</code>, <code className="bg-white/80 px-1 py-0.5 rounded text-[11px] font-mono">{"{carrier}"}</code>, <code className="bg-white/80 px-1 py-0.5 rounded text-[11px] font-mono">{"{tracking_number}"}</code>, <code className="bg-white/80 px-1 py-0.5 rounded text-[11px] font-mono">{"{tracking_link}"}</code>
                        </div>
                      </div>

                      <div className="bg-white border border-stone-200 rounded-xl shadow-xs divide-y divide-stone-100 overflow-hidden">
                        {Object.entries(emailTemplates).map(([key, tmpl]) => {
                          const isExpanded = expandedTemplateId === key;
                          return (
                            <div key={key} className="transition-colors">
                              <div 
                                onClick={() => setExpandedTemplateId(isExpanded ? null : key)}
                                className="p-3.5 flex items-center justify-between cursor-pointer hover:bg-stone-50 select-none"
                              >
                                <div className="flex items-center gap-2.5">
                                  <div className="w-6 h-6 rounded-md bg-amber-100 text-amber-900 flex items-center justify-center font-bold text-xs">
                                    <Mail size={13} />
                                  </div>
                                  <div>
                                    <span className="text-sm font-bold text-stone-800">{tmpl.subject}</span>
                                    <p className="text-[11px] text-stone-400 truncate max-w-sm sm:max-w-md">{tmpl.description}</p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 text-stone-400">
                                  <span className="text-xs font-medium hidden sm:inline">{isExpanded ? "Collapse" : "Edit Template"}</span>
                                  {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                </div>
                              </div>

                              {isExpanded && (
                                <div className="p-4 bg-stone-50/70 border-t border-stone-100 space-y-3 animate-fadeIn">
                                  <div>
                                    <label className="block text-[11px] font-bold text-stone-600 uppercase mb-1">Subject Line</label>
                                    <input 
                                      type="text" 
                                      value={tmpl.subject} 
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setEmailTemplates(prev => ({
                                          ...prev,
                                          [key]: { ...prev[key], subject: val }
                                        }));
                                      }}
                                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-[11px] font-bold text-stone-600 uppercase mb-1">Message Body</label>
                                    <textarea 
                                      rows={6}
                                      value={tmpl.body} 
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setEmailTemplates(prev => ({
                                          ...prev,
                                          [key]: { ...prev[key], body: val }
                                        }));
                                      }}
                                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs font-mono text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500 leading-relaxed"
                                    />
                                  </div>

                                  <div className="flex items-center justify-between pt-1">
                                    <span className="text-[11px] text-stone-500">Auto-saved upon clicking 'Save Settings'.</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setToast(`Sample preview for "${tmpl.subject}" ready!`);
                                        setTimeout(() => setToast(null), 2500);
                                      }}
                                      className="text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 px-3 py-1.5 rounded-md transition-colors"
                                    >
                                      Preview Variables
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* 5. POS & CHECKOUT TAB */}
                {activeTab === "pos" && (
                  <div className="space-y-6 animate-fadeIn">
                    <h3 className="text-lg font-black text-stone-900">POS & Checkout Settings</h3>
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Sales Tax Rate (%)</label>
                        <div className="relative">
                          <input 
                            type="number" 
                            step="0.01" 
                            min="0"
                            value={taxRate} 
                            onChange={(e) => setTaxRate(Number(e.target.value))} 
                            className="w-full py-2 pl-3 pr-8 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500" 
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 font-bold">%</span>
                        </div>
                        <p className="text-[11px] text-stone-500 mt-1">Applied during in-person artisan market sales and storefront customer checkouts.</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* 6. SYSTEM BACKUP TAB */}
                                {/* 5. MATERIAL CATEGORIES TAB */}
                {activeTab === "materials" && (
                  <div className="space-y-6 animate-fadeIn">
                    <h3 className="text-lg font-black text-stone-900">Material Categories</h3>
                    
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="text-sm text-stone-600">
                        Manage the categories available when adding new materials. These categories are automatically used by the Bag Builder to organize your inventory.
                      </div>
                      
                      <div className="flex gap-2">
                        <input 
                          type="text" 
                          value={newCategory} 
                          onChange={(e) => setNewCategory(e.target.value)}
                          onKeyDown={(e) => {
                             if (e.key === "Enter" && newCategory.trim()) {
                               setMaterialCategories([...materialCategories, newCategory.trim()]);
                               setNewCategory("");
                             }
                          }}
                          placeholder="Add new category (e.g. Sparkly Add-ons)"
                          className="flex-1 bg-stone-50 border border-stone-200 rounded-xl px-4 py-2 text-sm font-bold text-stone-700 outline-none focus:border-stone-400"
                        />
                        <button 
                          onClick={() => {
                            if (newCategory.trim()) {
                              setMaterialCategories([...materialCategories, newCategory.trim()]);
                              setNewCategory("");
                            }
                          }}
                          className="px-4 py-2 bg-stone-900 text-white rounded-xl text-sm font-bold hover:bg-stone-800 transition-colors"
                        >
                          Add
                        </button>
                      </div>

                      <div className="space-y-2 mt-4">
                        {materialCategories.map((cat, idx) => (
                          <div key={idx} className="flex items-center justify-between p-3 bg-stone-50 border border-stone-200 rounded-xl">
                            <span className="text-sm font-bold text-stone-700">{cat}</span>
                            <button 
                              onClick={() => {
                                setMaterialCategories(materialCategories.filter((_, i) => i !== idx));
                              }}
                              className="text-stone-400 hover:text-rose-500 transition-colors p-1"
                              disabled={cat === "Yarn" || cat === "Ready-Made Items"}
                              title={cat === "Yarn" || cat === "Ready-Made Items" ? "System category cannot be deleted" : "Delete category"}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="text-sm font-bold text-stone-900">Commission Handle & Strap Variations</h4>
                          <p className="text-xs text-stone-500 mt-0.5">Manage the handle options and surcharges presented to customers in the Commission Customizer.</p>
                        </div>
                      </div>
                        
                      <div className="flex flex-col gap-2">
                        <div className="flex gap-2 items-center">
                          <input 
                            type="text" 
                            value={newHandleName} 
                            onChange={(e) => setNewHandleName(e.target.value)}
                            placeholder="Handle Name (e.g. Braided Rope Strap)"
                            className="flex-1 bg-stone-50 border border-stone-200 rounded-xl px-4 py-2 text-sm font-bold text-stone-700 outline-none focus:border-stone-400"
                          />
                          <div className="relative w-32">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-sm font-bold">$</span>
                            <input 
                              type="number" 
                              value={newHandlePrice} 
                              step="any"
                              onChange={(e) => setNewHandlePrice(e.target.value)}
                              placeholder="0"
                              min="0"
                              className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-7 pr-3 py-2 text-sm font-bold text-stone-700 outline-none focus:border-stone-400"
                            />
                          </div>
                          <button 
                            type="button"
                            onClick={() => {
                              if (newHandleName.trim()) {
                                fetch("/api/variations", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    name: newHandleName.trim(),
                                    surcharge: parseFloat(newHandlePrice) || 0,
                                    isActive: true,
                                    imageUrl: newHandleImage.trim() || null
                                  })
                                })
                                .then(res => res.json())
                                .then(data => {
                                  if(data.success && data.data) {
                                    setCustomerHandleStyles([...customerHandleStyles, data.data]);
                                    setNewHandleName("");
                                    setNewHandlePrice("");
                                    setNewHandleImage("");
                                  }
                                })
                                .catch(err => console.error("Error adding variation:", err));
                              }
                            }}
                            className="bg-stone-900 text-white rounded-xl px-4 py-2 text-sm font-bold hover:bg-stone-800 transition-colors shrink-0 cursor-pointer"
                          >
                            Add Strap
                          </button>
                        </div>
                        <input 
                          type="text" 
                          value={newHandleImage} 
                          onChange={(e) => setNewHandleImage(e.target.value)}
                          placeholder="Image URL (Optional - direct link to photo)"
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-2 text-sm font-bold text-stone-700 outline-none focus:border-stone-400"
                        />
                      </div>

                      <div className="space-y-2 mt-4">
                        {customerHandleStyles.map((style) => (
                          <div key={style.id} className="flex items-center justify-between p-3 bg-stone-50 border border-stone-200 rounded-xl">
                            <div className="flex-1 flex items-center gap-4">
                              <div className="flex-1">
                                <span className="text-sm font-bold text-stone-800">{style.name}</span>
                                <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded-md bg-stone-200 text-stone-700">
                                  {style.surcharge > 0 ? `+${style.surcharge}` : "Included"}
                                </span>
                              </div>
                              <label className="flex items-center gap-2 cursor-pointer mr-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                                  {style.isActive ? 'Active' : 'Hidden'}
                                </span>
                                <div className="relative inline-block w-10 h-6">
                                  <input 
                                    type="checkbox" 
                                    className="peer sr-only" 
                                    checked={style.isActive} 
                                    onChange={(e) => {
                                      const newActive = e.target.checked;
                                      setCustomerHandleStyles(prev => prev.map(s => s.id === style.id ? { ...s, isActive: newActive } : s));
                                      fetch(`/api/variations/${style.id}`, {
                                        method: "PUT",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ isActive: newActive })
                                      }).catch(err => console.error("Update failed", err));
                                    }} 
                                  />
                                  <div className="w-10 h-6 bg-stone-200 rounded-full peer-checked:bg-amber-500 transition-colors"></div>
                                  <div className="absolute top-1 left-1 bg-white w-4 h-4 rounded-full transition-transform peer-checked:translate-x-4"></div>
                                </div>
                              </label>
                            </div>
                            <button 
                              type="button"
                              onClick={() => {
                                setCustomerHandleStyles(customerHandleStyles.filter(s => s.id !== style.id));
                                fetch(`/api/variations/${style.id}`, { method: "DELETE" })
                                  .catch(err => console.error("Delete failed", err));
                              }}
                              className="text-stone-400 hover:text-rose-500 transition-colors p-1 cursor-pointer"
                              title="Delete handle style"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ))}
                        {customerHandleStyles.length === 0 && (
                          <p className="text-xs text-stone-500 italic">No custom handle styles configured. Start adding variations above.</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* 6. SYSTEM BACKUP TAB */}
                {activeTab === "system" && (
                  <div className="space-y-6 animate-fadeIn">
                    <h3 className="text-lg font-black text-stone-900">System Configuration</h3>
                    
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 bg-stone-50 border border-stone-200 rounded-xl">
                        <div>
                          <div className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                            Global App Version
                          </div>
                          <div className="text-xs text-stone-500 mt-1">
                            This version is visible in your dashboard. It syncs with your Firebase config.
                          </div>
                        </div>
                        <input
                          type="text"
                          value={appVersion}
                          onChange={(e) => setAppVersion(e.target.value)}
                          className="w-24 px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs font-bold text-center shrink-0"
                          placeholder="e.g. v1.0.5"
                        />
                      </div>
                    </div>

                    <h3 className="text-lg font-black text-stone-900">System Backup & Recovery</h3>
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 bg-stone-50 border border-stone-200 rounded-xl">
                        <div>
                          <div className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                            <Download size={16} className="text-amber-600" />
                            Export Studio Data Backup
                          </div>
                          <div className="text-xs text-stone-500 mt-1">
                            Downloads a full JSON archive of all settings, shipping rules, inventory, raw materials, and email templates.
                          </div>
                        </div>
                        <button 
                          onClick={handleExportBackup}
                          className="flex items-center gap-1.5 px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors shrink-0"
                        >
                          <Download size={14} /> Export Backup
                        </button>
                      </div>

                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 bg-stone-50 border border-stone-200 rounded-xl">
                        <div>
                          <div className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                            <Upload size={16} className="text-stone-600" />
                            Restore Studio Backup
                          </div>
                          <div className="text-xs text-stone-500 mt-1">
                            Load a previously saved Hook & Chain JSON backup to restore your configuration.
                          </div>
                        </div>
                        <div>
                          <input 
                            type="file" 
                            accept=".json" 
                            ref={fileInputRef} 
                            onChange={handleImportBackup} 
                            className="hidden" 
                          />
                          <button 
                            type="button" 
                            onClick={() => fileInputRef.current?.click()}
                            className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 rounded-lg text-xs font-bold cursor-pointer transition-colors shrink-0"
                          >
                            <Upload size={14} /> Choose File
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 bg-stone-50 border-t border-stone-200 flex items-center justify-between shrink-0">
            <div>
              {toast && (
                <span className="text-emerald-800 font-bold text-xs bg-emerald-100 border border-emerald-300 px-3 py-1.5 rounded-lg animate-fadeIn flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> {toast}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={onClose}
                className="px-4 py-2 text-stone-600 hover:text-stone-900 font-bold text-xs cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-stone-950 px-6 py-2.5 rounded-xl font-black text-sm transition-all shadow-md cursor-pointer disabled:opacity-50"
              >
                {isSaving && <RefreshCw size={16} className="animate-spin" />}
                Save Settings
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

// Global mounting helper
declare global {
  interface Window {
    StudioSettingsHub: typeof StudioSettingsHub;
    renderStudioSettingsHub: (containerOrId?: string | HTMLElement, props?: any) => void;
  }
}

window.renderStudioSettingsHub = function (containerOrId?: string | HTMLElement, props: any = {}) {
  let el: HTMLElement | null = null;
  if (typeof containerOrId === "string") {
    el = document.getElementById(containerOrId);
  } else if (containerOrId instanceof HTMLElement) {
    el = containerOrId;
  }

  if (!el) {
    el = document.getElementById("hc-studio-settings-root");
    if (!el) {
      el = document.createElement("div");
      el.id = "hc-studio-settings-root";
      document.body.appendChild(el);
    }
  }

  const target = el as HTMLElement & { _reactRoot?: ReactDOM.Root };
  if (!target._reactRoot) {
    target._reactRoot = ReactDOM.createRoot(target);
  }

  target._reactRoot.render(
    React.createElement(StudioSettingsHub, {
      ...props,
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

window.StudioSettingsHub = StudioSettingsHub;

import * as React from 'react';
import { useState, useEffect, useRef, useMemo } from "react";
import * as ReactDOM from "react-dom/client";
import { 
  Settings, ShoppingBag, CreditCard, HardDrive, X, RefreshCw, Package, Plus, Trash2, 
  Bell, Truck, CheckCircle2, Download, Upload, Star, ChevronDown, ChevronUp,
  FileText, Send, Info, ShieldCheck, Mail, ArrowRight, Sliders, ArrowUp, ArrowDown,
  Layers, Check, Eye, GripVertical, Share2, Users, AlertTriangle, Camera, RotateCcw, Sparkles,
  Heart, Quote, User
} from "lucide-react";
import { subscribeToWaitlists, WaitlistRecord } from "./lib/firebase";
import { CLOUDINARY_CLOUD_NAME, getCloudinaryImageUrl, validateDirectImageUrl } from "./utils/cloudinary";
import { FALLBACK_BAG_IMAGE, DEFAULT_SAM_CLUTCH_IMAGE } from "./constants/images";
import {
  PriceBuilderConfig,
  PriceBuilderBagStyle,
  PriceBuilderAddOn,
  DEFAULT_PRICE_BUILDER_CONFIG,
  normalizePriceBuilderConfig,
} from "./lib/priceBuilder";
import { getAdminAuthHeaders } from "./components/OrderPaymentActions";

export const StudioSettingsHub: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState("general");
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [optionImageError, setOptionImageError] = useState<string | null>(null);
  const [handleImageError, setHandleImageError] = useState<string | null>(null);
  
  const [appVersion, setAppVersion] = useState<string>((window as any).HC_APP_VERSION || "v1.0.5");

  // General Defaults
  const [storeName, setStoreName] = useState("Hook & Chain");
  const [depositPercent, setDepositPercent] = useState(50);
  const [laborRate, setLaborRate] = useState(45);
  const [maxCommissionSlots, setMaxCommissionSlots] = useState(10);
  const [acceptingCommissions, setAcceptingCommissions] = useState(true);

  // Default Base Bag Selection ("Chelsea Regular", "Chelsea Mini", "Chelsea Double", "Sam Clutch", "Custom Bag")
  const [defaultBaseBag, setDefaultBaseBag] = useState<string>("Chelsea Regular");

  // Custom-Item Price Builder Settings (Saved in Firestore settings/priceBuilder)
  const [priceBuilderConfig, setPriceBuilderConfig] = useState<PriceBuilderConfig>(
    DEFAULT_PRICE_BUILDER_CONFIG
  );
  const [newBuilderStyleName, setNewBuilderStyleName] = useState<string>("");
  const [newBuilderStylePrice, setNewBuilderStylePrice] = useState<string>("");
  const [newBuilderStyleHours, setNewBuilderStyleHours] = useState<string>("4");
  const [newBuilderAddOnName, setNewBuilderAddOnName] = useState<string>("");
  const [newBuilderAddOnPrice, setNewBuilderAddOnPrice] = useState<string>("");
  const [newBuilderAddOnHours, setNewBuilderAddOnHours] = useState<string>("0.5");
  const [newBuilderAddOnType, setNewBuilderAddOnType] = useState<"flat" | "percent">("flat");
  const [isSavingPriceBuilder, setIsSavingPriceBuilder] = useState<boolean>(false);

  useEffect(() => {
    fetch("/api/config/price-builder")
      .then((r) => r.json())
      .then((res) => {
        if (res?.data) {
          const normalized = normalizePriceBuilderConfig(res.data);
          setPriceBuilderConfig(normalized);
          if (normalized.hourlyRate !== null && normalized.hourlyRate !== undefined && normalized.hourlyRate > 0) {
            setLaborRate(normalized.hourlyRate);
            localStorage.setItem("hc_labor_rate", String(normalized.hourlyRate));
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleSavePriceBuilderConfig = async (cfgToSave?: PriceBuilderConfig) => {
    const basePayload = cfgToSave || priceBuilderConfig;
    const payload = {
      ...basePayload,
      hourlyRate:
        basePayload.hourlyRate !== null && basePayload.hourlyRate !== undefined
          ? basePayload.hourlyRate
          : Number(laborRate) || null,
    };
    setIsSavingPriceBuilder(true);
    try {
      const res = await fetch("/api/config/price-builder", {
        method: "POST",
        headers: getAdminAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data?.data) {
        setPriceBuilderConfig(data.data);
        if (data.data.hourlyRate !== null && data.data.hourlyRate !== undefined) {
          setLaborRate(Number(data.data.hourlyRate));
          localStorage.setItem("hc_labor_rate", String(data.data.hourlyRate));
        }
        setToast("✓ Custom-Item Pricing & Add-Ons saved to Firestore!");
      } else {
        setToast("Error saving pricing settings: " + (data?.error || "Unknown error"));
      }
    } catch (err: any) {
      setToast("Error saving pricing settings: " + (err.message || "Network error"));
    } finally {
      setIsSavingPriceBuilder(false);
      setTimeout(() => setToast(null), 3000);
    }
  };

  // Storefront First Photo & Hero Lookbook State
  const [heroImageUrl, setHeroImageUrl] = useState<string>(() => {
    try {
      const cached = localStorage.getItem("hc_hero_showcase");
      if (cached) {
        const p = JSON.parse(cached);
        if (p?.imageUrl) return p.imageUrl;
      }
    } catch (_) {}
    return "https://res.cloudinary.com/k8ue88kp/image/upload/v1789077932/Clutch_handle_beige.jpg";
  });
  const [heroTitle, setHeroTitle] = useState<string>(() => {
    try {
      const cached = localStorage.getItem("hc_hero_showcase");
      if (cached) {
        const p = JSON.parse(cached);
        if (p?.title) return String(p.title).replace(/^The\s+/i, "");
      }
    } catch (_) {}
    return "Sam Clutch in Natural Linen";
  });
  const [heroBadge, setHeroBadge] = useState<string>(() => {
    try {
      const cached = localStorage.getItem("hc_hero_showcase");
      if (cached) {
        const p = JSON.parse(cached);
        if (p?.badge) return p.badge;
      }
    } catch (_) {}
    return "Heirloom #01";
  });
  const [heroFallbackImage, setHeroFallbackImage] = useState<string>(FALLBACK_BAG_IMAGE);
  const [heroImageError, setHeroImageError] = useState<string | null>(null);
  const [heroTestSuccess, setHeroTestSuccess] = useState<boolean>(false);
  const [isSavingHero, setIsSavingHero] = useState<boolean>(false);

  // Material Categories
  const [materialCategories, setMaterialCategories] = useState<string[]>(["Yarn","Hardware","Chains & Straps","Lining & Fabric","Ready-Made Items","Accessories","Packaging","Other"]);
  const [newCategory, setNewCategory] = useState("");
  const [customerHandleStyles, setCustomerHandleStyles] = useState<{id:string, name:string, surcharge:number, isActive:boolean, imageUrl?:string}[]>([]);
  const [newHandleName, setNewHandleName] = useState("");
  const [newHandlePrice, setNewHandlePrice] = useState("");
  const [newHandleImage, setNewHandleImage] = useState("");

  // Shipping & Fulfillment Parameters
  const [standardShippingFee, setStandardShippingFee] = useState<number>(0.00);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState<number>(0.00);
  const [preferredCarrier, setPreferredCarrier] = useState<string>("Auto-Detect");
  const [studioWebsiteUrl, setStudioWebsiteUrl] = useState<string>("https://hookandchain.co");
  const [autoSendShippedEmail, setAutoSendShippedEmail] = useState<boolean>(true);
  const [autoSendReviewEmail, setAutoSendReviewEmail] = useState<boolean>(true);
  const [autoRestockMinutes, setAutoRestockMinutes] = useState<number>(10);
  const [reservationHoldDays, setReservationHoldDays] = useState<number>(5);

  // POS & Checkout
  const [taxRate, setTaxRate] = useState(0.00);

  // Social Media & Atelier Handles
  const [socialInstagram, setSocialInstagram] = useState<string>("https://www.instagram.com/hook_an_chain");
  const [socialTiktok, setSocialTiktok] = useState<string>("https://www.tiktok.com/@hookandchain2");
  const [socialEtsy, setSocialEtsy] = useState<string>("https://www.etsy.com/shop/HookandChainStudio");
  const [socialPinterest, setSocialPinterest] = useState<string>("");
  const [socialFacebook, setSocialFacebook] = useState<string>("");
  const [socialHandle, setSocialHandle] = useState<string>("@hook_an_chain");

  // Commission Customizer Steps & Dynamic Ordering Stages
  interface CommissionOptionItem {
    id: string;
    name: string;
    surcharge: number;
    imageUrl?: string | null;
    badge?: string;
    description?: string;
    isActive: boolean;
  }

  interface CommissionStepItem {
    id: string;
    title: string;
    description: string;
    targetBag?: string;
    targetBags?: string[];
    order: number;
    selectionType: "single" | "multi";
    isRequired: boolean;
    options: CommissionOptionItem[];
  }

  const [commissionSteps, setCommissionSteps] = useState<CommissionStepItem[]>([]);
  const [activeRecipeFilter, setActiveRecipeFilter] = useState<string>("all");
  const [newStepTitle, setNewStepTitle] = useState("");
  const [newStepDesc, setNewStepDesc] = useState("");
  const [newStepTargetBags, setNewStepTargetBags] = useState<string[]>(["all"]);
  const [newStepType, setNewStepType] = useState<"single" | "multi">("single");
  const [newStepRequired, setNewStepRequired] = useState(true);

  // New option state keyed for active step
  const [activeStepForOption, setActiveStepForOption] = useState<string | null>(null);
  const [newOptionName, setNewOptionName] = useState("");
  const [newOptionSurcharge, setNewOptionSurcharge] = useState("");
  const [newOptionImage, setNewOptionImage] = useState("");
  const [newOptionBadge, setNewOptionBadge] = useState("");
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [editStepTitle, setEditStepTitle] = useState("");
  const [editStepDesc, setEditStepDesc] = useState("");
  const [editStepTargetBags, setEditStepTargetBags] = useState<string[]>(["all"]);

  // Variation Waitlists list and counts
  const [waitlistEntries, setWaitlistEntries] = useState<WaitlistRecord[]>([]);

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
      description: "Sent for Dallas studio pickup orders when item is ready.",
      subject: "📍 Hook & Chain - Ready for Dallas Studio Pickup (#{order_number})",
      body: `Hi {customer_name},\n\nYour handcrafted item is boxed up and ready for Dallas studio pickup!\n\nPickup Address & Hours:\n• Studio: Hook & Chain Handcrafted Studio\n• Reference: Order #{order_number}\n\nPlease reply to this email to coordinate your preferred pickup window.\n\nWarmly,\nHook & Chain Studio`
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
      description: "Care and washing instructions for artisan T-shirt yarn (polyester blend).",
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

  // Our Story & Reviews State
  const [makerPhotoUrl, setMakerPhotoUrl] = useState<string>(() => {
    try {
      return localStorage.getItem("hc_maker_photo_url") || "https://res.cloudinary.com/k8ue88kp/image/upload/v1789077932/Clutch_handle_beige.jpg";
    } catch {
      return "https://res.cloudinary.com/k8ue88kp/image/upload/v1789077932/Clutch_handle_beige.jpg";
    }
  });

  const [testimonials, setTestimonials] = useState<Array<{ id: string; name: string; quote: string; photoUrl?: string }>>(() => {
    try {
      const cached = localStorage.getItem("hc_testimonials");
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  // Fetch live story config from catalog on mount
  useEffect(() => {
    fetch(`/api/public/catalog?_t=${Date.now()}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          if (data.data.makerPhotoUrl) {
            setMakerPhotoUrl(data.data.makerPhotoUrl);
            try { localStorage.setItem("hc_maker_photo_url", data.data.makerPhotoUrl); } catch (_) {}
          }
          if (Array.isArray(data.data.testimonials)) {
            setTestimonials(data.data.testimonials);
            try { localStorage.setItem("hc_testimonials", JSON.stringify(data.data.testimonials)); } catch (_) {}
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleSaveStory = async () => {
    setIsSaving(true);
    try {
      try {
        localStorage.setItem("hc_maker_photo_url", makerPhotoUrl);
        localStorage.setItem("hc_testimonials", JSON.stringify(testimonials));
      } catch (_) {}

      const adminToken = sessionStorage.getItem('hc_admin_token') || '';
      const authHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(adminToken ? { 'Authorization': `Bearer ${adminToken}`, 'x-admin-token': adminToken } : {})
      };

      const res = await fetch("/api/config/story", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          makerPhotoUrl: makerPhotoUrl.trim(),
          testimonials: testimonials
        })
      });

      if (res.ok) {
        setToast("Our Story photo & reviews saved to server!");
      } else {
        setToast("Saved in studio local cache.");
      }
    } catch (err) {
      setToast("Saved to local studio settings.");
    } finally {
      setIsSaving(false);
      setTimeout(() => setToast(null), 3000);
    }
  };

  const [studioRecipes, setStudioRecipes] = useState<any[]>(() => {
    try {
      const cached = localStorage.getItem("hc_recipes");
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  // Fetch live recipes and listen for updates
  useEffect(() => {
    const fetchRecipes = async () => {
      try {
        const res = await fetch(`/api/recipes?_t=${Date.now()}`);
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setStudioRecipes(data.data);
          localStorage.setItem("hc_recipes", JSON.stringify(data.data));
        }
      } catch (err) {
        console.warn("Could not fetch studio recipes in settings:", err);
      }
    };
    fetchRecipes();

    const handleRecipesUpdated = (e: any) => {
      if (e.detail && Array.isArray(e.detail)) {
        setStudioRecipes(e.detail);
      } else {
        fetchRecipes();
      }
    };
    window.addEventListener("hc_recipes_updated", handleRecipesUpdated);
    return () => window.removeEventListener("hc_recipes_updated", handleRecipesUpdated);
  }, []);

  // Available Base Bag Models - Dynamically enriched from the Recipe Master List
  const baseBagModels = useMemo(() => {
    const defaultModels = [
      { id: "Chelsea Regular", name: "Chelsea (Regular)", price: "$80", desc: "Flagship everyday tote - original silhouette" },
      { id: "Chelsea Mini", name: "Chelsea Mini", price: "$60", desc: "Petite compact shoulder bag for essentials" },
      { id: "Chelsea Double", name: "Chelsea Double", price: "$180", desc: "Oversized dual-yarn market tote for heavy duty" },
      { id: "Sam Clutch", name: "Sam Clutch", price: "$80", desc: "Handheld evening clutch with top or inlay handle" },
      { id: "Ella B", name: "Ella B", price: "$80", desc: "Artisan Studio bespoke shoulder silhouette" },
      { id: "Custom Bag", name: "Custom Silhouette", price: "$85+", desc: "Bespoke one-off pattern customized per client request" }
    ];

    if (!Array.isArray(studioRecipes) || studioRecipes.length === 0) {
      return defaultModels;
    }

    // Filter out pure strap/handle accessory recipes and test stubs
    const bagRecipes = studioRecipes.filter((r: any) => {
      if (!r || !r.name || r.isHidden) return false;
      const n = String(r.name).toLowerCase().trim();
      if (n.includes("- test") || n.includes("old") || n.includes("test item")) return false;
      if (r.retailPrice !== undefined && Number(r.retailPrice) <= 5) return false;
      // Don't include standalone straps/handles as base bag silhouettes
      if (n === "top handle" || n === "braided handle" || n.includes("strap only")) return false;
      return true;
    });

    const merged = [...defaultModels];
    for (const r of bagRecipes) {
      const rName = String(r.name).trim();
      const rLower = rName.toLowerCase();
      // Check if already represented in defaultModels
      const alreadyExists = merged.some(m => 
        m.id.toLowerCase() === r.id.toLowerCase() ||
        m.name.toLowerCase() === rLower ||
        (rLower.includes("clutch") && m.id === "Sam Clutch") ||
        ((rLower === "the chelsea" || rLower === "chelsea") && m.id === "Chelsea Regular") ||
        (rLower.includes("chelsea mini") && m.id === "Chelsea Mini") ||
        (rLower.includes("chelsea double") && m.id === "Chelsea Double")
      );

      if (!alreadyExists) {
        merged.push({
          id: r.id,
          name: rName,
          price: r.retailPrice ? `$${Number(r.retailPrice).toFixed(0)}` : "$80+",
          desc: r.collection ? `${r.collection} Master Silhouette` : "Atelier Master Recipe silhouette"
        });
      }
    }

    return merged;
  }, [studioRecipes]);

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

      // Shipping & Fulfillment rules (Always from admin shipping setting, never localStorage)
      fetch("/api/config/shipping")
        .then(res => res.json())
        .then(resData => {
          if (resData.success && typeof resData.data?.standardShippingFee === "number") {
            setStandardShippingFee(resData.data.standardShippingFee);
          }
          setFreeShippingThreshold(0);
        })
        .catch(() => {});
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

      const storedHoldDays = localStorage.getItem("hc_reservation_hold_days");
      if (storedHoldDays !== null && !isNaN(Number(storedHoldDays))) {
        setReservationHoldDays(Number(storedHoldDays));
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

    // Fetch live general settings (including Default Deposit % and Labor Rate $/hr) from server
    fetch("/api/config/general")
      .then(r => r.json())
      .then(d => {
        if (d.success && d.data) {
          if (typeof d.data.depositPercent === "number" && d.data.depositPercent > 0 && d.data.depositPercent <= 100) {
            setDepositPercent(d.data.depositPercent);
            localStorage.setItem("hc_commission_deposit_percent", String(d.data.depositPercent));
          }
          if (typeof d.data.laborRate === "number" && d.data.laborRate > 0) {
            setLaborRate(d.data.laborRate);
            localStorage.setItem("hc_labor_rate", String(d.data.laborRate));
            setPriceBuilderConfig(prev => ({
              ...prev,
              hourlyRate: prev.hourlyRate ?? d.data.laborRate
            }));
          }
          if (d.data.storeName) setStoreName(d.data.storeName);
        }
      })
      .catch(console.warn);

    // Fetch live social media profiles from server
    fetch("/api/config/socials")
      .then(r => r.json())
      .then(d => {
        if (d.success && d.data) {
          if (d.data.instagram !== undefined) setSocialInstagram(d.data.instagram);
          if (d.data.tiktok !== undefined) setSocialTiktok(d.data.tiktok);
          if (d.data.etsy !== undefined) setSocialEtsy(d.data.etsy || "https://www.etsy.com/shop/HookandChainStudio");
          if (d.data.pinterest !== undefined) setSocialPinterest(d.data.pinterest);
          if (d.data.facebook !== undefined) setSocialFacebook(d.data.facebook);
          if (d.data.handle !== undefined) setSocialHandle(d.data.handle);
        }
      })
      .catch(err => {
        console.warn("Failed to load socials from server:", err);
        try {
          const cached = localStorage.getItem("hc_studio_socials");
          if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed.instagram) setSocialInstagram(parsed.instagram);
            if (parsed.tiktok) setSocialTiktok(parsed.tiktok);
            if (parsed.etsy) setSocialEtsy(parsed.etsy);
            if (parsed.pinterest) setSocialPinterest(parsed.pinterest);
            if (parsed.facebook) setSocialFacebook(parsed.facebook);
            if (parsed.handle) setSocialHandle(parsed.handle);
          }
        } catch (_) {}
      });

    // Fetch live storefront hero photo showcase from server
    fetch("/api/config/hero")
      .then(r => r.json())
      .then(d => {
        if (d.success && d.data) {
          if (d.data.imageUrl) setHeroImageUrl(d.data.imageUrl);
          if (d.data.title) setHeroTitle(d.data.title);
          if (d.data.badge) setHeroBadge(d.data.badge);
          if (d.data.fallbackImage) setHeroFallbackImage(d.data.fallbackImage);
        }
      })
      .catch(err => {
        console.warn("Failed to load hero photo config from server:", err);
        try {
          const cached = localStorage.getItem("hc_hero_showcase");
          if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed.imageUrl) setHeroImageUrl(parsed.imageUrl);
            if (parsed.title) setHeroTitle(parsed.title);
            if (parsed.badge) setHeroBadge(parsed.badge);
            if (parsed.fallbackImage) setHeroFallbackImage(parsed.fallbackImage);
          }
        } catch (_) {}
      });

    // Fetch dynamic commission ordering steps
    fetch("/api/commission-steps")
      .then(r => r.json())
      .then(res => {
        if (res.success && Array.isArray(res.data)) {
          setCommissionSteps(res.data);
          localStorage.setItem("hc_commission_steps", JSON.stringify(res.data));
        }
      })
      .catch(err => {
        console.warn("Failed to load commission steps from server", err);
        try {
          const cached = localStorage.getItem("hc_commission_steps");
          if (cached) setCommissionSteps(JSON.parse(cached));
        } catch (_) {}
      });

    // Subscribe to Firestore waitlists & fallback fetch
    const unsubWaitlists = subscribeToWaitlists((records) => {
      if (Array.isArray(records)) {
        setWaitlistEntries(records);
      }
    });

    fetch("/api/waitlists")
      .then(r => r.json())
      .then(res => {
        if (res.success && Array.isArray(res.data)) {
          setWaitlistEntries(prev => prev.length > 0 ? prev : res.data);
        }
      })
      .catch(err => console.warn("Failed to load waitlists from server:", err));

    fetch("/api/db/backups", { headers: getAdminAuthHeaders() })
      .then(r => r.json())
      .then(res => {
        if (res.success) {
          if (Array.isArray(res.backups)) setRecentBackups(res.backups);
          if (res.lastBackupAt) setLastBackupAt(res.lastBackupAt);
        }
      })
      .catch(() => {});

    return () => {
      if (typeof unsubWaitlists === 'function') unsubWaitlists();
    };
  }, []);

  const [recentBackups, setRecentBackups] = useState<Array<{
    filename: string;
    createdAt: string;
    sizeBytes: number;
    trigger?: string;
    storageLocation?: string;
  }>>([]);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [isRunningBackup, setIsRunningBackup] = useState(false);

  const refreshRecentBackups = async () => {
    try {
      const res = await fetch("/api/db/backups", { headers: getAdminAuthHeaders() });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.backups)) setRecentBackups(data.backups);
        if (data.lastBackupAt) setLastBackupAt(data.lastBackupAt);
      }
    } catch (_) {}
  };

  const handleRunServerBackup = async () => {
    setIsRunningBackup(true);
    try {
      const res = await fetch("/api/db/backups/create", {
        method: "POST",
        headers: getAdminAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ trigger: "manual" })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await refreshRecentBackups();
        setToast(`Full Firestore backup saved (${data.filename})`);
        setTimeout(() => setToast(null), 3000);
      } else {
        setToast(data.error || "Could not create server backup");
        setTimeout(() => setToast(null), 3000);
      }
    } catch (err: any) {
      setToast("Could not create server backup");
      setTimeout(() => setToast(null), 3000);
    } finally {
      setIsRunningBackup(false);
    }
  };

  const handleDownloadServerBackup = async (filename: string) => {
    try {
      const res = await fetch(`/api/db/backups/${encodeURIComponent(filename)}/download`, {
        headers: getAdminAuthHeaders()
      });
      if (!res.ok) throw new Error("Failed to download backup");
      const text = await res.text();
      const blob = new Blob([text], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setToast(`Downloaded ${filename}`);
      setTimeout(() => setToast(null), 2500);
    } catch (_) {
      setToast("Failed to download backup file");
      setTimeout(() => setToast(null), 2500);
    }
  };

  const toggleTargetBagSelection = (bagId: string, current: string[], setter: (val: string[]) => void) => {
    if (bagId === "all") {
      setter(["all"]);
      return;
    }
    let updated = current.filter(b => b !== "all");
    if (updated.includes(bagId)) {
      updated = updated.filter(b => b !== bagId);
      if (updated.length === 0) updated = ["all"];
    } else {
      updated.push(bagId);
    }
    setter(updated);
  };

  const handleCreateStep = async () => {
    if (!newStepTitle.trim()) {
      setToast("Please enter a step title.");
      setTimeout(() => setToast(null), 2500);
      return;
    }
    try {
      const orderIndex = commissionSteps.length;
      const targetBagsToSave = (newStepTargetBags.length === 0 || newStepTargetBags.includes("all")) 
        ? (activeRecipeFilter !== "all" ? [activeRecipeFilter] : ["all"]) 
        : newStepTargetBags;

      const res = await fetch("/api/commission-steps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newStepTitle.trim(),
          description: newStepDesc.trim(),
          targetBags: targetBagsToSave,
          targetBag: targetBagsToSave[0] || "all",
          selectionType: newStepType,
          isRequired: newStepRequired,
          order: orderIndex,
          options: []
        })
      });
      const data = await res.json();
      if (data.success && data.data) {
        const updated = [...commissionSteps, data.data];
        setCommissionSteps(updated);
        localStorage.setItem("hc_commission_steps", JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent("hc_commission_steps_updated", { detail: updated }));
        setNewStepTitle("");
        setNewStepDesc("");
        setNewStepTargetBags(["all"]);
        setNewStepType("single");
        setNewStepRequired(true);
        setToast(`Created commission step "${data.data.title}"!`);
        setTimeout(() => setToast(null), 2500);
      }
    } catch (e: any) {
      console.error("Failed to create commission step:", e);
      setToast("Error: " + (e.message || "Failed to create step"));
      setTimeout(() => setToast(null), 3000);
    }
  };

  const handleMoveStep = async (index: number, direction: "up" | "down") => {
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= commissionSteps.length) return;

    const reordered = [...commissionSteps];
    const temp = reordered[index];
    reordered[index] = reordered[targetIdx];
    reordered[targetIdx] = temp;

    const updated = reordered.map((s, idx) => ({ ...s, order: idx }));
    setCommissionSteps(updated);
    localStorage.setItem("hc_commission_steps", JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("hc_commission_steps_updated", { detail: updated }));

    try {
      await fetch("/api/commission-steps/reorder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stepOrders: updated.map(s => ({ id: s.id, order: s.order }))
        })
      });
      setToast("Step order updated.");
      setTimeout(() => setToast(null), 1500);
    } catch (e) {
      console.error("Failed to reorder steps:", e);
    }
  };

  const handleDeleteStep = async (stepId: string) => {
    if (!confirm("Are you sure you want to delete this custom commission step?")) return;
    try {
      await fetch(`/api/commission-steps/${stepId}`, { method: "DELETE" });
      const updated = commissionSteps.filter(s => s.id !== stepId).map((s, idx) => ({ ...s, order: idx }));
      setCommissionSteps(updated);
      localStorage.setItem("hc_commission_steps", JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent("hc_commission_steps_updated", { detail: updated }));
      setToast("Commission step deleted.");
      setTimeout(() => setToast(null), 2000);
    } catch (e) {
      console.error("Failed to delete step:", e);
    }
  };

  const handleUpdateStepMeta = async (stepId: string) => {
    const target = commissionSteps.find(s => s.id === stepId);
    if (!target || !editStepTitle.trim()) return;

    const bagsToSave = (editStepTargetBags.length === 0 || editStepTargetBags.includes("all"))
      ? ["all"]
      : editStepTargetBags;

    const updatedSteps = commissionSteps.map(s => s.id === stepId ? {
      ...s,
      title: editStepTitle.trim(),
      description: editStepDesc.trim(),
      targetBags: bagsToSave,
      targetBag: bagsToSave[0] || "all"
    } : s);
    setCommissionSteps(updatedSteps);
    localStorage.setItem("hc_commission_steps", JSON.stringify(updatedSteps));
    window.dispatchEvent(new CustomEvent("hc_commission_steps_updated", { detail: updatedSteps }));

    try {
      await fetch(`/api/commission-steps/${stepId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editStepTitle.trim(),
          description: editStepDesc.trim(),
          targetBags: bagsToSave,
          targetBag: bagsToSave[0] || "all"
        })
      });
      setEditingStepId(null);
      setToast("Step details saved.");
      setTimeout(() => setToast(null), 2000);
    } catch (e) {
      console.error("Failed to update step:", e);
    }
  };

  const handleAddOptionToStep = async (stepId: string) => {
    if (!newOptionName.trim()) {
      setToast("Please enter an option name.");
      setTimeout(() => setToast(null), 2000);
      return;
    }
    const targetStep = commissionSteps.find(s => s.id === stepId);
    if (!targetStep) return;

    const imgCheck = validateDirectImageUrl(newOptionImage);
    if (!imgCheck.isValid) {
      setOptionImageError(imgCheck.errorMessage || "Invalid image format.");
      setToast(imgCheck.errorMessage || "Base64 data prohibited.");
      setTimeout(() => setToast(null), 4000);
      return;
    }
    setOptionImageError(null);
    const resolvedImg = imgCheck.sanitizedUrl || null;

    const newOpt: CommissionOptionItem = {
      id: `opt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: newOptionName.trim(),
      surcharge: parseFloat(newOptionSurcharge) || 0,
      imageUrl: resolvedImg,
      badge: newOptionBadge.trim() || undefined,
      isActive: true
    };

    const updatedOptions = [...(targetStep.options || []), newOpt];
    const updatedSteps = commissionSteps.map(s => s.id === stepId ? { ...s, options: updatedOptions } : s);
    setCommissionSteps(updatedSteps);
    localStorage.setItem("hc_commission_steps", JSON.stringify(updatedSteps));
    window.dispatchEvent(new CustomEvent("hc_commission_steps_updated", { detail: updatedSteps }));

    try {
      await fetch(`/api/commission-steps/${stepId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ options: updatedOptions })
      });
      setNewOptionName("");
      setNewOptionSurcharge("");
      setNewOptionImage("");
      setNewOptionBadge("");
      setActiveStepForOption(null);
      setToast(`Option "${newOpt.name}" added!`);
      setTimeout(() => setToast(null), 2500);
    } catch (e) {
      console.error("Failed to add option:", e);
    }
  };

  const handleDeleteOptionFromStep = async (stepId: string, optionId: string) => {
    const targetStep = commissionSteps.find(s => s.id === stepId);
    if (!targetStep) return;

    const updatedOptions = (targetStep.options || []).filter(o => o.id !== optionId);
    const updatedSteps = commissionSteps.map(s => s.id === stepId ? { ...s, options: updatedOptions } : s);
    setCommissionSteps(updatedSteps);
    localStorage.setItem("hc_commission_steps", JSON.stringify(updatedSteps));
    window.dispatchEvent(new CustomEvent("hc_commission_steps_updated", { detail: updatedSteps }));

    try {
      await fetch(`/api/commission-steps/${stepId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ options: updatedOptions })
      });
    } catch (e) {
      console.error("Failed to delete option:", e);
    }
  };

  const handleToggleOptionActive = async (stepId: string, optionId: string) => {
    const targetStep = commissionSteps.find(s => s.id === stepId);
    if (!targetStep) return;

    const updatedOptions = (targetStep.options || []).map(o => o.id === optionId ? { ...o, isActive: !o.isActive } : o);
    const updatedSteps = commissionSteps.map(s => s.id === stepId ? { ...s, options: updatedOptions } : s);
    setCommissionSteps(updatedSteps);
    localStorage.setItem("hc_commission_steps", JSON.stringify(updatedSteps));
    window.dispatchEvent(new CustomEvent("hc_commission_steps_updated", { detail: updatedSteps }));

    try {
      await fetch(`/api/commission-steps/${stepId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ options: updatedOptions })
      });
    } catch (e) {
      console.error("Failed to toggle option:", e);
    }
  };

  const handleSelectDefaultBaseBag = (modelName: string) => {
    setDefaultBaseBag(modelName);
    localStorage.setItem("hc_default_base_bag", modelName);
    window.dispatchEvent(new CustomEvent("hc_default_base_bag_changed", { detail: modelName }));
    setToast(`Default base bag set to "${modelName}" (Shown first)`);
    setTimeout(() => setToast(null), 3000);
  };

  // Curated Presets & Catalog Photos for the Storefront First Photo
  const studioHeroPresets = useMemo(() => {
    const list = [
      {
        id: "sam-clutch-linen",
        name: "Sam Clutch — Natural Linen (Top Handle)",
        category: "Foundational Heirloom",
        badge: "Heirloom #01",
        title: "Sam Clutch in Natural Linen",
        imageUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789077932/Clutch_handle_beige.jpg",
        fallback: FALLBACK_BAG_IMAGE
      },
      {
        id: "sam-clutch-sand",
        name: "Sam Clutch — Soft Sand (Envelope Pouch)",
        category: "Signature Evening Envelope",
        badge: "Foundational Heirloom",
        title: "Sam Clutch in Soft Sand",
        imageUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789265220/IMG_2287_1.jpg",
        fallback: FALLBACK_BAG_IMAGE
      },
      {
        id: "chelsea-beige",
        name: "Chelsea — Natural Linen Structured Tote",
        category: "Flagship Structured Tote",
        badge: "Patron Favorite",
        title: "Chelsea in Natural Linen",
        imageUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789295593/Chelsea_Beige.jpg",
        fallback: FALLBACK_BAG_IMAGE
      },
      {
        id: "chelsea-leopard",
        name: "Chelsea — Leopard Jacquard Edition",
        category: "Patron Favorite Edition",
        badge: "Studio Showcase",
        title: "Chelsea in Leopard Edition",
        imageUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789295753/IMG_2274_1.jpg",
        fallback: FALLBACK_BAG_IMAGE
      },
      {
        id: "sam-clutch-minimal",
        name: "Sam Clutch — Pure Ribbing (No Handle)",
        category: "Handheld Evening Envelope",
        badge: "Artisan Heirloom",
        title: "Sam Clutch in Raw Texture",
        imageUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789077944/Clutch_nohandle_beige.jpg",
        fallback: FALLBACK_BAG_IMAGE
      }
    ];

    if (Array.isArray(studioRecipes)) {
      studioRecipes.forEach((r: any) => {
        if (!r || !r.name || r.isHidden || r.status === "draft" || r.isDraft) return;
        const photo = (r.imageUrl && !r.imageUrl.includes("logo.svg")) ? r.imageUrl : (r.coverImageOverride || "");
        if (photo && !list.some(item => item.imageUrl === photo)) {
          list.push({
            id: `recipe-${r.id}`,
            name: `${r.name} (Atelier Recipe)`,
            category: r.modelType || "Atelier Silhouette",
            badge: r.collection || "Catalog Feature",
            title: `${r.name} Handcrafted Silhouette`,
            imageUrl: photo,
            fallback: FALLBACK_BAG_IMAGE
          });
        }
      });
    }

    return list;
  }, [studioRecipes]);

  const handleSelectHeroPreset = (preset: {
    id: string;
    name: string;
    category: string;
    badge: string;
    title: string;
    imageUrl: string;
    fallback?: string;
  }) => {
    setHeroImageUrl(preset.imageUrl);
    setHeroTitle(preset.title);
    setHeroBadge(preset.badge);
    setHeroFallbackImage(preset.fallback || FALLBACK_BAG_IMAGE);
    setHeroImageError(null);
    setHeroTestSuccess(true);
    setToast(`Selected "${preset.name}". Click "Save First Photo Now" below to publish!`);
    setTimeout(() => setToast(null), 3000);
  };

  const handleApplyHeroImmediately = (preset: {
    id: string;
    name: string;
    category: string;
    badge: string;
    title: string;
    imageUrl: string;
    fallback?: string;
  }) => {
    setHeroImageUrl(preset.imageUrl);
    setHeroTitle(preset.title);
    setHeroBadge(preset.badge);
    setHeroFallbackImage(preset.fallback || FALLBACK_BAG_IMAGE);
    setHeroImageError(null);
    setHeroTestSuccess(true);
    
    const heroData = {
      imageUrl: preset.imageUrl,
      title: preset.title,
      badge: preset.badge,
      fallbackImage: preset.fallback || FALLBACK_BAG_IMAGE
    };
    localStorage.setItem("hc_hero_showcase", JSON.stringify(heroData));
    window.dispatchEvent(new CustomEvent("hc_hero_updated", { detail: heroData }));

    fetch("/api/config/hero", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(heroData)
    }).catch(console.warn);

    setToast(`✓ Storefront first photo set to "${preset.name}"!`);
    setTimeout(() => setToast(null), 3500);
  };

  const handleSaveHeroDirect = async () => {
    const valResult = validateDirectImageUrl(heroImageUrl.trim(), false);
    if (!valResult.isValid) {
      setHeroImageError(valResult.errorMessage || "Please provide a valid image URL.");
      return;
    }
    setHeroImageError(null);
    setIsSavingHero(true);

    const heroData = {
      imageUrl: heroImageUrl.trim(),
      title: heroTitle.trim() || "Bespoke Silhouette",
      badge: heroBadge.trim() || "Signature Heirloom",
      fallbackImage: heroFallbackImage.trim() || FALLBACK_BAG_IMAGE
    };

    localStorage.setItem("hc_hero_showcase", JSON.stringify(heroData));
    window.dispatchEvent(new CustomEvent("hc_hero_updated", { detail: heroData }));

    try {
      const res = await fetch("/api/config/hero", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(heroData)
      });
      const data = await res.json();
      if (data.success) {
        setToast("✓ Storefront first photo published and saved successfully!");
      } else {
        setToast("Saved locally (server sync noticed)");
      }
    } catch (err) {
      setToast("Saved locally across browser tabs!");
    } finally {
      setIsSavingHero(false);
      setTimeout(() => setToast(null), 3500);
    }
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

      const token = sessionStorage.getItem("hc_admin_token");
      fetch("/api/config/general", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          storeName,
          depositPercent: Number(depositPercent) || 50,
          laborRate: Number(laborRate) || 20,
          maxCommissionSlots: Number(maxCommissionSlots) || 5,
          acceptingCommissions,
          defaultBaseBag
        })
      }).catch(err => console.warn("Notice: Failed to sync general settings to server:", err));
      window.dispatchEvent(new CustomEvent("hc_deposit_percent_updated", { detail: Number(depositPercent) || 50 }));

      // Social Media Profiles
      const socialData = {
        instagram: socialInstagram.trim(),
        tiktok: socialTiktok.trim(),
        etsy: socialEtsy.trim() || "https://www.etsy.com/shop/HookandChainStudio",
        pinterest: socialPinterest.trim(),
        facebook: socialFacebook.trim(),
        handle: socialHandle.trim()
      };
      localStorage.setItem("hc_studio_socials", JSON.stringify(socialData));
      window.dispatchEvent(new CustomEvent("hc_socials_updated", { detail: socialData }));

      fetch("/api/config/socials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(socialData)
      }).catch(err => console.warn("Notice: Failed to sync socials to server:", err));

      // Storefront First Photo / Hero Showcase
      const heroData = {
        imageUrl: heroImageUrl.trim(),
        title: heroTitle.trim() || "Bespoke Silhouette",
        badge: heroBadge.trim() || "Signature Heirloom",
        fallbackImage: heroFallbackImage.trim() || FALLBACK_BAG_IMAGE
      };
      localStorage.setItem("hc_hero_showcase", JSON.stringify(heroData));
      window.dispatchEvent(new CustomEvent("hc_hero_updated", { detail: heroData }));

      fetch("/api/config/hero", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(heroData)
      }).catch(err => console.warn("Notice: Failed to sync hero photo config to server:", err));

      // Shipping & Fulfillment rules (shipping fee saved directly to server / Firestore)
      localStorage.setItem("hc_preferred_carrier", preferredCarrier);
      localStorage.setItem("hc_studio_website_url", studioWebsiteUrl);
      localStorage.setItem("hc_auto_send_shipped_email", autoSendShippedEmail.toString());
      localStorage.setItem("hc_auto_send_review_email", autoSendReviewEmail.toString());
      localStorage.setItem("hc_auto_restock_minutes", autoRestockMinutes.toString());
      localStorage.setItem("hc_reservation_hold_days", reservationHoldDays.toString());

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
        if ((window as any).__appContext.setFreeShippingThreshold) (window as any).__appContext.setFreeShippingThreshold(0);
      }

      window.dispatchEvent(new CustomEvent("hc_default_base_bag_changed", { detail: defaultBaseBag }));
      window.dispatchEvent(new CustomEvent("hc_settings_updated", { detail: { standardShippingFee, freeShippingThreshold: 0, preferredCarrier, defaultBaseBag } }));

      // Save App Version to Backend
      fetch("/api/config/version", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: appVersion })
      }).catch(console.warn);

      // Sync shipping parameters and story to server with admin auth headers
      const adminToken = sessionStorage.getItem('hc_admin_token') || '';
      const authHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(adminToken ? { 'Authorization': `Bearer ${adminToken}`, 'x-admin-token': adminToken } : {})
      };

      fetch("/api/config/shipping", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          standardShippingFee: Number(standardShippingFee),
          freeShippingThreshold: 0
        })
      }).catch(console.warn);

      fetch("/api/config/story", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          makerPhotoUrl: makerPhotoUrl.trim(),
          testimonials: testimonials
        })
      }).catch(console.warn);

      fetch("/api/config/price-builder", {
        method: "POST",
        headers: getAdminAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(priceBuilderConfig)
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
        autoRestockMinutes,
        reservationHoldDays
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

    // Also trigger server-side full Firestore snapshot so it appears in recent backups
    fetch("/api/db/backups/create", {
      method: "POST",
      headers: getAdminAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ trigger: "manual" })
    })
      .then(() => refreshRecentBackups())
      .catch(() => {});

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
          setFreeShippingThreshold(0);
          if (data.shipping.preferredCarrier) setPreferredCarrier(data.shipping.preferredCarrier);
          if (data.shipping.studioWebsiteUrl) setStudioWebsiteUrl(data.shipping.studioWebsiteUrl);
          if (data.shipping.autoSendShippedEmail !== undefined) setAutoSendShippedEmail(Boolean(data.shipping.autoSendShippedEmail));
          if (data.shipping.autoSendReviewEmail !== undefined) setAutoSendReviewEmail(Boolean(data.shipping.autoSendReviewEmail));
          if (data.shipping.autoRestockMinutes !== undefined) setAutoRestockMinutes(Number(data.shipping.autoRestockMinutes));
          if (data.shipping.reservationHoldDays !== undefined) setReservationHoldDays(Number(data.shipping.reservationHoldDays));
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
    { id: "price_builder", label: "Pricing & Add-Ons", icon: <Layers size={16} /> },
    { id: "hero", label: "Storefront First Photo", icon: <Eye size={16} /> },
    { id: "story", label: "Our Story & Reviews", icon: <Heart size={16} /> },
    { id: "commission_steps", label: "Commission Steps", icon: <Sliders size={16} /> },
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
                
                {/* 0. PRICING & ADD-ONS TAB (Saved in Firestore settings/priceBuilder) */}
                {activeTab === "price_builder" && (
                  <div className="space-y-6 animate-fadeIn" data-testid="settings-pricing-section">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-black text-stone-900">
                          Pricing Settings (Bag Styles, Add-Ons & Studio Fees)
                        </h3>
                        <p className="text-xs text-stone-500">
                          Saved directly to Firestore (<code className="font-mono">settings/priceBuilder</code>). Powers the Custom-Item Price Builder & Quotes.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isSavingPriceBuilder}
                        onClick={() => handleSavePriceBuilderConfig()}
                        data-testid="save-pricing-settings-btn"
                        className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-400 text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                      >
                        <Check size={14} />
                        <span>{isSavingPriceBuilder ? "Saving..." : "Save Pricing Settings"}</span>
                      </button>
                    </div>

                    {/* Labor Rate ($/hr) & Include Labor Default */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                        <div>
                          <h4 className="text-sm font-black text-stone-900 uppercase tracking-wider">
                            Labor &amp; Hourly Rate Settings
                          </h4>
                          <p className="text-xs text-stone-500">
                            Used in the Price Builder &amp; Quotes: Labor cost = Estimated hours &times; Hourly rate ($/hr).
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                            Hourly rate ($/hr)
                          </label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 font-mono font-bold">$</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={
                                priceBuilderConfig.hourlyRate !== null &&
                                priceBuilderConfig.hourlyRate !== undefined
                                  ? priceBuilderConfig.hourlyRate
                                  : ""
                              }
                              onChange={(e) => {
                                const raw = e.target.value;
                                const parsed = raw.trim() === "" ? null : Number(raw);
                                setPriceBuilderConfig({
                                  ...priceBuilderConfig,
                                  hourlyRate:
                                    parsed !== null && Number.isFinite(parsed) ? parsed : null,
                                });
                              }}
                              placeholder="Fill in $/hr (e.g. 20)"
                              data-testid="settings-hourly-rate-input"
                              className="w-full pl-7 pr-12 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-mono font-bold text-stone-900"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-stone-400">/hr</span>
                          </div>
                        </div>
                        <div className="pt-1 sm:pt-4">
                          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={priceBuilderConfig.includeLaborInPrice !== false}
                              onChange={(e) =>
                                setPriceBuilderConfig({
                                  ...priceBuilderConfig,
                                  includeLaborInPrice: e.target.checked,
                                })
                              }
                              data-testid="settings-include-labor-toggle"
                              className="w-4 h-4 accent-[#008080] rounded cursor-pointer"
                            />
                            <div>
                              <span className="block text-xs font-bold text-stone-900">
                                Include labor in price by default
                              </span>
                              <span className="block text-[11px] text-stone-500">
                                Can also be toggled per quote or order in the Price Builder.
                              </span>
                            </div>
                          </label>
                        </div>
                      </div>
                    </div>

                    {/* 1. Base Price & Estimated Hours for Each Bag Style */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                        <div>
                          <h4 className="text-sm font-black text-stone-900 uppercase tracking-wider">
                            1. Bag Style Base Prices &amp; Estimated Hours
                          </h4>
                          <p className="text-xs text-stone-500">
                            Sam Clutch ($80), Ella B ($80), Chelsea, Chelsea Double, and catalog styles with default crafting hours.
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        {priceBuilderConfig.bagStyles.map((style, idx) => (
                          <div
                            key={style.id}
                            className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 p-2.5 rounded-lg bg-stone-50 border border-stone-200"
                          >
                            <input
                              type="text"
                              value={style.name}
                              onChange={(e) => {
                                const updated = [...priceBuilderConfig.bagStyles];
                                updated[idx] = { ...style, name: e.target.value };
                                setPriceBuilderConfig({ ...priceBuilderConfig, bagStyles: updated });
                              }}
                              className="flex-1 px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-sm font-semibold text-stone-900"
                              placeholder="Style Name"
                            />
                            <div className="flex items-center gap-1" title="Base Price ($)">
                              <span className="text-xs font-mono text-stone-500">$</span>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={style.basePrice !== null && style.basePrice !== undefined ? style.basePrice : ""}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  const parsed = raw.trim() === "" ? null : Number(raw);
                                  const updated = [...priceBuilderConfig.bagStyles];
                                  updated[idx] = {
                                    ...style,
                                    basePrice: parsed !== null && Number.isFinite(parsed) ? parsed : null,
                                  };
                                  setPriceBuilderConfig({ ...priceBuilderConfig, bagStyles: updated });
                                }}
                                placeholder="Blank"
                                className="w-24 px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-sm font-mono font-bold text-stone-900"
                              />
                            </div>
                            <div className="flex items-center gap-1" title="Estimated Hours">
                              <input
                                type="number"
                                step="0.25"
                                min="0"
                                value={
                                  style.estimatedHours !== null && style.estimatedHours !== undefined
                                    ? style.estimatedHours
                                    : ""
                                }
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  const parsed = raw.trim() === "" ? null : Number(raw);
                                  const updated = [...priceBuilderConfig.bagStyles];
                                  updated[idx] = {
                                    ...style,
                                    estimatedHours:
                                      parsed !== null && Number.isFinite(parsed) ? parsed : null,
                                  };
                                  setPriceBuilderConfig({ ...priceBuilderConfig, bagStyles: updated });
                                }}
                                placeholder="Hours"
                                data-testid={`style-hours-${style.id}`}
                                className="w-20 px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-sm font-mono text-stone-900"
                              />
                              <span className="text-[11px] font-mono text-stone-500">hrs</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = priceBuilderConfig.bagStyles.filter((_, i) => i !== idx);
                                setPriceBuilderConfig({ ...priceBuilderConfig, bagStyles: updated });
                              }}
                              className="p-2 text-stone-400 hover:text-red-600 rounded-lg"
                              title="Remove style"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        ))}
                      </div>

                      {/* Add New Bag Style */}
                      <div className="pt-2 border-t border-stone-100 flex flex-wrap sm:flex-nowrap items-center gap-2">
                        <input
                          type="text"
                          value={newBuilderStyleName}
                          onChange={(e) => setNewBuilderStyleName(e.target.value)}
                          placeholder="New bag style name (e.g., Mini Tote)"
                          data-testid="new-bag-style-name"
                          className="flex-1 px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                        />
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={newBuilderStylePrice}
                          onChange={(e) => setNewBuilderStylePrice(e.target.value)}
                          placeholder="Base price ($)"
                          data-testid="new-bag-style-price"
                          className="w-28 px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono"
                        />
                        <input
                          type="number"
                          step="0.25"
                          min="0"
                          value={newBuilderStyleHours}
                          onChange={(e) => setNewBuilderStyleHours(e.target.value)}
                          placeholder="Est. hours"
                          data-testid="new-bag-style-hours"
                          className="w-24 px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newBuilderStyleName.trim()) return;
                            const parsedPrice =
                              newBuilderStylePrice.trim() === ""
                                ? null
                                : Number(newBuilderStylePrice);
                            const parsedHours =
                              newBuilderStyleHours.trim() === ""
                                ? null
                                : Number(newBuilderStyleHours);
                            const newStyle: PriceBuilderBagStyle = {
                              id: `style_${newBuilderStyleName
                                .toLowerCase()
                                .replace(/[^a-z0-9]+/g, "_")}_${Date.now()}`,
                              name: newBuilderStyleName.trim(),
                              basePrice:
                                parsedPrice !== null && Number.isFinite(parsedPrice)
                                  ? parsedPrice
                                  : null,
                              estimatedHours:
                                parsedHours !== null && Number.isFinite(parsedHours)
                                  ? parsedHours
                                  : null,
                            };
                            setPriceBuilderConfig({
                              ...priceBuilderConfig,
                              bagStyles: [...priceBuilderConfig.bagStyles, newStyle],
                            });
                            setNewBuilderStyleName("");
                            setNewBuilderStylePrice("");
                            setNewBuilderStyleHours("4");
                          }}
                          data-testid="add-bag-style-btn"
                          className="px-3.5 py-2 rounded-lg bg-stone-900 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus size={14} />
                          <span>Add Style</span>
                        </button>
                      </div>
                    </div>

                    {/* 2. Editable Add-Ons List & Estimated Hours */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="border-b border-stone-100 pb-3">
                        <h4 className="text-sm font-black text-stone-900 uppercase tracking-wider">
                          2. Custom Add-Ons List &amp; Estimated Hours
                        </h4>
                        <p className="text-xs text-stone-500">
                          Each add-on has a name, price (leave blank if not set), flat $ or % of base, and default estimated hours.
                        </p>
                      </div>

                      <div className="space-y-2.5">
                        {priceBuilderConfig.addOns.map((addon, idx) => (
                          <div
                            key={addon.id}
                            className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 p-2.5 rounded-lg bg-stone-50 border border-stone-200"
                          >
                            <input
                              type="text"
                              value={addon.name}
                              onChange={(e) => {
                                const updated = [...priceBuilderConfig.addOns];
                                updated[idx] = { ...addon, name: e.target.value };
                                setPriceBuilderConfig({ ...priceBuilderConfig, addOns: updated });
                              }}
                              className="flex-1 px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-sm font-medium text-stone-900"
                              placeholder="Add-on name"
                            />
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={addon.price !== null && addon.price !== undefined ? addon.price : ""}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const parsed = raw.trim() === "" ? null : Number(raw);
                                const updated = [...priceBuilderConfig.addOns];
                                updated[idx] = {
                                  ...addon,
                                  price: parsed !== null && Number.isFinite(parsed) ? parsed : null,
                                };
                                setPriceBuilderConfig({ ...priceBuilderConfig, addOns: updated });
                              }}
                              placeholder="Blank"
                              className="w-24 px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-sm font-mono font-bold text-stone-900"
                            />
                            <select
                              value={addon.type}
                              onChange={(e) => {
                                const updated = [...priceBuilderConfig.addOns];
                                updated[idx] = {
                                  ...addon,
                                  type: e.target.value === "percent" ? "percent" : "flat",
                                };
                                setPriceBuilderConfig({ ...priceBuilderConfig, addOns: updated });
                              }}
                              className="px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-semibold text-stone-700"
                            >
                              <option value="flat">Flat ($)</option>
                              <option value="percent">% of Base</option>
                            </select>
                            <div className="flex items-center gap-1" title="Estimated Hours for Add-On">
                              <input
                                type="number"
                                step="0.25"
                                min="0"
                                value={
                                  addon.estimatedHours !== null && addon.estimatedHours !== undefined
                                    ? addon.estimatedHours
                                    : ""
                                }
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  const parsed = raw.trim() === "" ? null : Number(raw);
                                  const updated = [...priceBuilderConfig.addOns];
                                  updated[idx] = {
                                    ...addon,
                                    estimatedHours:
                                      parsed !== null && Number.isFinite(parsed) ? parsed : null,
                                  };
                                  setPriceBuilderConfig({ ...priceBuilderConfig, addOns: updated });
                                }}
                                placeholder="Hours"
                                data-testid={`addon-hours-${addon.id}`}
                                className="w-18 px-2 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-mono text-stone-900"
                              />
                              <span className="text-[11px] font-mono text-stone-500">hrs</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = priceBuilderConfig.addOns.filter((_, i) => i !== idx);
                                setPriceBuilderConfig({ ...priceBuilderConfig, addOns: updated });
                              }}
                              className="p-2 text-stone-400 hover:text-red-600 rounded-lg"
                              title="Remove add-on"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        ))}
                      </div>

                      {/* Add New Add-On */}
                      <div className="pt-2 border-t border-stone-100 flex flex-wrap sm:flex-nowrap items-center gap-2">
                        <input
                          type="text"
                          value={newBuilderAddOnName}
                          onChange={(e) => setNewBuilderAddOnName(e.target.value)}
                          placeholder="New add-on name (e.g., tassel charm)"
                          data-testid="new-addon-name"
                          className="flex-1 px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                        />
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={newBuilderAddOnPrice}
                          onChange={(e) => setNewBuilderAddOnPrice(e.target.value)}
                          placeholder="Price (or blank)"
                          data-testid="new-addon-price"
                          className="w-28 px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono"
                        />
                        <select
                          value={newBuilderAddOnType}
                          onChange={(e) =>
                            setNewBuilderAddOnType(
                              e.target.value === "percent" ? "percent" : "flat"
                            )
                          }
                          className="px-2.5 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-semibold"
                        >
                          <option value="flat">Flat ($)</option>
                          <option value="percent">% of Base</option>
                        </select>
                        <input
                          type="number"
                          step="0.25"
                          min="0"
                          value={newBuilderAddOnHours}
                          onChange={(e) => setNewBuilderAddOnHours(e.target.value)}
                          placeholder="Est. hrs"
                          data-testid="new-addon-hours"
                          className="w-20 px-2.5 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newBuilderAddOnName.trim()) return;
                            const parsed =
                              newBuilderAddOnPrice.trim() === ""
                                ? null
                                : Number(newBuilderAddOnPrice);
                            const parsedHours =
                              newBuilderAddOnHours.trim() === ""
                                ? null
                                : Number(newBuilderAddOnHours);
                            const newAddOn: PriceBuilderAddOn = {
                              id: `addon_${newBuilderAddOnName
                                .toLowerCase()
                                .replace(/[^a-z0-9]+/g, "_")}_${Date.now()}`,
                              name: newBuilderAddOnName.trim(),
                              price:
                                parsed !== null && Number.isFinite(parsed) ? parsed : null,
                              type: newBuilderAddOnType,
                              estimatedHours:
                                parsedHours !== null && Number.isFinite(parsedHours)
                                  ? parsedHours
                                  : null,
                            };
                            setPriceBuilderConfig({
                              ...priceBuilderConfig,
                              addOns: [...priceBuilderConfig.addOns, newAddOn],
                            });
                            setNewBuilderAddOnName("");
                            setNewBuilderAddOnPrice("");
                            setNewBuilderAddOnHours("0.5");
                          }}
                          data-testid="add-addon-btn"
                          className="px-3.5 py-2 rounded-lg bg-stone-900 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus size={14} />
                          <span>Add Add-On</span>
                        </button>
                      </div>
                    </div>

                    {/* 3. Optional Rush Fee & Custom-Design Fee */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="border-b border-stone-100 pb-3">
                        <h4 className="text-sm font-black text-stone-900 uppercase tracking-wider">
                          3. Optional Studio Service Fees
                        </h4>
                        <p className="text-xs text-stone-500">
                          Optional Rush Fee and Custom-Design Fee available to toggle in the Price Builder. Leave blank if not set.
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                            Rush Fee ($)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={
                              priceBuilderConfig.rushFee !== null &&
                              priceBuilderConfig.rushFee !== undefined
                                ? priceBuilderConfig.rushFee
                                : ""
                            }
                            onChange={(e) => {
                              const raw = e.target.value;
                              const parsed = raw.trim() === "" ? null : Number(raw);
                              setPriceBuilderConfig({
                                ...priceBuilderConfig,
                                rushFee:
                                  parsed !== null && Number.isFinite(parsed) ? parsed : null,
                              });
                            }}
                            placeholder="Blank (not set)"
                            data-testid="settings-rush-fee-input"
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                            Custom-Design Fee ($)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={
                              priceBuilderConfig.customDesignFee !== null &&
                              priceBuilderConfig.customDesignFee !== undefined
                                ? priceBuilderConfig.customDesignFee
                                : ""
                            }
                            onChange={(e) => {
                              const raw = e.target.value;
                              const parsed = raw.trim() === "" ? null : Number(raw);
                              setPriceBuilderConfig({
                                ...priceBuilderConfig,
                                customDesignFee:
                                  parsed !== null && Number.isFinite(parsed) ? parsed : null,
                              });
                            }}
                            placeholder="Blank (not set)"
                            data-testid="settings-custom-design-fee-input"
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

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

                    {/* Social Media & Atelier Links Card */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-[#008080]/10 text-[#008080] flex items-center justify-center">
                            <Share2 size={15} />
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-stone-900">Social Media &amp; Public Atelier Profiles</h4>
                            <p className="text-[10px] text-stone-500">Configure your official social media channels, links, and public display handle.</p>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-[#008080] bg-[#008080]/10 px-2.5 py-0.5 rounded-full font-bold">
                          Live In Footer
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div>
                          <label className="block font-bold text-stone-700 uppercase mb-1">
                            Instagram URL or Handle *
                          </label>
                          <div className="relative">
                            <input 
                              type="text" 
                              value={socialInstagram} 
                              onChange={(e) => setSocialInstagram(e.target.value)} 
                              placeholder="e.g. https://www.instagram.com/hook_an_chain or @hook_an_chain" 
                              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-mono text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#008080]" 
                            />
                          </div>
                          <p className="text-[10px] text-stone-500 mt-1">
                            Directs the "Instagram" link across your homepage and studio footer.
                          </p>
                        </div>

                        <div>
                          <label className="block font-bold text-stone-700 uppercase mb-1">
                            Display Handle
                          </label>
                          <input 
                            type="text" 
                            value={socialHandle} 
                            onChange={(e) => setSocialHandle(e.target.value)} 
                            placeholder="e.g. @hook_an_chain" 
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-mono text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#008080]" 
                          />
                          <p className="text-[10px] text-stone-500 mt-1">
                            Brand identifier shown on receipts and printed tag cards.
                          </p>
                        </div>

                        <div>
                          <label className="block font-bold text-stone-700 uppercase mb-1">
                            TikTok URL (Optional)
                          </label>
                          <input 
                            type="text" 
                            value={socialTiktok} 
                            onChange={(e) => setSocialTiktok(e.target.value)} 
                            placeholder="e.g. https://www.tiktok.com/@hookandchain2" 
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-mono text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#008080]" 
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-stone-700 uppercase mb-1">
                            Etsy URL (Optional)
                          </label>
                          <input 
                            type="text" 
                            value={socialEtsy} 
                            onChange={(e) => setSocialEtsy(e.target.value)} 
                            placeholder="e.g. https://www.etsy.com/shop/HookandChainStudio" 
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-mono text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#008080]" 
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-stone-700 uppercase mb-1">
                            Pinterest URL (Optional)
                          </label>
                          <input 
                            type="text" 
                            value={socialPinterest} 
                            onChange={(e) => setSocialPinterest(e.target.value)} 
                            placeholder="e.g. https://pinterest.com/yourhandle" 
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-mono text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#008080]" 
                          />
                        </div>
                      </div>

                      {socialInstagram && (
                        <div className="pt-2 flex items-center justify-between text-[11px] text-stone-600 bg-[#FAF8F5] p-2.5 rounded-lg border border-stone-200">
                          <span className="truncate">
                            Current active Instagram link: <strong className="text-stone-900">{socialInstagram.startsWith("http") ? socialInstagram : `https://instagram.com/${socialInstagram.replace(/^@/, "")}`}</strong>
                          </span>
                          <a
                            href={socialInstagram.startsWith("http") ? socialInstagram : `https://instagram.com/${socialInstagram.replace(/^@/, "")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#008080] hover:underline font-bold shrink-0 ml-2"
                          >
                            Test Link &rarr;
                          </a>
                        </div>
                      )}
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

                    {/* Storefront First Photo Shortcut Card */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                            <Eye size={16} className="text-[#008080]" />
                            Storefront First Photo (Homepage Lookbook Hero)
                          </h4>
                          <p className="text-xs text-stone-500 mt-0.5">
                            The primary heirloom photo customers see first upon visiting the studio.
                          </p>
                        </div>
                        <span className="text-[11px] font-black uppercase px-2.5 py-1 rounded-full bg-[#008080]/10 text-[#008080] border border-[#008080]/20">
                          {heroBadge || 'Heirloom #01'}
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-3 rounded-xl bg-stone-50 border border-stone-200">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-16 h-12 rounded-lg overflow-hidden border border-stone-200 shrink-0 bg-stone-100 relative shadow-2xs">
                            <img
                              src={heroImageUrl}
                              alt="Current Storefront First Photo"
                              className="w-full h-full object-cover"
                              onError={(e) => { (e.currentTarget as HTMLImageElement).src = heroFallbackImage; }}
                            />
                          </div>
                          <div className="min-w-0">
                            <h5 className="text-xs font-bold text-stone-900 truncate">
                              {heroTitle || 'Sam Clutch in Natural Linen'}
                            </h5>
                            <p className="text-[10px] text-stone-500 truncate mt-0.5 font-mono">
                              {heroImageUrl}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveTab("hero")}
                          className="px-3.5 py-2 rounded-lg bg-stone-900 hover:bg-[#008080] text-white text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer flex items-center gap-1.5 self-stretch sm:self-auto justify-center"
                        >
                          <Camera size={14} />
                          <span>Choose / Change Photo &rarr;</span>
                        </button>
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

                {/* 1.2 STOREFRONT FIRST PHOTO TAB */}
                {activeTab === "hero" && (
                  <div className="space-y-6 animate-fadeIn">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-stone-200">
                      <div>
                        <h3 className="text-lg font-black text-stone-900 flex items-center gap-2">
                          <Eye size={20} className="text-[#008080]" />
                          <span>Storefront First Photo &amp; Homepage Lookbook</span>
                        </h3>
                        <p className="text-xs text-stone-500 mt-0.5">
                          Choose what patrons see first upon landing on Hook &amp; Chain. Select any signature heirloom below, pick from your live catalog, or paste a new photo URL at will.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const defaultPreset = studioHeroPresets[0];
                          if (defaultPreset) handleSelectHeroPreset(defaultPreset);
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-stone-600 hover:text-stone-900 border border-stone-200 hover:border-stone-300 rounded-lg bg-white shrink-0 self-start sm:self-auto flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        <RotateCcw size={13} />
                        <span>Reset to Studio Default</span>
                      </button>
                    </div>

                    {/* Live Preview & Active Configuration Card */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      
                      {/* Left: Exact Visual Patron Preview */}
                      <div className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-4 shadow-xs space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                            <Sparkles size={14} className="text-[#008080]" />
                            Live Patron View
                          </span>
                          <span className="text-[10px] font-mono text-[#008080] bg-[#008080]/10 px-2 py-0.5 rounded-full font-bold">
                            Hero Showcase Card
                          </span>
                        </div>

                        <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-stone-100 border border-stone-200/80 shadow-inner group">
                          <img
                            src={heroImageUrl}
                            alt={heroTitle}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                            onError={(e) => {
                              const img = e.currentTarget as HTMLImageElement;
                              if (!img.dataset.fallback) {
                                img.dataset.fallback = 'true';
                                img.src = heroFallbackImage;
                              }
                            }}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/75 via-transparent to-transparent pointer-events-none" />
                          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white drop-shadow-md">
                            <span className="font-serif italic text-sm sm:text-base font-light truncate max-w-[65%]">
                              {heroTitle || 'Bespoke Silhouette'}
                            </span>
                            <span className="font-mono text-[10px] tracking-wider uppercase bg-black/50 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/30 font-semibold shrink-0">
                              {heroBadge || 'Heirloom'}
                            </span>
                          </div>
                        </div>

                        <div className="text-[11px] text-stone-500 bg-[#FAF8F5] p-2.5 rounded-lg border border-stone-200 flex items-center justify-between">
                          <span>Previewing: <strong className="text-stone-800">{heroTitle}</strong></span>
                          <span className="text-[#008080] font-bold">4:3 Ratio</span>
                        </div>
                      </div>

                      {/* Right: Custom Photo & Metadata Inputs */}
                      <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-5 shadow-xs space-y-4">
                        <h4 className="text-sm font-bold text-stone-900 border-b border-stone-100 pb-2">
                          Photo Settings &amp; Overlay Caption
                        </h4>

                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                            Direct Image URL *
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              value={heroImageUrl}
                              onChange={(e) => {
                                setHeroImageUrl(e.target.value);
                                setHeroImageError(null);
                                setHeroTestSuccess(false);
                              }}
                              placeholder="e.g. https://res.cloudinary.com/k8ue88kp/image/upload/..."
                              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#008080]"
                            />
                          </div>
                          {heroImageError && (
                            <p className="text-xs text-red-600 mt-1 font-medium">{heroImageError}</p>
                          )}
                          <p className="text-[11px] text-stone-500 mt-1">
                            Paste a Cloudinary or direct image link. <em>Base64 strings are prohibited to safeguard atelier performance.</em>
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                              Headline / Caption
                            </label>
                            <input
                              type="text"
                              value={heroTitle}
                              onChange={(e) => setHeroTitle(e.target.value)}
                              placeholder="e.g. Sam Clutch in Natural Linen"
                              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#008080]"
                            />
                            <p className="text-[10px] text-stone-400 mt-1">Appears in serif italic type over the image.</p>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                              Badge / Collection Tag
                            </label>
                            <input
                              type="text"
                              value={heroBadge}
                              onChange={(e) => setHeroBadge(e.target.value)}
                              placeholder="e.g. Heirloom #01 or Patron Favorite"
                              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#008080]"
                            />
                            <p className="text-[10px] text-stone-400 mt-1">Appears in uppercase mono badge on bottom right.</p>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                            Fallback Local Image Path
                          </label>
                          <input
                            type="text"
                            value={heroFallbackImage}
                            onChange={(e) => setHeroFallbackImage(e.target.value)}
                            placeholder={DEFAULT_SAM_CLUTCH_IMAGE}
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#008080]"
                          />
                        </div>

                        <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
                          <button
                            type="button"
                            onClick={handleSaveHeroDirect}
                            disabled={isSavingHero}
                            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#1C1917] hover:bg-[#008080] text-white font-bold text-xs uppercase tracking-wider transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                          >
                            {isSavingHero ? (
                              <>
                                <RefreshCw size={14} className="animate-spin" />
                                <span>Publishing...</span>
                              </>
                            ) : (
                              <>
                                <Check size={14} />
                                <span>Save &amp; Publish First Photo Now</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                    </div>

                    {/* Quick Selection Presets & Catalog Gallery */}
                    <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-stone-100">
                        <div>
                          <h4 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                            <Star size={16} className="text-amber-500 fill-amber-500" />
                            <span>Choose from Studio Heirlooms &amp; Bag Catalog</span>
                          </h4>
                          <p className="text-xs text-stone-500">
                            Click any bag below to change the storefront first photo at will. Choose &ldquo;1-Click Publish&rdquo; for instant activation!
                          </p>
                        </div>
                        <span className="text-[11px] font-mono text-stone-500">
                          {studioHeroPresets.length} available photos
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 pt-1">
                        {studioHeroPresets.map((preset) => {
                          const isCurrentlySelected = heroImageUrl === preset.imageUrl;
                          return (
                            <div
                              key={preset.id}
                              className={`rounded-xl border transition-all p-3 flex flex-col justify-between gap-2.5 relative group ${
                                isCurrentlySelected
                                  ? "border-[#008080] bg-[#008080]/5 ring-2 ring-[#008080]/20 shadow-xs"
                                  : "border-stone-200 hover:border-stone-400 bg-stone-50/50 hover:bg-white"
                              }`}
                            >
                              <div className="relative aspect-[4/3] rounded-lg overflow-hidden border border-stone-200 bg-stone-100">
                                <img
                                  src={preset.imageUrl}
                                  alt={preset.name}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                  onError={(e) => { (e.currentTarget as HTMLImageElement).src = preset.fallback || DEFAULT_SAM_CLUTCH_IMAGE; }}
                                />
                                {isCurrentlySelected && (
                                  <div className="absolute top-2 right-2 bg-[#008080] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs flex items-center gap-1 font-mono uppercase tracking-wider">
                                    <Check size={11} />
                                    <span>Active</span>
                                  </div>
                                )}
                                <div className="absolute bottom-1.5 left-1.5 right-1.5 bg-black/60 backdrop-blur-xs text-white text-[10px] px-2 py-0.5 rounded font-mono uppercase truncate">
                                  {preset.badge}
                                </div>
                              </div>

                              <div className="min-w-0">
                                <h5 className="font-bold text-xs text-stone-900 truncate">
                                  {preset.name}
                                </h5>
                                <p className="text-[11px] text-stone-500 truncate mt-0.5">
                                  {preset.category}
                                </p>
                              </div>

                              <div className="pt-2 border-t border-stone-100 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSelectHeroPreset(preset)}
                                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${
                                    isCurrentlySelected
                                      ? "bg-[#008080] text-white"
                                      : "bg-white hover:bg-stone-100 text-stone-800 border border-stone-200"
                                  }`}
                                >
                                  {isCurrentlySelected ? "✓ Selected" : "Preview & Edit"}
                                </button>
                                <button
                                  type="button"
                                  title="Immediately set this bag photo live on storefront"
                                  onClick={() => handleApplyHeroImmediately(preset)}
                                  className="py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer bg-stone-900 hover:bg-[#008080] text-white whitespace-nowrap"
                                >
                                  1-Click Publish
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                  </div>
                )}

                {/* 1.3 OUR STORY & REVIEWS TAB */}
                {activeTab === "story" && (
                  <div className="space-y-8 animate-fadeIn">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-stone-200">
                      <div>
                        <h3 className="text-lg font-black text-stone-900 flex items-center gap-2">
                          <Heart size={20} className="text-[#008080]" />
                          <span>Our Story Maker Photo &amp; Reviews</span>
                        </h3>
                        <p className="text-xs text-stone-500 mt-0.5">
                          Set your artisan maker portrait placeholder and manage patron testimonials displayed on the /about story page.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveStory}
                        disabled={isSaving}
                        className="px-4 py-2 bg-[#008080] hover:bg-[#006666] text-white rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                      >
                        <Check size={14} />
                        <span>Save Story &amp; Reviews</span>
                      </button>
                    </div>

                    {/* Section 1: Maker Photo Placeholder */}
                    <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-2xs space-y-4">
                      <div className="flex items-center gap-2">
                        <Camera size={16} className="text-[#008080]" />
                        <h4 className="text-sm font-black text-stone-900 uppercase tracking-wider">
                          Maker Photo Placeholder
                        </h4>
                      </div>
                      <p className="text-xs text-stone-600 leading-relaxed">
                        Displayed in the editorial card alongside the &ldquo;Our Story&rdquo; narrative on /about. Enter any direct image URL (Cloudinary, AWS, etc.).
                      </p>

                      <div className="flex flex-col sm:flex-row gap-4 items-start">
                        <div className="w-28 h-36 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0 relative shadow-inner">
                          <img
                            src={makerPhotoUrl || 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789077932/Clutch_handle_beige.jpg'}
                            alt="Maker Preview"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (!img.dataset.fallback) {
                                img.dataset.fallback = 'true';
                                img.src = DEFAULT_SAM_CLUTCH_IMAGE;
                              }
                            }}
                          />
                        </div>

                        <div className="flex-1 space-y-3 w-full">
                          <div>
                            <label className="block text-xs font-bold text-stone-700 mb-1">
                              Maker Photo Image URL
                            </label>
                            <input
                              type="url"
                              value={makerPhotoUrl}
                              onChange={(e) => setMakerPhotoUrl(e.target.value)}
                              placeholder={`https://res.cloudinary.com/... or ${DEFAULT_SAM_CLUTCH_IMAGE}`}
                              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-[#008080]"
                            />
                          </div>

                          <div className="flex flex-wrap gap-2 pt-1">
                            <span className="text-[11px] font-bold text-stone-500 self-center">Presets:</span>
                            <button
                              type="button"
                              onClick={() => setMakerPhotoUrl('https://res.cloudinary.com/k8ue88kp/image/upload/v1789077932/Clutch_handle_beige.jpg')}
                              className="px-2.5 py-1 text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-800 rounded border border-stone-200 transition-colors font-medium cursor-pointer"
                            >
                              Dallas Studio Table
                            </button>
                            <button
                              type="button"
                              onClick={() => setMakerPhotoUrl('https://res.cloudinary.com/k8ue88kp/image/upload/v1789265220/IMG_2287_1.jpg')}
                              className="px-2.5 py-1 text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-800 rounded border border-stone-200 transition-colors font-medium cursor-pointer"
                            >
                              Sam Clutch Natural
                            </button>
                            <button
                              type="button"
                              onClick={() => setMakerPhotoUrl('https://res.cloudinary.com/k8ue88kp/image/upload/v1789295753/IMG_2274_1.jpg')}
                              className="px-2.5 py-1 text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-800 rounded border border-stone-200 transition-colors font-medium cursor-pointer"
                            >
                              Chelsea Artisan Tote
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Section 2: Patron Reviews & Testimonials Area */}
                    <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-2xs space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Quote size={16} className="text-[#008080]" />
                          <h4 className="text-sm font-black text-stone-900 uppercase tracking-wider">
                            Patron Reviews &amp; Testimonials Area
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const newTestimonial = {
                              id: `t_${Date.now()}`,
                              name: '',
                              quote: '',
                              photoUrl: ''
                            };
                            setTestimonials([...testimonials, newTestimonial]);
                          }}
                          className="px-3 py-1.5 bg-stone-900 hover:bg-stone-800 text-amber-400 rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                        >
                          <Plus size={14} />
                          <span>Add Review / Testimonial</span>
                        </button>
                      </div>

                      <div className="p-3 bg-amber-50/70 border border-amber-200/60 rounded-xl text-xs text-amber-950 flex items-start gap-2">
                        <Info size={15} className="text-amber-700 shrink-0 mt-0.5" />
                        <span>
                          <strong>Visibility rule:</strong> If empty, the reviews section is automatically hidden on the storefront /about page. When testimonials are added, they appear under &ldquo;Words From Our Collectors&rdquo;.
                        </span>
                      </div>

                      {testimonials.length === 0 ? (
                        <div className="py-8 text-center border-2 border-dashed border-stone-200 rounded-xl space-y-2">
                          <p className="text-xs text-stone-500 font-medium">No customer testimonials currently published.</p>
                          <p className="text-[11px] text-stone-400">Click &ldquo;Add Review / Testimonial&rdquo; above to publish your first collector quote.</p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {testimonials.map((t, idx) => (
                            <div
                              key={t.id || idx}
                              className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-3 relative group"
                            >
                              <div className="flex items-center justify-between border-b border-stone-200/80 pb-2">
                                <span className="text-xs font-mono font-bold text-stone-700">
                                  Review #{idx + 1}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTestimonials(testimonials.filter((_, i) => i !== idx));
                                  }}
                                  className="text-stone-400 hover:text-red-600 transition-colors p-1 rounded hover:bg-white cursor-pointer"
                                  title="Remove testimonial"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                                    Patron Name / Initials *
                                  </label>
                                  <input
                                    type="text"
                                    value={t.name}
                                    onChange={(e) => {
                                      const updated = [...testimonials];
                                      updated[idx] = { ...updated[idx], name: e.target.value };
                                      setTestimonials(updated);
                                    }}
                                    placeholder="e.g. Samantha M., Dallas TX"
                                    className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded bg-white focus:outline-none focus:border-[#008080]"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                                    Optional Photo URL (Avatar or Bag)
                                  </label>
                                  <input
                                    type="url"
                                    value={t.photoUrl || ''}
                                    onChange={(e) => {
                                      const updated = [...testimonials];
                                      updated[idx] = { ...updated[idx], photoUrl: e.target.value };
                                      setTestimonials(updated);
                                    }}
                                    placeholder="https://... (Optional)"
                                    className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded bg-white focus:outline-none focus:border-[#008080]"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="block text-[11px] font-bold text-stone-700 mb-1">
                                  Review / Quote Text *
                                </label>
                                <textarea
                                  rows={2}
                                  value={t.quote}
                                  onChange={(e) => {
                                    const updated = [...testimonials];
                                    updated[idx] = { ...updated[idx], quote: e.target.value };
                                    setTestimonials(updated);
                                  }}
                                  placeholder="&quot;The craftsmanship is breathtaking. The tension of the T-shirt yarn holds its silhouette perfectly...&quot;"
                                  className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded bg-white focus:outline-none focus:border-[#008080] resize-y"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 1.5 COMMISSION STEPS TAB */}
                {activeTab === "commission_steps" && (
                  <div className="space-y-6 animate-fadeIn">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-black text-stone-900">Bespoke Commission Ordering Steps</h3>
                        <p className="text-xs text-stone-500 mt-0.5">
                          Customize your ordering workflow on the fly. Add bottom styles, handles, French sequence, or any combination without cluttering your website with photos.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {commissionSteps.length === 0 && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const defaults = [
                                  {
                                    title: "Bottom Style & Silhouette",
                                    description: "Choose the structural base and silhouette for your bespoke piece.",
                                    selectionType: "single",
                                    isRequired: true,
                                    order: 0,
                                    options: [
                                      { id: "opt_base_oval", name: "Oval Flat Bottom", surcharge: 0, badge: "Classic", isActive: true },
                                      { id: "opt_base_box", name: "Reinforced Box Base", surcharge: 15, badge: "Structured", isActive: true },
                                      { id: "opt_base_round", name: "Rounded Bucket Bottom", surcharge: 10, isActive: true }
                                    ]
                                  },
                                  {
                                    title: "Handle & Strap Selection",
                                    description: "Select your preferred carry method and strap craftsmanship.",
                                    selectionType: "single",
                                    isRequired: true,
                                    order: 1,
                                    options: [
                                      { id: "opt_handle_oval", name: "Inlaid Oval Hand-Carry", surcharge: 0, badge: "Signature", isActive: true },
                                      { id: "opt_handle_shoulder", name: "Thick Hand-Crocheted Shoulder Strap", surcharge: 25, isActive: true },
                                      { id: "opt_handle_rope", name: "Braided Rope Cord", surcharge: 15, isActive: true },
                                      { id: "opt_handle_chain", name: "Detachable Artisan Chain", surcharge: 20, isActive: true }
                                    ]
                                  },
                                  {
                                    title: "French Accents & Embellishments",
                                    description: "Combine optional surface accents, sequins, and artisan finishes.",
                                    selectionType: "multi",
                                    isRequired: false,
                                    order: 2,
                                    options: [
                                      { id: "opt_acc_none", name: "Clean Minimalist (No Embellishments)", surcharge: 0, isActive: true },
                                      { id: "opt_acc_sequins", name: "French Sequin Paillettes (Hand-Strung)", surcharge: 20, badge: "Artisan", isActive: true },
                                      { id: "opt_acc_fringe", name: "Bohemian Edge Fringe", surcharge: 15, isActive: true },
                                      { id: "opt_acc_charms", name: "Handcrafted Stitch Charms", surcharge: 10, isActive: true }
                                    ]
                                  }
                                ];

                                for (const def of defaults) {
                                  const res = await fetch("/api/commission-steps", {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify(def)
                                  });
                                  const json = await res.json();
                                  if (json.success && json.data) {
                                    setCommissionSteps(prev => [...prev, json.data]);
                                  }
                                }
                                setToast("Loaded starter steps! You can edit, reorder, or delete anytime.");
                                setTimeout(() => setToast(null), 3000);
                              } catch (err) {
                                console.error("Failed to load starter steps", err);
                              }
                            }}
                            className="px-3 py-1.5 bg-amber-100 text-amber-900 rounded-lg text-xs font-bold hover:bg-amber-200 transition-colors cursor-pointer"
                          >
                            + Load Starter Steps
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Recipe / Bag Silhouette Filter Bar */}
                    <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black uppercase tracking-wider text-stone-900">
                              Artisan Bag Recipe Filter
                            </span>
                            {activeRecipeFilter !== "all" && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                                Filtered: {baseBagModels.find(b => b.id === activeRecipeFilter)?.name || activeRecipeFilter}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-stone-500 mt-0.5">
                            Switch between bag offerings to customize handles, bottoms, and options specific to each silhouette.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveRecipeFilter("all");
                            setNewStepTargetBags(["all"]);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            activeRecipeFilter === "all"
                              ? "bg-stone-900 text-white shadow-xs"
                              : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-100"
                          }`}
                        >
                          All Offerings (Universal)
                        </button>
                        {baseBagModels.map(model => (
                          <button
                            key={model.id}
                            type="button"
                            onClick={() => {
                              setActiveRecipeFilter(model.id);
                              setNewStepTargetBags([model.id]);
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                              activeRecipeFilter === model.id
                                ? "bg-stone-900 text-white shadow-xs"
                                : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-100"
                            }`}
                          >
                            <span>{model.name}</span>
                            <span className="text-[10px] opacity-70">({model.price})</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Step Creator Card */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-stone-900 text-white flex items-center justify-center font-bold text-xs">
                          +
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-stone-900">Add New Ordering Step</h4>
                          <p className="text-xs text-stone-500">Create a stage in the bespoke builder (e.g. Bottom Style, French Sequins, Custom Lining).</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-stone-700 uppercase mb-1">Step Title</label>
                          <input 
                            type="text" 
                            value={newStepTitle}
                            onChange={(e) => setNewStepTitle(e.target.value)}
                            placeholder="e.g. Bottom Style / French Sequins"
                            className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-sm font-bold text-stone-800 outline-none focus:border-stone-400"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-stone-700 uppercase mb-1">Customer Selection Rule</label>
                          <select 
                            value={newStepType}
                            onChange={(e) => setNewStepType(e.target.value as "single" | "multi")}
                            className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-sm font-bold text-stone-800 outline-none focus:border-stone-400 cursor-pointer"
                          >
                            <option value="single">Single Choice (Customer picks one)</option>
                            <option value="multi">Multi-Choice (Customer can combine multiple)</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-stone-700 uppercase mb-1">
                          Target Bag Silhouette(s) <span className="text-[10px] text-stone-500 font-normal normal-case">(Select multiple or Universal to apply across all)</span>
                        </label>
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          <button
                            type="button"
                            onClick={() => toggleTargetBagSelection("all", newStepTargetBags, setNewStepTargetBags)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                              newStepTargetBags.includes("all")
                                ? "bg-stone-900 text-white border-stone-900 shadow-xs"
                                : "bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-400"
                            }`}
                          >
                            ✨ Universal (All Bags)
                          </button>
                          {baseBagModels.map(m => {
                            const isSelected = !newStepTargetBags.includes("all") && newStepTargetBags.includes(m.id);
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => toggleTargetBagSelection(m.id, newStepTargetBags, setNewStepTargetBags)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                                  isSelected
                                    ? "bg-amber-800 text-white border-amber-900 shadow-xs ring-1 ring-amber-900/10"
                                    : "bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-400"
                                }`}
                              >
                                {isSelected ? "✓ " : ""}{m.name} ({m.price})
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-stone-700 uppercase mb-1">Customer Guidance Note (Optional)</label>
                        <input 
                          type="text" 
                          value={newStepDesc}
                          onChange={(e) => setNewStepDesc(e.target.value)}
                          placeholder="e.g. Select your bottom shape, or combine fringe and sequins"
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs text-stone-700 outline-none focus:border-stone-400"
                        />
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-stone-700">
                          <input 
                            type="checkbox" 
                            checked={newStepRequired}
                            onChange={(e) => setNewStepRequired(e.target.checked)}
                            className="rounded border-stone-300 text-stone-900 focus:ring-stone-500 w-4 h-4"
                          />
                          <span>Required Step (Customer must select before proceeding)</span>
                        </label>

                        <button 
                          type="button"
                          onClick={handleCreateStep}
                          className="px-4 py-2 bg-stone-900 text-white rounded-xl text-xs font-bold hover:bg-stone-800 transition-colors cursor-pointer flex items-center gap-1.5"
                        >
                          <Plus size={14} />
                          <span>Create Step</span>
                        </button>
                      </div>
                    </div>

                    {/* Step List */}
                    <div className="space-y-4">
                      {(() => {
                        const filteredSteps = commissionSteps.filter(step => {
                          if (activeRecipeFilter === "all") return true;
                          const bags = Array.isArray(step.targetBags) && step.targetBags.length > 0
                            ? step.targetBags
                            : step.targetBag
                              ? [step.targetBag]
                              : ["all"];

                          if (bags.includes("all")) return true;
                          if (bags.includes(activeRecipeFilter)) return true;
                          const desc = (step.description || "").toLowerCase();
                          if (activeRecipeFilter === "Sam Clutch" && desc.includes("sam clutch")) return true;
                          if (activeRecipeFilter.includes("Chelsea") && desc.includes("chelsea")) return true;
                          return false;
                        });

                        if (filteredSteps.length === 0) {
                          return (
                            <div className="text-center py-10 bg-stone-50 border border-dashed border-stone-300 rounded-xl p-6">
                              <Sliders className="mx-auto text-stone-400 mb-2" size={28} />
                              <div className="font-bold text-stone-800 text-sm">
                                {activeRecipeFilter === "all" ? "No Commission Steps Configured Yet" : `No Steps specifically assigned to "${baseBagModels.find(b => b.id === activeRecipeFilter)?.name || activeRecipeFilter}"`}
                              </div>
                              <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1 mb-4">
                                {activeRecipeFilter === "all" 
                                  ? 'Add your custom steps above or click "Load Starter Steps" to automatically set up Bottom Styles, Handle Options, and French Accents.'
                                  : 'Create a new step above and select this silhouette in Target Bag Silhouette(s), or switch to "All Offerings".'}
                              </p>
                            </div>
                          );
                        }

                        return filteredSteps.map((stepItem, stepIdx) => (
                          <div 
                            key={stepItem.id}
                            className="bg-white border border-stone-200 rounded-xl overflow-hidden shadow-xs"
                          >
                            {/* Step Header */}
                            <div className="p-4 bg-stone-50/80 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="flex items-start sm:items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-stone-900 text-white flex items-center justify-center text-xs font-black shrink-0">
                                  #{stepIdx + 1}
                                </div>
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-black text-stone-900 text-sm">{stepItem.title}</span>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {(() => {
                                        const bags = Array.isArray(stepItem.targetBags) && stepItem.targetBags.length > 0
                                          ? stepItem.targetBags
                                          : stepItem.targetBag
                                            ? [stepItem.targetBag]
                                            : ["all"];

                                        if (bags.includes("all") || bags.length === 0) {
                                          return (
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200">
                                              All Bags (Universal)
                                            </span>
                                          );
                                        }

                                        return bags.map(b => (
                                          <span key={b} className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
                                            {baseBagModels.find(m => m.id === b)?.name || b}
                                          </span>
                                        ));
                                      })()}
                                    </div>
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                      stepItem.selectionType === 'multi' 
                                        ? 'bg-purple-100 text-purple-800' 
                                        : 'bg-blue-100 text-blue-800'
                                    }`}>
                                      {stepItem.selectionType === 'multi' ? 'Multi-Choice' : 'Single-Choice'}
                                    </span>
                                    {stepItem.isRequired ? (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                                        Required
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-200 text-stone-600">
                                        Optional
                                      </span>
                                    )}
                                  </div>
                                  {stepItem.description && (
                                    <p className="text-xs text-stone-500 mt-0.5">{stepItem.description}</p>
                                  )}
                                </div>
                              </div>

                              {/* Order & Action Controls */}
                              <div className="flex items-center gap-1.5 self-end sm:self-center">
                                <button
                                  type="button"
                                  onClick={() => handleMoveStep(stepIdx, "up")}
                                  disabled={stepIdx === 0}
                                  title="Move Up in Ordering Process"
                                  className={`p-1.5 rounded-lg border text-xs ${
                                    stepIdx === 0 
                                      ? "text-stone-300 border-stone-200 cursor-not-allowed" 
                                      : "text-stone-700 border-stone-200 hover:bg-stone-100 cursor-pointer"
                                  }`}
                                >
                                  <ArrowUp size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveStep(stepIdx, "down")}
                                  disabled={stepIdx === filteredSteps.length - 1}
                                  title="Move Down in Ordering Process"
                                  className={`p-1.5 rounded-lg border text-xs ${
                                    stepIdx === filteredSteps.length - 1
                                      ? "text-stone-300 border-stone-200 cursor-not-allowed" 
                                      : "text-stone-700 border-stone-200 hover:bg-stone-100 cursor-pointer"
                                  }`}
                                >
                                  <ArrowDown size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (editingStepId === stepItem.id) {
                                      setEditingStepId(null);
                                    } else {
                                      setEditingStepId(stepItem.id);
                                      setEditStepTitle(stepItem.title);
                                      setEditStepDesc(stepItem.description || "");
                                      const currentBags = Array.isArray(stepItem.targetBags) && stepItem.targetBags.length > 0
                                        ? stepItem.targetBags
                                        : stepItem.targetBag
                                          ? [stepItem.targetBag]
                                          : (stepItem.description?.toLowerCase().includes("sam clutch") ? ["Sam Clutch"] : ["all"]);
                                      setEditStepTargetBags(currentBags);
                                    }
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg border border-stone-200 text-stone-700 hover:bg-stone-100 text-xs font-bold cursor-pointer"
                                >
                                  {editingStepId === stepItem.id ? "Close" : "Edit"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteStep(stepItem.id)}
                                  title="Delete Step"
                                  className="p-1.5 rounded-lg border border-stone-200 text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>

                            {/* Inline Edit Form for Step Title & Desc & Target Bag */}
                            {editingStepId === stepItem.id && (
                              <div className="p-4 bg-amber-50/40 border-b border-stone-200 space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <div>
                                    <label className="block text-[10px] font-bold text-stone-600 uppercase mb-1">Step Title</label>
                                    <input 
                                      type="text"
                                      value={editStepTitle}
                                      onChange={(e) => setEditStepTitle(e.target.value)}
                                      placeholder="Step Title"
                                      className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-bold text-stone-900"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10px] font-bold text-stone-600 uppercase mb-1">Guidance Note</label>
                                    <input 
                                      type="text"
                                      value={editStepDesc}
                                      onChange={(e) => setEditStepDesc(e.target.value)}
                                      placeholder="Customer Guidance Note"
                                      className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs text-stone-700"
                                    />
                                  </div>
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-stone-600 uppercase mb-1">
                                    Target Bag Silhouette(s) <span className="text-stone-400 font-normal normal-case">(Click to select multiple bags, or Universal for all)</span>
                                  </label>
                                  <div className="flex flex-wrap gap-1.5 mt-1">
                                    <button
                                      type="button"
                                      onClick={() => toggleTargetBagSelection("all", editStepTargetBags, setEditStepTargetBags)}
                                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                                        editStepTargetBags.includes("all")
                                          ? "bg-stone-900 text-white border-stone-900 shadow-xs"
                                          : "bg-white text-stone-700 border-stone-200 hover:border-stone-400"
                                      }`}
                                    >
                                      ✨ Universal (All Bags)
                                    </button>
                                    {baseBagModels.map(m => {
                                      const isSelected = !editStepTargetBags.includes("all") && editStepTargetBags.includes(m.id);
                                      return (
                                        <button
                                          key={m.id}
                                          type="button"
                                          onClick={() => toggleTargetBagSelection(m.id, editStepTargetBags, setEditStepTargetBags)}
                                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                                            isSelected
                                              ? "bg-amber-800 text-white border-amber-900 shadow-xs ring-1 ring-amber-900/10"
                                              : "bg-white text-stone-700 border-stone-200 hover:border-stone-400"
                                          }`}
                                        >
                                          {isSelected ? "✓ " : ""}{m.name}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setEditingStepId(null)}
                                    className="px-3 py-1 text-xs text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateStepMeta(stepItem.id)}
                                    className="px-3 py-1 text-xs font-bold bg-stone-900 text-white rounded-lg hover:bg-stone-800 cursor-pointer"
                                  >
                                    Save Changes
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Step Options Table / List */}
                            <div className="p-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-wider text-stone-600">
                                  Options & Variations ({stepItem.options?.length || 0})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setActiveStepForOption(activeStepForOption === stepItem.id ? null : stepItem.id)}
                                  className="text-xs font-bold text-stone-900 hover:text-amber-800 flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus size={13} />
                                  <span>Add Option</span>
                                </button>
                              </div>

                              {/* Form to add an option to this step */}
                              {activeStepForOption === stepItem.id && (
                                <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl space-y-2 animate-fadeIn">
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <input 
                                      type="text" 
                                      value={newOptionName}
                                      onChange={(e) => setNewOptionName(e.target.value)}
                                      placeholder="Option Name (e.g. French Sequins, Oval Base)"
                                      className="bg-white border border-stone-200 rounded-lg px-3 py-1.5 text-xs font-bold text-stone-800 outline-none"
                                    />
                                    <div className="relative">
                                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400 text-xs font-bold">$</span>
                                      <input 
                                        type="number" 
                                        value={newOptionSurcharge}
                                        onChange={(e) => setNewOptionSurcharge(e.target.value)}
                                        placeholder="Surcharge (0 for included)"
                                        step="any"
                                        min="0"
                                        className="w-full bg-white border border-stone-200 rounded-lg pl-6 pr-2 py-1.5 text-xs font-bold text-stone-800 outline-none"
                                      />
                                    </div>
                                    <input 
                                      type="text" 
                                      value={newOptionBadge}
                                      onChange={(e) => setNewOptionBadge(e.target.value)}
                                      placeholder="Badge (e.g. Signature, Popular)"
                                      className="bg-white border border-stone-200 rounded-lg px-3 py-1.5 text-xs text-stone-700 outline-none"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <div className="flex gap-2 items-center">
                                      <input 
                                        type="text" 
                                        value={newOptionImage}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setNewOptionImage(val);
                                          if (val.trim().startsWith("data:image/") || val.includes(";base64,")) {
                                            setOptionImageError("Base64 images are strictly prohibited. Paste a direct http://, https://, or Cloudinary URL.");
                                          } else {
                                            setOptionImageError(null);
                                          }
                                        }}
                                        placeholder={`Direct Image URL or Cloudinary path (${CLOUDINARY_CLOUD_NAME})`}
                                        className={`flex-1 bg-white border ${optionImageError ? "border-rose-400 bg-rose-50/40" : "border-stone-200"} rounded-lg px-3 py-1.5 text-xs text-stone-700 outline-none`}
                                      />
                                      <button 
                                        type="button"
                                        onClick={() => handleAddOptionToStep(stepItem.id)}
                                        className="px-3 py-1.5 bg-stone-900 text-white rounded-lg text-xs font-bold hover:bg-stone-800 cursor-pointer shrink-0"
                                      >
                                        Save Option
                                      </button>
                                    </div>
                                    {optionImageError && (
                                      <p className="text-[11px] font-bold text-rose-600 flex items-center gap-1.5 pt-0.5">
                                        <AlertTriangle size={12} className="shrink-0 text-rose-500" />
                                        {optionImageError}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              )}

                              {/* Rendered Options */}
                              {(!stepItem.options || stepItem.options.length === 0) ? (
                                <p className="text-xs text-stone-400 italic py-2">
                                  No options in this step yet. Click "+ Add Option" above to add choices.
                                </p>
                              ) : (
                                <div className="space-y-2">
                                  {stepItem.options.map(opt => (
                                    <div 
                                      key={opt.id}
                                      className="flex items-center justify-between p-2.5 bg-stone-50 border border-stone-200 rounded-xl"
                                    >
                                      <div className="flex items-center gap-3 flex-1 min-w-0">
                                        {opt.imageUrl ? (
                                          <img 
                                            src={opt.imageUrl} 
                                            alt={opt.name}
                                            referrerPolicy="no-referrer"
                                            className="w-10 h-10 rounded-lg object-cover border border-stone-200 shrink-0"
                                          />
                                        ) : (
                                          <div className="w-10 h-10 rounded-lg bg-stone-200/70 text-stone-600 flex items-center justify-center font-black text-xs shrink-0">
                                            {opt.name.substring(0, 2).toUpperCase()}
                                          </div>
                                        )}
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-xs font-bold text-stone-800 truncate">{opt.name}</span>
                                            {opt.badge && (
                                              <span className="text-[10px] font-bold px-1.5 py-0.2 bg-amber-100 text-amber-900 rounded">
                                                {opt.badge}
                                              </span>
                                            )}
                                            <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md ${
                                              opt.surcharge > 0 
                                                ? 'bg-stone-200 text-stone-800' 
                                                : 'bg-emerald-100 text-emerald-800'
                                            }`}>
                                              {opt.surcharge > 0 ? `+$${opt.surcharge.toFixed(2)}` : "Included"}
                                            </span>

                                            {/* Variation Waitlist Leads Numeric Badge */}
                                            {(() => {
                                              const optNameLower = (opt.name || '').toLowerCase().trim();
                                              const count = waitlistEntries.filter(w => {
                                                if (!w) return false;
                                                if (w.optionId && (w.optionId === opt.id || w.optionId === opt.name)) return true;
                                                const wVarLower = (w.variationName || '').toLowerCase();
                                                return wVarLower.includes(optNameLower);
                                              }).length;

                                              return (
                                                <span
                                                  title={`${count} patron${count === 1 ? '' : 's'} on waitlist for this variation`}
                                                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border transition-colors ${
                                                    count > 0 
                                                      ? 'bg-amber-50 text-amber-900 border-amber-300 ring-1 ring-amber-200' 
                                                      : 'bg-stone-100 text-stone-500 border-stone-200'
                                                  }`}
                                                >
                                                  <Users size={10} className={count > 0 ? 'text-amber-700' : 'text-stone-400'} />
                                                  <span>{count} waitlisted</span>
                                                </span>
                                              );
                                            })()}
                                          </div>
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-2 shrink-0 ml-2">
                                        <button
                                          type="button"
                                          role="switch"
                                          aria-checked={opt.isActive}
                                          onClick={() => handleToggleOptionActive(stepItem.id, opt.id)}
                                          title={opt.isActive ? "Option is Active for customers (Click to Hide)" : "Option is Hidden from customers (Click to Activate)"}
                                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-stone-200/60 transition-all cursor-pointer border border-stone-200/80 bg-white"
                                        >
                                          <span className={`text-[10px] font-extrabold ${opt.isActive ? 'text-amber-800' : 'text-stone-400'}`}>
                                            {opt.isActive ? "Active" : "Hidden"}
                                          </span>
                                          <span className={`relative inline-flex h-4 w-7 shrink-0 rounded-full transition-colors duration-200 ease-in-out ${
                                            opt.isActive ? 'bg-amber-500' : 'bg-stone-300'
                                          }`}>
                                            <span className={`inline-block h-3 w-3 m-0.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                                              opt.isActive ? 'translate-x-3' : 'translate-x-0'
                                            }`} />
                                          </span>
                                        </button>

                                        <button 
                                          type="button"
                                          onClick={() => handleDeleteOptionFromStep(stepItem.id, opt.id)}
                                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                          title="Delete option"
                                        >
                                          <Trash2 size={14} />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        ));
                      })()}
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
                          Configure flat rate shipping, carrier detection, tracking links, and Dallas studio pickup rules.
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
                              placeholder="0.00" 
                              className="w-full py-2 pl-8 pr-3 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500" 
                            />
                          </div>
                          <p className="text-[11px] text-stone-500 mt-1">
                            Applied to customer orders when insured shipping is selected.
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

                        <div className="flex items-center justify-between p-3.5 rounded-xl bg-stone-50 border border-stone-200">
                          <div className="pr-4">
                            <div className="font-bold text-sm text-stone-900">
                              Studio Pickup Reservation Hold Duration
                            </div>
                            <p className="text-xs text-stone-500 mt-0.5">
                              Days an online ready-made heirloom reservation is held at the Dallas studio before pickup expires.
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <input 
                              type="number" min="1" 
                              max="30" 
                              value={reservationHoldDays} 
                              onChange={(e) => setReservationHoldDays(Math.max(1, Math.min(30, Number(e.target.value) || 5)))} 
                              className="w-16 py-1 px-2 text-sm font-bold text-center bg-white border border-stone-300 rounded-md"
                            />
                            <span className="text-xs text-stone-500 font-medium">days</span>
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
                                if (newHandleImage.trim()) {
                                  const imgCheck = validateDirectImageUrl(newHandleImage);
                                  if (!imgCheck.isValid) {
                                    setHandleImageError(imgCheck.errorMessage || "Base64 images are prohibited.");
                                    setToast(imgCheck.errorMessage || "Base64 prohibited.");
                                    setTimeout(() => setToast(null), 3500);
                                    return;
                                  }
                                }
                                setHandleImageError(null);
                                const resolvedImg = newHandleImage.trim() ? validateDirectImageUrl(newHandleImage).sanitizedUrl : null;
                                fetch("/api/variations", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    name: newHandleName.trim(),
                                    surcharge: parseFloat(newHandlePrice) || 0,
                                    isActive: true,
                                    imageUrl: resolvedImg
                                  })
                                })
                                .then(res => res.json())
                                .then(data => {
                                  if(data.success && data.data) {
                                    setCustomerHandleStyles([...customerHandleStyles, data.data]);
                                    setNewHandleName("");
                                    setNewHandlePrice("");
                                    setNewHandleImage("");
                                    setHandleImageError(null);
                                    setToast(`Added strap style "${data.data.name}"`);
                                    setTimeout(() => setToast(null), 2500);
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
                        <div className="space-y-1">
                          <input 
                            type="text" 
                            value={newHandleImage} 
                            onChange={(e) => {
                              const val = e.target.value;
                              setNewHandleImage(val);
                              if (val.trim().startsWith("data:image/") || val.includes(";base64,")) {
                                setHandleImageError("Base64 image data is strictly prohibited. Use a direct http://, https://, or Cloudinary URL.");
                              } else {
                                setHandleImageError(null);
                              }
                            }}
                            placeholder="Image URL (Optional - direct http://, https://, or Cloudinary link)"
                            className={`w-full bg-stone-50 border ${handleImageError ? "border-rose-400 bg-rose-50/40" : "border-stone-200"} rounded-xl px-4 py-2 text-sm font-bold text-stone-700 outline-none focus:border-stone-400`}
                          />
                          {handleImageError && (
                            <p className="text-[11px] font-bold text-rose-600 flex items-center gap-1.5 pt-0.5">
                              <AlertTriangle size={12} className="shrink-0 text-rose-500" />
                              {handleImageError}
                            </p>
                          )}
                        </div>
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

                      {/* Automatic Daily Backups (Last 14 Days) */}
                      <div
                        data-testid="automatic-backups-section"
                        className="p-4 bg-[#FAF8F5] border border-stone-200 rounded-xl space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="font-bold text-stone-900 text-sm flex items-center gap-2">
                              <span>Automatic Daily Firestore Backups (Last 14 Days)</span>
                            </div>
                            <div
                              data-testid="last-backup-timestamp"
                              className="text-xs font-mono text-stone-600 mt-0.5"
                            >
                              Last backup:{" "}
                              <strong className="text-stone-900">
                                {lastBackupAt
                                  ? new Date(lastBackupAt).toLocaleString("en-US", {
                                      month: "short",
                                      day: "numeric",
                                      year: "numeric",
                                      hour: "numeric",
                                      minute: "2-digit",
                                    })
                                  : "Pending first snapshot"}
                              </strong>
                            </div>
                          </div>
                          <button
                            type="button"
                            data-testid="run-manual-backup-btn"
                            onClick={handleRunServerBackup}
                            disabled={isRunningBackup}
                            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#0D5C63] hover:bg-[#094449] text-white rounded-lg text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
                          >
                            <RefreshCw size={13} className={isRunningBackup ? "animate-spin" : ""} />
                            <span>{isRunningBackup ? "Backing up..." : "Run Backup Now"}</span>
                          </button>
                        </div>

                        {recentBackups.length === 0 ? (
                          <div className="py-4 text-center text-xs text-stone-500 bg-white rounded-lg border border-stone-200">
                            No recent backups found. Click &ldquo;Run Backup Now&rdquo; or &ldquo;Export Backup&rdquo; to create one.
                          </div>
                        ) : (
                          <div
                            data-testid="recent-backups-list"
                            className="max-h-60 overflow-y-auto divide-y divide-stone-200 bg-white rounded-lg border border-stone-200"
                          >
                            {recentBackups.map((bk) => (
                              <div
                                key={bk.filename}
                                data-testid={`backup-row-${bk.filename}`}
                                className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-mono font-bold text-stone-900 truncate">
                                    {bk.filename}
                                  </div>
                                  <div className="text-[11px] text-stone-500 font-mono">
                                    {new Date(bk.createdAt).toLocaleString("en-US", {
                                      month: "short",
                                      day: "numeric",
                                      year: "numeric",
                                      hour: "numeric",
                                      minute: "2-digit",
                                    })}{" "}
                                    &middot; {(Number(bk.sizeBytes || 0) / 1024).toFixed(1)} KB
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  data-testid="download-backup-btn"
                                  onClick={() => handleDownloadServerBackup(bk.filename)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-[#0D5C63] text-white font-mono text-[11px] font-bold transition-colors cursor-pointer shrink-0"
                                >
                                  <Download size={12} />
                                  <span>Download</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Collapsed Advanced Section for Test-Data Tools */}
                      <details
                        data-testid="settings-advanced-test-tools"
                        className="group border border-stone-200 rounded-xl bg-stone-50/70 overflow-hidden"
                      >
                        <summary className="px-4 py-3 cursor-pointer flex items-center justify-between text-xs font-bold uppercase tracking-wider text-stone-700 hover:bg-stone-100 select-none">
                          <span>Advanced &middot; Test-Data Maintenance Tools</span>
                          <span className="text-[10px] font-mono text-stone-500 group-open:rotate-180 transition-transform">
                            ▼
                          </span>
                        </summary>
                        <div className="p-4 pt-2 border-t border-stone-200 space-y-2.5 bg-white text-xs">
                          <p className="text-stone-500 text-[11px]">
                            Use these tools to remove sandbox or test orders and records while keeping live studio orders untouched.
                          </p>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              data-testid="advanced-clear-sandbox-btn"
                              onClick={async () => {
                                try {
                                  const res = await fetch("/api/db/clear-sandbox", {
                                    method: "POST",
                                    headers: getAdminAuthHeaders({ "Content-Type": "application/json" })
                                  });
                                  const d = await res.json();
                                  setToast(
                                    d.success
                                      ? `Cleared ${d.clearedTestOrders ?? 0} sandbox test orders.`
                                      : d.error || "Failed to clear sandbox"
                                  );
                                  setTimeout(() => setToast(null), 3000);
                                } catch (_) {
                                  setToast("Error clearing sandbox");
                                  setTimeout(() => setToast(null), 3000);
                                }
                              }}
                              className="px-3.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 font-bold text-xs cursor-pointer transition-colors"
                            >
                              Clear Sandbox Orders
                            </button>
                            <button
                              type="button"
                              data-testid="advanced-purge-test-records-btn"
                              onClick={async () => {
                                try {
                                  const res = await fetch("/api/db/purge-test-records", {
                                    method: "POST",
                                    headers: getAdminAuthHeaders({ "Content-Type": "application/json" })
                                  });
                                  const d = await res.json();
                                  setToast(
                                    d.success
                                      ? `Purged test records (${d.removedCount ?? 0} removed).`
                                      : d.error || "Failed to purge test records"
                                  );
                                  setTimeout(() => setToast(null), 3000);
                                } catch (_) {
                                  setToast("Error purging test records");
                                  setTimeout(() => setToast(null), 3000);
                                }
                              }}
                              className="px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 font-bold text-xs cursor-pointer transition-colors"
                            >
                              Purge Test Records
                            </button>
                            <button
                              type="button"
                              data-testid="advanced-clean-test-sales-btn"
                              onClick={async () => {
                                try {
                                  const res = await fetch("/api/orders/clean-test-sales", {
                                    method: "POST",
                                    headers: getAdminAuthHeaders({ "Content-Type": "application/json" })
                                  });
                                  const d = await res.json();
                                  setToast(
                                    d.success
                                      ? `Cleaned test sales (${d.removed ?? 0} removed).`
                                      : d.error || "Failed to clean test sales"
                                  );
                                  setTimeout(() => setToast(null), 3000);
                                } catch (_) {
                                  setToast("Error cleaning test sales");
                                  setTimeout(() => setToast(null), 3000);
                                }
                              }}
                              className="px-3.5 py-2 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 font-bold text-xs cursor-pointer transition-colors"
                            >
                              Clean Test Sales
                            </button>
                          </div>
                        </div>
                      </details>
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

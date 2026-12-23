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
import { NOT_SAVED, createChangeQueue, readAnswer } from "./lib/studioSave";
import { STARTER_ORDER_STEPS } from "./lib/starterOrderSteps";
import { dollars } from "./lib/money";

/**
 * What the home page shows when the first photo's caption or badge is left blank. Customers read
 * these, so they are shop wording, not admin wording.
 */
const BLANK_CAPTION = "Bespoke Silhouette";
const BLANK_BADGE = "Signature Heirloom";

export const StudioSettingsHub: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState("general");
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [toastIsProblem, setToastIsProblem] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Shows one message at the bottom of Settings. A problem looks different and stays up longer. */
  const say = (text: string, tone: "ok" | "problem" = "ok") => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(text);
    setToastIsProblem(tone === "problem");
    toastTimer.current = setTimeout(() => setToast(null), tone === "problem" ? 7000 : 3500);
  };
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);
  /** Remembers a value in this browser. A full or blocked browser store must not stop a save. */
  const keepOnThisDevice = (key: string, value: string) => {
    try { localStorage.setItem(key, value); } catch (_) {}
  };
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

  /**
   * The one hourly rate. It is typed on the Prices tab; when that box is empty, the rate saved
   * before stays. The same number goes to both places the shop keeps it.
   */
  const hourlyRateToSave = (cfg: PriceBuilderConfig = priceBuilderConfig): number | null => {
    if (cfg.hourlyRate !== null && cfg.hourlyRate !== undefined && Number.isFinite(Number(cfg.hourlyRate))) {
      return Number(cfg.hourlyRate);
    }
    const before = Number(laborRate);
    return Number.isFinite(before) && before > 0 ? before : null;
  };

  const handleSavePriceBuilderConfig = async (cfgToSave?: PriceBuilderConfig) => {
    const basePayload = cfgToSave || priceBuilderConfig;
    const payload = { ...basePayload, hourlyRate: hourlyRateToSave(basePayload) };
    setIsSavingPriceBuilder(true);
    const answer = await readAnswer(
      fetch("/api/config/price-builder", {
        method: "POST",
        headers: getAdminAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
      })
    );
    setIsSavingPriceBuilder(false);
    if (!answer.ok || !answer.body?.data) {
      say("Your prices and add-ons weren't saved. Check your connection and try again.", "problem");
      return;
    }
    setPriceBuilderConfig(answer.body.data);
    if (answer.body.data.hourlyRate !== null && answer.body.data.hourlyRate !== undefined) {
      setLaborRate(Number(answer.body.data.hourlyRate));
      keepOnThisDevice("hc_labor_rate", String(answer.body.data.hourlyRate));
    }
    say("Prices and add-ons saved.");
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
    const adminToken = sessionStorage.getItem('hc_admin_token') || '';
    const authHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(adminToken ? { 'Authorization': `Bearer ${adminToken}`, 'x-admin-token': adminToken } : {})
    };
    const answer = await readAnswer(
      fetch("/api/config/story", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          makerPhotoUrl: makerPhotoUrl.trim(),
          testimonials: testimonials
        })
      })
    );
    setIsSaving(false);
    if (!answer.ok) {
      say("The About page wasn't saved. Check your connection and try again.", "problem");
      return;
    }
    keepOnThisDevice("hc_maker_photo_url", makerPhotoUrl);
    keepOnThisDevice("hc_testimonials", JSON.stringify(testimonials));
    say("About page saved.");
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
      { id: "Chelsea Regular", name: "Chelsea (Regular)", desc: "Everyday tote" },
      { id: "Chelsea Mini", name: "Chelsea Mini", desc: "Smaller Chelsea" },
      { id: "Chelsea Double", name: "Chelsea Double", desc: "Larger Chelsea" },
      { id: "Sam Clutch", name: "Sam Clutch", desc: "Clutch, with or without a handle" },
      { id: "Ella B", name: "Ella B", desc: "Shoulder bag" },
      { id: "Custom Bag", name: "Custom shape", desc: "Your own pattern, made to the customer's request" }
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
          desc: "From your custom order styles"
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
    const answer = await readAnswer(
      fetch("/api/db/backups/create", {
        method: "POST",
        headers: getAdminAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ trigger: "manual" })
      })
    );
    if (answer.ok && answer.body?.success) {
      // Show the new backup straight away from the answer, then re-read the list in the background.
      const made = answer.body;
      if (made.filename) {
        const createdAt = made.createdAt || new Date().toISOString();
        setRecentBackups(prev => [
          {
            filename: made.filename,
            createdAt,
            sizeBytes: Number(made.sizeBytes) || 0,
            trigger: "manual",
            storageLocation: made.storageLocation || ""
          },
          ...prev.filter(b => b.filename !== made.filename)
        ]);
        setLastBackupAt(made.lastBackupAt || createdAt);
      }
      say("Backup saved.");
      void refreshRecentBackups();
    } else {
      say("The backup wasn't made. Check your connection and try again.", "problem");
    }
    setIsRunningBackup(false);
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
      say("Backup downloaded.");
    } catch (_) {
      say("That backup couldn't be downloaded. Check your connection and try again.", "problem");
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

  // The steps as the screen shows them right now, for taps that land before the screen redraws.
  const stepsRef = useRef<CommissionStepItem[]>([]);
  useEffect(() => { stepsRef.current = commissionSteps; }, [commissionSteps]);
  const stepChanges = useRef(createChangeQueue<CommissionStepItem>()).current;
  const stepOrderChanges = useRef(createChangeQueue<string[]>()).current;
  const [isAddingStep, setIsAddingStep] = useState(false);
  const [stepToDelete, setStepToDelete] = useState<CommissionStepItem | null>(null);
  const [askAboutExampleSteps, setAskAboutExampleSteps] = useState(false);
  const [isAddingExampleSteps, setIsAddingExampleSteps] = useState(false);

  /** Shows these steps and keeps this device's copy in line with what is shown. */
  const showSteps = (steps: CommissionStepItem[]) => {
    stepsRef.current = steps;
    setCommissionSteps(steps);
    keepOnThisDevice("hc_commission_steps", JSON.stringify(steps));
    window.dispatchEvent(new CustomEvent("hc_commission_steps_updated", { detail: steps }));
  };

  /**
   * Shows a change to one step straight away, saves it, and puts the step back if it was not saved.
   * Answers true when saved, false when not, and null when a later change to the same step is still
   * on its way (that one reports).
   */
  const saveStepChange = async (
    stepId: string,
    changed: CommissionStepItem,
    body: Record<string, unknown>,
    done?: string
  ): Promise<boolean | null> => {
    const before = stepsRef.current.find(s => s.id === stepId);
    if (!before) return false;
    showSteps(stepsRef.current.map(s => (s.id === stepId ? changed : s)));
    const result = await stepChanges(stepId, { before, after: changed }, async () => {
      const answer = await readAnswer(
        fetch(`/api/commission-steps/${stepId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        })
      );
      // The server also says when its own copy took the change but the shop's records did not.
      return answer.ok && answer.body?.firestoreStatus !== "failed";
    });
    if (!result.done) return null;
    if ('putBack' in result) {
      const lastSaved = result.putBack;
      showSteps(stepsRef.current.map(s => (s.id === stepId ? lastSaved : s)));
      say(NOT_SAVED, "problem");
      return false;
    }
    if (done) say(done);
    return true;
  };

  const handleCreateStep = async () => {
    const title = newStepTitle.trim();
    if (!title) {
      say("Give the step a name first.", "problem");
      return;
    }
    if (isAddingStep) return;
    const targetBagsToSave = (newStepTargetBags.length === 0 || newStepTargetBags.includes("all"))
      ? (activeRecipeFilter !== "all" ? [activeRecipeFilter] : ["all"])
      : newStepTargetBags;

    setIsAddingStep(true);
    const answer = await readAnswer(
      fetch("/api/commission-steps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description: newStepDesc.trim(),
          targetBags: targetBagsToSave,
          targetBag: targetBagsToSave[0] || "all",
          selectionType: newStepType,
          isRequired: newStepRequired,
          order: stepsRef.current.length,
          options: []
        })
      })
    );
    setIsAddingStep(false);
    if (!answer.ok || !answer.body?.data) {
      say(`Step "${title}" wasn't added. Check your connection and try again.`, "problem");
      return;
    }
    showSteps([...stepsRef.current, answer.body.data]);
    setNewStepTitle("");
    setNewStepDesc("");
    setNewStepTargetBags(["all"]);
    setNewStepType("single");
    setNewStepRequired(true);
    say(`Step "${answer.body.data.title || title}" added.`);
  };

  /** Adds the three example steps, one at a time, and says how many really were added. */
  const handleAddExampleSteps = async () => {
    setAskAboutExampleSteps(false);
    if (isAddingExampleSteps) return;
    setIsAddingExampleSteps(true);
    let added = 0;
    for (const example of STARTER_ORDER_STEPS) {
      const answer = await readAnswer(
        fetch("/api/commission-steps", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(example)
        })
      );
      if (answer.ok && answer.body?.data) {
        added += 1;
        showSteps([...stepsRef.current, answer.body.data]);
      }
    }
    setIsAddingExampleSteps(false);
    const all = STARTER_ORDER_STEPS.length;
    if (added === all) {
      say("Example steps added. Change the options and prices to match what you offer.");
    } else if (added === 0) {
      say("The example steps weren't added. Check your connection and try again.", "problem");
    } else {
      say(`Only ${added} of the ${all} example steps were added. Check your connection, then add the missing ones yourself.`, "problem");
    }
  };

  /** The two steps trade places: the one that was tapped and the one shown next to it. */
  const handleMoveStep = async (stepId: string, swapWithId?: string) => {
    if (!swapWithId) return;
    const current = stepsRef.current;
    const from = current.findIndex(s => s.id === stepId);
    const to = current.findIndex(s => s.id === swapWithId);
    if (from < 0 || to < 0) return;

    const reordered = [...current];
    reordered[from] = current[to];
    reordered[to] = current[from];
    const updated = reordered.map((s, idx) => ({ ...s, order: idx }));
    showSteps(updated);

    const result = await stepOrderChanges(
      "order",
      { before: current.map(s => s.id), after: updated.map(s => s.id) },
      async () => {
        const answer = await readAnswer(
          fetch("/api/commission-steps/reorder", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              stepOrders: updated.map(s => ({ id: s.id, order: s.order }))
            })
          })
        );
        return answer.ok;
      }
    );
    if (!result.done) return;
    if ('putBack' in result) {
      const savedOrder = result.putBack;
      const shown = stepsRef.current;
      const inSavedOrder = savedOrder
        .map(id => shown.find(s => s.id === id))
        .filter((s): s is CommissionStepItem => Boolean(s));
      const others = shown.filter(s => !savedOrder.includes(s.id));
      showSteps([...inSavedOrder, ...others].map((s, idx) => ({ ...s, order: idx })));
      say("The new step order wasn't saved, so the steps are back where they were. Check your connection and try again.", "problem");
      return;
    }
    say("Step order saved.");
  };

  const handleDeleteStep = async (step: CommissionStepItem) => {
    setStepToDelete(null);
    const answer = await readAnswer(fetch(`/api/commission-steps/${step.id}`, { method: "DELETE" }));
    if (!answer.ok) {
      say(`Step "${step.title}" wasn't deleted. Check your connection and try again.`, "problem");
      return;
    }
    showSteps(stepsRef.current.filter(s => s.id !== step.id).map((s, idx) => ({ ...s, order: idx })));
    say(`Step "${step.title}" deleted.`);
  };

  const handleUpdateStepMeta = async (stepId: string) => {
    const target = stepsRef.current.find(s => s.id === stepId);
    if (!target) return;
    const title = editStepTitle.trim();
    if (!title) {
      say("Give the step a name first.", "problem");
      return;
    }

    const bagsToSave = (editStepTargetBags.length === 0 || editStepTargetBags.includes("all"))
      ? ["all"]
      : editStepTargetBags;
    const changes = {
      title,
      description: editStepDesc.trim(),
      targetBags: bagsToSave,
      targetBag: bagsToSave[0] || "all"
    };
    const saved = await saveStepChange(stepId, { ...target, ...changes }, changes, `Step "${title}" saved.`);
    // When it was not saved, the form stays open with what was typed.
    if (saved !== false) setEditingStepId(null);
  };

  const handleAddOptionToStep = async (stepId: string) => {
    const name = newOptionName.trim();
    if (!name) {
      say("Give the option a name first.", "problem");
      return;
    }
    const targetStep = stepsRef.current.find(s => s.id === stepId);
    if (!targetStep) return;

    const imgCheck = validateDirectImageUrl(newOptionImage);
    if (!imgCheck.isValid) {
      const why = imgCheck.errorMessage || "That doesn't look like a photo link. It should start with https://.";
      setOptionImageError(why);
      say(why, "problem");
      return;
    }
    setOptionImageError(null);
    const resolvedImg = imgCheck.sanitizedUrl || null;

    const newOpt: CommissionOptionItem = {
      id: `opt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name,
      surcharge: parseFloat(newOptionSurcharge) || 0,
      imageUrl: resolvedImg,
      badge: newOptionBadge.trim() || undefined,
      isActive: true
    };

    const updatedOptions = [...(targetStep.options || []), newOpt];
    const saved = await saveStepChange(
      stepId,
      { ...targetStep, options: updatedOptions },
      { options: updatedOptions },
      `Option "${name}" added.`
    );
    // When it was not saved, the form stays open with what was typed.
    if (saved === false) return;
    setNewOptionName("");
    setNewOptionSurcharge("");
    setNewOptionImage("");
    setNewOptionBadge("");
    setActiveStepForOption(null);
  };

  const handleDeleteOptionFromStep = async (stepId: string, optionId: string) => {
    const targetStep = stepsRef.current.find(s => s.id === stepId);
    if (!targetStep) return;
    const leaving = (targetStep.options || []).find(o => o.id === optionId);
    if (!leaving) return;

    const updatedOptions = (targetStep.options || []).filter(o => o.id !== optionId);
    await saveStepChange(
      stepId,
      { ...targetStep, options: updatedOptions },
      { options: updatedOptions },
      `Option "${leaving.name}" deleted.`
    );
  };

  /** A switched-off option still shows to customers, greyed out, with a wait list they can join. */
  const handleToggleOptionActive = async (stepId: string, optionId: string) => {
    const targetStep = stepsRef.current.find(s => s.id === stepId);
    if (!targetStep) return;
    const option = (targetStep.options || []).find(o => o.id === optionId);
    if (!option) return;

    const wasAvailable = option.isActive !== false;
    const updatedOptions = (targetStep.options || []).map(o => o.id === optionId ? { ...o, isActive: !wasAvailable } : o);
    await saveStepChange(
      stepId,
      { ...targetStep, options: updatedOptions },
      { options: updatedOptions },
      wasAvailable
        ? `"${option.name}" is now marked not available. Customers see it greyed out and can join its wait list.`
        : `"${option.name}" is now available to customers.`
    );
  };

  const handleSelectDefaultBaseBag = (modelName: string) => {
    setDefaultBaseBag(modelName);
    keepOnThisDevice("hc_default_base_bag", modelName);
    window.dispatchEvent(new CustomEvent("hc_default_base_bag_changed", { detail: modelName }));
    const shownName = baseBagModels.find(b => b.id === modelName)?.name || modelName;
    say(`"${shownName}" is now picked first when you add a bag on this device.`);
  };

  // Curated Presets & Catalog Photos for the Storefront First Photo
  // `name` is what this list shows you. `title` and `badge` are what customers read on the home page.
  const studioHeroPresets = useMemo(() => {
    const list = [
      {
        id: "sam-clutch-linen",
        name: "Sam Clutch in beige, with handle",
        category: "",
        badge: "Heirloom #01",
        title: "Sam Clutch in Natural Linen",
        imageUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789077932/Clutch_handle_beige.jpg",
        fallback: FALLBACK_BAG_IMAGE
      },
      {
        id: "sam-clutch-sand",
        name: "Sam Clutch in dark green",
        category: "",
        badge: "Foundational Heirloom",
        title: "Sam Clutch in Dark Green",
        imageUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789265220/IMG_2287_1.jpg",
        fallback: FALLBACK_BAG_IMAGE
      },
      {
        id: "chelsea-beige",
        name: "Chelsea in beige",
        category: "",
        badge: "Patron Favorite",
        title: "Chelsea in Natural Linen",
        imageUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789295593/Chelsea_Beige.jpg",
        fallback: FALLBACK_BAG_IMAGE
      },
      {
        id: "chelsea-leopard",
        name: "Chelsea in leopard",
        category: "",
        badge: "Studio Showcase",
        title: "Chelsea in Leopard Edition",
        imageUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789295753/IMG_2274_1.jpg",
        fallback: FALLBACK_BAG_IMAGE
      },
      {
        id: "sam-clutch-minimal",
        name: "Sam Clutch in beige, no handle",
        category: "",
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
            name: String(r.name),
            category: "From your custom order styles",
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

  type FirstPhotoChoice = {
    id: string;
    name: string;
    category: string;
    badge: string;
    title: string;
    imageUrl: string;
    fallback?: string;
  };
  type FirstPhoto = { imageUrl: string; title: string; badge: string; fallbackImage: string };

  const asFirstPhoto = (choice: FirstPhotoChoice): FirstPhoto => ({
    imageUrl: choice.imageUrl,
    title: choice.title,
    badge: choice.badge,
    fallbackImage: choice.fallback || FALLBACK_BAG_IMAGE
  });
  /** The first photo as the form has it now. */
  const firstPhotoInForm = (): FirstPhoto => ({
    imageUrl: heroImageUrl.trim(),
    title: heroTitle.trim() || BLANK_CAPTION,
    badge: heroBadge.trim() || BLANK_BADGE,
    fallbackImage: heroFallbackImage.trim() || FALLBACK_BAG_IMAGE
  });
  const showInForm = (photo: FirstPhoto) => {
    setHeroImageUrl(photo.imageUrl);
    setHeroTitle(photo.title);
    setHeroBadge(photo.badge);
    setHeroFallbackImage(photo.fallbackImage);
    setHeroImageError(null);
  };
  const sendFirstPhoto = (photo: FirstPhoto) =>
    readAnswer(
      fetch("/api/config/hero", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(photo)
      })
    );
  /** Remembers the saved first photo in this browser and tells an open shop page about it. */
  const firstPhotoWasSaved = (photo: FirstPhoto) => {
    keepOnThisDevice("hc_hero_showcase", JSON.stringify(photo));
    window.dispatchEvent(new CustomEvent("hc_hero_updated", { detail: photo }));
  };

  /** Puts a listed photo in the preview. Nothing is saved yet. */
  const handleSelectHeroPreset = (preset: FirstPhotoChoice) => {
    showInForm(asFirstPhoto(preset));
    setHeroTestSuccess(true);
    say(`"${preset.name}" is in the preview. Press "Save first photo" to use it.`);
  };

  /** Saves a listed photo as the first photo straight away. */
  const handleApplyHeroImmediately = async (preset: FirstPhotoChoice) => {
    if (isSavingHero) return;
    const formBefore: FirstPhoto = {
      imageUrl: heroImageUrl,
      title: heroTitle,
      badge: heroBadge,
      fallbackImage: heroFallbackImage
    };
    const photo = asFirstPhoto(preset);
    showInForm(photo);
    setHeroTestSuccess(true);
    setIsSavingHero(true);
    const answer = await sendFirstPhoto(photo);
    setIsSavingHero(false);
    if (!answer.ok) {
      showInForm(formBefore);
      say("The first photo wasn't changed. Check your connection and try again.", "problem");
      return;
    }
    firstPhotoWasSaved(photo);
    say(`First photo saved. Customers now see "${preset.name}" first on the home page.`);
  };

  const handleSaveHeroDirect = async () => {
    const valResult = validateDirectImageUrl(heroImageUrl.trim(), false);
    if (!valResult.isValid) {
      setHeroImageError(valResult.errorMessage || "Add a photo link.");
      return;
    }
    if (isSavingHero) return;
    setHeroImageError(null);
    setIsSavingHero(true);
    const photo = firstPhotoInForm();
    const answer = await sendFirstPhoto(photo);
    setIsSavingHero(false);
    if (!answer.ok) {
      say("The first photo wasn't saved. Check your connection and try again.", "problem");
      return;
    }
    firstPhotoWasSaved(photo);
    say("First photo saved. Customers see it first on the home page.");
  };

  /**
   * "Save settings" saves every tab. Each part is sent on its own, one after another and in the
   * order they were always sent, and the message names any part the server did not take.
   */
  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);

    // Remembered in this browser, as before.
    keepOnThisDevice("hc_store_name", storeName);
    keepOnThisDevice("hc_max_commission_slots", maxCommissionSlots.toString());
    keepOnThisDevice("hc_accepting_commissions", acceptingCommissions.toString());
    keepOnThisDevice("hc_tax_rate", taxRate.toString());
    keepOnThisDevice("hc_default_base_bag", defaultBaseBag);
    keepOnThisDevice("hc_material_categories", JSON.stringify(materialCategories));
    keepOnThisDevice("hc_preferred_carrier", preferredCarrier);
    keepOnThisDevice("hc_studio_website_url", studioWebsiteUrl);
    keepOnThisDevice("hc_auto_send_shipped_email", autoSendShippedEmail.toString());
    keepOnThisDevice("hc_auto_send_review_email", autoSendReviewEmail.toString());
    keepOnThisDevice("hc_auto_restock_minutes", autoRestockMinutes.toString());
    keepOnThisDevice("hc_reservation_hold_days", reservationHoldDays.toString());
    const emailsArray = ownerEmails.split(",").map(e => e.trim()).filter(Boolean);
    keepOnThisDevice("hc_owner_notification_emails", JSON.stringify(emailsArray));
    Object.entries(emailToggles).forEach(([k, v]) => keepOnThisDevice(k, v.toString()));

    const json = { "Content-Type": "application/json" };
    const send = (url: string, headers: Record<string, string>, body: unknown) =>
      readAnswer(fetch(url, { method: "POST", headers, body: JSON.stringify(body) }));

    // Shop basics. The hourly rate is the one from the Prices tab, so both places get the same number.
    const rate = hourlyRateToSave();
    const token = sessionStorage.getItem("hc_admin_token");
    const general = await send(
      "/api/config/general",
      { ...json, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      {
        storeName,
        depositPercent: Number(depositPercent) || 50,
        laborRate: rate !== null ? rate : Number(laborRate) || 20,
        maxCommissionSlots: Number(maxCommissionSlots) || 5,
        acceptingCommissions,
        defaultBaseBag
      }
    );
    if (general.ok) {
      keepOnThisDevice("hc_commission_deposit_percent", depositPercent.toString());
      keepOnThisDevice("hc_labor_rate", String(rate !== null ? rate : laborRate));
      if (rate !== null) setLaborRate(rate);
      window.dispatchEvent(new CustomEvent("hc_deposit_percent_updated", { detail: Number(depositPercent) || 50 }));
    }

    // Social links
    const socialData = {
      instagram: socialInstagram.trim(),
      tiktok: socialTiktok.trim(),
      etsy: socialEtsy.trim() || "https://www.etsy.com/shop/HookandChainStudio",
      pinterest: socialPinterest.trim(),
      facebook: socialFacebook.trim(),
      handle: socialHandle.trim()
    };
    const socials = await send("/api/config/socials", json, socialData);
    if (socials.ok) {
      keepOnThisDevice("hc_studio_socials", JSON.stringify(socialData));
      window.dispatchEvent(new CustomEvent("hc_socials_updated", { detail: socialData }));
    }

    // First photo
    const photo = firstPhotoInForm();
    const firstPhoto = await sendFirstPhoto(photo);
    if (firstPhoto.ok) firstPhotoWasSaved(photo);

    // Two values that no longer show in Settings are sent as they are, so nothing about them changes.
    await send("/api/config/version", json, { version: appVersion });
    const adminToken = sessionStorage.getItem('hc_admin_token') || '';
    const authHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(adminToken ? { 'Authorization': `Bearer ${adminToken}`, 'x-admin-token': adminToken } : {})
    };
    await send("/api/config/shipping", authHeaders, {
      standardShippingFee: Number(standardShippingFee),
      freeShippingThreshold: 0
    });

    // About page
    const story = await send("/api/config/story", authHeaders, {
      makerPhotoUrl: makerPhotoUrl.trim(),
      testimonials: testimonials
    });
    if (story.ok) {
      keepOnThisDevice("hc_maker_photo_url", makerPhotoUrl);
      keepOnThisDevice("hc_testimonials", JSON.stringify(testimonials));
    }

    // Prices and add-ons
    const prices = await send(
      "/api/config/price-builder",
      getAdminAuthHeaders({ "Content-Type": "application/json" }),
      { ...priceBuilderConfig, hourlyRate: rate }
    );

    // Other open parts of the admin hear about the new values, as before.
    if ((window as any).__appContext) {
      if ((window as any).__appContext.setCommissionDepositPercent) (window as any).__appContext.setCommissionDepositPercent(depositPercent);
      if ((window as any).__appContext.setMaxCommissionSlots) (window as any).__appContext.setMaxCommissionSlots(maxCommissionSlots);
      if ((window as any).__appContext.setAcceptingCommissions) (window as any).__appContext.setAcceptingCommissions(acceptingCommissions);
      if ((window as any).__appContext.setStandardShippingFee) (window as any).__appContext.setStandardShippingFee(standardShippingFee);
      if ((window as any).__appContext.setFreeShippingThreshold) (window as any).__appContext.setFreeShippingThreshold(0);
    }
    window.dispatchEvent(new CustomEvent("hc_default_base_bag_changed", { detail: defaultBaseBag }));
    window.dispatchEvent(new CustomEvent("hc_settings_updated", { detail: { standardShippingFee, freeShippingThreshold: 0, preferredCarrier, defaultBaseBag } }));

    setIsSaving(false);
    const parts = [
      { name: "shop basics", saved: general.ok },
      { name: "social links", saved: socials.ok },
      { name: "first photo", saved: firstPhoto.ok },
      { name: "About page", saved: story.ok },
      { name: "prices and add-ons", saved: prices.ok },
    ];
    const notSaved = parts.filter(part => !part.saved).map(part => part.name);
    if (notSaved.length === 0) {
      say("Settings saved.");
      return;
    }
    if (notSaved.length === parts.length) {
      say("Your settings weren't saved. Check your connection and try again.", "problem");
      return;
    }
    const photoLinkWorks = validateDirectImageUrl(heroImageUrl.trim(), false).isValid;
    if (notSaved.length === 1 && !firstPhoto.ok && !photoLinkWorks) {
      say("The first photo wasn't saved because its photo link can't be used. Fix the link on the First photo tab and save again. Everything else was saved.", "problem");
      return;
    }
    say(`Not saved: ${notSaved.join(", ")}. Everything else was saved. Check your connection and try again.`, "problem");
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

    say("Settings file downloaded.");
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        const looksLikeSettings = data && typeof data === "object" && !Array.isArray(data) &&
          (data.depositPercent !== undefined || data.laborRate !== undefined || data.storeName !== undefined || data.shipping !== undefined);
        if (!looksLikeSettings) {
          say('That isn\'t a settings file from this page. Choose a file you downloaded with "Download settings file".', "problem");
          return;
        }
        if (data.storeName) setStoreName(data.storeName);
        if (data.depositPercent !== undefined) setDepositPercent(Number(data.depositPercent));
        if (data.laborRate !== undefined && Number.isFinite(Number(data.laborRate))) {
          // The hourly rate shows on the Prices tab, so the loaded number goes there too.
          setLaborRate(Number(data.laborRate));
          setPriceBuilderConfig(prev => ({ ...prev, hourlyRate: Number(data.laborRate) }));
        }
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
        say('Settings file loaded. Press "Save settings" to keep these values.');
      } catch (err) {
        console.warn("Could not read the settings file: " + String(err));
        say('That file couldn\'t be read. Choose a file you downloaded with "Download settings file".', "problem");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const tabs = [
    { id: "general", label: "Shop basics", icon: <Settings size={16} /> },
    { id: "price_builder", label: "Prices and add-ons", icon: <Layers size={16} /> },
    { id: "hero", label: "First photo", icon: <Eye size={16} /> },
    { id: "story", label: "About page", icon: <Heart size={16} /> },
    { id: "commission_steps", label: "Custom order steps", icon: <Sliders size={16} /> },
    { id: "system", label: "Backups", icon: <HardDrive size={16} /> },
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
        <div data-testid="settings-hub" className="w-full max-w-4xl bg-stone-100 rounded-2xl shadow-2xl overflow-hidden flex flex-col hc-modal-container max-h-[92vh]">
          
          {/* Header */}
          <div className="px-6 py-4 bg-white border-b border-stone-200 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-900 flex items-center justify-center border border-amber-500/20">
                <Settings size={20} className="text-amber-800" />
              </div>
              <div>
                <h2 className="text-lg font-black text-stone-900 tracking-tight">Settings</h2>
                <p className="text-xs text-stone-500 font-medium">Prices, the home page photo, the About page, custom order steps and backups.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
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
                  data-testid={`settings-tab-${t.id}`}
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
              
              
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <div className="max-w-3xl mx-auto space-y-6">
                
                {/* Prices and add-ons */}
                {activeTab === "price_builder" && (
                  <div className="space-y-6 animate-fadeIn" data-testid="settings-pricing-section">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-black text-stone-900">
                          Prices and add-ons
                        </h3>
                        <p className="text-xs text-stone-500">
                          These prices fill in the Quote a price screen.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isSavingPriceBuilder}
                        onClick={() => handleSavePriceBuilderConfig()}
                        data-testid="save-pricing-settings-btn"
                        className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-400 text-xs font-bold flex items-center gap-2 cursor-pointer"
                      >
                        <Check size={14} />
                        <span>{isSavingPriceBuilder ? "Saving…" : "Save prices and add-ons"}</span>
                      </button>
                    </div>

                    {/* Labor Rate ($/hr) & Include Labor Default */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                        <div>
                          <h4 className="text-sm font-black text-stone-900">
                            Your hourly rate
                          </h4>
                          <p className="text-xs text-stone-500">
                            A quote&apos;s labor cost is the hours a bag takes, times this rate.
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                        <div>
                          <label htmlFor="settings-hourly-rate" className="block text-xs font-bold text-stone-700 mb-1">
                            Hourly rate
                          </label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 font-bold">$</span>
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
                              placeholder="e.g. 20"
                              id="settings-hourly-rate"
                              data-testid="settings-hourly-rate-input"
                              className="w-full pl-7 pr-12 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-bold text-stone-900"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-400">/hr</span>
                          </div>
                          {(priceBuilderConfig.hourlyRate === null || priceBuilderConfig.hourlyRate === undefined) && (
                            <p className="text-[11px] text-stone-500 mt-1">With this box empty, the rate you saved before stays in use.</p>
                          )}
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
                              className="w-4 h-4 accent-[#7A5D33] rounded cursor-pointer"
                            />
                            <div>
                              <span className="block text-xs font-bold text-stone-900">
                                Include labor in the price of a new quote
                              </span>
                              <span className="block text-[11px] text-stone-500">
                                You can switch this on or off for each quote.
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
                          <h4 className="text-sm font-black text-stone-900">
                            Bag styles
                          </h4>
                          <p className="text-xs text-stone-500">
                            The starting price of each style and the hours it takes to make.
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
                              placeholder="Style name"
                              aria-label="Style name"
                            />
                            <div className="flex items-center gap-1" title="Starting price">
                              <span className="text-xs text-stone-500">$</span>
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
                                placeholder="Price"
                                className="w-24 px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-sm font-bold text-stone-900"
                              />
                            </div>
                            <div className="flex items-center gap-1" title="Hours to make">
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
                                className="w-20 px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-sm text-stone-900"
                              />
                              <span className="text-[11px] text-stone-500">hrs</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = priceBuilderConfig.bagStyles.filter((_, i) => i !== idx);
                                setPriceBuilderConfig({ ...priceBuilderConfig, bagStyles: updated });
                              }}
                              className="p-2 text-stone-400 hover:text-red-600 rounded-lg"
                              title="Remove style"
                              aria-label={`Remove the style ${style.name}`}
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
                          placeholder="New style name, such as Mini Tote"
                          data-testid="new-bag-style-name"
                          className="flex-1 px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                        />
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={newBuilderStylePrice}
                          onChange={(e) => setNewBuilderStylePrice(e.target.value)}
                          placeholder="Starting price"
                          data-testid="new-bag-style-price"
                          className="w-28 px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                        />
                        <input
                          type="number"
                          step="0.25"
                          min="0"
                          value={newBuilderStyleHours}
                          onChange={(e) => setNewBuilderStyleHours(e.target.value)}
                          placeholder="Hours"
                          data-testid="new-bag-style-hours"
                          className="w-24 px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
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
                          <span>Add style</span>
                        </button>
                      </div>
                    </div>

                    {/* 2. Editable Add-Ons List & Estimated Hours */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="border-b border-stone-100 pb-3">
                        <h4 className="text-sm font-black text-stone-900">
                          Add-ons
                        </h4>
                        <p className="text-xs text-stone-500">
                          Each add-on has a name, a price (dollars, or a percentage of the bag&apos;s starting price) and the extra hours it takes. Leave the price blank if you haven&apos;t set one.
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
                              aria-label="Add-on name"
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
                              placeholder="Price"
                              className="w-24 px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-sm font-bold text-stone-900"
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
                              <option value="flat">Dollars</option>
                              <option value="percent">% of bag price</option>
                            </select>
                            <div className="flex items-center gap-1" title="Extra hours">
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
                                className="w-18 px-2 py-1.5 bg-white border border-stone-200 rounded-lg text-xs text-stone-900"
                              />
                              <span className="text-[11px] text-stone-500">hrs</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = priceBuilderConfig.addOns.filter((_, i) => i !== idx);
                                setPriceBuilderConfig({ ...priceBuilderConfig, addOns: updated });
                              }}
                              className="p-2 text-stone-400 hover:text-red-600 rounded-lg"
                              title="Remove add-on"
                              aria-label={`Remove the add-on ${addon.name}`}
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
                          placeholder="New add-on name, such as tassel charm"
                          data-testid="new-addon-name"
                          className="flex-1 px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                        />
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={newBuilderAddOnPrice}
                          onChange={(e) => setNewBuilderAddOnPrice(e.target.value)}
                          placeholder="Price"
                          data-testid="new-addon-price"
                          className="w-28 px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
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
                          <option value="flat">Dollars</option>
                          <option value="percent">% of bag price</option>
                        </select>
                        <input
                          type="number"
                          step="0.25"
                          min="0"
                          value={newBuilderAddOnHours}
                          onChange={(e) => setNewBuilderAddOnHours(e.target.value)}
                          placeholder="Hours"
                          data-testid="new-addon-hours"
                          className="w-20 px-2.5 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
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
                          <span>Add add-on</span>
                        </button>
                      </div>
                    </div>

                    {/* 3. Optional Rush Fee & Custom-Design Fee */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="border-b border-stone-100 pb-3">
                        <h4 className="text-sm font-black text-stone-900">
                          Extra fees
                        </h4>
                        <p className="text-xs text-stone-500">
                          A rush fee and a custom design fee you can add to a quote. Leave one blank if you don&apos;t charge it.
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-stone-700 mb-1">
                            Rush fee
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
                            placeholder="Not set"
                            data-testid="settings-rush-fee-input"
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-stone-700 mb-1">
                            Custom design fee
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
                            placeholder="Not set"
                            data-testid="settings-custom-design-fee-input"
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Shop basics */}
                {activeTab === "general" && (
                  <div className="space-y-6 animate-fadeIn">
                    <h3 className="text-lg font-black text-stone-900">Shop basics</h3>

                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs">
                      <label htmlFor="settings-deposit-percent" className="block text-sm font-bold text-stone-900">
                        Deposit on custom orders
                      </label>
                      <p className="text-xs text-stone-500 mt-0.5 mb-3">
                        The share of the price a customer pays up front when they place a custom order. Use a number from 1 to 100.
                      </p>
                      <div className="relative w-32">
                        <input
                          id="settings-deposit-percent"
                          data-testid="settings-deposit-percent"
                          type="number"
                          min="1"
                          max="100"
                          value={depositPercent}
                          onChange={(e) => setDepositPercent(Number(e.target.value))}
                          className="w-full py-2 pl-3 pr-8 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 font-bold">%</span>
                      </div>
                    </div>

                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex items-center gap-2 pb-3 border-b border-stone-100">
                        <div className="w-7 h-7 rounded-lg bg-[#7A5D33]/10 text-[#7A5D33] flex items-center justify-center">
                          <Share2 size={15} />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-stone-900">Social links</h4>
                          <p className="text-xs text-stone-500">Customers see these at the bottom of every page and on the Contact page.</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div>
                          <label htmlFor="settings-social-instagram" className="block font-bold text-stone-700 mb-1">
                            Instagram link or name
                          </label>
                          <input
                            id="settings-social-instagram"
                            type="text"
                            value={socialInstagram}
                            onChange={(e) => setSocialInstagram(e.target.value)}
                            placeholder="https://www.instagram.com/hook_an_chain or @hook_an_chain"
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7A5D33]"
                          />
                        </div>

                        <div>
                          <label htmlFor="settings-social-handle" className="block font-bold text-stone-700 mb-1">
                            Instagram name to show
                          </label>
                          <input
                            id="settings-social-handle"
                            type="text"
                            value={socialHandle}
                            onChange={(e) => setSocialHandle(e.target.value)}
                            placeholder="@hook_an_chain"
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7A5D33]"
                          />
                          <p className="text-[11px] text-stone-500 mt-1">Shown next to the word Instagram.</p>
                        </div>

                        <div>
                          <label htmlFor="settings-social-tiktok" className="block font-bold text-stone-700 mb-1">
                            TikTok link
                          </label>
                          <input
                            id="settings-social-tiktok"
                            type="text"
                            value={socialTiktok}
                            onChange={(e) => setSocialTiktok(e.target.value)}
                            placeholder="https://www.tiktok.com/@hookandchain2"
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7A5D33]"
                          />
                          <p className="text-[11px] text-stone-500 mt-1">With this box empty, the shop&apos;s usual TikTok link is shown.</p>
                        </div>

                        <div>
                          <label htmlFor="settings-social-etsy" className="block font-bold text-stone-700 mb-1">
                            Etsy link
                          </label>
                          <input
                            id="settings-social-etsy"
                            type="text"
                            value={socialEtsy}
                            onChange={(e) => setSocialEtsy(e.target.value)}
                            placeholder="https://www.etsy.com/shop/HookandChainStudio"
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7A5D33]"
                          />
                          <p className="text-[11px] text-stone-500 mt-1">With this box empty, the shop&apos;s usual Etsy link is shown.</p>
                        </div>

                        <div>
                          <label htmlFor="settings-social-pinterest" className="block font-bold text-stone-700 mb-1">
                            Pinterest link
                          </label>
                          <input
                            id="settings-social-pinterest"
                            type="text"
                            value={socialPinterest}
                            onChange={(e) => setSocialPinterest(e.target.value)}
                            placeholder="https://www.pinterest.com/yourname"
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7A5D33]"
                          />
                          <p className="text-[11px] text-stone-500 mt-1">With this box empty, no Pinterest link is shown.</p>
                        </div>

                        <div>
                          <label htmlFor="settings-social-facebook" className="block font-bold text-stone-700 mb-1">
                            Facebook link
                          </label>
                          <input
                            id="settings-social-facebook"
                            type="text"
                            value={socialFacebook}
                            onChange={(e) => setSocialFacebook(e.target.value)}
                            placeholder="https://www.facebook.com/yourpage"
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7A5D33]"
                          />
                          <p className="text-[11px] text-stone-500 mt-1">With this box empty, no Facebook link is shown.</p>
                        </div>
                      </div>

                      {socialInstagram && (
                        <div className="pt-2 flex items-center justify-between text-[11px] text-stone-600 bg-[#FAF8F5] p-2.5 rounded-lg border border-stone-200">
                          <span className="truncate">
                            Your Instagram link: <strong className="text-stone-900">{socialInstagram.startsWith("http") ? socialInstagram : `https://instagram.com/${socialInstagram.replace(/^@/, "")}`}</strong>
                          </span>
                          <a
                            href={socialInstagram.startsWith("http") ? socialInstagram : `https://instagram.com/${socialInstagram.replace(/^@/, "")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#7A5D33] hover:underline font-bold shrink-0 ml-2"
                          >
                            Open it
                          </a>
                        </div>
                      )}
                    </div>

                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-3">
                      <div>
                        <h4 className="text-sm font-bold text-stone-900">Bag picked first when you add a ready-made bag</h4>
                        <p className="text-xs text-stone-500 mt-0.5">
                          The add-a-bag form opens with this style already picked and lists it first. This is remembered on this device only, and changes as soon as you tap a style.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        {baseBagModels.map((bag) => {
                          const isSelected = defaultBaseBag === bag.id;
                          return (
                            <button
                              type="button"
                              key={bag.id}
                              aria-pressed={isSelected}
                              onClick={() => handleSelectDefaultBaseBag(bag.id)}
                              className={`p-3.5 rounded-xl border transition-all cursor-pointer text-left flex items-center justify-between gap-2 ${
                                isSelected
                                  ? "border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/20 shadow-xs"
                                  : "border-stone-200 hover:border-amber-300 bg-stone-50/60"
                              }`}
                            >
                              <span className="min-w-0">
                                <span className="block font-black text-stone-900 text-sm">{bag.name}</span>
                                <span className="block text-[11px] text-stone-500 leading-tight mt-0.5">{bag.desc}</span>
                              </span>
                              {isSelected && (
                                <span className="flex items-center gap-1 text-[11px] font-bold text-amber-900 shrink-0">
                                  <CheckCircle2 size={14} className="text-amber-600" />
                                  Picked first
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* First photo */}
                {activeTab === "hero" && (
                  <div className="space-y-6 animate-fadeIn">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-stone-200">
                      <div>
                        <h3 className="text-lg font-black text-stone-900 flex items-center gap-2">
                          <Eye size={20} className="text-[#7A5D33]" />
                          <span>First photo</span>
                        </h3>
                        <p className="text-xs text-stone-500 mt-0.5">
                          The photo customers see first on the home page. Pick one below, or paste a link to another photo.
                        </p>
                      </div>
                      </div>

                    {/* Live Preview & Active Configuration Card */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      
                      {/* Left: Exact Visual Patron Preview */}
                      <div className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-4 shadow-xs space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-stone-700">
                            How it looks on the home page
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
                          <div data-customer-preview className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white drop-shadow-md">
                            <span className="font-serif italic text-sm sm:text-base font-light truncate max-w-[65%]">
                              {heroTitle.trim() || BLANK_CAPTION}
                            </span>
                            <span className="text-[10px] bg-black/50 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/30 font-semibold shrink-0">
                              {heroBadge.trim() || BLANK_BADGE}
                            </span>
                          </div>
                        </div>

                        <p className="text-[11px] text-stone-500">
                          This preview changes as you type. Customers see the change once you save.
                        </p>
                      </div>

                      {/* Right: Custom Photo & Metadata Inputs */}
                      <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-5 shadow-xs space-y-4">
                        <h4 className="text-sm font-bold text-stone-900 border-b border-stone-100 pb-2">
                          Photo and caption
                        </h4>

                        <div>
                          <label htmlFor="settings-first-photo-link" className="block text-xs font-bold text-stone-700 mb-1">
                            Photo link
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              id="settings-first-photo-link"
                              data-testid="first-photo-link"
                              value={heroImageUrl}
                              onChange={(e) => {
                                setHeroImageUrl(e.target.value);
                                setHeroImageError(null);
                                setHeroTestSuccess(false);
                              }}
                              placeholder="https://res.cloudinary.com/..."
                              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7A5D33]"
                            />
                          </div>
                          {heroImageError && (
                            <p data-testid="first-photo-link-problem" role="alert" className="text-xs text-red-700 mt-1 font-medium">{heroImageError}</p>
                          )}
                          <p className="text-[11px] text-stone-500 mt-1">
                            Paste a link to the photo. It should start with https://.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-bold text-stone-700 mb-1">
                              Caption
                            </label>
                            <input
                              type="text"
                              value={heroTitle}
                              onChange={(e) => setHeroTitle(e.target.value)}
                              placeholder="e.g. Sam Clutch in Natural Linen"
                              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7A5D33]"
                            />
                            <p className="text-[11px] text-stone-500 mt-1">Shown over the photo. Left blank, customers see <span data-customer-preview>&ldquo;{BLANK_CAPTION}&rdquo;</span>.</p>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-stone-700 mb-1">
                              Small label
                            </label>
                            <input
                              type="text"
                              value={heroBadge}
                              onChange={(e) => setHeroBadge(e.target.value)}
                              placeholder="e.g. Customer favorite"
                              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7A5D33]"
                            />
                            <p className="text-[11px] text-stone-500 mt-1">Shown beside the caption. Left blank, customers see <span data-customer-preview>&ldquo;{BLANK_BADGE}&rdquo;</span>.</p>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-stone-700 mb-1">
                            Backup photo
                          </label>
                          <input
                            type="text"
                            value={heroFallbackImage}
                            onChange={(e) => setHeroFallbackImage(e.target.value)}
                            placeholder={DEFAULT_SAM_CLUTCH_IMAGE}
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7A5D33]"
                          />
                          <p className="text-[11px] text-stone-500 mt-1">Shown if the first photo can&apos;t load.</p>
                        </div>

                        <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
                          <button
                            type="button"
                            onClick={handleSaveHeroDirect}
                            data-testid="settings-save-first-photo"
                            disabled={isSavingHero}
                            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#1C1917] hover:bg-[#7A5D33] text-white font-bold text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                          >
                            {isSavingHero ? (
                              <>
                                <RefreshCw size={14} className="animate-spin" />
                                <span>Saving…</span>
                              </>
                            ) : (
                              <>
                                <Check size={14} />
                                <span>Save first photo</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                    </div>

                    {/* Photos to pick from */}
                    <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-stone-100">
                        <div>
                          <h4 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                            <span>Pick a photo</span>
                          </h4>
                          <p className="text-xs text-stone-500">
                            &ldquo;Preview&rdquo; shows a photo above without saving it. &ldquo;Use this photo&rdquo; saves it as the first photo straight away.
                          </p>
                        </div>
                        <span className="text-[11px] text-stone-500">
                          {studioHeroPresets.length} photos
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
                                  ? "border-[#7A5D33] bg-[#7A5D33]/5 ring-2 ring-[#7A5D33]/20 shadow-xs"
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
                                  <div className="absolute top-2 right-2 bg-[#7A5D33] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs flex items-center gap-1">
                                    <Check size={11} />
                                    <span>In the preview</span>
                                  </div>
                                )}
                              </div>

                              <div className="min-w-0">
                                <h5 className="font-bold text-xs text-stone-900 leading-snug">
                                  {preset.name}
                                </h5>
                                {preset.category && (
                                  <p className="text-[11px] text-stone-500 truncate mt-0.5">
                                    {preset.category}
                                  </p>
                                )}
                              </div>

                              <div className="pt-2 border-t border-stone-100 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSelectHeroPreset(preset)}
                                  aria-pressed={isCurrentlySelected}
                                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer text-center min-h-[36px] ${
                                    isCurrentlySelected
                                      ? "bg-[#7A5D33] text-white"
                                      : "bg-white hover:bg-stone-100 text-stone-800 border border-stone-200"
                                  }`}
                                >
                                  Preview
                                </button>
                                <button
                                  type="button"
                                  data-testid={`first-photo-use-${preset.id}`}
                                  disabled={isSavingHero}
                                  onClick={() => handleApplyHeroImmediately(preset)}
                                  className="py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer bg-stone-900 hover:bg-[#7A5D33] text-white whitespace-nowrap min-h-[36px] disabled:opacity-50"
                                >
                                  Use this photo
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                  </div>
                )}

                {/* About page */}
                {activeTab === "story" && (
                  <div className="space-y-8 animate-fadeIn">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-stone-200">
                      <div>
                        <h3 className="text-lg font-black text-stone-900 flex items-center gap-2">
                          <Heart size={20} className="text-[#7A5D33]" />
                          <span>About page</span>
                        </h3>
                        <p className="text-xs text-stone-500 mt-0.5">
                          The photo of the maker and the customer quotes shown on the About page.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveStory}
                        data-testid="settings-save-story"
                        disabled={isSaving}
                        className="px-4 py-2 bg-[#7A5D33] hover:bg-[#006666] text-white rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                      >
                        <Check size={14} />
                        <span>Save About page</span>
                      </button>
                    </div>

                    {/* Photo of the maker */}
                    <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-2xs space-y-4">
                      <div className="flex items-center gap-2">
                        <Camera size={16} className="text-[#7A5D33]" />
                        <h4 className="text-sm font-black text-stone-900">
                          Photo of the maker
                        </h4>
                      </div>
                      <p className="text-xs text-stone-600 leading-relaxed">
                        Shown beside your story on the About page. Paste a link to the photo.
                      </p>

                      <div className="flex flex-col sm:flex-row gap-4 items-start">
                        <div className="w-28 h-36 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0 relative shadow-inner">
                          <img
                            src={makerPhotoUrl || 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789077932/Clutch_handle_beige.jpg'}
                            alt="Preview of the maker photo"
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
                            <label htmlFor="settings-maker-photo-link" className="block text-xs font-bold text-stone-700 mb-1">
                              Photo link
                            </label>
                            <input
                              id="settings-maker-photo-link"
                              type="url"
                              value={makerPhotoUrl}
                              onChange={(e) => setMakerPhotoUrl(e.target.value)}
                              placeholder="https://res.cloudinary.com/..."
                              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-[#7A5D33]"
                            />
                          </div>

                          <div className="flex flex-wrap gap-2 pt-1">
                            <span className="text-[11px] font-bold text-stone-500 self-center">Or use a bag photo:</span>
                            <button
                              type="button"
                              onClick={() => setMakerPhotoUrl('https://res.cloudinary.com/k8ue88kp/image/upload/v1789077932/Clutch_handle_beige.jpg')}
                              className="px-2.5 py-1 text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-800 rounded border border-stone-200 transition-colors font-medium cursor-pointer"
                            >
                              Sam Clutch in beige
                            </button>
                            <button
                              type="button"
                              onClick={() => setMakerPhotoUrl('https://res.cloudinary.com/k8ue88kp/image/upload/v1789265220/IMG_2287_1.jpg')}
                              className="px-2.5 py-1 text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-800 rounded border border-stone-200 transition-colors font-medium cursor-pointer"
                            >
                              Sam Clutch in dark green
                            </button>
                            <button
                              type="button"
                              onClick={() => setMakerPhotoUrl('https://res.cloudinary.com/k8ue88kp/image/upload/v1789295753/IMG_2274_1.jpg')}
                              className="px-2.5 py-1 text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-800 rounded border border-stone-200 transition-colors font-medium cursor-pointer"
                            >
                              Chelsea in leopard
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Customer quotes */}
                    <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-2xs space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Quote size={16} className="text-[#7A5D33]" />
                          <h4 className="text-sm font-black text-stone-900">
                            Customer quotes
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
                          <span>Add a quote</span>
                        </button>
                      </div>

                      <div className="p-3 bg-amber-50/70 border border-amber-200/60 rounded-xl text-xs text-amber-950 flex items-start gap-2">
                        <Info size={15} className="text-amber-700 shrink-0 mt-0.5" />
                        <span>
                          Quotes show near the bottom of the About page. With no quotes here, that part of the page is hidden. These are separate from the reviews customers send in, which are on the Reviews screen.
                        </span>
                      </div>

                      {testimonials.length === 0 ? (
                        <div className="py-8 text-center border-2 border-dashed border-stone-200 rounded-xl space-y-2">
                          <p className="text-xs text-stone-500 font-medium">No quotes yet.</p>
                          <p className="text-[11px] text-stone-500">Use &ldquo;Add a quote&rdquo; to add the first one.</p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {testimonials.map((t, idx) => (
                            <div
                              key={t.id || idx}
                              className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-3 relative group"
                            >
                              <div className="flex items-center justify-between border-b border-stone-200/80 pb-2">
                                <span className="text-xs font-bold text-stone-700">
                                  Quote {idx + 1}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTestimonials(testimonials.filter((_, i) => i !== idx));
                                  }}
                                  className="text-stone-400 hover:text-red-600 transition-colors p-1 rounded hover:bg-white cursor-pointer"
                                  title="Remove this quote"
                                  aria-label={`Remove quote ${idx + 1}`}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                                    Customer&apos;s name or initials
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
                                    className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded bg-white focus:outline-none focus:border-[#7A5D33]"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                                    Photo link (optional)
                                  </label>
                                  <input
                                    type="url"
                                    value={t.photoUrl || ''}
                                    onChange={(e) => {
                                      const updated = [...testimonials];
                                      updated[idx] = { ...updated[idx], photoUrl: e.target.value };
                                      setTestimonials(updated);
                                    }}
                                    placeholder="https://..."
                                    className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded bg-white focus:outline-none focus:border-[#7A5D33]"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="block text-[11px] font-bold text-stone-700 mb-1">
                                  What they said
                                </label>
                                <textarea
                                  rows={2}
                                  value={t.quote}
                                  onChange={(e) => {
                                    const updated = [...testimonials];
                                    updated[idx] = { ...updated[idx], quote: e.target.value };
                                    setTestimonials(updated);
                                  }}
                                  placeholder="e.g. I carry it everywhere. The stitching is beautiful."
                                  className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded bg-white focus:outline-none focus:border-[#7A5D33] resize-y"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Custom order steps */}
                {activeTab === "commission_steps" && (
                  <div className="space-y-6 animate-fadeIn">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-black text-stone-900">Custom order steps</h3>
                        <p className="text-xs text-stone-500 mt-0.5">
                          What a customer is asked when they order a custom bag, in this order. Each step has options to pick from, and an option can add to the price.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {commissionSteps.length === 0 && (
                          <button
                            type="button"
                            data-testid="add-example-steps"
                            disabled={isAddingExampleSteps}
                            onClick={() => setAskAboutExampleSteps(true)}
                            className="px-3 py-1.5 bg-amber-100 text-amber-900 rounded-lg text-xs font-bold hover:bg-amber-200 transition-colors cursor-pointer disabled:opacity-50 min-h-[36px]"
                          >
                            {isAddingExampleSteps ? "Adding…" : "Add example steps"}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Show the steps for one bag */}
                    <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-black text-stone-900">
                            Show the steps for
                          </span>
                          <p className="text-[11px] text-stone-500 mt-0.5">
                            Pick a bag to see only the steps its customers are asked.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          data-testid="step-filter-all"
                          aria-pressed={activeRecipeFilter === "all"}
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
                          All bags
                        </button>
                        {baseBagModels.map(model => (
                          <button
                            key={model.id}
                            type="button"
                            data-testid={`step-filter-${model.id}`}
                            aria-pressed={activeRecipeFilter === model.id}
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
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Add a step */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-stone-900 text-white flex items-center justify-center font-bold text-xs">
                          +
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-stone-900">Add a step</h4>
                          <p className="text-xs text-stone-500">For example: bottom style, handle or lining.</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="settings-new-step-name" className="block text-[11px] font-bold text-stone-700 mb-1">Step name</label>
                          <input 
                            type="text" 
                            id="settings-new-step-name"
                            data-testid="step-title-input"
                            value={newStepTitle}
                            onChange={(e) => setNewStepTitle(e.target.value)}
                            placeholder="e.g. Bottom style"
                            className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-sm font-bold text-stone-800 outline-none focus:border-stone-400"
                          />
                        </div>
                        <div>
                          <label htmlFor="settings-new-step-picks" className="block text-[11px] font-bold text-stone-700 mb-1">How many options can a customer pick?</label>
                          <select 
                            id="settings-new-step-picks"
                            value={newStepType}
                            onChange={(e) => setNewStepType(e.target.value as "single" | "multi")}
                            className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-sm font-bold text-stone-800 outline-none focus:border-stone-400 cursor-pointer"
                          >
                            <option value="single">One</option>
                            <option value="multi">More than one</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <span className="block text-[11px] font-bold text-stone-700 mb-1">
                          Which bags is this step for? <span className="text-[11px] text-stone-500 font-normal">(pick one or more)</span>
                        </span>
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
                            All bags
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
                                {m.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label htmlFor="settings-new-step-note" className="block text-[11px] font-bold text-stone-700 mb-1">Note for the customer (optional)</label>
                        <input 
                          type="text" 
                          id="settings-new-step-note"
                          value={newStepDesc}
                          onChange={(e) => setNewStepDesc(e.target.value)}
                          placeholder="e.g. Pick the shape of the base"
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
                          <span>The customer must answer this step</span>
                        </label>

                        <button 
                          type="button"
                          data-testid="step-add"
                          disabled={isAddingStep}
                          onClick={handleCreateStep}
                          className="px-4 py-2 bg-stone-900 text-white rounded-xl text-xs font-bold hover:bg-stone-800 transition-colors cursor-pointer flex items-center gap-1.5"
                        >
                          <Plus size={14} />
                          <span>{isAddingStep ? "Adding…" : "Add step"}</span>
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
                                {activeRecipeFilter === "all" ? "No steps yet" : `No steps for "${baseBagModels.find(b => b.id === activeRecipeFilter)?.name || activeRecipeFilter}"`}
                              </div>
                              <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1 mb-4">
                                {activeRecipeFilter === "all" 
                                  ? 'Add your first step above, or use "Add example steps" to start from three examples you can change.'
                                  : 'Add a step above and pick this bag for it, or choose "All bags" to see every step.'}
                              </p>
                            </div>
                          );
                        }

                        return filteredSteps.map((stepItem, stepIdx) => (
                          <div 
                            key={stepItem.id}
                            data-testid={`step-row-${stepItem.id}`}
                            className="bg-white border border-stone-200 rounded-xl overflow-hidden shadow-xs"
                          >
                            {/* Step Header */}
                            <div className="p-4 bg-stone-50/80 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="flex items-start sm:items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-stone-900 text-white flex items-center justify-center text-xs font-black shrink-0">
                                  {stepIdx + 1}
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
                                              All bags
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
                                      {stepItem.selectionType === 'multi' ? 'Pick several' : 'Pick one'}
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
                                  data-testid={`step-up-${stepItem.id}`}
                                  onClick={() => handleMoveStep(stepItem.id, filteredSteps[stepIdx - 1]?.id)}
                                  disabled={stepIdx === 0}
                                  title="Move up"
                                  aria-label={`Move the step ${stepItem.title} up`}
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
                                  data-testid={`step-down-${stepItem.id}`}
                                  onClick={() => handleMoveStep(stepItem.id, filteredSteps[stepIdx + 1]?.id)}
                                  disabled={stepIdx === filteredSteps.length - 1}
                                  title="Move down"
                                  aria-label={`Move the step ${stepItem.title} down`}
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
                                  data-testid={`step-delete-${stepItem.id}`}
                                  onClick={() => setStepToDelete(stepItem)}
                                  title="Delete step"
                                  aria-label={`Delete the step ${stepItem.title}`}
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
                                    <label className="block text-[11px] font-bold text-stone-600 mb-1">Step name</label>
                                    <input 
                                      type="text"
                                      value={editStepTitle}
                                      onChange={(e) => setEditStepTitle(e.target.value)}
                                      placeholder="Step name"
                                      aria-label="Step name"
                                      className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-bold text-stone-900"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-bold text-stone-600 mb-1">Note for the customer</label>
                                    <input 
                                      type="text"
                                      value={editStepDesc}
                                      onChange={(e) => setEditStepDesc(e.target.value)}
                                      placeholder="Note for the customer"
                                      aria-label="Note for the customer"
                                      className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs text-stone-700"
                                    />
                                  </div>
                                </div>
                                <div>
                                  <span className="block text-[11px] font-bold text-stone-600 mb-1">
                                    Which bags is this step for? <span className="text-stone-500 font-normal">(pick one or more)</span>
                                  </span>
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
                                      All bags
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
                                          {m.name}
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
                                    Save step
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Step Options Table / List */}
                            <div className="p-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-stone-600">
                                  Options ({stepItem.options?.length || 0})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setActiveStepForOption(activeStepForOption === stepItem.id ? null : stepItem.id)}
                                  className="text-xs font-bold text-stone-900 hover:text-amber-800 flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus size={13} />
                                  <span>Add an option</span>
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
                                      placeholder="Option name, such as Oval base"
                                      aria-label="Option name"
                                      className="bg-white border border-stone-200 rounded-lg px-3 py-1.5 text-xs font-bold text-stone-800 outline-none"
                                    />
                                    <div className="relative">
                                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400 text-xs font-bold">$</span>
                                      <input 
                                        type="number" 
                                        value={newOptionSurcharge}
                                        onChange={(e) => setNewOptionSurcharge(e.target.value)}
                                        placeholder="Extra cost (0 if included)"
                                        aria-label="Extra cost in dollars"
                                        step="any"
                                        min="0"
                                        className="w-full bg-white border border-stone-200 rounded-lg pl-6 pr-2 py-1.5 text-xs font-bold text-stone-800 outline-none"
                                      />
                                    </div>
                                    <input 
                                      type="text" 
                                      value={newOptionBadge}
                                      onChange={(e) => setNewOptionBadge(e.target.value)}
                                      placeholder="Small label, such as Popular (optional)"
                                      aria-label="Small label (optional)"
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
                                            setOptionImageError("That is a photo pasted as data, which the shop can't use. Paste a link to the photo instead (it starts with https://).");
                                          } else {
                                            setOptionImageError(null);
                                          }
                                        }}
                                        placeholder="Photo link (optional)"
                                        aria-label="Photo link (optional)"
                                        className={`flex-1 bg-white border ${optionImageError ? "border-rose-400 bg-rose-50/40" : "border-stone-200"} rounded-lg px-3 py-1.5 text-xs text-stone-700 outline-none`}
                                      />
                                      <button 
                                        type="button"
                                        onClick={() => handleAddOptionToStep(stepItem.id)}
                                        className="px-3 py-1.5 bg-stone-900 text-white rounded-lg text-xs font-bold hover:bg-stone-800 cursor-pointer shrink-0"
                                      >
                                        Add option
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
                                  No options yet. Use &ldquo;Add an option&rdquo; to give customers something to pick.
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
                                              {opt.surcharge > 0 ? `+${dollars(opt.surcharge)}` : "Included"}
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
                                                  title={`${count} ${count === 1 ? 'customer is' : 'customers are'} on the wait list for this option`}
                                                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border transition-colors ${
                                                    count > 0 
                                                      ? 'bg-amber-50 text-amber-900 border-amber-300 ring-1 ring-amber-200' 
                                                      : 'bg-stone-100 text-stone-500 border-stone-200'
                                                  }`}
                                                >
                                                  <Users size={10} className={count > 0 ? 'text-amber-700' : 'text-stone-400'} />
                                                  <span>{count} waiting</span>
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
                                          aria-checked={opt.isActive !== false}
                                          data-testid={`option-toggle-${opt.id}`}
                                          onClick={() => handleToggleOptionActive(stepItem.id, opt.id)}
                                          title={opt.isActive !== false ? "Customers can pick this option. Tap to mark it not available." : "Customers see this option greyed out and can join its wait list. Tap to make it available."}
                                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-stone-200/60 transition-all cursor-pointer border border-stone-200/80 bg-white"
                                        >
                                          <span className={`text-[11px] font-extrabold ${opt.isActive !== false ? 'text-amber-800' : 'text-stone-500'}`}>
                                            {opt.isActive !== false ? "Available" : "Not available"}
                                          </span>
                                          <span className={`relative inline-flex h-4 w-7 shrink-0 rounded-full transition-colors duration-200 ease-in-out ${
                                            opt.isActive !== false ? 'bg-amber-500' : 'bg-stone-300'
                                          }`}>
                                            <span className={`inline-block h-3 w-3 m-0.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                                              opt.isActive !== false ? 'translate-x-3' : 'translate-x-0'
                                            }`} />
                                          </span>
                                        </button>

                                        <button 
                                          type="button"
                                          data-testid={`option-delete-${opt.id}`}
                                          onClick={() => handleDeleteOptionFromStep(stepItem.id, opt.id)}
                                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                          title="Delete option"
                                          aria-label={`Delete the option ${opt.name}`}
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

                {/* Backups */}
                {activeTab === "system" && (
                  <div className="space-y-6 animate-fadeIn">
                    <h3 className="text-lg font-black text-stone-900">Backups</h3>

                    <div
                      data-testid="automatic-backups-section"
                      className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-bold text-stone-900">Backups of the whole shop</h4>
                          <p className="text-xs text-stone-500 mt-0.5 max-w-prose">
                            A backup is a copy of your orders, yarn colours and supplies, custom order styles, bookkeeping, reviews and settings. The shop makes one by itself about once a day and keeps the last 14 days.
                          </p>
                          <p data-testid="last-backup-timestamp" className="text-xs text-stone-600 mt-2">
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
                                : "none yet"}
                            </strong>
                          </p>
                        </div>
                        <button
                          type="button"
                          data-testid="run-manual-backup-btn"
                          onClick={handleRunServerBackup}
                          disabled={isRunningBackup}
                          className="flex items-center gap-1.5 px-3.5 py-2 bg-[#1C1814] hover:bg-[#7A5D33] text-white rounded-lg text-xs font-bold cursor-pointer transition-colors disabled:opacity-50 min-h-[40px]"
                        >
                          <RefreshCw size={13} className={isRunningBackup ? "animate-spin" : ""} />
                          <span>{isRunningBackup ? "Backing up…" : "Back up now"}</span>
                        </button>
                      </div>

                      {recentBackups.length === 0 ? (
                        <div className="py-4 text-center text-xs text-stone-500 bg-stone-50 rounded-lg border border-stone-200">
                          No backups to show yet. Press &ldquo;Back up now&rdquo; to make one.
                        </div>
                      ) : (
                        <div
                          data-testid="recent-backups-list"
                          className="max-h-60 overflow-y-auto divide-y divide-stone-200 bg-white rounded-lg border border-stone-200"
                        >
                          {recentBackups.map((bk) => {
                            const madeOn = new Date(bk.createdAt).toLocaleString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                              hour: "numeric",
                              minute: "2-digit",
                            });
                            return (
                              <div
                                key={bk.filename}
                                data-testid={`backup-row-${bk.filename}`}
                                className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-bold text-stone-900">{madeOn}</div>
                                  <div className="text-[11px] text-stone-500">
                                    {(Number(bk.sizeBytes || 0) / 1024).toFixed(1)} KB
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  data-testid="download-backup-btn"
                                  aria-label={`Download the backup from ${madeOn}`}
                                  onClick={() => handleDownloadServerBackup(bk.filename)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-[#7A5D33] text-white text-[11px] font-bold transition-colors cursor-pointer shrink-0 min-h-[36px]"
                                >
                                  <Download size={12} />
                                  <span>Download</span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div>
                        <h4 className="text-sm font-bold text-stone-900">Settings file</h4>
                        <p className="text-xs text-stone-500 mt-0.5 max-w-prose">
                          A small file with your deposit percentage, hourly rate and the bag picked first, plus the yarn colours and supplies list as this device last saw it. It is not a backup of the whole shop; the backups above are.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          data-testid="download-settings-file"
                          onClick={handleExportBackup}
                          className="flex items-center gap-1.5 px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors min-h-[40px]"
                        >
                          <Download size={14} /> Download settings file
                        </button>
                        <input
                          type="file"
                          accept=".json"
                          ref={fileInputRef}
                          onChange={handleImportBackup}
                          className="hidden"
                        />
                        <button
                          type="button"
                          data-testid="load-settings-file"
                          onClick={() => fileInputRef.current?.click()}
                          className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 rounded-lg text-xs font-bold cursor-pointer transition-colors min-h-[40px]"
                        >
                          <Upload size={14} /> Load a settings file
                        </button>
                      </div>
                      <p className="text-[11px] text-stone-500 max-w-prose">
                        Loading a file fills in this screen and replaces the yarn colours and supplies list this device remembers. Nothing is saved until you press &ldquo;Save settings&rdquo;.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-4 sm:px-6 py-4 bg-stone-50 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="min-w-0 flex-1">
              {toast && (
                <span
                  data-testid="settings-message"
                  data-tone={toastIsProblem ? "error" : "ok"}
                  role={toastIsProblem ? "alert" : "status"}
                  className={`font-bold text-xs px-3 py-1.5 rounded-lg animate-fadeIn flex items-start gap-1.5 border ${
                    toastIsProblem
                      ? "text-rose-900 bg-rose-50 border-rose-300"
                      : "text-emerald-800 bg-emerald-100 border-emerald-300"
                  }`}
                >
                  {toastIsProblem
                    ? <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                    : <CheckCircle2 size={14} className="shrink-0 mt-0.5" />}
                  <span>{toast}</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 shrink-0 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-stone-600 hover:text-stone-900 font-bold text-xs cursor-pointer min-h-[40px]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleSave}
                data-testid="settings-save"
                disabled={isSaving}
                className="flex items-center gap-2 bg-[#1C1814] hover:bg-[#7A5D33] text-white px-6 py-2.5 rounded-xl font-bold text-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSaving && <RefreshCw size={16} className="animate-spin" />}
                Save settings
              </button>
            </div>
          </div>
        </div>
      </div>

      {stepToDelete && (
        <div
          className="fixed inset-0 z-[100000] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setStepToDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-step-title"
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-stone-200 p-6 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="delete-step-title" className="font-serif text-lg font-bold text-stone-900 mb-3">
              Delete the step &ldquo;{stepToDelete.title}&rdquo;?
            </h3>
            <div className="bg-stone-50 rounded-xl p-3.5 border border-stone-200 text-xs text-stone-700 mb-5 leading-relaxed space-y-2">
              <p>
                {(stepToDelete.options?.length || 0) > 0
                  ? `Customers will no longer be asked this when they order a custom bag, and its ${stepToDelete.options.length === 1 ? "one option goes" : `${stepToDelete.options.length} options go`} with it.`
                  : "Customers will no longer be asked this when they order a custom bag."}
              </p>
              <p className="font-semibold text-stone-900">This can&apos;t be undone.</p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setStepToDelete(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-100 border border-stone-200 transition-colors cursor-pointer min-h-[44px]"
              >
                Keep the step
              </button>
              <button
                type="button"
                data-testid="confirm-delete-step"
                onClick={() => handleDeleteStep(stepToDelete)}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer shadow-xs min-h-[44px]"
              >
                Delete step
              </button>
            </div>
          </div>
        </div>
      )}

      {askAboutExampleSteps && (
        <div
          className="fixed inset-0 z-[100000] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setAskAboutExampleSteps(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="example-steps-title"
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-stone-200 p-6 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="example-steps-title" className="font-serif text-lg font-bold text-stone-900 mb-3">
              Add example steps?
            </h3>
            <div className="bg-stone-50 rounded-xl p-3.5 border border-stone-200 text-xs text-stone-700 mb-5 leading-relaxed space-y-2">
              <p>
                This adds {STARTER_ORDER_STEPS.length} steps to the custom order page: {STARTER_ORDER_STEPS.map((step) => step.title).join(", ")}.
              </p>
              <p>
                Customers see them straight away, with made-up options and prices such as &ldquo;{STARTER_ORDER_STEPS[0].options[1].name}&rdquo; for ${STARTER_ORDER_STEPS[0].options[1].surcharge} extra. Change them to what you really offer, or delete the ones you don&apos;t need.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setAskAboutExampleSteps(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-100 border border-stone-200 transition-colors cursor-pointer min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="confirm-add-example-steps"
                onClick={handleAddExampleSteps}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-stone-900 hover:bg-stone-800 text-white transition-colors cursor-pointer shadow-xs min-h-[44px]"
              >
                Add example steps
              </button>
            </div>
          </div>
        </div>
      )}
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

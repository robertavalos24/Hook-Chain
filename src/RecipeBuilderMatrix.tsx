import * as React from 'react';
import { useState, useMemo, useEffect } from "react";
import * as ReactDOM from "react-dom/client";
import { CLOUDINARY_CLOUD_NAME, getCloudinaryImageUrl } from "./utils/cloudinary";
import { updateFirestoreRecipe, deleteFirestoreRecipe } from "./lib/firebase";
import { DEFAULT_SAM_CLUTCH_IMAGE } from "./lib/constants";

export interface MaterialItem {
  id: string;
  name: string;
  category: string;
  unit: string;
  quantity?: number | string;
  currentStock?: number | string;
  cost?: number | string;
  unitPrice?: number | string;
  reorderPoint?: number;
  color?: string;
  supplier?: string;
}

export interface RecipeMaterialSpec {
  materialId: string;
  quantity: number | string;
  notes?: string;
  isIncluded?: boolean; // When true, material cost is absorbed/included in base model price (COGS excluded)
}

export interface RecipeItem {
  id: string;
  name: string;
  isMasterRecipe?: boolean;
  modelType?: string;
  description?: string;
  retailPrice?: number | string;
  surcharge?: number | string;
  estimatedHours?: number | string;
  hookSize?: string;
  gauge?: string;
  stitchPattern?: string;
  dimensions?: string;
  materials?: RecipeMaterialSpec[];
  materialsCost?: number;
  laborCost?: number;
  difficulty?: "Beginner" | "Intermediate" | "Advanced" | "Master Artisan";
  collection?: string;
  category?: string;
  instructions?: string;
  imageUrl?: string;
  galleryImages?: string[];
  coverImageOverride?: string;
  defaultVariation?: string;
  isHidden?: boolean;
  isProductionReady?: boolean;
  isLocked?: boolean;
  notes?: string;
  tags?: string[];
  variationPhotos?: Record<string, string>;
  baselineSkeinsByVariation?: Record<string, number>;
  variationDimensions?: Record<string, string>; // Internal workshop dimensions per variation slot (admin-only)
  yarnVariants?: Array<{
    id?: string;
    name: string;
    yarnQuantity?: number;
    retailPrice?: number;
    description?: string;
    dimensions?: string;
    isDefault?: boolean;
    imageUrl?: string;
  }>;
  hardwareKit?: {
    swivelClasps?: number;
    oRings?: number;
    chainLengthCm?: number;
    magneticSnaps?: number;
    studFeet?: number;
  };
}

export interface HandleTagItem {
  id: string;
  name: string;
  description: string;
  category?: "Handle" | "Strap" | "Specialty";
}

export const DEFAULT_HANDLE_TAGS: HandleTagItem[] = [
  {
    id: "tag-top-handles",
    name: "Top Handles",
    description: "Short, structured handles meant to be held in the hand or draped over the forearm. They offer a classic, formal look.",
    category: "Handle"
  },
  {
    id: "tag-shoulder-straps",
    name: "Shoulder Straps",
    description: "Longer straps designed to loop comfortably over one shoulder for everyday use.",
    category: "Strap"
  },
  {
    id: "tag-crossbody-straps",
    name: "Crossbody Straps",
    description: "Long, adjustable straps worn across the upper body to evenly distribute weight and provide hands-free convenience.",
    category: "Strap"
  },
  {
    id: "tag-flat-handles",
    name: "Flat Handles",
    description: "Flat handles offer a traditional, sleek profile, comfortable for palm or forearm carry.",
    category: "Handle"
  },
  {
    id: "tag-rolled-handles",
    name: "Rolled Handles",
    description: "Thicker, rounded, and padded handles for a soft, comfortable grip in the hand.",
    category: "Handle"
  },
  {
    id: "tag-wrist-straps",
    name: "Wrist Straps",
    description: "Short loops attached to small clutches or pouches for secure, hand-held carrying.",
    category: "Strap"
  },
  {
    id: "tag-convertible-straps",
    name: "Convertible / Adjustable Straps",
    description: "Multi-functional straps that lengthen, shorten, or detach using clips to switch between a shoulder bag and a crossbody.",
    category: "Specialty"
  }
];

export interface RecipeBuilderMatrixProps {
  recipes?: RecipeItem[];
  materials?: MaterialItem[];
  onSelectRecipe?: (recipeId: string) => void;
  onUpdateRecipe?: (recipeOrId: any, updatedData?: any) => void;
  onAddRecipe?: (recipe: RecipeItem) => void;
  onDeleteRecipe?: (recipeId: string) => void;
  onToggleHide?: (recipeId: string) => void;
}

// Client-side image compressor: converts uploaded files (from camera/storage) to optimized base64
export const compressImageFile = (
  file: File,
  maxWidth = 1200,
  maxHeight = 1200,
  quality = 0.85
): Promise<string> => {
  return new Promise((resolve, reject) => {
    if (file.type === "image/svg+xml") {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => resolve(e.target?.result as string);
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

// Safe record sanitizer: extracts clean string URLs and rejects corrupted or nested objects, preserving variation keys even if the photo is not yet linked
export const cleanPhotosRecord = (input: any): Record<string, string> => {
  const result: Record<string, string> = {};
  if (!input || typeof input !== "object") return result;

  for (const [k, v] of Object.entries(input)) {
    if (!k || k === "variationPhotos" || k === "imageUrl" || k === "__primary__") continue;
    const cleanKey = k.trim();
    if (!cleanKey) continue;

    if (typeof v === "string") {
      result[cleanKey] = v.trim();
    } else if (v && typeof v === "object" && typeof (v as any).url === "string") {
      result[cleanKey] = (v as any).url.trim();
    } else {
      result[cleanKey] = "";
    }
  }
  return result;
};

// Known obsolete duplicate recipe IDs that should never be re-introduced
const OBSOLETE_RECIPE_IDS = new Set([
  "r1787629292060", // The Sam Clutch $5 placeholder
  "r1789714210701", // Malformed untitled recipe
  "r1787630717232", // Sam Clutch - No Handle $5 test
  "r1787635681631", // Sam Clutch w/Nicole Sequins $5 test
  "r1787650184274", // Sam Clutch w/ Courtney Fringe $5 test
  "r1787729257298", // Sam Clutch w/Sequins No Handle $5 test
  "r1787921575043", // Sam Clutch With Handle Sequin Fringe $5 test
  "r1787923810184", // Sam Clutch No Handle Fringe $5 test
  "r1787924002319", // Sam Clutch No Handle Fringe Sequins $5 test
  "r1789684504125", // Duplicate Top Handle
  "r1789684525775", // Duplicate Top Handle
  "r1789684535917", // Duplicate Top Handle
  "r1789684561864", // Duplicate Top Handle
  "r1789685110242", // Duplicate Top Handle
  "r1787629183219", // Chelsea - Test
  "r1787629226507", // Chelsea Mini - Test
  "r1787632058688", // Nicole - Sequins OLD
]);

// Master unified recipes for Hook & Chain
const MASTER_SPEC_RECIPES: RecipeItem[] = [
  {
    id: "rec-sam-clutch-master",
    name: "The Sam Clutch",
    isMasterRecipe: true,
    isProductionReady: true,
    imageUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789077932/Clutch_handle_beige.jpg",
    coverImageOverride: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789077932/Clutch_handle_beige.jpg",
    modelType: "Envelope Clutch",
    collection: "Sam Clutch Line",
    retailPrice: 95,
    estimatedHours: 2.5,
    hookSize: "7.0mm",
    gauge: "11 sts x 10 rows = 4 in (10cm)",
    stitchPattern: "Herringbone half-double crochet envelope with structured base",
    dimensions: "10\" W x 5.5\" H x 1.5\" D",
    difficulty: "Intermediate",
    description: "Signature envelope silhouette. Available in Tight Stitch (rigid body) or Loose Stitch (flexible high-capacity carry). All yarn colors and specialty tiers are selected à la carte by customers.",
    tags: ["Wrist Straps", "Top Handles"],
    variationPhotos: {},
    baselineSkeinsByVariation: {},
    variationDimensions: {
      "Tight Stitch": "10\" W x 5.5\" H x 1.5\" D",
      "Loose Stitch": "11\" W x 6.5\" H x 2\" D",
    },
    materials: [
      { materialId: "mat-yarn-tshirt-standard", quantity: 2.0, notes: "Baseline 5mm T-Shirt Yarn (Polyester Blend) (Colors & Tiers selected à la carte by customer)" },
      { materialId: "mat-hw-snap-mag", quantity: 1, notes: "High-power concealed magnetic clasp" },
      { materialId: "mat-hw-swivel-brass", quantity: 1, notes: "Wristlet swivel trigger clip" },
      { materialId: "mat-hw-oring-brass", quantity: 1, notes: "Anchor ring for wrist loop" },
    ],
    hardwareKit: {
      swivelClasps: 1,
      oRings: 1,
      chainLengthCm: 0,
      magneticSnaps: 1,
      studFeet: 0,
    }
  },
  {
    id: "rec-chelsea-oval-tote",
    name: "The Chelsea",
    isMasterRecipe: true,
    isProductionReady: true,
    modelType: "Oval Base Tote",
    collection: "Chelsea Collection",
    retailPrice: 130,
    estimatedHours: 4.5,
    hookSize: "9.0mm",
    gauge: "8 sts x 7 rows = 4 in (10cm) in waistcoat stitch",
    stitchPattern: "Waistcoat knit-look stitch on reinforced oval base with crab stitch border",
    dimensions: "13.5\" W x 10\" H x 5\" D",
    difficulty: "Intermediate",
    description: "Flagship Hook & Chain tote. Handcrafted slow-fashion tote with reinforced oval base.",
    tags: ["Top Handles", "Shoulder Straps", "Rolled Handles"],
    imageUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789295593/Chelsea_Beige.jpg",
    coverImageOverride: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789295593/Chelsea_Beige.jpg",
    variationPhotos: {},
    baselineSkeinsByVariation: {},
    variationDimensions: {
      "Standard": "13.5\" W x 10\" H x 5\" D",
      "Double": "16\" W x 12\" H x 6\" D",
      "MINI": "8.5\" W x 6.5\" H x 3.5\" D",
    },
    materials: [
      { materialId: "mat-yarn-tshirt-standard", quantity: 3.0, notes: "Baseline Chunky T-Shirt Yarn (Polyester Blend) (Colors & Tiers selected à la carte by customer)" },
      { materialId: "mat-hw-swivel-brass", quantity: 2, notes: "Heavy-duty brass swivel clasps" },
      { materialId: "mat-hw-oring-brass", quantity: 2, notes: "32mm cast solid brass O-rings" },
      { materialId: "mat-hw-snap-mag", quantity: 1, notes: "18mm concealed magnetic snap" },
      { materialId: "mat-hw-feet-brass", quantity: 4, notes: "Protective brass dome stud feet" },
    ],
    hardwareKit: {
      swivelClasps: 2,
      oRings: 2,
      chainLengthCm: 0,
      magneticSnaps: 1,
      studFeet: 4,
    }
  }
];

export function RecipeBuilderMatrix({
  recipes = [],
  materials = [],
  onSelectRecipe,
  onUpdateRecipe,
  onAddRecipe,
  onDeleteRecipe,
}: RecipeBuilderMatrixProps) {
  const [selectedCollection, setSelectedCollection] = useState<string>("all");
  const [marginFilter, setMarginFilter] = useState<"all" | "healthy" | "moderate" | "low">("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [showSimulator, setShowSimulator] = useState<boolean>(false);
  const [showGuidance, setShowGuidance] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [storageVersion, setStorageVersion] = useState<number>(0);
  const [pendingDeleteRecipe, setPendingDeleteRecipe] = useState<{ id: string; name: string } | null>(null);

  // Handle & Strap Tags state with localStorage persistence
  const [handleTags, setHandleTags] = useState<HandleTagItem[]>(() => {
    try {
      const raw = localStorage.getItem("hc_handle_tags");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_HANDLE_TAGS;
  });

  const [showTagManager, setShowTagManager] = useState<boolean>(false);
  const [editTagId, setEditTagId] = useState<string | null>(null);
  const [editTagName, setEditTagName] = useState<string>("");
  const [editTagDesc, setEditTagDesc] = useState<string>("");
  const [editTagCategory, setEditTagCategory] = useState<"Handle" | "Strap" | "Specialty">("Handle");

  const [newTagName, setNewTagName] = useState<string>("");
  const [newTagDesc, setNewTagDesc] = useState<string>("");
  const [newTagCategory, setNewTagCategory] = useState<"Handle" | "Strap" | "Specialty">("Handle");
  const [tagSearchQuery, setTagSearchQuery] = useState<string>("");

  // ONE-TIME CLEANUP & DIRECT FIRESTORE HYDRATION
  useEffect(() => {
    try {
      localStorage.removeItem("hc_recipe_photos");
      localStorage.removeItem("hc_auto_snapshot");
      localStorage.removeItem("hc_snapshot_time");
      localStorage.removeItem("hc_quick_add_items");
    } catch (e) {
      console.warn("Storage cleanup notice:", e);
    }

    // Passive hydration from atelier recipes API (does not trigger mutation writes)
    fetch("/api/recipes")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.data) && data.data.length > 0) {
          try {
            localStorage.setItem("hc_recipes", JSON.stringify(data.data));
            window.dispatchEvent(new CustomEvent("hc_recipes_updated", { detail: data.data }));
          } catch (_) {}
        }
      })
      .catch((err) => console.warn("Live recipes load notice:", err));
  }, []);

  const [editTags, setEditTags] = useState<string[]>([]);

  // Master Recipe formulation / variation photo editor state
  const [editingRecipe, setEditingRecipe] = useState<RecipeItem | null>(null);
  const [editPrimaryImage, setEditPrimaryImage] = useState<string>("");
  const [editGalleryImages, setEditGalleryImages] = useState<string[]>([]);
  const [newGalleryUrl, setNewGalleryUrl] = useState<string>("");
  const [editPhotos, setEditPhotos] = useState<Record<string, string>>({});
  
  const [newVarKey, setNewVarKey] = useState<string>("");
  const [newVarUrl, setNewVarUrl] = useState<string>("");

  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editRetail, setEditRetail] = useState<number>(95);
  const [editSurcharge, setEditSurcharge] = useState<number>(0);
  const [editCategory, setEditCategory] = useState<string>("Bags");
  const [editHook, setEditHook] = useState("7.0mm");
  const [editDimensions, setEditDimensions] = useState("");
  const [editCoverImageOverride, setEditCoverImageOverride] = useState("");
  const [editDefaultVariation, setEditDefaultVariation] = useState("");
  const [editIsProductionReady, setEditIsProductionReady] = useState<boolean>(false);
  const [editBaselineYarnId, setEditBaselineYarnId] = useState("mat-yarn-tshirt-standard");
  const [editBaselineSkeins, setEditBaselineSkeins] = useState<number | string>(2.0);
  const [editMaterials, setEditMaterials] = useState<RecipeMaterialSpec[]>([]);
  const [editVariationPrices, setEditVariationPrices] = useState<Record<string, number>>({});
  const [editVariationSkeins, setEditVariationSkeins] = useState<Record<string, number>>({});
  const [editVariationDescriptions, setEditVariationDescriptions] = useState<Record<string, string>>({});
  const [editVariationDimensions, setEditVariationDimensions] = useState<Record<string, string>>({});
  const [editingVariationName, setEditingVariationName] = useState<string | null>(null);
  const [tempVarName, setTempVarName] = useState<string>("");
  const [newHardwareId, setNewHardwareId] = useState<string>("");
  const [newHardwareQty, setNewHardwareQty] = useState<number>(1);
  const [newHardwareIncluded, setNewHardwareIncluded] = useState<boolean>(true);

  // Quick inline Master Recipe name renaming state
  const [inlineEditingRecipeId, setInlineEditingRecipeId] = useState<string | null>(null);
  const [inlineEditingName, setInlineEditingName] = useState<string>("");

  // Quick inline Master Recipe description editing state
  const [inlineEditingDescRecipeId, setInlineEditingDescRecipeId] = useState<string | null>(null);
  const [inlineEditingDesc, setInlineEditingDesc] = useState<string>("");

  const handleStartInlineDesc = (recipe: RecipeItem) => {
    setInlineEditingDescRecipeId(recipe.id);
    setInlineEditingDesc(recipe.description || "");
  };

  const handleSaveInlineDesc = (recipe: RecipeItem) => {
    const trimmed = inlineEditingDesc.trim();
    const updatedRecipe: RecipeItem = {
      ...recipe,
      description: trimmed,
    };

    // 1. Update in local storage
    try {
      const raw = localStorage.getItem("hc_recipes");
      let stored: RecipeItem[] = raw ? JSON.parse(raw) : [];
      let found = false;
      stored = stored.map((r) => {
        if (r.id === recipe.id) {
          found = true;
          return { ...r, description: trimmed };
        }
        return r;
      });
      if (!found) {
        stored.push(updatedRecipe);
      }
      localStorage.setItem("hc_recipes", JSON.stringify(stored));
      setStorageVersion((v) => v + 1);
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new CustomEvent("hc_recipes_updated", { detail: stored }));
    } catch (err) {
      console.warn("Storage update notice:", err);
    }

    // 2. Direct Firestore atomic update and server sync
    try {
      if (recipe.id) {
        updateFirestoreRecipe(recipe.id, updatedRecipe).catch(console.warn);
        fetch(`/api/recipes/${encodeURIComponent(recipe.id)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updatedRecipe),
        }).catch(() => {});
      }
    } catch (err) {
      console.warn("Recipe inline description sync notice:", err);
    }

    if (onUpdateRecipe && recipe.id) {
      onUpdateRecipe(recipe.id, updatedRecipe);
    }

    setInlineEditingDescRecipeId(null);
    showToast(`Updated description for "${recipe.name}"`);
  };

  const handleStartInlineRename = (recipe: RecipeItem) => {
    setInlineEditingRecipeId(recipe.id);
    setInlineEditingName(recipe.name || "");
  };

  const handleSaveInlineName = (recipe: RecipeItem) => {
    const trimmed = inlineEditingName.trim();
    if (!trimmed || trimmed === recipe.name) {
      setInlineEditingRecipeId(null);
      return;
    }
    const updatedRecipe: RecipeItem = {
      ...recipe,
      name: trimmed,
    };

    // 1. Update in local storage
    try {
      const raw = localStorage.getItem("hc_recipes");
      let stored: RecipeItem[] = raw ? JSON.parse(raw) : [];
      let found = false;
      stored = stored.map((r) => {
        if (r.id === recipe.id) {
          found = true;
          return { ...r, name: trimmed };
        }
        return r;
      });
      if (!found) {
        stored.push(updatedRecipe);
      }
      localStorage.setItem("hc_recipes", JSON.stringify(stored));
      setStorageVersion((v) => v + 1);
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new CustomEvent("hc_recipes_updated", { detail: stored }));
    } catch (err) {
      console.warn("Storage update notice:", err);
    }

    // 2. Direct Firestore atomic update and server sync
    try {
      if (recipe.id) {
        updateFirestoreRecipe(recipe.id, updatedRecipe).catch(console.warn);
        fetch(`/api/recipes/${encodeURIComponent(recipe.id)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updatedRecipe),
        }).catch(() => {});
      }
    } catch (err) {
      console.warn("Recipe inline rename sync notice:", err);
    }

    if (onUpdateRecipe && recipe.id) {
      onUpdateRecipe(recipe.id, updatedRecipe);
    }

    setInlineEditingRecipeId(null);
    showToast(`Renamed recipe to "${trimmed}"`);
  };

  // Simulator dynamic sandbox values
  const [simName, setSimName] = useState("The Sam Clutch");
  const [simHook, setSimHook] = useState("7.0mm");
  const [simSkeins, setSimSkeins] = useState<number>(2.0);
  const [simYarnCost, setSimYarnCost] = useState<number>(7.50);
  const [simHardwareCost, setSimHardwareCost] = useState<number>(8.00);
  const [simLaborHours, setSimLaborHours] = useState<number>(2.5);
  const [simLaborRate, setSimLaborRate] = useState<number>(20.00);
  const [simRetailPrice, setSimRetailPrice] = useState<number>(95.00);

  // Listen to storage changes to ensure picture changes sync immediately
  useEffect(() => {
    const handleStorageChange = () => {
      setStorageVersion((v) => v + 1);
    };
    const handleTagsChange = (e: any) => {
      if (e?.detail && Array.isArray(e.detail)) {
        setHandleTags(e.detail);
      } else {
        try {
          const raw = localStorage.getItem("hc_handle_tags");
          if (raw) setHandleTags(JSON.parse(raw));
        } catch {}
      }
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("hc_recipes_updated", handleStorageChange);
    window.addEventListener("hc_tags_updated", handleTagsChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("hc_recipes_updated", handleStorageChange);
      window.removeEventListener("hc_tags_updated", handleTagsChange);
    };
  }, []);

  const showToast = (msg: string, type?: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Effective recipes from props or localStorage (unified into Master Recipes with preserved photos)
  const effectiveRecipes = useMemo(() => {
    let stored: RecipeItem[] = [];
    let deletedSet = new Set<string>();
    try {
      const rawDel = localStorage.getItem("hc_deleted_recipes");
      if (rawDel) {
        const parsedDel = JSON.parse(rawDel);
        if (Array.isArray(parsedDel)) {
          parsedDel.forEach((d: string) => {
            if (typeof d === "string") deletedSet.add(d.toLowerCase().trim());
          });
        }
      }
    } catch {}
    try {
      const raw = localStorage.getItem("hc_recipes");
      if (raw) stored = JSON.parse(raw);
    } catch {}


    const source = (recipes && recipes.length > 0) ? recipes : (stored && stored.length > 0 ? stored : MASTER_SPEC_RECIPES);

    // Group items into clean Master Recipes keyed by unique ID
    const masterMap = new Map<string, RecipeItem>();

    // Helper to find existing master in map by id, alias, or silhouette name
    const findMaster = (id?: string, name?: string): { key: string; item: RecipeItem } | null => {
      if (id && masterMap.has(id)) return { key: id, item: masterMap.get(id)! };
      // Check canonical aliases for Sam Clutch
      if (id === "rec-sam-clutch-master" || (name && (name.toLowerCase() === "the sam clutch" || name.toLowerCase() === "sam clutch"))) {
        for (const [k, v] of masterMap.entries()) {
          if (k === "rec-sam-clutch-master" || v.id === "rec-sam-clutch-master") return { key: k, item: v };
        }
      }
      // Check canonical aliases for Chelsea
      if (id === "rec-chelsea-oval-tote" || id === "r1787629928760" || (name && (name.toLowerCase() === "the chelsea" || name.toLowerCase() === "chelsea"))) {
        for (const [k, v] of masterMap.entries()) {
          if (k === "rec-chelsea-oval-tote" || k === "r1787629928760" || v.id === "r1787629928760" || v.id === "rec-chelsea-oval-tote") return { key: k, item: v };
        }
      }
      // Check by exact name match if id not found
      if (name) {
        for (const [k, v] of masterMap.entries()) {
          if (v.name && v.name.toLowerCase().trim() === name.toLowerCase().trim()) return { key: k, item: v };
        }
      }
      return null;
    };

    // Seed with Master Spec default silhouettes if not deleted
    MASTER_SPEC_RECIPES.forEach((master) => {
      const isDeleted = (master.id && deletedSet.has(master.id.toLowerCase())) ||
                        (master.name && deletedSet.has(master.name.toLowerCase().trim()));
      if (!isDeleted) {
        masterMap.set(master.id, { ...master });
      }
    });

    // Merge in any custom pricing, notes, materials, pictures from user recipes
    source.forEach((item) => {
      if (!item) return;
      const rawName = (item.name || "").trim();
      if (!rawName) return;
      if (rawName.toLowerCase() === "untitled recipe" && (!item.materials || item.materials.length === 0)) return;
      if (item.id && OBSOLETE_RECIPE_IDS.has(item.id)) return;
      if (item.id && deletedSet.has(item.id.toLowerCase())) return;
      if (deletedSet.has(rawName.toLowerCase())) return;
      const baseNameClean = rawName.split(/(w\/|with)/i)[0].trim().toLowerCase();
      if (baseNameClean && deletedSet.has(baseNameClean)) return;
      const lower = rawName.toLowerCase();
      if (lower.includes("test") || lower.includes("old") || lower.includes("$5")) return;

      const matched = findMaster(item.id, rawName);
      if (matched) {
        const existing = matched.item;
        const targetId = item.id || existing.id;

        // Prioritize explicit user variationPhotos without re-injecting deleted variations
        let finalPhotos: Record<string, string>;
        if (item.variationPhotos && typeof item.variationPhotos === "object" && Object.keys(item.variationPhotos).length > 0) {
          finalPhotos = cleanPhotosRecord(item.variationPhotos);
        } else {
          finalPhotos = cleanPhotosRecord(existing.variationPhotos);
        }

        const primaryImage = item.imageUrl || existing.imageUrl;
        const isReady = item.isProductionReady !== undefined ? !!item.isProductionReady : (existing.isProductionReady !== undefined ? !!existing.isProductionReady : true);

        // If the matched key is different from targetId (e.g., alias rec-chelsea-oval-tote vs r1787629928760), clean up old key
        if (matched.key !== targetId) {
          masterMap.delete(matched.key);
        }

        masterMap.set(targetId, {
          ...existing,
          ...item,
          id: targetId,
          name: rawName, // Keep user's exact customized/renamed name without forcing static strings
          retailPrice: item.retailPrice !== undefined ? item.retailPrice : existing.retailPrice,
          tags: (item.tags && item.tags.length > 0) ? item.tags : (existing.tags || []),
          imageUrl: primaryImage,
          variationPhotos: finalPhotos,
          isProductionReady: isReady,
        });
      } else {
        const newId = item.id || `rec_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        masterMap.set(newId, {
          ...item,
          id: newId,
          name: rawName,
          isMasterRecipe: true,
          isProductionReady: item.isProductionReady !== undefined ? !!item.isProductionReady : false,
          tags: item.tags || [],
          imageUrl: item.imageUrl,
          variationPhotos: item.variationPhotos ? cleanPhotosRecord(item.variationPhotos) : {},
        });
      }
    });


    return Array.from(masterMap.values());
  }, [recipes, storageVersion]);

  // Materials map for real-time inventory and pricing lookups
  const materialsMap = useMemo(() => {
    let stored: MaterialItem[] = [];
    try {
      const raw = localStorage.getItem("hc_materials");
      if (raw) stored = JSON.parse(raw);
    } catch {}

    const source = (materials && materials.length > 0) ? materials : stored;
    const map = new Map<string, MaterialItem>();

    source.forEach((m) => {
      map.set(m.id, m);
      if (m.name) map.set(m.name.toLowerCase(), m);
    });

    return map;
  }, [materials]);

  // List of yarns from workshop materials
  const availableYarns = useMemo(() => {
    let stored: MaterialItem[] = [];
    try {
      const raw = localStorage.getItem("hc_materials");
      if (raw) stored = JSON.parse(raw);
    } catch {}
    const source = (materials && materials.length > 0) ? materials : stored;
    return source.filter((m) => m.category === "Yarn" || m.unit === "skeins" || m.name?.toLowerCase().includes("cord") || m.name?.toLowerCase().includes("yarn"));
  }, [materials]);

  // List of hardware, notions, frames, and accessories from workshop materials (strictly excluding ready-made bags)
  const availableHardwareMaterials = useMemo(() => {
    let stored: MaterialItem[] = [];
    try {
      const raw = localStorage.getItem("hc_materials");
      if (raw) stored = JSON.parse(raw);
    } catch {}
    const source = (materials && materials.length > 0) ? materials : stored;
    return source.filter((m) => {
      const cat = (m.category || "").toLowerCase();
      const unit = (m.unit || "").toLowerCase();
      const name = (m.name || "").toLowerCase();
      const isYarn = cat.includes("yarn") || unit.includes("skein") || name.includes("cord") || name.includes("yarn");
      const isBagOrReadyMade = cat.includes("ready-made") || cat.includes("ready made") || cat.includes("bag") || unit.includes("bag");
      return !isYarn && !isBagOrReadyMade;
    });
  }, [materials]);

  // Consolidate redundant duplicate recipes into clean Master Recipes
  const handleConsolidateRecipes = () => {
    try {
      localStorage.setItem("hc_recipes", JSON.stringify(MASTER_SPEC_RECIPES));
      MASTER_SPEC_RECIPES.forEach((rec) => {
        if (onUpdateRecipe) onUpdateRecipe(rec.id, rec);
      });
      showToast("✨ Successfully consolidated catalog! Redundant duplicate recipes removed. Master Recipes are now active.");
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new CustomEvent("hc_recipes_updated"));
    } catch (e) {
      console.error(e);
      showToast("Catalog consolidated to Master Recipes.");
    }
  };

  // Open Master Recipe & Variation Photos Modal
  const handleOpenEditModal = (recipe: RecipeItem) => {
    try {
      setEditingRecipe(recipe);
      setEditName(recipe.name || "");
      const catLower = (recipe.category || "").toLowerCase();
      const nameLower = (recipe.name || "").toLowerCase();
      if (catLower.includes("handle") || nameLower.includes("handle") || nameLower.includes("strap")) {
        setEditCategory("Handle");
      } else if (catLower.includes("access") || nameLower.includes("charm") || nameLower.includes("pouch")) {
        setEditCategory("Accessories");
      } else {
        setEditCategory(recipe.category || "Bags");
      }
      setEditRetail(typeof recipe.retailPrice === "number" ? recipe.retailPrice : parseFloat(String(recipe.retailPrice || 95)) || 95);
      setEditHook(recipe.hookSize || "7.0mm");
      setEditDimensions(recipe.dimensions || "");
      setEditDescription(recipe.description || "");
      setEditCoverImageOverride(recipe.coverImageOverride || "");
      setEditDefaultVariation(recipe.defaultVariation || "");
      setEditIsProductionReady(recipe.isProductionReady !== undefined ? !!recipe.isProductionReady : false);
      
      let primary = (typeof recipe.imageUrl === "string" && recipe.imageUrl.trim() !== "") ? recipe.imageUrl : "";
      
      // Load existing variation photos safely
      const photos: Record<string, string> = cleanPhotosRecord(recipe.variationPhotos);


      setEditPrimaryImage(primary);
      setEditGalleryImages(Array.isArray(recipe.galleryImages) && recipe.galleryImages.length > 0 ? [...recipe.galleryImages] : (primary ? [primary] : []));
      setNewGalleryUrl("");
      setEditPhotos(photos);
      // Populate variation prices, yarn skein requirements, custom descriptions, and internal dimensions
      const initialVarPrices: Record<string, number> = {};
      const initialVarSkeins: Record<string, number> = {};
      const initialVarDescriptions: Record<string, string> = {};
      const initialVarDimensions: Record<string, string> = {};
      if (recipe.variationDimensions && typeof recipe.variationDimensions === "object") {
        Object.assign(initialVarDimensions, recipe.variationDimensions);
      }
      if (Array.isArray(recipe.yarnVariants)) {
        recipe.yarnVariants.forEach((v) => {
          if (v && v.name) {
            if (v.retailPrice !== undefined) initialVarPrices[v.name] = Number(v.retailPrice);
            if (v.yarnQuantity !== undefined) initialVarSkeins[v.name] = Number(v.yarnQuantity);
            if (v.description) initialVarDescriptions[v.name] = String(v.description);
            if (v.dimensions && !initialVarDimensions[v.name]) initialVarDimensions[v.name] = String(v.dimensions);
          }
        });
      }
      if (recipe.baselineSkeinsByVariation && typeof recipe.baselineSkeinsByVariation === "object") {
        Object.assign(initialVarSkeins, recipe.baselineSkeinsByVariation);
      }
      setEditVariationPrices(initialVarPrices);
      setEditVariationSkeins(initialVarSkeins);
      setEditVariationDescriptions(initialVarDescriptions);
      setEditVariationDimensions(initialVarDimensions);

      setEditTags(Array.isArray(recipe.tags) && recipe.tags.length > 0 ? [...recipe.tags] : (
        recipe.name.toLowerCase().includes("clutch") ? ["Wrist Straps", "Top Handles"] :
        recipe.name.toLowerCase().includes("chelsea") ? ["Top Handles", "Shoulder Straps", "Rolled Handles"] : []
      ));

      const primaryMat = recipe.materials?.find(m => m.materialId.includes("yarn") || m.notes?.toLowerCase().includes("cord") || m.notes?.toLowerCase().includes("skein") || materialsMap.get(m.materialId)?.category === "Yarn");
      if (primaryMat) {
        setEditBaselineYarnId(primaryMat.materialId);
        setEditBaselineSkeins(typeof primaryMat.quantity === "number" ? primaryMat.quantity : parseFloat(String(primaryMat.quantity || 2.0)) || 2.0);
      } else {
        setEditBaselineYarnId("mat-yarn-tshirt-standard");
        setEditBaselineSkeins(2.0);
      }

      // Load hardware and notion materials, preserving or defaulting isIncluded
      const nonYarnMats = (recipe.materials || []).filter(
        (m) => !(m.materialId.includes("yarn") || m.notes?.toLowerCase().includes("cord") || m.notes?.toLowerCase().includes("skein") || materialsMap.get(m.materialId)?.category === "Yarn")
      ).map((m) => ({
        ...m,
        // If material mentions frame or is purse frame, or already marked isIncluded, default to true
        isIncluded: m.isIncluded !== undefined 
          ? m.isIncluded 
          : (m.notes?.toLowerCase().includes("frame") || m.materialId.toLowerCase().includes("frame"))
      }));
      setEditMaterials(nonYarnMats);
      setNewHardwareId("");
      setNewHardwareQty(1);
      setNewHardwareIncluded(true);
    } catch (err) {
      console.error("Error opening edit modal:", err);
      showToast("Error opening recipe editor. Please try again.");
    }
  };

  // Create a brand new Master Recipe
  const handleAddNewRecipe = () => {
    const newId = "recipe-custom-" + Date.now();
    const blankRecipe: RecipeItem = {
      id: newId,
      name: "New Master Recipe",
      category: "Bags",
      collection: "Artisan Studio",
      difficulty: "Intermediate",
      retailPrice: 95.0,
      hookSize: "7.0mm",
      dimensions: "10\" W x 7\" H x 2.5\" D",
      description: "Handcrafted artisan crochet bag tailored with premium T-shirt yarn (polyester blend).",
      materials: [
        { materialId: "mat-yarn-tshirt-standard", quantity: 2.0, notes: "Baseline 2.0 skeins T-shirt yarn (polyester blend)" },
      ],
      tags: ["Top Handles", "Wrist Straps"],
      isMasterRecipe: true,
      isProductionReady: false,
      variationPhotos: {},
    };

    setEditingRecipe(blankRecipe);
    setEditName(blankRecipe.name);
    setEditRetail(Number(blankRecipe.retailPrice || 95));
    setEditCategory("Bags");
    setEditHook("7.0mm");
    setEditDimensions(blankRecipe.dimensions || "");
    setEditDescription(blankRecipe.description || "");
    setEditCoverImageOverride("");
    setEditDefaultVariation("");
    setEditIsProductionReady(false);
    setEditPrimaryImage("");
    setEditPhotos({});
    setEditVariationPrices({});
    setEditVariationSkeins({});
    setEditVariationDescriptions({});
    setEditVariationDimensions({});
    setEditTags(["Top Handles", "Wrist Straps"]);
    setEditBaselineYarnId("mat-yarn-tshirt-standard");
    setEditBaselineSkeins(2.0);
    setEditMaterials([]);
    setNewHardwareId("");
    setNewHardwareQty(1);
    setNewHardwareIncluded(true);
  };

  // Helper to match a recipe or any of its silhouette variations
  const isSameSilhouette = (target: RecipeItem, candidate: RecipeItem | any) => {
    if (!target || !candidate) return false;
    if (target.id && candidate.id && target.id === candidate.id) return true;
    const tName = String(target.name || "").toLowerCase().trim();
    const cName = String(candidate.name || "").toLowerCase().trim();
    if (tName === cName) return true;
    if (tName.includes("chelsea") && cName.includes("chelsea")) return true;
    if ((tName.includes("sam") || tName.includes("clutch")) && (cName.includes("sam") || cName.includes("clutch"))) return true;
    const baseT = tName.split(/(w\/|with)/i)[0].trim();
    const baseC = cName.split(/(w\/|with)/i)[0].trim();
    if (baseT && baseC && baseT === baseC) return true;
    return false;
  };

  // Prompt delete with custom in-DOM modal (avoids iframe-blocked native window.confirm)
  const handleDeleteRecipe = (recipeId: string, recipeName: string) => {
    setPendingDeleteRecipe({ id: recipeId, name: recipeName || "Untitled Recipe" });
  };

  // Confirmed permanent deletion of a master or custom recipe
  const confirmPermanentDeleteRecipe = async () => {
    if (!pendingDeleteRecipe) return;
    const { id: recipeId, name: recipeName } = pendingDeleteRecipe;
    setPendingDeleteRecipe(null);

    try {
      // 1. Add to persistent tombstone list (both ID and lowercased name)
      let deletedList: string[] = [];
      try {
        const rawDel = localStorage.getItem("hc_deleted_recipes");
        if (rawDel) deletedList = JSON.parse(rawDel);
      } catch {}
      if (recipeId && !deletedList.includes(recipeId)) deletedList.push(recipeId);
      if (recipeId && !deletedList.includes(recipeId.toLowerCase())) deletedList.push(recipeId.toLowerCase());
      if (recipeName && !deletedList.includes(recipeName)) deletedList.push(recipeName);
      const lowerName = (recipeName || "").toLowerCase().trim();
      if (lowerName && !deletedList.includes(lowerName)) deletedList.push(lowerName);
      localStorage.setItem("hc_deleted_recipes", JSON.stringify(deletedList));

      // 2. Remove matching recipes from local storage
      let stored: RecipeItem[] = [];
      try {
        const raw = localStorage.getItem("hc_recipes");
        if (raw) stored = JSON.parse(raw);
      } catch {}
      stored = stored.filter((r) => {
        if (!r) return false;
        if (r.id === recipeId) return false;
        if (r.id && r.id.toLowerCase() === recipeId.toLowerCase()) return false;
        if (lowerName && r.name && r.name.toLowerCase().trim() === lowerName) return false;
        if (isSameSilhouette({ id: recipeId, name: recipeName }, r)) return false;
        return true;
      });
      localStorage.setItem("hc_recipes", JSON.stringify(stored));
      setStorageVersion((v) => v + 1);
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new CustomEvent("hc_recipes_updated", { detail: stored }));

      // 3. Delete from server API and Firestore
      try {
        if (recipeId) {
          deleteFirestoreRecipe(recipeId).catch(console.warn);
          fetch(`/api/recipes/${encodeURIComponent(recipeId)}`, { method: "DELETE" }).catch(() => {});
        }
        // Also clean up any matching silhouette recipes
        (recipes || []).forEach((r) => {
          if (r.id && r.id !== recipeId && isSameSilhouette({ id: recipeId, name: recipeName }, r)) {
            deleteFirestoreRecipe(r.id).catch(console.warn);
            fetch(`/api/recipes/${encodeURIComponent(r.id)}`, { method: "DELETE" }).catch(() => {});
          }
        });
      } catch (fErr) {
        console.warn("Backend recipe deletion notice:", fErr);
      }

      // 4. Close edit modal if open
      if (editingRecipe && (editingRecipe.id === recipeId || editingRecipe.name === recipeName)) {
        setEditingRecipe(null);
      }

      // 5. Notify parent AppContext
      if (onDeleteRecipe) onDeleteRecipe(recipeId);
      showToast(`✨ Successfully removed "${recipeName}" from catalog.`);
    } catch (err) {
      console.error("Error deleting recipe:", err);
      showToast("Error deleting recipe. Please try again.");
    }
  };

  // Upload an image file from camera or storage, compress to dataURL, and store
  const handleFileUpload = async (varKey: string, file: File) => {
    if (!file) return;
    setIsUploading((prev) => ({ ...prev, [varKey]: true }));
    try {
      const dataUrl = await compressImageFile(file);
      if (varKey === "__primary__") {
        setEditPrimaryImage(dataUrl);
      } else {
        setEditPhotos((prev) => ({ ...prev, [varKey]: dataUrl }));
        if (!editPrimaryImage) {
          setEditPrimaryImage(dataUrl);
        }
      }
      showToast(`📸 Loaded and compressed photo for ${varKey === "__primary__" ? "Primary Image" : varKey}`);
    } catch (err) {
      console.error("Failed to compress image:", err);
      showToast("❌ Could not read image file. Please try another image.");
    } finally {
      setIsUploading((prev) => ({ ...prev, [varKey]: false }));
    }
  };

  const handleClearPhoto = (varKey: string) => {
    if (varKey === "__primary__") {
      setEditPrimaryImage("");
    } else {
      setEditPhotos((prev) => {
        const next = { ...prev };
        delete next[varKey];
        return next;
      });
      setEditVariationPrices((prev) => {
        const next = { ...prev };
        delete next[varKey];
        return next;
      });
      setEditVariationSkeins((prev) => {
        const next = { ...prev };
        delete next[varKey];
        return next;
      });
      setEditVariationDescriptions((prev) => {
        const next = { ...prev };
        delete next[varKey];
        return next;
      });
      setEditingVariationName((prev) => (prev === varKey ? null : prev));
    }
  };

  const handleAddCustomVariation = () => {
    if (!newVarKey.trim()) {
      showToast("Please enter a name for the new variation");
      return;
    }
    const key = newVarKey.trim();
    setEditPhotos((prev) => ({
      ...prev,
      [key]: newVarUrl.trim()
    }));
    setEditVariationPrices((prev) => ({
      ...prev,
      [key]: prev[key] !== undefined ? prev[key] : editRetail
    }));
    setEditVariationSkeins((prev) => ({
      ...prev,
      [key]: prev[key] !== undefined ? prev[key] : Number(editBaselineSkeins) || 2.0
    }));
    setEditVariationDescriptions((prev) => ({
      ...prev,
      [key]: ""
    }));
    setNewVarKey("");
    setNewVarUrl("");
    showToast(`Added variation slot: "${key}"`);
  };

  // Rename a variation key across photos, pricing, skein requirements, and custom descriptions
  const handleRenameVariation = (oldKey: string, newKey: string) => {
    const trimmed = newKey.trim();
    if (!trimmed || trimmed === oldKey) {
      setEditingVariationName(null);
      return;
    }
    setEditPhotos((prev) => {
      const next = { ...prev };
      const val = next[oldKey];
      delete next[oldKey];
      next[trimmed] = val;
      return next;
    });
    setEditVariationPrices((prev) => {
      const next = { ...prev };
      if (next[oldKey] !== undefined) {
        next[trimmed] = next[oldKey];
        delete next[oldKey];
      }
      return next;
    });
    setEditVariationSkeins((prev) => {
      const next = { ...prev };
      if (next[oldKey] !== undefined) {
        next[trimmed] = next[oldKey];
        delete next[oldKey];
      }
      return next;
    });
    setEditVariationDescriptions((prev) => {
      const next = { ...prev };
      if (next[oldKey] !== undefined) {
        next[trimmed] = next[oldKey];
        delete next[oldKey];
      }
      return next;
    });
    setEditingVariationName(null);
    showToast(`Renamed variation to "${trimmed}"`);
  };

  // Save Master Recipe Changes and persist pictures across the application
  const handleSaveRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    console.log("[RecipeBuilderMatrix] handleSaveRecipe triggered!", {
      editingRecipe,
      editName,
      editCategory,
      editPrimaryImage,
      editPhotos
    });
    if (!editingRecipe) {
      console.warn("[RecipeBuilderMatrix] No editingRecipe found!");
      return;
    }

    // Clean and validate variation photos
    const cleanedPhotos = cleanPhotosRecord(editPhotos);
    const validPhoto = Object.values(cleanedPhotos).find(u => typeof u === "string" && u.trim() !== "" && !u.includes("logo.svg"));
    const primaryImg = editPrimaryImage || validPhoto || editingRecipe.imageUrl || "/logo.svg";

    // Generate synchronous yarnVariants for order builder and downstream UI
    const generatedVariants = Object.entries(cleanedPhotos).map(([k, url], idx) => {
      let skeins = editVariationSkeins[k] !== undefined
        ? Number(editVariationSkeins[k])
        : (Number(editBaselineSkeins) || 2.0);
      const lowerK = k.toLowerCase();
      if (lowerK.includes("loose") && editVariationSkeins[k] === undefined) skeins = 2.5;
      if (lowerK.includes("double") && editVariationSkeins[k] === undefined) skeins = 4.0;
      if (lowerK.includes("mini") && editVariationSkeins[k] === undefined) skeins = 1.5;

      return {
        id: `var_${k.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
        name: k,
        yarnQuantity: Number(skeins),
        retailPrice: editVariationPrices[k] !== undefined ? Number(editVariationPrices[k]) : editRetail,
        description: editVariationDescriptions[k] ? editVariationDescriptions[k].trim() : "",
        dimensions: editVariationDimensions[k] ? editVariationDimensions[k].trim() : (editingRecipe.dimensions || ""),
        isDefault: idx === 0 || k.toLowerCase() === editDefaultVariation.toLowerCase(),
        imageUrl: url || primaryImg,
      };
    });

    const updatedRecipe: RecipeItem = {
      ...editingRecipe,
      name: editName,
      category: editCategory,
      retailPrice: editRetail,
      surcharge: editSurcharge,
      hookSize: editHook,
      dimensions: editDimensions,
      description: editDescription.trim(),
      coverImageOverride: editCoverImageOverride,
      defaultVariation: editDefaultVariation,
      imageUrl: primaryImg,
      tags: editTags,
      galleryImages: editGalleryImages.filter(url => typeof url === "string" && url.trim() !== ""),
      variationPhotos: { ...cleanedPhotos },
      baselineSkeinsByVariation: { ...editVariationSkeins },
      variationDimensions: { ...editVariationDimensions },
      yarnVariants: generatedVariants,
      isMasterRecipe: true,
      isProductionReady: editIsProductionReady,
      materials: [
        { materialId: editBaselineYarnId, quantity: editBaselineSkeins, notes: `Baseline ${editBaselineSkeins} skeins (Customer selects color and tier à la carte)` },
        ...editMaterials
      ]
    };

    // 1. Save to localStorage
    let found = false;
    try {
      let stored: RecipeItem[] = [];
      const raw = localStorage.getItem("hc_recipes");
      if (raw) stored = JSON.parse(raw);

      stored = stored.map((r) => {
        const isExactMatch = r.id === updatedRecipe.id;
        const isNameMatch = !r.id && (r.name && editingRecipe.name && r.name.toLowerCase() === editingRecipe.name.toLowerCase());

        if (isExactMatch || isNameMatch) {
          found = true;
          return {
            ...r,
            ...updatedRecipe,
            name: (updatedRecipe.name || "").trim() || r.name,
            category: updatedRecipe.category || r.category || "Bags",
            retailPrice: updatedRecipe.retailPrice,
            hookSize: updatedRecipe.hookSize,
            dimensions: updatedRecipe.dimensions,
            variationDimensions: updatedRecipe.variationDimensions,
            description: updatedRecipe.description !== undefined ? updatedRecipe.description : r.description,
            coverImageOverride: updatedRecipe.coverImageOverride,
            defaultVariation: updatedRecipe.defaultVariation,
            imageUrl: primaryImg,
            tags: editTags,
            galleryImages: updatedRecipe.galleryImages,
            variationPhotos: cleanedPhotos,
            yarnVariants: generatedVariants,
            isProductionReady: updatedRecipe.isProductionReady,
            materials: updatedRecipe.materials,
          };
        }

        // Also if this is Chelsea Mini or Double in catalog, synchronize its imageUrl
        if (updatedRecipe.name.toLowerCase().includes("chelsea")) {
          if (r.name.toLowerCase().includes("mini") && cleanedPhotos["MINI"]) {
            return { ...r, imageUrl: cleanedPhotos["MINI"] };
          }
          if (r.name.toLowerCase().includes("double") && cleanedPhotos["Double"]) {
            return { ...r, imageUrl: cleanedPhotos["Double"] };
          }
        }

        return r;
      });

      if (!found) {
        stored.push(updatedRecipe);
      }

      // Safe local cache write (non-blocking, quota-guarded)
      try {
        localStorage.setItem("hc_recipes", JSON.stringify(stored));
      } catch (err: any) {
        console.warn("[Hook & Chain Atelier] LocalStorage cache notice (Firestore is source of truth):", err);
      }

      setStorageVersion((v) => v + 1);
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new CustomEvent("hc_recipes_updated", { detail: stored }));
    } catch (err: any) {
      console.warn("Recipe local state sync notice:", err);
    }

    // Direct Firestore and Server API persistence
    try {
      if (updatedRecipe.id) {
        updateFirestoreRecipe(updatedRecipe.id, updatedRecipe).catch(console.warn);
        const adminTok = sessionStorage.getItem("hc_admin_token") || localStorage.getItem("hc_admin_token") || "";
        const reqHeaders: Record<string, string> = { "Content-Type": "application/json" };
        if (adminTok) {
          reqHeaders["Authorization"] = `Bearer ${adminTok}`;
          reqHeaders["x-admin-token"] = adminTok;
        }
        fetch(`/api/recipes/${encodeURIComponent(updatedRecipe.id)}`, {
          method: "PUT",
          headers: reqHeaders,
          body: JSON.stringify(updatedRecipe),
        }).catch((apiErr) => console.warn("Direct /api/recipes sync notice:", apiErr));
      }
    } catch (fErr) {
      console.warn("Direct Firestore update notice:", fErr);
    }

    
    // 2. Propagate to AppContext and Firestore backend
    if (updatedRecipe.category === "Handle" || updatedRecipe.category === "Strap") {
      fetch("/api/variations")
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data) {
            const existing = data.data.find((v: any) => v.name.toLowerCase() === updatedRecipe.name.toLowerCase());
            if (existing) {
              fetch(`/api/variations/${existing.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  surcharge: parseFloat(String(updatedRecipe.surcharge || 0)) || 0,
                  imageUrl: updatedRecipe.imageUrl || null
                })
              }).catch(err => console.error("Auto-sync update failed", err));
            } else {
              fetch("/api/variations", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  name: updatedRecipe.name,
                  surcharge: parseFloat(String(updatedRecipe.surcharge || 0)) || 0,
                  isActive: true,
                  imageUrl: updatedRecipe.imageUrl || null
                })
              }).catch(err => console.error("Auto-sync create failed", err));
            }
          }
        }).catch(err => console.error("Auto-sync load failed", err));
    }

    // Propagate to AppContext and Parent Workspace
    const isExisting = recipes.some((r) => r.id === updatedRecipe.id) ||
      (editingRecipe && editingRecipe.id && !editingRecipe.id.startsWith("recipe-custom-") && recipes.some((r) => r.name?.toLowerCase() === editingRecipe.name?.toLowerCase()));

    if (isExisting && onUpdateRecipe) {
      try {
        onUpdateRecipe(updatedRecipe.id, updatedRecipe);
      } catch (err) {
        console.error("onUpdateRecipe error:", err);
      }
    } else if (!isExisting && onAddRecipe) {
      try {
        onAddRecipe(updatedRecipe);
      } catch (err) {
        console.error("onAddRecipe error:", err);
      }
    } else if (onUpdateRecipe) {
      try {
        if (updatedRecipe.id) {
          onUpdateRecipe(updatedRecipe.id, updatedRecipe);
        } else {
          onUpdateRecipe(updatedRecipe);
        }
      } catch (err) {
        console.error("onUpdateRecipe error:", err);
      }
    }

    showToast(`✅ Saved pictures and Master Recipe for "${updatedRecipe.name}"!`);
    setEditingRecipe(null);
  };

  // Immediate atomic toggle for Ready for Production (propagates to all silhouette variations)
  const handleToggleProductionReady = async (recipe: RecipeItem, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const nextVal = !recipe.isProductionReady;

    // 1. Update in local storage for the recipe and all its variations in the silhouette
    try {
      const raw = localStorage.getItem("hc_recipes");
      let stored: RecipeItem[] = raw ? JSON.parse(raw) : [];
      let matchedCount = 0;
      stored = stored.map((r) => {
        if (isSameSilhouette(recipe, r)) {
          matchedCount++;
          return { ...r, isProductionReady: nextVal };
        }
        return r;
      });
      if (matchedCount === 0) {
        stored.push({ ...recipe, isProductionReady: nextVal });
      }
      localStorage.setItem("hc_recipes", JSON.stringify(stored));
      setStorageVersion((v) => v + 1);
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new CustomEvent("hc_recipes_updated", { detail: stored }));
    } catch (err) {
      console.warn("Storage update notice:", err);
    }

    // 2. Direct Firestore atomic update and server sync for all matching recipes
    try {
      const currentSource = (recipes && recipes.length > 0) ? recipes : [];
      const affectedRecipes = currentSource.filter((r) => isSameSilhouette(recipe, r));
      if (!affectedRecipes.some((r) => r.id === recipe.id)) {
        affectedRecipes.push(recipe);
      }

      for (const affected of affectedRecipes) {
        if (!affected.id) continue;
        updateFirestoreRecipe(affected.id, { isProductionReady: nextVal }).catch(console.warn);
        fetch(`/api/recipes/${encodeURIComponent(affected.id)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isProductionReady: nextVal }),
        }).catch(() => {});
      }
    } catch (err) {
      console.warn("Direct Firestore update notice:", err);
    }

    // 3. Propagate to AppContext
    if (onUpdateRecipe) {
      try {
        onUpdateRecipe(recipe.id, { isProductionReady: nextVal });
      } catch (err) {
        console.error("onUpdateRecipe error:", err);
      }
    }

    // 4. Update modal state if this recipe or its silhouette is currently open in modal
    if (editingRecipe && isSameSilhouette(recipe, editingRecipe)) {
      setEditIsProductionReady(nextVal);
      setEditingRecipe((prev) => (prev ? { ...prev, isProductionReady: nextVal } : null));
    }

    showToast(
      nextVal
        ? `🚀 Live on Storefront: "${recipe.name}" and variations are now live.`
        : `📝 Draft Mode: "${recipe.name}" and variations are now hidden from the live storefront.`
    );
  };

  // Add a new handle/strap tag to matrix catalog
  const handleAddTag = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newTagName.trim()) {
      showToast("Please enter a tag name");
      return;
    }
    const exists = handleTags.some(t => t.name.toLowerCase() === newTagName.trim().toLowerCase());
    if (exists) {
      showToast(`A tag named "${newTagName.trim()}" already exists`);
      return;
    }
    const newTag: HandleTagItem = {
      id: `tag-${Date.now()}`,
      name: newTagName.trim(),
      description: newTagDesc.trim() || "Artisan handle and strap configuration tag.",
      category: newTagCategory
    };
    const updated = [...handleTags, newTag];
    setHandleTags(updated);
    try {
      localStorage.setItem("hc_handle_tags", JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent("hc_tags_updated", { detail: updated }));
    } catch (e) {
      console.error(e);
      showToast("Storage quota exceeded! Please clear cache.");
    }
    setNewTagName("");
    setNewTagDesc("");
    setNewTagCategory("Handle");
    showToast(`✓ Added tag "${newTag.name}" to catalog`);
  };

  // Start editing an existing tag
  const handleStartEditTag = (tag: HandleTagItem) => {
    setEditTagId(tag.id);
    setEditTagName(tag.name);
    setEditTagDesc(tag.description);
    setEditTagCategory(tag.category || "Handle");
  };

  // Save edited tag details
  const handleSaveEditTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTagId || !editTagName.trim()) {
      showToast("Tag name is required");
      return;
    }
    const oldTag = handleTags.find(t => t.id === editTagId);
    const updated = handleTags.map(t => {
      if (t.id === editTagId) {
        return {
          ...t,
          name: editTagName.trim(),
          description: editTagDesc.trim(),
          category: editTagCategory
        };
      }
      return t;
    });
    setHandleTags(updated);
    try {
      localStorage.setItem("hc_handle_tags", JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent("hc_tags_updated", { detail: updated }));
    } catch (e) {
      console.error(e);
      showToast("Storage quota exceeded! Please clear cache.");
    }

    // Sync in-flight editTags if name changed
    if (oldTag && oldTag.name !== editTagName.trim()) {
      setEditTags(prev => prev.map(t => t === oldTag.name ? editTagName.trim() : t));
    }

    setEditTagId(null);
    showToast("✓ Tag updated successfully");
  };

  // Delete tag from catalog
  const handleDeleteTag = (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete the tag "${name}"?`)) {
      return;
    }
    const updated = handleTags.filter(t => t.id !== id);
    setHandleTags(updated);
    try {
      localStorage.setItem("hc_handle_tags", JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent("hc_tags_updated", { detail: updated }));
    } catch (e) {
      console.error(e);
      showToast("Storage quota exceeded! Please clear cache.");
    }
    setEditTags(prev => prev.filter(t => t !== name));
    if (editTagId === id) {
      setEditTagId(null);
    }
    showToast(`Deleted tag "${name}"`);
  };

  // Reset tag catalog to standard defaults from artisan guidelines
  const handleResetTags = () => {
    if (!window.confirm("Reset all handle & strap tags back to the standard artisan catalog?")) {
      return;
    }
    setHandleTags(DEFAULT_HANDLE_TAGS);
    try {
      localStorage.setItem("hc_handle_tags", JSON.stringify(DEFAULT_HANDLE_TAGS));
      window.dispatchEvent(new CustomEvent("hc_tags_updated", { detail: DEFAULT_HANDLE_TAGS }));
    } catch (e) {
      console.error(e);
      showToast("Storage quota exceeded! Please clear cache.");
    }
    showToast("Reset tags to standard catalog defaults");
  };

  // Quick toggle tag assignment on a master recipe
  const handleToggleRecipeTag = (recipeId: string, tagName: string) => {
    const target = effectiveRecipes.find(r => r.id === recipeId);
    if (!target) return;
    const currentTags = Array.isArray(target.tags) ? target.tags : [];
    const nextTags = currentTags.includes(tagName)
      ? currentTags.filter(t => t !== tagName)
      : [...currentTags, tagName];

    try {
      let stored: RecipeItem[] = [];
      const raw = localStorage.getItem("hc_recipes");
      if (raw) stored = JSON.parse(raw);
      let found = false;
      const updated = stored.map(r => {
        if (r.id === recipeId || r.name.toLowerCase() === target.name.toLowerCase()) {
          found = true;
          return { ...r, tags: nextTags };
        }
        return r;
      });
      if (!found) {
        updated.push({ ...target, tags: nextTags });
      }
      localStorage.setItem("hc_recipes", JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent("hc_recipes_updated", { detail: updated }));
      setStorageVersion(v => v + 1);
      if (onUpdateRecipe) {
        onUpdateRecipe(recipeId, { tags: nextTags });
      }
      showToast(`Updated tags for ${target.name}`);
    } catch (err) {
      console.error("Failed to update recipe tags:", err);
    }
  };

  // Cost and margin analysis per recipe
  const matrixData = useMemo(() => {
    return effectiveRecipes.map((recipe) => {
      let rawYarnCost = 0;
      let rawHardwareCost = 0;
      let primarySkeinCount = 0;
      let yarnType = "Standard Baseline Cord";
      let minStockYield = 999;
      let bottleneckMaterial = "None";

      const mats = recipe.materials || [];
      let includedItemsCount = 0;
      let hasExplicitHardware = false;

      mats.forEach((m) => {
        const matObj = materialsMap.get(m.materialId) || materialsMap.get(m.materialId.toLowerCase());
        const qty = typeof m.quantity === "number" ? m.quantity : parseFloat(String(m.quantity || 0)) || 0;
        const unitCost = matObj
          ? (typeof matObj.cost === "number" ? matObj.cost : parseFloat(String(matObj.cost || matObj.unitCost || matObj.unitPrice || 0)) || 0)
          : (m.materialId.includes("yarn") || m.notes?.toLowerCase().includes("skein") ? 7.50 : 3.50);

        const currentStock = matObj
          ? (typeof matObj.currentStock === "number" ? matObj.currentStock : parseFloat(String(matObj.currentStock || matObj.quantity || 0)) || 0)
          : 12;

        const isYarn = (matObj && (matObj.category === "Yarn" || matObj.unit === "skeins")) ||
          m.materialId.toLowerCase().includes("yarn") || (m.notes && m.notes.toLowerCase().includes("cord"));

        if (!isYarn) {
          hasExplicitHardware = true;
        }

        // Check if material is part of the recipe build (checked by default for standard)
        const isIncluded = m.isIncluded !== false;
        if (isIncluded) {
          includedItemsCount++;
          if (isYarn) {
            rawYarnCost += qty * unitCost;
          } else {
            rawHardwareCost += qty * unitCost;
          }
        }

        if (isYarn) {
          primarySkeinCount += qty;
          if (matObj && matObj.name) yarnType = matObj.name;
        }

        if (qty > 0) {
          const maxCraftable = Math.floor(currentStock / qty);
          if (maxCraftable < minStockYield) {
            minStockYield = maxCraftable;
            bottleneckMaterial = matObj ? matObj.name : m.notes || "Notions";
          }
        }
      });

      if (rawYarnCost === 0 && primarySkeinCount === 0) {
        primarySkeinCount = recipe.name.toLowerCase().includes("clutch") ? 2.0 : 3.0;
        rawYarnCost = primarySkeinCount * 7.50;
      }
      if (rawHardwareCost === 0 && !hasExplicitHardware) {
        rawHardwareCost = 8.50;
      }

      const totalCOGS = rawYarnCost + rawHardwareCost;
      const retail = typeof recipe.retailPrice === "number"
        ? recipe.retailPrice
        : parseFloat(String(recipe.retailPrice || 0)) || 140;

      const grossProfit = Math.max(0, retail - totalCOGS);
      const marginPct = retail > 0 ? (grossProfit / retail) * 100 : 0;
      const craftableUnits = minStockYield === 999 ? 8 : minStockYield;

      return {
        recipe,
        primarySkeinCount,
        rawYarnCost,
        rawHardwareCost,
        totalCOGS,
        retail,
        grossProfit,
        marginPct,
        craftableUnits,
        bottleneckMaterial,
        yarnType,
        includedItemsCount,
      };
    });
  }, [effectiveRecipes, materialsMap]);

  // Filtered rows
  const filteredRows = useMemo(() => {
    return matrixData.filter((row) => {
      if (selectedCollection !== "all") {
        const col = row.recipe.collection || "";
        if (selectedCollection === "chelsea" && !col.toLowerCase().includes("chelsea")) return false;
        if (selectedCollection === "sam" && !col.toLowerCase().includes("sam")) return false;
      }
      if (marginFilter === "healthy" && row.marginPct < 70) return false;
      if (marginFilter === "moderate" && (row.marginPct < 50 || row.marginPct >= 70)) return false;
      if (marginFilter === "low" && row.marginPct >= 50) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = row.recipe.name.toLowerCase().includes(q);
        const matchesHook = (row.recipe.hookSize || "").toLowerCase().includes(q);
        if (!matchesName && !matchesHook) return false;
      }
      return true;
    });
  }, [matrixData, selectedCollection, marginFilter, searchQuery]);

  // Simulator handler
  const handleLoadRecipeToSimulator = (rec: RecipeItem) => {
    const row = matrixData.find((m) => m.recipe.id === rec.id);
    if (!row) return;
    setSimName(rec.name);
    setSimHook(rec.hookSize || "7.0mm");
    setSimSkeins(row.primarySkeinCount);
    setSimYarnCost(row.primarySkeinCount > 0 ? row.rawYarnCost / row.primarySkeinCount : 7.50);
    setSimHardwareCost(row.rawHardwareCost);
    setSimLaborHours(typeof rec.estimatedHours === "number" ? rec.estimatedHours : 2.5);
    setSimRetailPrice(row.retail);
    setShowSimulator(true);
  };

  const simTotalCOGS = useMemo(() => simSkeins * simYarnCost + simHardwareCost, [simSkeins, simYarnCost, simHardwareCost]);
  const simGrossProfit = useMemo(() => Math.max(0, simRetailPrice - simTotalCOGS), [simRetailPrice, simTotalCOGS]);
  const simMarginPct = useMemo(() => simRetailPrice > 0 ? (simGrossProfit / simRetailPrice) * 100 : 0, [simRetailPrice, simGrossProfit]);

  return (
    <div id="recipe-builder-matrix" className="bg-white rounded-2xl border border-stone-200 shadow-xs p-4 sm:p-7 transition-all">
      {/* Toast notification */}
      {toastMessage && (
        <div className="mb-4 p-3.5 bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-lg flex items-center justify-between animate-fadeIn">
          <div className="flex items-center gap-2">
            <span>✓</span>
            <span>{toastMessage}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="text-emerald-200 hover:text-white text-sm">✕</button>
        </div>
      )}

      {/* Header & Master Recipe Strategy */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-stone-900 tracking-tight">
              Artisan Recipe Builder & Formulation Matrix
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
              Master Recipe Architecture Active
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-500 mt-1 max-w-3xl">
            Single Master Recipe per silhouette. Eliminates duplicate recipes: stitch tensions, sizes, hardware finishes, and yarn swatches are customized à la carte.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleAddNewRecipe}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-800 hover:bg-amber-900 text-white transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
            title="Create a new master recipe"
          >
            <span>➕</span>
            <span>New Master Recipe</span>
          </button>
          <button
            onClick={() => setShowTagManager(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-300 transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
            title="Open handle & strap tag manager (edit, add, delete tags and descriptions)"
          >
            <span>🏷️</span>
            <span>Handle & Strap Tags ({handleTags.length})</span>
          </button>
          <button
            onClick={handleConsolidateRecipes}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
            title="Consolidates redundant duplicate recipes into clean Master Recipes"
          >
            <span>✨</span>
            <span>Consolidate Duplicate Recipes</span>
          </button>
          <button
            onClick={() => setShowSimulator(!showSimulator)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-stone-100 text-stone-800 hover:bg-stone-200 border border-stone-200 transition-all cursor-pointer flex items-center gap-1.5"
          >
            <span>🎛️</span>
            <span>{showSimulator ? "Close Simulator" : "Margin Simulator"}</span>
          </button>
        </div>
      </div>

      {/* Clear Guidance Answers Strip (Addressing User's Core Questions) */}
      {showGuidance && (
        <div className="mt-4 p-4 rounded-2xl bg-gradient-to-r from-amber-50/80 via-orange-50/60 to-stone-50 border border-amber-200/90 text-stone-800 text-xs space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between pb-1 border-b border-amber-200/60">
            <div className="flex items-center gap-2 font-bold text-amber-950">
              <span>🧵</span>
              <span className="text-sm font-serif">Master Recipe & À La Carte Yarn Guide</span>
            </div>
            <button
              onClick={() => setShowGuidance(false)}
              className="text-stone-400 hover:text-stone-700 text-xs font-semibold"
            >
              Dismiss
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            <div className="bg-white/90 p-3 rounded-xl border border-amber-200/60">
              <div className="font-extrabold text-amber-900 mb-1 flex items-center gap-1.5">
                <span>📸</span>
                <span>Variation Photos Keying</span>
              </div>
              <p className="text-[11px] text-stone-600 leading-relaxed">
                Photos are stored inside the Master Recipe keyed to variation names. For <em>The Sam Clutch</em>, <strong>Tight Stitch</strong> maps to the studio default heirloom image and <strong>Loose Stitch</strong> maps to <code>/Sam Clutch_soft_beige.jpg</code>. Customer selections switch photos automatically!
              </p>
            </div>

            <div className="bg-white/90 p-3 rounded-xl border border-amber-200/60">
              <div className="font-extrabold text-amber-900 mb-1 flex items-center gap-1.5">
                <span>🧶</span>
                <span>À La Carte Yarn Selection</span>
              </div>
              <p className="text-[11px] text-stone-600 leading-relaxed">
                In the Recipe Builder, select your <strong>Standard Baseline Yarn</strong> (e.g. 2.0 skeins of Standard T-Shirt Yarn). Customers pick specific colors and specialty tiers (+ $20 for Manufacturer B) à la carte in the Commission Builder.
              </p>
            </div>

            <div className="bg-white/90 p-3 rounded-xl border border-amber-200/60">
              <div className="font-extrabold text-amber-900 mb-1 flex items-center gap-1.5">
                <span>✨</span>
                <span>The Sam Clutch Master Setup</span>
              </div>
              <p className="text-[11px] text-stone-600 leading-relaxed">
                You only need <strong>1 Master Recipe</strong>: <em>The Sam Clutch</em> ($95.00). Baseline yarn: <strong>Standard T-Shirt Yarn (Polyester Blend - 2.0 skeins)</strong>. It automatically handles all variations, yarn colors, and options.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Matrix Table */}
      <div className="mt-5 overflow-x-auto rounded-xl border border-stone-200">
        <table className="w-full text-left text-xs text-stone-700">
          <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 uppercase font-semibold text-[10.5px]">
            <tr>
              <th className="p-3">Master Silhouette</th>
              <th className="p-3">Hook Gauge & Dimensions</th>
              <th className="p-3 text-center">Variations</th>
              <th className="p-3">À La Carte Yarn Benchmark</th>
              <th className="p-3 text-right">Unit COGS</th>
              <th className="p-3 text-right">Retail</th>
              <th className="p-3 text-right">Margin %</th>
              <th className="p-3 text-center">Workshop Yield</th>
              <th className="p-3 text-center">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200/80 bg-white">
            {filteredRows.map((row) => {
              const photos = cleanPhotosRecord(row.recipe.variationPhotos);
              const photoEntries = Object.entries(photos);

              return (
                <tr key={row.recipe.id} className="hover:bg-amber-50/20 transition-colors">
                  {/* Master Model */}
                  <td className="p-3">
                    {inlineEditingRecipeId === row.recipe.id ? (
                      <div className="flex items-center gap-1.5 mb-1">
                        <input
                          type="text"
                          value={inlineEditingName}
                          onChange={(e) => setInlineEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleSaveInlineName(row.recipe);
                            } else if (e.key === "Escape") {
                              setInlineEditingRecipeId(null);
                            }
                          }}
                          className="px-2 py-1 text-xs font-serif font-bold text-stone-900 border border-amber-500 rounded-lg bg-amber-50/50 focus:outline-none focus:ring-1 focus:ring-amber-500"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveInlineName(row.recipe)}
                          className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setInlineEditingRecipeId(null)}
                          className="px-1.5 py-1 text-stone-500 hover:text-stone-700 text-[10px] cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <div className="font-bold font-serif text-stone-900 text-sm flex items-center gap-1.5 group/rename">
                        <span 
                          onClick={() => handleStartInlineRename(row.recipe)}
                          className="hover:text-amber-800 cursor-pointer underline decoration-dotted decoration-stone-300 hover:decoration-amber-600"
                          title="Click to quickly rename recipe"
                        >
                          {row.recipe.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleStartInlineRename(row.recipe)}
                          title="Rename recipe"
                          className="text-stone-300 hover:text-amber-700 text-xs opacity-0 group-hover/rename:opacity-100 transition-opacity cursor-pointer"
                        >
                          ✏️
                        </button>
                        <span className="text-[10px] font-sans px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 font-bold">
                          Master
                        </span>
                      </div>
                    )}
                    <div className="text-[11px] text-stone-500 mt-0.5">
                      {row.recipe.collection} • {row.recipe.difficulty}
                    </div>
                    {inlineEditingDescRecipeId === row.recipe.id ? (
                      <div className="mt-1.5 p-2 bg-amber-50/80 border border-amber-300 rounded-lg max-w-md space-y-1.5 shadow-2xs">
                        <textarea
                          rows={2}
                          value={inlineEditingDesc}
                          onChange={(e) => setInlineEditingDesc(e.target.value)}
                          className="w-full text-xs p-1.5 border border-stone-300 rounded bg-white text-stone-900 focus:outline-none focus:border-amber-600 leading-snug"
                          placeholder="Enter bag description..."
                          autoFocus
                        />
                        <div className="flex items-center gap-1.5 justify-end">
                          <button
                            type="button"
                            onClick={() => setInlineEditingDescRecipeId(null)}
                            className="px-2 py-0.5 text-stone-500 hover:text-stone-700 text-[10px] font-medium cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveInlineDesc(row.recipe)}
                            className="px-2.5 py-0.5 bg-amber-800 hover:bg-amber-900 text-white rounded text-[10px] font-bold cursor-pointer shadow-2xs"
                          >
                            Save Description
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div 
                        onClick={() => handleStartInlineDesc(row.recipe)}
                        className="group/desc cursor-pointer mt-1 max-w-sm"
                        title="Click to edit bag description"
                      >
                        <p className="text-[11px] text-stone-600 line-clamp-2 italic group-hover/desc:text-amber-900 group-hover/desc:underline decoration-dotted transition-colors">
                          {row.recipe.description ? `“${row.recipe.description}”` : <span className="text-stone-400 not-italic font-sans text-[10px]">+ Add patron description...</span>}
                          <span className="inline-block ml-1 opacity-0 group-hover/desc:opacity-100 transition-opacity text-[10px]">✏️</span>
                        </p>
                      </div>
                    )}
                    {/* Handle & Strap Tags */}
                    <div className="flex items-center gap-1 flex-wrap mt-1.5">
                      {Array.from(new Set(row.recipe.tags && row.recipe.tags.length > 0 ? row.recipe.tags : (row.recipe.name.toLowerCase().includes("clutch") ? ["Wrist Straps", "Top Handles"] : ["Top Handles", "Shoulder Straps", "Rolled Handles"]))).map((tagName, tagIdx) => {
                        const tagObj = handleTags.find(t => t.name === tagName);
                        return (
                          <span
                            key={`tag-${row.recipe.id}-${tagIdx}`}
                            title={tagObj ? `${tagObj.name} (${tagObj.category}): ${tagObj.description}` : tagName}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-950 border border-amber-200 cursor-help shadow-2xs"
                          >
                            <span>🏷️</span>
                            <span>{tagName}</span>
                          </span>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(row.recipe)}
                        title="Configure tags for this recipe"
                        className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium text-stone-500 hover:text-amber-800 hover:bg-amber-50 border border-dashed border-stone-300 cursor-pointer"
                      >
                        + Tag
                      </button>
                    </div>
                  </td>

                  {/* Hook Gauge & Dimensions */}
                  <td className="p-3 font-mono">
                    <div className="font-bold text-amber-950">🧶 {row.recipe.hookSize}</div>
                    <div className="text-[10.5px] text-stone-500 font-sans mt-0.5">{row.recipe.dimensions}</div>
                    {row.recipe.variationDimensions && Object.keys(row.recipe.variationDimensions).length > 0 && (
                      <div className="mt-1 flex flex-col gap-0.5 text-[9.5px] text-stone-600 font-sans border-t border-stone-200/60 pt-1">
                        {Object.entries(row.recipe.variationDimensions).slice(0, 2).map(([vName, vDim]) => (
                          <div key={vName} className="truncate max-w-[160px]" title={`${vName}: ${vDim} (internal)`}>
                            <span className="font-semibold text-amber-900">{vName}:</span> {vDim}
                          </div>
                        ))}
                        {Object.keys(row.recipe.variationDimensions).length > 2 && (
                          <span className="text-[8.5px] text-stone-400 font-sans">
                            +{Object.keys(row.recipe.variationDimensions).length - 2} more specs
                          </span>
                        )}
                      </div>
                    )}
                  </td>

                  {/* Variation Count */}
                  <td className="p-3 text-center">
                    <span className="inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-semibold bg-stone-100 text-stone-800 border border-stone-200">
                      <span className="font-bold text-amber-950 mr-1.5">{photoEntries.length}</span>
                      variation{photoEntries.length === 1 ? "" : "s"}
                    </span>
                  </td>

                  {/* À La Carte Yarn */}
                  <td className="p-3">
                    <div className="font-semibold text-stone-800">
                      {row.primarySkeinCount.toFixed(1)} skeins baseline
                    </div>
                    <div className="text-[10.5px] text-amber-800 font-medium mt-0.5">
                      ✨ Colors chosen à la carte by customer
                    </div>
                  </td>

                  {/* COGS */}
                  <td className="p-3 text-right font-mono">
                    <div className="font-bold text-stone-900">
                      ${row.totalCOGS.toFixed(2)}
                    </div>
                    {row.includedItemsCount > 0 && (
                      <div className="inline-flex items-center gap-1 text-[10px] font-sans font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 mt-0.5">
                        <span>✓</span>
                        <span>{row.includedItemsCount} included</span>
                      </div>
                    )}
                  </td>

                  {/* Retail */}
                  <td className="p-3 text-right">
                    <div className="font-mono font-bold text-stone-900 text-sm">
                      ${row.retail.toFixed(2)}
                    </div>
                    <div className="text-[9px] text-stone-400 mt-1 flex flex-col items-end gap-0.5 font-sans font-medium">
                      <span>Base: ${(row.retail - (row.recipe.surcharge ? parseFloat(String(row.recipe.surcharge)) || 0 : 0)).toFixed(2)}</span>
                      {row.recipe.surcharge && parseFloat(String(row.recipe.surcharge)) > 0 ? <span className="text-amber-600">Surcharge: +${(parseFloat(String(row.recipe.surcharge)) || 0).toFixed(2)}</span> : null}
                    </div>
                  </td>

                  {/* Margin % */}
                  <td className="p-3 text-right font-mono">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px]">
                      {row.marginPct.toFixed(1)}%
                    </span>
                  </td>

                  {/* Workshop Yield */}
                  <td className="p-3 text-center font-mono font-bold">
                    <span className="px-2 py-1 rounded-lg bg-stone-100 text-stone-800 text-xs">
                      {row.craftableUnits} units
                    </span>
                  </td>

                  {/* Ready for Production Status & Quick Gating Toggle */}
                  <td className="p-3 text-center">
                    <button
                      type="button"
                      onClick={(e) => handleToggleProductionReady(row.recipe, e)}
                      title={row.recipe.isProductionReady ? "Live on storefront. Click to set as Draft." : "Hidden draft. Click to make Live for storefront."}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider transition-all duration-300 cursor-pointer ${
                        row.recipe.isProductionReady
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100"
                          : "bg-stone-100 text-stone-600 border border-stone-300 hover:bg-stone-200"
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${row.recipe.isProductionReady ? "bg-emerald-500 animate-pulse" : "bg-stone-400"}`} />
                      <span>{row.recipe.isProductionReady ? "Live" : "Draft"}</span>
                    </button>
                  </td>

                  {/* Actions */}
                  <td className="p-3 text-right space-x-1.5">
                    <button
                      onClick={() => handleOpenEditModal(row.recipe)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold border border-amber-200 transition-colors cursor-pointer"
                    >
                      ✏️ Edit & Photos
                    </button>
                    <button
                      onClick={() => handleLoadRecipeToSimulator(row.recipe)}
                      className="px-2 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold border border-stone-200 transition-colors cursor-pointer"
                    >
                      Simulate
                    </button>
                    <button
                      onClick={() => handleDeleteRecipe(row.recipe.id, row.recipe.name)}
                      className="px-2 py-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 text-xs font-semibold border border-transparent transition-colors cursor-pointer"
                      title={`Delete "${row.recipe.name}"`}
                    >
                      🗑️
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Master Recipe & Variation Photos Modal */}
      {editingRecipe && (
        <div 
          className="fixed inset-0 z-[99999] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          onClick={() => setEditingRecipe(null)}
        >
          <div 
            className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-stone-200 my-auto max-h-[90vh] flex flex-col overflow-hidden animate-scaleIn"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50">
              <div>
                <h3 className="text-base sm:text-lg font-serif font-bold text-stone-900 flex items-center gap-2">
                  <span>🎨</span>
                  <span>
                    {editingRecipe.id?.startsWith("recipe-custom-")
                      ? `Create New Master Recipe: ${editName || "Untitled"}`
                      : `Master Recipe & Variation Photos: ${editingRecipe.name}`}
                  </span>
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Configure the master design, baseline skein consumption, and photos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRecipe(null)}
                className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveRecipe} className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
              {/* Ready for Production Gating Switch */}
              <div 
                className={`p-4 rounded-xl border transition-all duration-300 ease-out flex items-center justify-between gap-4 ${
                  editIsProductionReady 
                    ? "bg-[#F0FDF4] border-emerald-300 shadow-xs" 
                    : "bg-stone-50 border-stone-200"
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-stone-900">
                      Ready for Production
                    </span>
                    <span 
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider transition-colors duration-300 ${
                        editIsProductionReady
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                          : "bg-stone-200 text-stone-600 border border-stone-300"
                      }`}
                    >
                      {editIsProductionReady ? "Live on Storefront" : "Draft (Hidden)"}
                    </span>
                  </div>
                  <p className="text-xs text-stone-600 font-sans">
                    When enabled, this recipe becomes visible for purchase on the live storefront.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={editIsProductionReady}
                  onClick={() => setEditIsProductionReady(!editIsProductionReady)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-300 ease-out focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 ${
                    editIsProductionReady ? "bg-emerald-600" : "bg-stone-300"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-300 ease-out ${
                      editIsProductionReady ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Basic Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-stone-700 mb-1">Master Recipe Name</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-xs font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                    placeholder="e.g. The Sam Clutch"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Category / Type</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-xs font-semibold bg-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                  >
                    <option value="Bags">👜 Bag / Clutch (Base Model)</option>
                    <option value="Handle">🔗 Interchangeable Handle / Strap</option>
                    <option value="Accessories">✨ Accessory / Other</option>
                  </select>
                </div>
                                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">{editCategory === "Handle" || editCategory === "Accessories" ? "Standalone Retail Price ($)" : "Base Retail Price ($)"}</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editRetail}
                    onChange={(e) => setEditRetail(parseFloat(e.target.value) || 0)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-xs font-mono font-bold focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">{editCategory === "Handle" || editCategory === "Accessories" ? "Commission Add-on Surcharge ($)" : "Retail Surcharge ($)"}</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editSurcharge}
                    onChange={(e) => setEditSurcharge(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-xs font-mono font-bold focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Hook & Dimensions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Hook Gauge</label>
                  <input
                    type="text"
                    value={editHook}
                    onChange={(e) => setEditHook(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-xs font-mono"
                    placeholder="e.g. 7.0mm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Dimensions</label>
                  <input
                    type="text"
                    value={editDimensions}
                    onChange={(e) => setEditDimensions(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-xs"
                    placeholder={'10" W x 5.5" H x 1.5" D'}
                  />
                </div>
              </div>

              {/* Master Silhouette Description (Customer Storefront & Commission Builder) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-stone-700">
                    Master Silhouette Description &amp; Patron Story
                  </label>
                  <span className="text-[10px] font-mono text-stone-400">
                    Displayed under bag title &amp; pricing in Commission Builder
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded-xl text-xs leading-relaxed text-stone-900 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 bg-white"
                  placeholder="e.g. Flagship Hook & Chain tote. Configurable as Chelsea Regular (3.0 skeins), Chelsea MINI (2.0 skeins), or Chelsea Double (5.0 skeins). Yarn colors selected à la carte."
                />
                <p className="text-[10px] text-stone-500 mt-1">
                  This description is shown to customers directly beneath the bag name and price in the Commission Builder, lookbook cards, and ready-made vault.
                </p>
              </div>

              {/* Face of the Model & Default Variation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Face of the Model (Cover Photo Override)</label>
                  <p className="text-[10px] text-stone-500 mb-1 leading-tight">Displayed in Step 1. If blank, falls back to default primary image.</p>
                  <input
                    type="text"
                    value={editCoverImageOverride}
                    onChange={(e) => setEditCoverImageOverride(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-xs font-mono"
                    placeholder="e.g. /The_Sam_Clutch_Cover.jpg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Default Variation (Step 2 Pre-select)</label>
                  <p className="text-[10px] text-stone-500 mb-1 leading-tight">Pre-selected when user clicks this Base Model.</p>
                  <select
                    value={editDefaultVariation}
                    onChange={(e) => setEditDefaultVariation(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-xs font-semibold bg-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                  >
                    <option value="">(None - Require Manual Selection)</option>
                    {Object.keys(editPhotos).map((variationKey) => (
                      <option key={variationKey} value={variationKey}>{variationKey}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Handle & Strap Tags */}
              <div className="p-4 bg-stone-50 rounded-xl border border-stone-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="font-extrabold text-xs text-stone-900 flex items-center gap-1.5">
                    <span>🏷️</span>
                    <span>Handle & Strap Tags</span>
                    <span className="text-[10px] font-normal text-stone-500">({editTags.length} attached)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTagManager(true)}
                    className="text-[11px] font-bold text-amber-800 hover:text-amber-900 underline cursor-pointer"
                  >
                    ⚙️ Manage Tag Catalog
                  </button>
                </div>
                <p className="text-[11px] text-stone-600 leading-relaxed">
                  Select the compatible handle & strap types for this silhouette. Tap any tag to toggle attachment.
                </p>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {handleTags.map((tag) => {
                    const isSelected = editTags.includes(tag.name);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => {
                          setEditTags((prev) =>
                            prev.includes(tag.name)
                              ? prev.filter((t) => t !== tag.name)
                              : [...prev, tag.name]
                          );
                        }}
                        title={tag.description}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer ${
                          isSelected
                            ? "bg-amber-700 text-white border-amber-800 shadow-2xs ring-1 ring-amber-500"
                            : "bg-white text-stone-700 border-stone-300 hover:border-amber-400 hover:bg-amber-50/50"
                        }`}
                      >
                        <span>{isSelected ? "✓" : "+"}</span>
                        <span>{tag.name}</span>
                        <span className={`text-[9px] px-1 py-0.2 rounded font-normal ${isSelected ? "bg-amber-800 text-amber-100" : "bg-stone-100 text-stone-500"}`}>
                          {tag.category || "Handle"}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected tag descriptions */}
                {editTags.length > 0 && (
                  <div className="mt-2.5 pt-2.5 border-t border-stone-200/80 space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                      Active Tag Descriptions:
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {editTags.map((tagName, tagIndex) => {
                        const t = handleTags.find((h) => h.name === tagName);
                        if (!t) return null;
                        return (
                          <div key={`edit-tag-${t.id}-${tagIndex}`} className="p-2 bg-white rounded-lg border border-stone-200 text-[11px] shadow-2xs">
                            <div className="font-bold text-amber-950 flex items-center justify-between">
                              <span>{t.name}</span>
                              <span className="text-[9px] text-stone-500 font-mono">{t.category}</span>
                            </div>
                            <div className="text-stone-600 text-[10.5px] mt-0.5 leading-snug">{t.description}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* À La Carte Yarn Section */}
              <div className="p-4 bg-amber-50/60 rounded-xl border border-amber-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="font-extrabold text-xs text-amber-950 flex items-center gap-1.5">
                    <span>🧶</span>
                    <span>À La Carte Baseline Yarn Setup</span>
                  </div>
                  <span className="text-[10.5px] px-2 py-0.5 rounded bg-white font-bold text-amber-800 border border-amber-300">
                    Colors Selected À La Carte
                  </span>
                </div>
                <p className="text-[11px] text-stone-600 leading-relaxed">
                  Select your studio's baseline yarn material and consumption benchmark for COGS. Customers pick their colors and specialty tiers in the Commission Builder—you do not need separate recipes for each color!
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">Baseline Yarn Material</label>
                    <select
                      value={editBaselineYarnId}
                      onChange={(e) => setEditBaselineYarnId(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs"
                    >
                      {availableYarns.map((y) => (
                        <option key={y.id} value={y.id}>{y.name} (${typeof y.cost === 'number' ? y.cost.toFixed(2) : '7.50'}/skein)</option>
                      ))}
                      <option value="mat-yarn-tshirt-standard">Chunky T-Shirt Yarn (Polyester Blend - $7.50/skein)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">Baseline Skein Requirement</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      max="10"
                      value={editBaselineSkeins}
                      onChange={(e) => setEditBaselineSkeins(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-mono font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* Hardware, Frame & Base Materials Included Manager */}
              <div className="p-4 bg-stone-50 rounded-xl border border-stone-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-extrabold text-xs text-stone-900 flex items-center gap-1.5">
                      <span>🔩</span>
                      <span>Hardware, Frames & Notion Inclusions</span>
                    </div>
                    <p className="text-[11px] text-stone-600 mt-0.5">
                      Toggle whether a material (such as purse frames, clasps, rings, or feet) is <strong>included in the base model price</strong>. Included items do not add extra variable COGS to your base build.
                    </p>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-white rounded border border-stone-300 text-stone-700">
                    {editMaterials.length} item{editMaterials.length === 1 ? "" : "s"}
                  </span>
                </div>

                {/* Materials List */}
                <div className="space-y-2">
                  {editMaterials.length === 0 ? (
                    <div className="text-center py-4 bg-white rounded-lg border border-dashed border-stone-300 text-stone-500 text-xs">
                      No additional hardware or frame specifications added yet. Add one below!
                    </div>
                  ) : (
                    editMaterials.map((spec, idx) => {
                      const matObj = materialsMap.get(spec.materialId) || materialsMap.get(spec.materialId.toLowerCase());
                      const unitCost = matObj
                        ? (typeof matObj.cost === "number" ? matObj.cost : parseFloat(String(matObj.cost || matObj.unitCost || matObj.unitPrice || 0)) || 0)
                        : 3.50;
                      const displayName = matObj ? matObj.name : (spec.notes || spec.materialId);
                      const isIncluded = spec.isIncluded !== false;

                      return (
                        <div
                          key={idx}
                          className={`flex flex-wrap items-center justify-between p-2.5 rounded-lg border text-xs gap-2 transition-colors ${
                            isIncluded
                              ? "bg-emerald-50/60 border-emerald-200"
                              : "bg-white border-stone-200"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-[200px] flex-1">
                            <span className="text-sm">
                              {displayName.toLowerCase().includes("frame") ? "👛" : displayName.toLowerCase().includes("ring") ? "⭕" : displayName.toLowerCase().includes("clasp") || displayName.toLowerCase().includes("swivel") ? "🔗" : "🔩"}
                            </span>
                            <div>
                              <div className="font-bold text-stone-900 flex items-center gap-1.5">
                                <span>{displayName}</span>
                                {displayName.toLowerCase().includes("frame") && (
                                  <span className="text-[9.5px] px-1 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 font-semibold">
                                    Purse Frame
                                  </span>
                                )}
                              </div>
                              <div className="text-[10.5px] text-stone-500 font-mono">
                                Unit Cost: ${unitCost.toFixed(2)} {spec.notes && !spec.notes.includes(displayName) ? `• ${spec.notes}` : ""}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            {/* Quantity */}
                            <div className="flex items-center gap-1">
                              <span className="text-[10.5px] text-stone-500 font-medium">Qty:</span>
                              <input
                                type="number" min="0"
                                step="any"
                                value={spec.quantity}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setEditMaterials((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, quantity: val } : item))
                                  );
                                }}
                                className="w-14 px-2 py-1 bg-white border border-stone-300 rounded text-xs font-mono font-bold text-center"
                              />
                            </div>

                            {/* INCLUDED TOGGLE BUTTON */}
                            <button
                              type="button"
                              onClick={() => {
                                setEditMaterials((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, isIncluded: !isIncluded } : item
                                  )
                                );
                              }}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs ${
                                isIncluded
                                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                                  : "bg-stone-200 hover:bg-stone-300 text-stone-700 border border-stone-300"
                              }`}
                              title={isIncluded ? "Material is part of the recipe build" : "Click to include this material in the build"}
                            >
                              <span>{isIncluded ? "✓ Included" : "+ Excluded"}</span>
                            </button>

                            {/* Delete Spec */}
                            <button
                              type="button"
                              onClick={() => {
                                setEditMaterials((prev) => prev.filter((_, i) => i !== idx));
                              }}
                              className="text-stone-400 hover:text-rose-600 p-1 rounded hover:bg-rose-50 transition-colors"
                              title="Remove material from master recipe"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Add new hardware / frame item */}
                <div className="pt-2 border-t border-stone-200">
                  <div className="text-[11px] font-bold text-stone-700 mb-1.5 flex items-center justify-between">
                    <span>Add Hardware, Frame, or Material to Master Recipe:</span>
                    <span className="text-[10px] text-stone-500 font-normal">Choose from workshop inventory or custom Notion</span>
                  </div>
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <select
                      value={newHardwareId}
                      onChange={(e) => setNewHardwareId(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs"
                    >
                      <option value="">-- Select Material / Notion / Frame --</option>
                      {availableHardwareMaterials.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} (${typeof m.cost === 'number' ? m.cost.toFixed(2) : '3.50'})
                        </option>
                      ))}
                      <option value="mat-hw-purse-frame-kiss">Purse Frame (Kiss-Lock Standard $12.00)</option>
                      <option value="mat-hw-purse-frame-bridge">Purse Frame (Bridge / Arch $14.50)</option>
                    </select>

                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-stone-500 font-medium">Qty:</span>
                      <input
                        type="number" min="0"
                        step="any"
                        value={newHardwareQty}
                        onChange={(e) => setNewHardwareQty(e.target.value)}
                        className="w-14 px-2 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-mono font-bold text-center"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => setNewHardwareIncluded(!newHardwareIncluded)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        newHardwareIncluded
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                          : "bg-stone-200 text-stone-700"
                      }`}
                      title="Set whether this new item is included in base model price"
                    >
                      {newHardwareIncluded ? "✓ Included" : "Charge Extra"}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!newHardwareId) return;
                        const matObj = materialsMap.get(newHardwareId) || materialsMap.get(newHardwareId.toLowerCase());
                        const name = matObj ? matObj.name : newHardwareId;
                        setEditMaterials((prev) => [
                          ...prev,
                          {
                            materialId: newHardwareId,
                            quantity: newHardwareQty,
                            notes: name,
                            isIncluded: newHardwareIncluded,
                          },
                        ]);
                        setNewHardwareId("");
                        setNewHardwareQty(1);
                        setNewHardwareIncluded(true);
                      }}
                      disabled={!newHardwareId}
                      className="px-3 py-1.5 bg-amber-800 hover:bg-amber-900 disabled:opacity-40 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors shadow-2xs"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              </div>

              {/* Primary Showcase Image Manager */}
              <div className="p-4 bg-stone-50 rounded-xl border border-stone-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block text-xs font-bold text-stone-900">
                      Primary Showcase Photo (Catalog Card & Default View)
                    </label>
                    <span className="text-[11px] text-stone-500">
                      Main showcase picture for this bag model across the workshop
                    </span>
                  </div>
                  {editPrimaryImage && (
                    <button
                      type="button"
                      onClick={() => handleClearPhoto("__primary__")}
                      className="text-[11px] font-bold text-red-600 hover:text-red-800 cursor-pointer"
                    >
                      Clear Photo
                    </button>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  <div className="w-20 h-20 rounded-xl overflow-hidden border-2 border-stone-300 bg-white shrink-0 relative shadow-2xs">
                    <img
                      src={editPrimaryImage || "/logo.svg"}
                      alt="Primary Showcase"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = "/logo.svg";
                      }}
                    />
                    
                  </div>

                  <div className="flex-1 space-y-2 w-full">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-stone-500 font-bold">Use direct image URLs (e.g. Cloudinary)</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-stone-500 shrink-0 font-medium">Or Path/URL:</span>
                      <input
                        type="text"
                        value={editPrimaryImage}
                        onChange={(e) => setEditPrimaryImage(e.target.value)}
                        placeholder={`${DEFAULT_SAM_CLUTCH_IMAGE} or https://...`}
                        className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-mono text-stone-700"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Atelier Angle & Craftsmanship Gallery Archive */}
              <div className="p-4 bg-stone-50 rounded-xl border border-stone-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block text-xs font-bold text-stone-900 flex items-center gap-1.5">
                      <span>🎨</span>
                      <span>Atelier Craftsmanship &amp; Angle Archive (3–5 Photos)</span>
                    </label>
                    <span className="text-[11px] text-stone-500">
                      Curated multi-angle photography shown in the VIP consultation modal and commission showcase (e.g. Profile, Detail, Drape, Interior)
                    </span>
                  </div>
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-stone-200 text-stone-700">
                    {editGalleryImages.length} photo{editGalleryImages.length === 1 ? "" : "s"}
                  </span>
                </div>

                {/* Gallery Thumbnails Grid */}
                {editGalleryImages.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                    {editGalleryImages.map((imgUrl, idx) => (
                      <div key={`gal-${idx}`} className="group relative rounded-xl overflow-hidden border border-stone-300 bg-white aspect-square shadow-2xs">
                        <img
                          src={imgUrl}
                          alt={`Angle ${idx + 1}`}
                          className="w-full h-full object-cover"
                          onError={(e) => { (e.target as HTMLImageElement).src = "/logo.svg"; }}
                        />
                        <div className="absolute inset-0 bg-stone-900/75 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 p-1">
                          <span className="text-[10px] text-white font-mono font-bold">Angle #{idx + 1}</span>
                          <button
                            type="button"
                            onClick={() => setEditPrimaryImage(imgUrl)}
                            className="px-1.5 py-0.5 bg-amber-500 hover:bg-amber-600 text-stone-900 text-[9px] font-bold rounded cursor-pointer"
                            title="Set as primary cover"
                          >
                            Set Cover
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditGalleryImages(prev => prev.filter((_, i) => i !== idx))}
                            className="px-1.5 py-0.5 bg-rose-600 hover:bg-rose-700 text-white text-[9px] font-bold rounded cursor-pointer"
                            title="Remove photo"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-3 bg-white rounded-lg border border-dashed border-stone-300 text-stone-400 text-xs">
                    No angle archive photos yet. Paste direct image URLs below to showcase multi-angle atelier craftsmanship.
                  </div>
                )}

                {/* Add Photo URL Field */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="url"
                    value={newGalleryUrl}
                    onChange={(e) => setNewGalleryUrl(e.target.value)}
                    placeholder="Paste direct Cloudinary image URL..."
                    className="flex-1 px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-mono text-stone-700"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const val = newGalleryUrl.trim();
                        if (val) {
                          if (val.startsWith("data:image/") || val.includes(";base64,")) {
                            alert("Base64 image data is strictly prohibited. Please provide a direct http://, https://, or Cloudinary URL.");
                            return;
                          }
                          setEditGalleryImages(prev => [...prev, val]);
                          setNewGalleryUrl("");
                        }
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = newGalleryUrl.trim();
                      if (val) {
                        if (val.startsWith("data:image/") || val.includes(";base64,")) {
                          alert("Base64 image data is strictly prohibited. Please provide a direct http://, https://, or Cloudinary URL.");
                          return;
                        }
                        setEditGalleryImages(prev => [...prev, val]);
                        setNewGalleryUrl("");
                      }
                    }}
                    disabled={!newGalleryUrl.trim()}
                    className="px-3 py-1.5 bg-[#008080] hover:bg-[#006666] disabled:opacity-40 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors shadow-2xs whitespace-nowrap"
                  >
                    + Add Angle Photo
                  </button>
                </div>
              </div>

              {/* Dynamic Variation Photos Manager - Numbered List with Quick Tags */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block text-xs font-bold text-stone-900 flex items-center gap-1.5">
                      <span>📸</span>
                      <span>Variation Photos (Numbered List)</span>
                    </label>
                    <span className="text-[11px] text-stone-500">
                      Clean numbered slots linked to customer customization choices (No sliders, simple & fast)
                    </span>
                  </div>
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200">
                    {Object.entries(editPhotos).filter(([k]) => k && k !== "variationPhotos" && k !== "imageUrl").length} slot{Object.entries(editPhotos).filter(([k]) => k && k !== "variationPhotos" && k !== "imageUrl").length === 1 ? "" : "s"}
                  </span>
                </div>

                {/* Numbered Slots List */}
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {Object.entries(editPhotos).filter(([k]) => k && k !== "variationPhotos" && k !== "imageUrl").length === 0 ? (
                    <div className="p-4 text-center text-xs text-stone-400 bg-stone-50 rounded-xl border border-dashed border-stone-200">
                      No variation photo slots yet. Click a quick tag below or type an option name to add.
                    </div>
                  ) : (
                    Object.entries(editPhotos)
                      .filter(([k]) => k && k !== "variationPhotos" && k !== "imageUrl")
                      .map(([varKey, photoUrl], index) => {
                        const photoUrlStr = typeof photoUrl === "string" ? photoUrl : "";
                        const hasPhoto = photoUrlStr.trim() !== "";
                        return (
                          <div
                            key={varKey}
                            className="p-3 bg-stone-50 hover:bg-stone-100/80 rounded-xl border border-stone-200 flex items-center gap-3 transition-colors shadow-2xs"
                          >
                            {/* Number Badge */}
                            <div className="w-7 h-7 rounded-lg bg-stone-900 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-2xs">
                              #{index + 1}
                            </div>

                            {/* Visual Thumbnail Box */}
                            <div className="w-12 h-12 rounded-lg overflow-hidden border border-stone-300 bg-white shrink-0 relative flex items-center justify-center shadow-2xs">
                              {hasPhoto ? (
                                <img
                                  src={photoUrlStr}
                                  alt={varKey}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).src = "/logo.svg";
                                  }}
                                />
                              ) : (
                                <span className="text-stone-300 text-lg">📷</span>
                              )}
                              
                            </div>

                            {/* Option Name & URL Field */}
                            <div className="flex-1 min-w-0 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                {editingVariationName === varKey ? (
                                  <div className="flex items-center gap-1.5 flex-1">
                                    <input
                                      type="text"
                                      value={tempVarName}
                                      onChange={(e) => setTempVarName(e.target.value)}
                                      className="px-2 py-0.5 border border-amber-400 bg-amber-50/50 rounded text-xs font-bold text-stone-900 focus:outline-none"
                                      autoFocus
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                          e.preventDefault();
                                          handleRenameVariation(varKey, tempVarName);
                                        } else if (e.key === "Escape") {
                                          setEditingVariationName(null);
                                        }
                                      }}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleRenameVariation(varKey, tempVarName)}
                                      className="px-2 py-0.5 bg-emerald-600 text-white rounded text-[10px] font-bold cursor-pointer"
                                    >
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingVariationName(null)}
                                      className="px-1.5 py-0.5 text-stone-500 hover:text-stone-700 text-[10px] cursor-pointer"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-2 truncate">
                                    <span className="font-bold text-xs text-stone-900 truncate">{varKey}</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingVariationName(varKey);
                                        setTempVarName(varKey);
                                      }}
                                      className="text-[10px] text-stone-400 hover:text-stone-700 underline cursor-pointer"
                                      title="Rename variation"
                                    >
                                      Rename
                                    </button>
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold border border-amber-300 shrink-0">
                                      Option Trigger
                                    </span>
                                  </div>
                                )}

                                <div className="flex items-center gap-2 shrink-0">
                                  {hasPhoto ? (
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold border border-emerald-200 shrink-0">
                                      ✓ Photo Linked
                                    </span>
                                  ) : (
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-200 text-stone-600 font-medium shrink-0">
                                      No Photo
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Price & Skeins Controls */}
                              <div className="flex items-center gap-3 pt-0.5">
                                <label className="flex items-center gap-1.5 text-[11px] text-stone-600">
                                  <span className="font-medium text-stone-500">Retail:</span>
                                  <span className="text-stone-400">$</span>
                                  <input
                                    type="number"
                                    step="0.5"
                                    value={editVariationPrices[varKey] !== undefined ? editVariationPrices[varKey] : editRetail}
                                    onChange={(e) => setEditVariationPrices({ ...editVariationPrices, [varKey]: parseFloat(e.target.value) || 0 })}
                                    className="w-18 px-1.5 py-0.5 bg-white border border-stone-300 rounded text-xs font-semibold text-stone-800 focus:outline-none focus:border-amber-500"
                                  />
                                </label>
                                <label className="flex items-center gap-1.5 text-[11px] text-stone-600">
                                  <span className="font-medium text-stone-500">Skeins:</span>
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={editVariationSkeins[varKey] !== undefined ? editVariationSkeins[varKey] : editBaselineSkeins}
                                    onChange={(e) => setEditVariationSkeins({ ...editVariationSkeins, [varKey]: parseFloat(e.target.value) || 0 })}
                                    className="w-16 px-1.5 py-0.5 bg-white border border-stone-300 rounded text-xs font-semibold text-stone-800 focus:outline-none focus:border-amber-500"
                                  />
                                </label>
                              </div>

                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={photoUrlStr}
                                  onChange={(e) => setEditPhotos({ ...editPhotos, [varKey]: e.target.value })}
                                  className="w-full px-2.5 py-1 bg-white border border-stone-300 rounded text-xs font-mono text-stone-700 placeholder-stone-400 focus:outline-none focus:border-amber-500"
                                  placeholder={`Paste Cloudinary URL (${CLOUDINARY_CLOUD_NAME}) or image path...`}
                                />
                              </div>

                              {/* Variation Description Input */}
                              <div className="flex flex-col gap-1 pt-0.5">
                                <label className="text-[10px] uppercase tracking-wider font-semibold text-stone-500 flex items-center justify-between">
                                  <span>Variation Description (Patron Atelier View):</span>
                                  {editVariationDescriptions[varKey] && (
                                    <span className="text-[9px] font-mono text-stone-400 font-normal">
                                      {editVariationDescriptions[varKey].length} chars
                                    </span>
                                  )}
                                </label>
                                <textarea
                                  rows={2}
                                  value={editVariationDescriptions[varKey] || ""}
                                  onChange={(e) => setEditVariationDescriptions({ ...editVariationDescriptions, [varKey]: e.target.value })}
                                  placeholder={`Enter authentic description for ${varKey} (displayed in Commission Builder)...`}
                                  className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-amber-500 resize-none leading-relaxed"
                                />
                              </div>

                              {/* Internal Variation Dimensions (Admin-Only Workshop Specs) */}
                              <div className="flex flex-col gap-1 pt-0.5">
                                <label className="text-[10px] uppercase tracking-wider font-semibold text-stone-600 flex items-center justify-between">
                                  <span className="flex items-center gap-1.5">
                                    <span>Internal Dimensions:</span>
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 font-bold">
                                      Admin Only • Workshop Specs
                                    </span>
                                  </span>
                                  {editVariationDimensions[varKey] && (
                                    <span className="text-[9px] font-mono text-stone-400 font-normal">
                                      {editVariationDimensions[varKey]}
                                    </span>
                                  )}
                                </label>
                                <input
                                  type="text"
                                  value={editVariationDimensions[varKey] !== undefined ? editVariationDimensions[varKey] : ""}
                                  onChange={(e) => setEditVariationDimensions({ ...editVariationDimensions, [varKey]: e.target.value })}
                                  placeholder={
                                    varKey.toLowerCase().includes("double")
                                      ? 'e.g. 16" W x 12" H x 6" D (internal atelier workshop reference)'
                                      : varKey.toLowerCase().includes("mini")
                                      ? 'e.g. 8.5" W x 6.5" H x 3.5" D (internal atelier workshop reference)'
                                      : 'e.g. 13.5" W x 10" H x 5" D (internal atelier workshop reference)'
                                  }
                                  className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded text-xs font-mono text-stone-800 placeholder-stone-400 focus:outline-none focus:border-amber-500"
                                />
                              </div>
                            </div>

                            {/* Remove Slot */}
                            <button
                              type="button"
                              onClick={() => handleClearPhoto(varKey)}
                              title="Remove variation slot"
                              className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer shrink-0"
                            >
                              <span className="text-sm">🗑️</span>
                            </button>
                          </div>
                        );
                      })
                  )}
                </div>

                {/* Quick-Tag Helper Buttons & Add Slot Form */}
                <div className="p-3 bg-amber-50/50 rounded-xl border border-amber-200/90 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-amber-950 uppercase tracking-wider">Quick Option Tags:</span>
                    <span className="text-[10px] text-stone-500">Tap to auto-insert into option name</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {Array.from(new Set([
                      ...handleTags.map((t) => t.name),
                      "Tight Stitch",
                      "Loose Stitch",
                      "Mini",
                      "Double",
                      "Handle",
                      "No Handle",
                      "Sequins",
                      "Fringe",
                      "Chain Strap",
                      "Satin Lining",
                      "Crossbody"
                    ])).map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          setNewVarKey((prev) => {
                            const trimmed = prev.trim();
                            if (!trimmed) return tag;
                            if (trimmed.toLowerCase().includes(tag.toLowerCase())) return trimmed;
                            return `${trimmed} with ${tag}`;
                          });
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white hover:bg-amber-100/90 border border-amber-300 text-amber-950 transition-colors cursor-pointer shadow-2xs"
                      >
                        + {tag}
                      </button>
                    ))}
                    {newVarKey && (
                      <button
                        type="button"
                        onClick={() => setNewVarKey("")}
                        className="px-2 py-0.5 rounded text-[11px] font-bold text-stone-500 hover:text-red-600 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={newVarKey}
                      onChange={(e) => setNewVarKey(e.target.value)}
                      placeholder="Option Name (e.g. Fringe with handle, Sequins)"
                      className="w-full sm:w-1/2 px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-medium"
                    />
                    <input
                      type="text"
                      value={newVarUrl}
                      onChange={(e) => setNewVarUrl(e.target.value)}
                      placeholder="Photo URL (optional)"
                      className="w-full sm:flex-1 px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomVariation}
                      className="w-full sm:w-auto px-3.5 py-1.5 bg-amber-800 hover:bg-amber-900 text-white rounded-lg text-xs font-bold cursor-pointer shrink-0 transition-colors shadow-2xs"
                    >
                      + Add Slot
                    </button>
                  </div>
                </div>
              </div>

              {/* Form Actions */}
              <div className="pt-4 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div>
                  {editingRecipe && (
                    <button
                      type="button"
                      onClick={() => {
                        handleDeleteRecipe(editingRecipe.id, editingRecipe.name);
                      }}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-700 hover:text-white hover:bg-rose-600 border border-rose-300 transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <span>🗑️</span>
                      <span>Delete Master Recipe</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditingRecipe(null)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100 border border-stone-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    onClick={(e) => handleSaveRecipe(e)}
                    className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-700 hover:bg-amber-800 text-white shadow-xs cursor-pointer"
                  >
                    Save Master Recipe
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Handle & Strap Tag Manager Modal */}
      {showTagManager && (
        <div
          className="fixed inset-0 z-[99999] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          onClick={() => setShowTagManager(false)}
        >
          <div
            className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl border border-stone-200 my-auto max-h-[92vh] flex flex-col overflow-hidden animate-scaleIn"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50">
              <div className="flex items-center gap-2.5">
                <span className="text-xl p-2 rounded-xl bg-amber-100 text-amber-900 border border-amber-300">🏷️</span>
                <div>
                  <h3 className="text-base sm:text-lg font-serif font-bold text-stone-900">
                    Handle & Strap Tag Catalog
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Manage standard handle & strap types, descriptions, and categories for recipe formulations.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTagManager(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
              {/* Add New Tag Section */}
              <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-extrabold text-xs text-amber-950 uppercase tracking-wider flex items-center gap-1.5">
                    <span>✨</span>
                    <span>Create New Handle / Strap Tag</span>
                  </div>
                  <span className="text-[10px] text-stone-500">Adds to master tag matrix</span>
                </div>

                <form onSubmit={handleAddTag} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-stone-700 mb-1">
                        Tag Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={newTagName}
                        onChange={(e) => setNewTagName(e.target.value)}
                        placeholder="e.g. Braided Shoulder Strap"
                        required
                        className="w-full px-3 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1">Category</label>
                      <select
                        value={newTagCategory}
                        onChange={(e) => setNewTagCategory(e.target.value as any)}
                        className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-medium focus:border-amber-500"
                      >
                        <option value="Handle">Handle (Structured carry)</option>
                        <option value="Strap">Strap (Shoulder/Crossbody/Wrist)</option>
                        <option value="Specialty">Specialty / Convertible</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Artisan Tag Description <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      rows={2}
                      value={newTagDesc}
                      onChange={(e) => setNewTagDesc(e.target.value)}
                      placeholder="e.g. Short, structured handles meant to be held in the hand or draped over the forearm. They offer a classic, formal look."
                      required
                      className="w-full px-3 py-1.5 bg-white border border-stone-300 rounded-lg text-xs text-stone-700 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 leading-relaxed"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-4 py-2 bg-amber-800 hover:bg-amber-900 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                    >
                      <span>+</span>
                      <span>Add Tag to Catalog</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Tag Catalog Filter & List */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-xs text-stone-900 uppercase tracking-wider">
                      Catalog Tags ({handleTags.length})
                    </span>
                    <span className="text-[11px] text-stone-500">
                      Editable & tagged across formulations
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={tagSearchQuery}
                      onChange={(e) => setTagSearchQuery(e.target.value)}
                      placeholder="Search tags..."
                      className="px-2.5 py-1 bg-stone-50 border border-stone-200 rounded-lg text-xs w-48"
                    />
                    <button
                      type="button"
                      onClick={handleResetTags}
                      className="text-[11px] font-semibold text-stone-500 hover:text-amber-800 underline cursor-pointer whitespace-nowrap"
                    >
                      Reset Defaults
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {handleTags
                    .filter((t) => {
                      if (!tagSearchQuery.trim()) return true;
                      const q = tagSearchQuery.toLowerCase();
                      return t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q) || (t.category || "").toLowerCase().includes(q);
                    })
                    .map((tag) => {
                      const isEditing = editTagId === tag.id;

                      if (isEditing) {
                        return (
                          <form
                            key={tag.id}
                            onSubmit={handleSaveEditTag}
                            className="p-3.5 bg-amber-50/80 border-2 border-amber-300 rounded-xl space-y-3 shadow-xs animate-fadeIn"
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <div className="sm:col-span-2">
                                <label className="block text-[10px] font-bold uppercase text-stone-600 mb-0.5">Tag Name</label>
                                <input
                                  type="text"
                                  value={editTagName}
                                  onChange={(e) => setEditTagName(e.target.value)}
                                  required
                                  className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded text-xs font-bold"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold uppercase text-stone-600 mb-0.5">Category</label>
                                <select
                                  value={editTagCategory}
                                  onChange={(e) => setEditTagCategory(e.target.value as any)}
                                  className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded text-xs font-medium"
                                >
                                  <option value="Handle">Handle</option>
                                  <option value="Strap">Strap</option>
                                  <option value="Specialty">Specialty</option>
                                </select>
                              </div>
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold uppercase text-stone-600 mb-0.5">Description</label>
                              <textarea
                                rows={2}
                                value={editTagDesc}
                                onChange={(e) => setEditTagDesc(e.target.value)}
                                required
                                className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded text-xs leading-relaxed"
                              />
                            </div>
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditTagId(null)}
                                className="px-3 py-1 text-xs text-stone-600 hover:bg-stone-200 rounded font-medium cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                className="px-3.5 py-1 text-xs bg-amber-700 hover:bg-amber-800 text-white rounded font-bold cursor-pointer shadow-2xs"
                              >
                                Save Changes
                              </button>
                            </div>
                          </form>
                        );
                      }

                      return (
                        <div
                          key={tag.id}
                          className="p-3.5 bg-white rounded-xl border border-stone-200 hover:border-amber-300 transition-all shadow-2xs flex flex-col sm:flex-row sm:items-start justify-between gap-3 group"
                        >
                          <div className="space-y-1 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-stone-900 text-xs sm:text-sm">{tag.name}</span>
                              <span
                                className={`text-[9.5px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                                  tag.category === "Strap"
                                    ? "bg-purple-100 text-purple-800 border border-purple-200"
                                    : tag.category === "Specialty"
                                    ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                    : "bg-amber-100 text-amber-900 border border-amber-200"
                                }`}
                              >
                                {tag.category || "Handle"}
                              </span>
                            </div>
                            <p className="text-xs text-stone-600 leading-relaxed font-sans">
                              {tag.description}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-start">
                            <button
                              type="button"
                              onClick={() => handleStartEditTag(tag)}
                              className="px-2.5 py-1 text-xs font-semibold text-stone-600 hover:text-amber-800 hover:bg-amber-50 rounded-lg border border-stone-200 cursor-pointer flex items-center gap-1"
                              title="Edit tag name, category, or description"
                            >
                              <span>✏️</span>
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTag(tag.id, tag.name)}
                              className="p-1 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                              title="Delete tag"
                            >
                              🗑️
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-stone-200 bg-stone-50 flex items-center justify-between">
              <span className="text-[11px] text-stone-500">
                Tags are instantly available in Recipe Builder and Quick Option selectors.
              </span>
              <button
                type="button"
                onClick={() => setShowTagManager(false)}
                className="px-5 py-2 bg-stone-800 hover:bg-stone-900 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete Confirmation Dialog (In-DOM, Iframe-safe) */}
      {pendingDeleteRecipe && (
        <div
          className="fixed inset-0 z-[100000] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setPendingDeleteRecipe(null)}
        >
          <div
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-stone-200 p-6 flex flex-col overflow-hidden animate-scaleIn"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5 mb-4">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center text-lg shrink-0">
                🗑️
              </div>
              <div className="flex-1">
                <h3 className="font-serif text-lg font-bold text-stone-900">
                  Delete Master Recipe
                </h3>
                <p className="text-xs text-stone-500 mt-0.5 font-sans">
                  Slow-Fashion Studio Catalog Action
                </p>
              </div>
            </div>

            <div className="bg-stone-50 rounded-xl p-3.5 border border-stone-200 text-xs text-stone-700 mb-5 leading-relaxed">
              Are you sure you want to permanently delete{" "}
              <strong className="text-stone-950 font-bold">
                "{pendingDeleteRecipe.name}"
              </strong>
              ?
              <span className="block text-[11px] text-stone-500 mt-2">
                This formulation will be removed from the studio matrix, storefront catalog, and all persistent records.
              </span>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setPendingDeleteRecipe(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-100 border border-stone-200 transition-colors cursor-pointer min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmPermanentDeleteRecipe}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer shadow-xs flex items-center gap-1.5 min-h-[44px]"
              >
                <span>Permanently Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Simulator Drawer */}
      {showSimulator && (
        <div className="mt-6 p-5 sm:p-6 rounded-2xl bg-amber-50/50 border-2 border-amber-200 shadow-xs animate-fadeIn">
          <div className="flex items-center justify-between pb-3 border-b border-amber-200">
            <div>
              <h4 className="text-sm font-bold text-stone-900">
                Formula Simulator: {simName}
              </h4>
              <p className="text-xs text-stone-600">Simulate yarn cost, skeins, and margin targets.</p>
            </div>
            <button
              onClick={() => setSimRetailPrice(Math.ceil(simTotalCOGS / 0.30))}
              className="px-3 py-1 bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer"
            >
              Auto 70% Target (${Math.ceil(simTotalCOGS / 0.30)})
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4 text-xs font-mono">
            <div className="p-3 bg-white rounded-xl border border-amber-200">
              <span className="text-stone-500 block text-[10px]">Skein Count</span>
              <span className="text-base font-bold text-stone-900">{simSkeins.toFixed(1)} skeins</span>
            </div>
            <div className="p-3 bg-white rounded-xl border border-amber-200">
              <span className="text-stone-500 block text-[10px]">Total COGS</span>
              <span className="text-base font-bold text-stone-900">${simTotalCOGS.toFixed(2)}</span>
            </div>
            <div className="p-3 bg-white rounded-xl border border-amber-200">
              <span className="text-stone-500 block text-[10px]">Retail Price</span>
              <span className="text-base font-bold text-stone-900">${simRetailPrice.toFixed(2)}</span>
            </div>
            <div className="p-3 bg-white rounded-xl border border-amber-200">
              <span className="text-stone-500 block text-[10px]">Gross Margin</span>
              <span className={`text-base font-bold ${simMarginPct >= 70 ? "text-emerald-700" : "text-amber-700"}`}>
                {simMarginPct.toFixed(1)}%
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Window mounting helpers
declare global {
  interface Window {
    RecipeBuilderMatrix: typeof RecipeBuilderMatrix;
    renderRecipeBuilderMatrix: (containerOrId?: string | HTMLElement, props?: RecipeBuilderMatrixProps) => void;
    unmountRecipeBuilderMatrix: (containerOrId?: string | HTMLElement) => void;
  }
}

window.renderRecipeBuilderMatrix = function (containerOrId?: string | HTMLElement, props: RecipeBuilderMatrixProps = {}) {
  let el: HTMLElement | null = null;
  if (typeof containerOrId === "string") {
    el = document.getElementById(containerOrId);
  } else if (containerOrId instanceof HTMLElement) {
    el = containerOrId;
  }
  if (!el) {
    el = document.getElementById("hc-recipe-builder-root");
    if (!el) {
      el = document.createElement("div");
      el.id = "hc-recipe-builder-root";
      document.body.appendChild(el);
    }
  }
  const target = el as HTMLElement & { _reactRoot?: ReactDOM.Root };
  if (!target._reactRoot) {
    target._reactRoot = ReactDOM.createRoot(target);
  }
  target._reactRoot.render(React.createElement(RecipeBuilderMatrix, props));
};

window.unmountRecipeBuilderMatrix = function (containerOrId?: string | HTMLElement) {
  let el: HTMLElement | null = null;
  if (typeof containerOrId === "string") {
    el = document.getElementById(containerOrId);
  } else if (containerOrId instanceof HTMLElement) {
    el = containerOrId;
  } else {
    el = document.getElementById("hc-recipe-builder-root");
  }
  if (!el) return;
  const target = el as HTMLElement & { _reactRoot?: ReactDOM.Root };
  if (target && target._reactRoot) {
    target._reactRoot.unmount();
    delete target._reactRoot;
  }
};

window.RecipeBuilderMatrix = RecipeBuilderMatrix;

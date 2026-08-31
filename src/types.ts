export type PurchasePackageType = 'single' | 'pair' | 'pack' | 'set' | 'box' | 'bundle' | 'roll';

export interface Material {
  id: string;
  name: string;
  category: string; // 'Yarn' | 'Hardware' | 'Chains & Straps' | 'Lining & Fabric' | 'Packaging' | 'Accessories' | 'Other'
  brand?: string; // Brand / Manufacturer (e.g. 'Mooaske', 'Cheetah', 'Lion Brand', 'Bernat', 'Hobbii', etc.)
  unitCost: number;
  stock: number;
  unit: string;
  lowStockThreshold?: number;
  imageUrl?: string;
  colorHex?: string;
  yarnType?: string; // 'Standard Cotton / Acrylic' | 'Chunky Mooaske' | 'Velvet & Chenille' | 'Sequins, Shimmer & Metallic' | 'Luxury Silk / Wool Blend' | etc.
  premiumSurcharge?: number; // Custom brand / yarn premium surcharge in $ added for this material
  brandPremium?: number; // Alias for premium price surcharge associated with this brand
  retailSurcharge?: number; // Custom retail surcharge in $ added when this option is selected
  link?: string;
  purchasePackageType?: PurchasePackageType; // 'single' | 'pair' | 'pack' | 'set' | 'box' | 'bundle' | 'roll'
  packageQuantity?: number; // e.g. 2 for pairs, 10 for 10-pack, 50 for box of rivets
  packagePrice?: number; // e.g. $14.99 per package
  gramsPerUnit?: number; // Grams per skein/unit (e.g. 200 for Moosake, 400 for standard)
  lengthMeters?: number; // Length in meters per skein/unit (e.g. for T-shirt yarn)
  description?: string; // For Ready Made Bags or general notes
}

export interface RecipeMaterial {
  materialId: string;
  quantity: number;
  roleName?: string; // e.g. "Main Body Yarn", "Accent / Strap Yarn", "Clasp"
}

export interface YarnVariantRecipe {
  id: string;
  name: string; // e.g. "Mooaske Cotton Yarn (4 Skeins)" or "Cheetah Large Ribbon Yarn (2 Skeins)"
  brandOrType?: string; // e.g. "Mooaske", "Cheetah", "Velvet", "T-Shirt Cord"
  yarnQuantity: number; // e.g. 4 for Mooaske, 2 for Cheetah
  retailPrice?: number; // Custom retail price for this yarn variant, or auto-calculated from recipe COGS
  yarnLengthYards?: number; // Total yardage required
  notes?: string; // e.g. "Requires 4 standard skeins with 5.5mm hook" or "Thick ribbon yarn, only 2 large skeins needed"
  colorwayFilter?: string[]; // Optional specific colorways applicable to this variant
}

export interface Recipe {
  id: string;
  name: string;
  materials: RecipeMaterial[];
  retailPrice: number;
  notes?: string;
  yarnLengthYards?: number; // Total yardage required
  isHidden?: boolean;
  isLocked?: boolean; // Lock recipe to prevent accidental changes
  imageUrl?: string; // Primary model photo / cover image
  colorwayImages?: Record<string, string>; // Map of normalized color name/yarn ID -> image URL or data URL
  galleryImages?: string[]; // Additional photos
  yarnVariants?: YarnVariantRecipe[]; // Alternate recipes for different yarn brands / thicknesses
}

export interface ReadyMadeBag {
  id: string;
  name: string;
  price: number;
  stock: number;
  description?: string;
  imageUrl?: string;
  galleryImages?: string[];
  materialsUsed?: string;
  notes?: string;
  yarnLengthYards?: number; // Total yardage required
  status?: string; // 'Available', 'Sold Out'
}

export type OrderStatus = 'Placed' | 'Crocheting' | 'Completed' | 'Paid & Complete' | 'Unpaid & Complete' | 'Unpaid Complete';

export interface Order {
  id: string;
  recipeId: string;
  status: OrderStatus;
  date: string;
  customerName: string;
  customerContact?: string; // Email, phone, or social handle
  customerEmail?: string;
  shippingAddress?: string;
  yarnColorName?: string; // Friendly name of the chosen yarn/color
  yarnType?: string; // Type of yarn (e.g. 'Velvet & Chenille', 'Chunky Mooaske', 'Standard')
  customPrice?: number; // Exact retail price charged including yarn type premium
  appliedPremium?: number; // Premium surcharge applied for yarn type
  actualMaterials?: RecipeMaterial[]; // Specific materials (including chosen yarn color) used
  notes?: string;
  yarnLengthYards?: number; // Total yardage required
  source?: 'online' | 'manual';
  deliveryMethod?: 'shipping' | 'pickup';
  shippingFee?: number;
}

export interface VipSubscriber {
  id: string;
  name: string;
  email: string;
  interests: ('ready_made_drops' | 'luxury_yarns' | 'commission_slots' | 'all')[];
  dateSubscribed: string;
  notes?: string;
  yarnLengthYards?: number; // Total yardage required
}

export interface SocialFeedPost {
  id: string;
  platform: 'instagram' | 'tiktok';
  caption: string;
  handle: string;
  imageUrl: string;
  videoUrl?: string;
  postUrl: string;
  likesCount?: number;
  recipeId?: string; // Links to a recipe for quick customization
  bagName?: string;
  yarnColor?: string;
  tags?: string[];
}

export type PurchasePackageType = 'single' | 'pair' | 'pack' | 'set' | 'box' | 'bundle' | 'roll';

export interface UsedMaterialItem {
  id: string;
  materialId?: string;
  name: string;
  quantity: number;
  unitCost: number;
  unit?: string;
  category?: string;
  isYarn?: boolean;
  isRecipeDefault?: boolean;
}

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
  galleryImages?: string[];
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
  retailType?: 'bag' | 'strap' | 'handle'; // For Ready-Made / Finished retail items
  usedMaterials?: UsedMaterialItem[]; // Breakdown of all materials used for this ready-made item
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

export interface PatternStep {
  id: string;
  sectionTitle: string; // e.g. "Section 1: Foundation Oval Base"
  roundsOrRows?: string; // e.g. "Rounds 1 - 4"
  instruction: string; // Detailed written stitch instructions
  stitchCount?: string; // e.g. "48 sts at end of Rnd 4"
  tips?: string; // Pro tip or caution
  imageUrl?: string; // Step photo or diagram
}

export interface PatternPhoto {
  id: string;
  title: string;
  imageUrl: string;
  caption?: string;
}

export interface PatternVariation {
  id: string;
  title: string; // e.g. "Chelsea MINI Variation" or "Sam Clutch with Sequins"
  description: string;
  adjustments: string[]; // e.g. ["Start with Ch 13 instead of Ch 19", "Work 16 body rounds instead of 22"]
  materialsAdjustment?: string; // e.g. "Uses 1.5 skeins instead of 3.5 skeins"
  badgeText?: string; // e.g. "Mini Size"
}

export interface BagPattern {
  id: string;
  name: string; // e.g. "The Chelsea Base Bag Pattern"
  baseModel: 'Chelsea' | 'Sam Clutch' | 'Custom';
  difficulty: 'Beginner' | 'Advanced Beginner' | 'Intermediate' | 'Advanced';
  hookSize: string; // e.g. "6.0mm (US J-10)"
  yarnWeight: string; // e.g. "Chunky Cotton Tube Yarn / 5mm Cord"
  approxYardage: string; // e.g. "260 - 320 yards"
  skeinsEstimate: string; // e.g. "3 to 4 standard skeins (~200g each)"
  finishedDimensions: string; // e.g. "10.5\" W x 8.5\" H x 3.5\" D"
  gauge: string; // e.g. "10 sc x 9 rows = 4\" x 4\""
  coverImage?: string;
  diagramType: 'chelsea-oval-tote' | 'sam-clutch-envelope' | 'custom';
  description: string;
  materialsRequired: string[];
  toolsRequired: string[];
  abbreviations: { term: string; definition: string }[];
  steps: PatternStep[];
  variations?: PatternVariation[];
  stepPhotos?: PatternPhoto[];
  customNotes?: string;
  lastUpdated?: string;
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

export type OrderStatus = 'Placed' | 'Crocheting' | 'Delayed' | 'Completed' | 'Paid & Complete' | 'Unpaid & Complete' | 'Unpaid Complete';

export interface OrderMilestone {
  id: string;
  name: string; // e.g. 'Order Placed', 'Materials Prepped', 'Crocheting Body', 'Hardware Attached', 'Quality Check', 'Packaged & Ready', 'Delivered'
  completed: boolean;
  completedAt?: string; // ISO timestamp
  note?: string;
}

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
  milestones?: OrderMilestone[];
  trackingNumber?: string;
  receiptEmailSent?: boolean;
  receiptSentAt?: string;
  carrier?: string; // e.g. 'USPS', 'UPS', 'FedEx', 'DHL'
  isReservation?: boolean; // Indicates a 48-hour temporary hold reservation for a ready-made bag
  reservationExpiresAt?: string; // ISO timestamp when the 48-hour reservation expires
  reservationStatus?: 'active' | 'expired' | 'fulfilled' | 'cancelled';
  reservationNotes?: string;
  lastEmailSentAt?: string; // ISO timestamp
  lastEmailType?: string; // e.g. 'placed', 'crocheting', 'delayed', 'completed'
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
  platform: 'instagram' | 'tiktok' | 'customer_review';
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
  rating?: number; // 1 to 5 star rating
  verifiedCustomer?: boolean;
  customerName?: string;
  reviewDate?: string;
  orderId?: string;
}

export interface Customer {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  instagram?: string;
  shippingAddress: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  notes?: string;
  tags?: string[];
  createdAt: string;
  updatedAt?: string;
}

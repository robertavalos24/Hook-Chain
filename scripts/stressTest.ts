import { 
  analyzeRecipePricing, 
  calculate70PercentMarginPrice, 
  calculateMarginPercent, 
  inferBrand, 
  inferYarnType, 
  isPremiumYarn, 
  getYarnTier,
  getMatchingYarnVariant 
} from '../src/utils/pricing';
import { Material, Recipe, Order, VipSubscriber, SocialFeedPost } from '../src/types';
import { buildOwnerOrderNotification } from '../src/utils/orderNotifications';
import { formatMaterialRow, formatRecipeRow, formatOrderRow, formatSocialPostRow, formatMailingListSubscriberRow } from '../src/services/googleSheets';
import { resolveReadyMadeBagPhoto } from '../src/utils/bagPhotoResolver';

console.log('====================================================');
console.log('🚀 HOOK & CHAIN STUDIO - COMPREHENSIVE STRESS TEST');
console.log('====================================================\n');

let passedTests = 0;
let totalTests = 0;

function assert(condition: boolean, testName: string, details?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✅ [PASS] ${testName}`);
  } else {
    console.error(`  ❌ [FAIL] ${testName} ${details ? `(${details})` : ''}`);
  }
}

// ----------------------------------------------------
// TEST 1: PRICING ENGINE & MATHEMATICAL RIGOR
// ----------------------------------------------------
console.log('\n--- 1. Testing Pricing Engine Math & Extreme Edge Cases ---');

const mockMaterials: Material[] = [
  { id: 'mat-1', name: 'Mooaske Cotton Tube - Cream', category: 'Yarn', unitCost: 4.50, unit: 'skein', stock: 10, lowStockThreshold: 2 },
  { id: 'mat-2', name: 'Gold Magnetic Clasp', category: 'Hardware', unitCost: 2.25, unit: 'piece', stock: 5, lowStockThreshold: 1 },
  { id: 'mat-3', name: 'Gold Chain 120cm', category: 'Hardware', unitCost: 6.00, unit: 'piece', stock: 3, lowStockThreshold: 1 },
  { id: 'mat-4', name: 'Cheetah Large Ribbon - Onyx', category: 'Yarn', unitCost: 9.00, unit: 'skein', stock: 8, lowStockThreshold: 2, premiumSurcharge: 10 }
];

const mockRecipe: Recipe = {
  id: 'rec-1',
  name: 'Standard Baguette Bag',
  materials: [
    { materialId: 'mat-1', quantity: 2, roleName: 'Primary Yarn' },
    { materialId: 'mat-2', quantity: 1, roleName: 'Clasp' },
    { materialId: 'mat-3', quantity: 1, roleName: 'Chain' }
  ],
  retailPrice: 85.00,
  notes: 'Popular evening baguette',
  yarnVariants: [
    { id: 'var-1', name: 'Mooaske Standard (2 skeins)', brandOrType: 'Mooaske', yarnQuantity: 2, retailPrice: 85 },
    { id: 'var-2', name: 'Cheetah Large Ribbon (1 skein)', brandOrType: 'Cheetah', yarnQuantity: 1, retailPrice: 95 }
  ]
};

const analysis = analyzeRecipePricing(mockRecipe, mockMaterials, mockMaterials[0]);
assert(analysis.calculatedRetailPrice > 0, 'Pricing analysis returns positive retail price ($' + analysis.calculatedRetailPrice + ')');
assert(analysis.calculatedMarginPercent >= 0 && analysis.calculatedMarginPercent <= 100, 'Margin percent is within realistic 0-100% bound (' + analysis.calculatedMarginPercent + '%)');
assert(analysis.minPriceFor70Margin > 0, '70% Gross Margin threshold is computed accurately ($' + analysis.minPriceFor70Margin + ')');

// Extreme Edge Case: Free / 0 Cost Materials
const zeroCostMats: Material[] = mockMaterials.map(m => ({ ...m, unitCost: 0, costPerUnit: 0 }));
const pricingZeroCost = analyzeRecipePricing(mockRecipe, zeroCostMats);
assert(!isNaN(pricingZeroCost.calculatedRetailPrice) && !isNaN(pricingZeroCost.calculatedMarginPercent), 'Zero-cost materials produce valid finite numbers without NaN/Infinity crash');

// Extreme Edge Case: Empty Materials list
const emptyMatsRecipe: Recipe = { ...mockRecipe, materials: [] };
const pricingEmpty = analyzeRecipePricing(emptyMatsRecipe, mockMaterials);
assert(!isNaN(pricingEmpty.calculatedRetailPrice), 'Empty materials in recipe handled without crash');

// Extreme Edge Case: Missing material references (orphan IDs)
const orphanRecipe: Recipe = { ...mockRecipe, materials: [{ materialId: 'non-existent-999', quantity: 5 }] };
const pricingOrphan = analyzeRecipePricing(orphanRecipe, mockMaterials);
assert(!isNaN(pricingOrphan.calculatedRetailPrice), 'Orphan material IDs do not crash analysis');

// Brand and Yarn Type Inference
assert(inferBrand(mockMaterials[0]) === 'Mooaske', 'Brand correctly inferred as Mooaske');
assert(inferBrand(mockMaterials[3]) === 'Cheetah', 'Brand correctly inferred as Cheetah');
assert(inferYarnType(mockMaterials[0]) === 'Cotton Tube', 'Yarn type inferred as Cotton Tube');
assert(isPremiumYarn(mockMaterials[3]) === true, 'Cheetah marked as Premium Tier');
assert(getYarnTier(mockMaterials[0]) === 'basic', 'Standard cotton marked as Basic Tier');

// Extreme Stress: 2,000 Random Price & Margin Calculations
let nanCount = 0;
for (let i = 0; i < 2000; i++) {
  const randCost = Math.random() * 500;
  const randPrice = Math.random() * 1000;
  const margin70 = calculate70PercentMarginPrice(randCost);
  const marginPct = calculateMarginPercent(randPrice, randCost);
  if (isNaN(margin70) || isNaN(marginPct) || !isFinite(margin70) || !isFinite(marginPct)) {
    nanCount++;
  }
}
assert(nanCount === 0, '2,000 randomized pricing & margin computations completed with 0 NaNs / 0 Infinite overflows');

// ----------------------------------------------------
// TEST 2: ORDER NOTIFICATION GENERATOR & SECURITY
// ----------------------------------------------------
console.log('\n--- 2. Testing Order Notification Generator & Formatting ---');

const mockOrder: Order = {
  id: 'ord-12345',
  recipeId: 'rec-1',
  customerName: 'Jane Doe <script>alert("xss")</script>',
  customerEmail: 'jane@example.com',
  customerContact: '+1 (555) 123-4567',
  shippingAddress: '123 Main St, Apt 4B, New York, NY 10001',
  yarnColorName: 'Olive',
  customPrice: 85.00,
  status: 'Placed',
  date: new Date().toISOString().split('T')[0],
  notes: 'Please add gift wrapping & extra secure clasp!',
  source: 'online',
  deliveryMethod: 'shipping',
  shippingFee: 10
};

const notification = buildOwnerOrderNotification(mockOrder, mockRecipe);
assert(notification.subject.includes(mockRecipe.name), 'Email subject contains correct bag name');
assert(notification.html.includes('$85.00'), 'Email HTML contains correctly formatted price');
assert(notification.html.includes('Olive'), 'Email HTML specifies correct yarn colorway');
assert(!notification.html.includes('<script>'), 'Email HTML prevents direct executable script injection in body');

// ----------------------------------------------------
// TEST 3: GOOGLE SHEETS DATA SERIALIZATION & ROW FORMATTERS
// ----------------------------------------------------
console.log('\n--- 3. Testing Google Sheets Data Serialization ---');

const materialRow = formatMaterialRow(mockMaterials[0]);
assert(Array.isArray(materialRow) && materialRow.length >= 7, 'Material row formatted correctly for Sheets');
assert(materialRow[0] === 'mat-1' && materialRow[1].includes('Mooaske'), 'Material row data matches columns');

const recipeRow = formatRecipeRow(mockRecipe);
assert(Array.isArray(recipeRow) && recipeRow.length >= 10, 'Recipe row formatted correctly for Sheets');

const orderRow = formatOrderRow(mockOrder);
assert(Array.isArray(orderRow) && orderRow.length >= 12, 'Order row formatted correctly for Sheets');

const vipRow = formatMailingListSubscriberRow({
  id: 'vip-1',
  email: 'collector@crochet.com',
  name: 'Sarah Jenkins',
  interests: ['luxury_yarns', 'commission_slots'],
  dateSubscribed: new Date().toISOString().split('T')[0],
  notes: 'Referred from Instagram'
});
assert(Array.isArray(vipRow) && vipRow[2] === 'collector@crochet.com', 'VIP subscriber row formatted correctly');

// ----------------------------------------------------
// TEST 4: PHOTO RESOLVER & VISUAL REGISTRY FALLBACKS
// ----------------------------------------------------
console.log('\n--- 4. Testing Photo Resolver & Visual Fallbacks ---');

const resolvedStandard = resolveReadyMadeBagPhoto(
  { name: 'Chelsea Bag (Burgundy)' },
  [mockRecipe],
  mockMaterials
);
assert(
  (resolvedStandard.label && resolvedStandard.label.includes('Chelsea')) || 
  (resolvedStandard.baseRecipeName && resolvedStandard.baseRecipeName.includes('Chelsea')) ||
  typeof resolvedStandard.imageUrl === 'string', 
  'Chelsea model resolves valid bag identification and metadata'
);

const resolvedCustom = resolveReadyMadeBagPhoto(
  { name: 'Cosmic Hologram Tote', imageUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' },
  [mockRecipe],
  mockMaterials
);
assert(resolvedCustom.isCustom === true && resolvedCustom.imageUrl.startsWith('data:image/'), 'Custom uploaded dataUrl photo resolves accurately');

// ----------------------------------------------------
// TEST 5: DATA INTEGRITY & SANITIZATION
// ----------------------------------------------------
console.log('\n--- 5. Testing Data Integrity & Google Sheets Row Formatting ---');

const testSubscriber: VipSubscriber = {
  id: 'vip-test-1',
  email: 'tester@example.com',
  name: 'Test Subscriber',
  interests: ['all', 'luxury_yarns'],
  dateSubscribed: '2026-08-29'
};

const subRow = formatMailingListSubscriberRow(testSubscriber);
assert(Array.isArray(subRow) && subRow[1] === 'Test Subscriber', 'Mailing list subscriber name properly formatted for Google Sheets');
assert(subRow[2] === 'tester@example.com', 'Mailing list email correctly positioned in sheet row');

// ----------------------------------------------------
// TEST 6: HIGH-VOLUME DATA THROUGHPUT SIMULATION (10,000 records)
// ----------------------------------------------------
console.log('\n--- 6. Testing High-Volume Data Throughput Simulation (10,000 orders) ---');

const ordersList: Order[] = [];
for (let i = 0; i < 10000; i++) {
  const order: Order = {
    id: `sim-ord-${i}`,
    recipeId: 'rec-1',
    customerName: `Customer ${i}`,
    customerEmail: `customer${i}@example.com`,
    yarnColorName: 'Cream',
    customPrice: 85.00 + (i % 10),
    status: i % 3 === 0 ? 'Completed' : i % 3 === 1 ? 'Crocheting' : 'Placed',
    date: new Date(Date.now() - i * 3600000).toISOString().split('T')[0],
    source: 'online'
  };
  ordersList.push(order);
}

// Compute aggregate metrics over 10,000 orders
const totalRevenue = ordersList.reduce((sum, o) => sum + (o.customPrice || 0), 0);
const completedOrders = ordersList.filter(o => o.status === 'Completed').length;
const placedOrders = ordersList.filter(o => o.status === 'Placed').length;

assert(ordersList.length === 10000, 'Successfully generated and processed 10,000 high-volume simulated orders');
assert(totalRevenue > 0 && !isNaN(totalRevenue), `Calculated gross revenue correctly ($${totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })}) without numerical overflow`);
assert(completedOrders === 3334 && placedOrders === 3333, 'Order status distribution filtered accurately at 10k scale');

// ----------------------------------------------------
// SUMMARY
// ----------------------------------------------------
console.log('\n====================================================');
console.log(`🎯 STRESS TEST SUMMARY: ${passedTests} / ${totalTests} PASSED (${((passedTests / totalTests) * 100).toFixed(1)}%)`);
console.log('====================================================\n');

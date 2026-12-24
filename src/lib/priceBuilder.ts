import { roundCurrency } from './orderPayments';

export type AddOnPricingType = 'flat' | 'percent';

export interface PriceBuilderBagStyle {
  id: string;
  name: string;
  basePrice: number | null;
  estimatedHours?: number | null;
  isCustom?: boolean;
  /** Its price is the shop's: see priceList.ts. */
  fromShop?: boolean;
}

export interface PriceBuilderAddOn {
  id: string;
  name: string;
  price: number | null;
  type: AddOnPricingType;
  pricingType?: AddOnPricingType;
  estimatedHours?: number | null;
  isPremiumYarn?: boolean;
  fromShop?: boolean;
}

export interface PriceBuilderConfig {
  bagStyles: PriceBuilderBagStyle[];
  addOns: PriceBuilderAddOn[];
  rushFee: number | null;
  customDesignFee: number | null;
  hourlyRate: number | null;
  includeLaborInPrice?: boolean;
  /** Quotes use the prices of the Prices page. Until the studio chooses that, they keep their own. */
  followsShop?: boolean;
  /** What each yarn colour adds in the shop. Worked out each time, never saved here. */
  yarns?: Array<{ name: string; surcharge: number }>;
  updatedAt?: string;
}

export interface ItemizedAddOnLine {
  id: string;
  name: string;
  type: AddOnPricingType;
  pricingType: AddOnPricingType;
  rate: number;
  amount: number;
  estimatedHours?: number;
}

export interface ItemizedFeeLine {
  id: 'rush_fee' | 'custom_design_fee';
  name: string;
  amount: number;
}

export interface PriceBuilderBreakdown {
  styleId: string;
  styleName: string;
  bagStyleId: string;
  bagStyleName: string;
  basePrice: number;
  styleEstimatedHours: number;
  yarnColorName: string;
  yarnColor: string;
  yarnDisplayLabel: string;
  isPremiumYarn: boolean;
  isPremiumYarnSelected: boolean;
  addOns: ItemizedAddOnLine[];
  addOnsTotal: number;
  addOnsEstimatedHours: number;
  defaultEstimatedHours: number;
  estimatedHours: number;
  hourlyRate: number;
  laborCost: number;
  includeLaborInPrice: boolean;
  estimatedMakeTimeLabel: string;
  fees: ItemizedFeeLine[];
  feesTotal: number;
  calculatedSubtotal: number;
  calculatedTotal: number;
  overridePrice: number | null;
  overrideReason: string;
  finalTotal: number;
  depositPercent: number;
  defaultDepositDue: number;
  depositDue: number;
  balanceAfterDeposit: number;
  remainingBalanceAfterDeposit: number;
  notes?: string;
}

export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'declined' | 'expired';

export interface StudioQuote {
  id: string;
  status: QuoteStatus;
  orderType?: 'Custom';
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  deliveryMethod?: 'shipping' | 'pickup';
  shippingAddress?: string;
  styleId: string;
  styleName: string;
  bagStyleId?: string;
  bagStyleName?: string;
  yarnColorName: string;
  yarnColor?: string;
  isPremiumYarn: boolean;
  yarnDisplayLabel: string;
  hardwareOption?: string;
  handleOption?: string;
  selectedAddOnIds: string[];
  includeRushFee: boolean;
  includeCustomDesignFee: boolean;
  estimatedHours?: number;
  hourlyRate?: number;
  laborCost?: number;
  includeLaborInPrice?: boolean;
  estimatedMakeTimeLabel?: string;
  estimatedShipTime?: string;
  notes: string;
  breakdown: PriceBuilderBreakdown;
  itemizedBreakdown?: PriceBuilderBreakdown;
  convertedOrderId?: string | null;
  depositLinkUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_PRICE_BUILDER_BAG_STYLES: PriceBuilderBagStyle[] = [
  { id: 'style_sam_clutch', name: 'Sam Clutch', basePrice: 80, estimatedHours: 4 },
  { id: 'style_ella_b', name: 'Ella B', basePrice: 80, estimatedHours: 4.5 },
  { id: 'style_chelsea', name: 'Chelsea', basePrice: 80, estimatedHours: 5 },
  { id: 'style_chelsea_mini', name: 'Chelsea Mini', basePrice: 60, estimatedHours: 3.5 },
  { id: 'style_chelsea_double', name: 'Chelsea Double', basePrice: 180, estimatedHours: 8 },
];

export const DEFAULT_PRICE_BUILDER_ADD_ONS: PriceBuilderAddOn[] = [
  {
    id: 'addon_braided_handle',
    name: 'braided handle',
    price: 15,
    type: 'flat',
    pricingType: 'flat',
    estimatedHours: 1,
  },
  {
    id: 'addon_premium_yarn',
    name: 'premium yarn',
    price: null,
    type: 'flat',
    pricingType: 'flat',
    estimatedHours: 0,
    isPremiumYarn: true,
  },
  {
    id: 'addon_gold_hardware',
    name: 'gold hardware',
    price: null,
    type: 'flat',
    pricingType: 'flat',
    estimatedHours: 0.5,
  },
  {
    id: 'addon_hard_bottom',
    name: 'hard bottom',
    price: null,
    type: 'flat',
    pricingType: 'flat',
    estimatedHours: 0.5,
  },
  {
    id: 'addon_leatherette_bottom',
    name: 'leatherette bottom',
    price: null,
    type: 'flat',
    pricingType: 'flat',
    estimatedHours: 0.5,
  },
  {
    id: 'addon_fringe',
    name: 'fringe',
    price: null,
    type: 'flat',
    pricingType: 'flat',
    estimatedHours: 1,
  },
  {
    id: 'addon_strap',
    name: 'strap',
    price: null,
    type: 'flat',
    pricingType: 'flat',
    estimatedHours: 0.5,
  },
];

export const DEFAULT_PRICE_BUILDER_CONFIG: PriceBuilderConfig = {
  bagStyles: DEFAULT_PRICE_BUILDER_BAG_STYLES,
  addOns: DEFAULT_PRICE_BUILDER_ADD_ONS,
  rushFee: null,
  customDesignFee: null,
  hourlyRate: null,
  includeLaborInPrice: true,
};

function parseNullableNumber(val: any): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return null;
  return roundCurrency(num);
}

export function formatEstimatedMakeTime(hours: number): string {
  const cleanHours = Number.isFinite(hours) && hours > 0 ? Math.round(hours * 10) / 10 : 0;
  if (cleanHours <= 0) {
    return 'Handcrafted to order · Ships in 1–2 weeks';
  }
  const hrsText = cleanHours === 1 ? '1 hour' : `${cleanHours} hours`;
  return `About ${hrsText} of handwork · Ships in 1–2 weeks`;
}

export function normalizePriceBuilderConfig(
  rawConfig?: any,
  catalogRecipes?: any[]
): PriceBuilderConfig {
  const rawStyles = Array.isArray(rawConfig?.bagStyles)
    ? rawConfig.bagStyles
    : DEFAULT_PRICE_BUILDER_BAG_STYLES;

  const styleMap = new Map<string, PriceBuilderBagStyle>();

  // Start with defaults so Sam Clutch ($80), Ella B ($80), Chelsea, Chelsea Double are always present
  for (const defStyle of DEFAULT_PRICE_BUILDER_BAG_STYLES) {
    styleMap.set(defStyle.name.toLowerCase(), { ...defStyle });
  }

  // Overlay saved styles
  for (const s of rawStyles) {
    if (!s || !s.name) continue;
    const cleanName = String(s.name).trim();
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    const existingDef = styleMap.get(key);
    const id = String(
      s.id || `style_${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`
    );
    const parsedEstHours =
      s.estimatedHours !== undefined
        ? parseNullableNumber(s.estimatedHours)
        : existingDef?.estimatedHours ?? null;
    styleMap.set(key, {
      id,
      name: cleanName,
      basePrice: parseNullableNumber(s.basePrice),
      estimatedHours: parsedEstHours,
      ...(s.isCustom ? { isCustom: true } : {}),
      ...(s.fromShop ? { fromShop: true } : {}),
    });
  }

  // Merge any additional styles from the studio catalog recipes
  if (Array.isArray(catalogRecipes)) {
    for (const r of catalogRecipes) {
      if (!r || !r.name) continue;
      const cleanName = String(r.name).trim();
      const key = cleanName.toLowerCase();
      if (!styleMap.has(key)) {
        const recipePrice = parseNullableNumber(
          r.retailPrice || r.targetPrice || r.price
        );
        const recipeHours = parseNullableNumber(
          r.estimatedHours ?? r.laborHours ?? r.hours
        );
        styleMap.set(key, {
          id: String(r.id || `style_${key.replace(/[^a-z0-9]+/g, '_')}`),
          name: cleanName,
          basePrice: recipePrice,
          estimatedHours: recipeHours ?? 4,
        });
      }
    }
  }

  const rawAddOns = Array.isArray(rawConfig?.addOns)
    ? rawConfig.addOns
    : DEFAULT_PRICE_BUILDER_ADD_ONS;

  const defaultAddOnMap = new Map<string, PriceBuilderAddOn>();
  for (const defAddOn of DEFAULT_PRICE_BUILDER_ADD_ONS) {
    defaultAddOnMap.set(defAddOn.name.toLowerCase(), defAddOn);
  }

  const normalizedAddOns: PriceBuilderAddOn[] = rawAddOns
    .filter((a: any) => a && a.name)
    .map((a: any, idx: number): PriceBuilderAddOn => {
      const cleanName = String(a.name).trim();
      const lower = cleanName.toLowerCase();
      const defMatch = defaultAddOnMap.get(lower);
      const isPremYarn =
        Boolean(a.isPremiumYarn) || lower.includes('premium yarn');
      const resolvedType: AddOnPricingType =
        (a.type ?? a.pricingType) === 'percent' ? 'percent' : 'flat';
      const parsedEstHours =
        a.estimatedHours !== undefined
          ? parseNullableNumber(a.estimatedHours)
          : defMatch?.estimatedHours ?? null;
      return {
        id: String(
          a.id ||
            `addon_${lower.replace(/[^a-z0-9]+/g, '_') || idx + 1}`
        ),
        name: cleanName,
        price: parseNullableNumber(a.price),
        type: resolvedType,
        pricingType: resolvedType,
        estimatedHours: parsedEstHours,
        ...(isPremYarn ? { isPremiumYarn: true } : {}),
        ...(a.fromShop ? { fromShop: true } : {}),
      };
    });

  if (normalizedAddOns.length === 0) {
    normalizedAddOns.push(...DEFAULT_PRICE_BUILDER_ADD_ONS);
  }

  return {
    bagStyles: Array.from(styleMap.values()),
    addOns: normalizedAddOns,
    rushFee: parseNullableNumber(rawConfig?.rushFee),
    customDesignFee: parseNullableNumber(rawConfig?.customDesignFee),
    hourlyRate: parseNullableNumber(rawConfig?.hourlyRate),
    includeLaborInPrice:
      rawConfig?.includeLaborInPrice !== undefined
        ? Boolean(rawConfig.includeLaborInPrice)
        : true,
    ...(rawConfig?.followsShop ? { followsShop: true } : {}),
    ...(Array.isArray(rawConfig?.yarns) ? { yarns: rawConfig.yarns } : {}),
    ...(rawConfig?.updatedAt ? { updatedAt: String(rawConfig.updatedAt) } : {}),
  };
}

/**
 * Formats the yarn/color label so that if "premium yarn" is checked or a premium yarn is chosen,
 * it renders as "premium <color> yarn".
 */
export function formatBuilderYarnLabel(
  colorName: string,
  isPremiumYarnSelected: boolean
): string {
  const raw = String(colorName || 'Natural Linen').trim();
  if (!isPremiumYarnSelected) {
    return raw;
  }
  const stripped = raw
    .replace(/^premium\s+/i, '')
    .replace(/\s+yarn$/i, '')
    .replace(/\s*\(p\)\s*/gi, '')
    .trim();
  return `premium ${stripped || 'Natural Linen'} yarn`;
}

export interface CalculatePriceBuilderParams {
  config?: PriceBuilderConfig;
  styleIdOrName?: string;
  bagStyleIdOrName?: string;
  customBasePrice?: number | null;
  selectedAddOnIds?: string[];
  customAddOnPrices?: Record<string, number | null>;
  yarnColorName?: string;
  yarnColor?: string;
  isPremiumYarn?: boolean;
  isCatalogYarnPremium?: boolean;
  includeRushFee?: boolean;
  customRushFee?: number | null;
  includeCustomDesignFee?: boolean;
  customDesignFeeAmount?: number | null;
  estimatedHours?: number | string | null;
  hourlyRate?: number | string | null;
  includeLaborInPrice?: boolean;
  overridePrice?: number | string | null;
  overrideReason?: string;
  depositPercent?: number;
  customDepositAmount?: number | string | null;
  customDepositDue?: number | string | null;
  notes?: string;
}

export function calculatePriceBuilderBreakdown(
  params: CalculatePriceBuilderParams
): PriceBuilderBreakdown {
  const config = normalizePriceBuilderConfig(params.config);
  const rawStyleTarget = String(
    params.styleIdOrName ?? params.bagStyleIdOrName ?? 'Sam Clutch'
  )
    .trim()
    .toLowerCase();
  const normalizedTarget = rawStyleTarget.replace(/[^a-z0-9]+/g, '_');

  const matchedStyle =
    config.bagStyles.find((s) => {
      const sId = s.id.toLowerCase();
      const sName = s.name.toLowerCase();
      const sNorm = sName.replace(/[^a-z0-9]+/g, '_');
      return (
        sId === rawStyleTarget ||
        sName === rawStyleTarget ||
        sId === normalizedTarget ||
        `style_${sNorm}` === normalizedTarget
      );
    }) ||
    config.bagStyles[0] ||
    DEFAULT_PRICE_BUILDER_BAG_STYLES[0];

  const resolvedBasePrice = roundCurrency(
    params.customBasePrice !== undefined && params.customBasePrice !== null
      ? Number(params.customBasePrice) || 0
      : Number(matchedStyle?.basePrice ?? 0)
  );
  const styleEstimatedHours = Math.max(
    0,
    Math.round(Number(matchedStyle?.estimatedHours ?? 0) * 100) / 100
  );

  const selectedNormSet = new Set(
    (params.selectedAddOnIds || []).map((id) =>
      String(id)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
    )
  );
  let hasPremiumYarnAddOn = Boolean(
    params.isPremiumYarn ?? params.isCatalogYarnPremium
  );

  const addOns: ItemizedAddOnLine[] = [];
  const colourName = String(params.yarnColorName ?? params.yarnColor ?? '').trim().toLowerCase();
  const yarnCharge = roundCurrency(config.yarns?.find((yarn) => yarn.name.trim().toLowerCase() === colourName)?.surcharge ?? 0);
  if (yarnCharge > 0) {
    hasPremiumYarnAddOn = true;
    const name = `${String(params.yarnColorName ?? params.yarnColor).trim()} yarn`;
    addOns.push({ id: 'yarn_colour', name, type: 'flat', pricingType: 'flat', rate: yarnCharge, amount: yarnCharge, estimatedHours: 0 });
  }
  for (const addon of config.addOns) {
    const idNorm = addon.id.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const nameNorm = addon.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const isChecked =
      selectedNormSet.has(idNorm) ||
      selectedNormSet.has(nameNorm) ||
      selectedNormSet.has(`addon_${nameNorm}`);

    if (!isChecked) {
      continue;
    }
    if (addon.isPremiumYarn || addon.name.toLowerCase().includes('premium yarn')) {
      hasPremiumYarnAddOn = true;
      // The colour has its own charge already
      if (yarnCharge > 0) continue;
    }

    const customRate =
      params.customAddOnPrices && params.customAddOnPrices[addon.id] !== undefined
        ? params.customAddOnPrices[addon.id]
        : addon.price;
    const rate = roundCurrency(Number(customRate ?? 0));
    const resolvedType: AddOnPricingType =
      addon.type === 'percent' || addon.pricingType === 'percent'
        ? 'percent'
        : 'flat';
    const amount =
      resolvedType === 'percent'
        ? roundCurrency(resolvedBasePrice * (rate / 100))
        : roundCurrency(rate);
    const addonHours = Math.max(
      0,
      Math.round(Number(addon.estimatedHours ?? 0) * 100) / 100
    );

    addOns.push({
      id: addon.id,
      name: addon.name,
      type: resolvedType,
      pricingType: resolvedType,
      rate,
      amount,
      estimatedHours: addonHours,
    });
  }

  const addOnsTotal = roundCurrency(
    addOns.reduce((sum, a) => sum + a.amount, 0)
  );
  const addOnsEstimatedHours =
    Math.round(
      addOns.reduce((sum, a) => sum + Number(a.estimatedHours ?? 0), 0) * 100
    ) / 100;
  const defaultEstimatedHours =
    Math.round((styleEstimatedHours + addOnsEstimatedHours) * 100) / 100;

  const hasCustomHours =
    params.estimatedHours !== undefined &&
    params.estimatedHours !== null &&
    String(params.estimatedHours).trim() !== '' &&
    Number.isFinite(Number(params.estimatedHours)) &&
    Number(params.estimatedHours) >= 0;

  const estimatedHours = hasCustomHours
    ? Math.round(Number(params.estimatedHours) * 100) / 100
    : defaultEstimatedHours;

  const rawRate =
    params.hourlyRate !== undefined &&
    params.hourlyRate !== null &&
    String(params.hourlyRate).trim() !== ''
      ? params.hourlyRate
      : config.hourlyRate;
  const hourlyRate =
    rawRate !== undefined &&
    rawRate !== null &&
    Number.isFinite(Number(rawRate)) &&
    Number(rawRate) >= 0
      ? roundCurrency(Number(rawRate))
      : 0;

  const laborCost = roundCurrency(estimatedHours * hourlyRate);
  const includeLaborInPrice =
    params.includeLaborInPrice !== undefined
      ? Boolean(params.includeLaborInPrice)
      : config.includeLaborInPrice ?? true;
  const estimatedMakeTimeLabel = formatEstimatedMakeTime(estimatedHours);

  const fees: ItemizedFeeLine[] = [];
  if (params.includeRushFee) {
    const rushAmt = roundCurrency(
      Number(
        params.customRushFee !== undefined && params.customRushFee !== null
          ? params.customRushFee
          : config.rushFee ?? 0
      )
    );
    fees.push({
      id: 'rush_fee',
      name: 'Rush fee',
      amount: rushAmt,
    });
  }

  if (params.includeCustomDesignFee) {
    const designAmt = roundCurrency(
      Number(
        params.customDesignFeeAmount !== undefined &&
          params.customDesignFeeAmount !== null
          ? params.customDesignFeeAmount
          : config.customDesignFee ?? 0
      )
    );
    fees.push({
      id: 'custom_design_fee',
      name: 'Custom-design fee',
      amount: designAmt,
    });
  }

  const feesTotal = roundCurrency(fees.reduce((sum, f) => sum + f.amount, 0));
  const calculatedSubtotal = roundCurrency(
    resolvedBasePrice +
      addOnsTotal +
      (includeLaborInPrice ? laborCost : 0) +
      feesTotal
  );

  const rawOverride = params.overridePrice;
  const hasValidOverride =
    rawOverride !== undefined &&
    rawOverride !== null &&
    String(rawOverride).trim() !== '' &&
    Number.isFinite(Number(rawOverride)) &&
    Number(rawOverride) >= 0;

  const overridePrice = hasValidOverride
    ? roundCurrency(Number(rawOverride))
    : null;
  const overrideReason = hasValidOverride
    ? String(params.overrideReason || '').trim()
    : '';

  const finalTotal =
    overridePrice !== null ? overridePrice : calculatedSubtotal;

  const depositPercent = Math.min(
    100,
    Math.max(0, Number(params.depositPercent ?? 50))
  );
  const defaultDepositDue = roundCurrency(
    finalTotal * (depositPercent / 100)
  );

  const rawCustomDeposit =
    params.customDepositAmount !== undefined && params.customDepositAmount !== null
      ? params.customDepositAmount
      : params.customDepositDue;

  const hasCustomDeposit =
    rawCustomDeposit !== undefined &&
    rawCustomDeposit !== null &&
    String(rawCustomDeposit).trim() !== '' &&
    Number.isFinite(Number(rawCustomDeposit)) &&
    Number(rawCustomDeposit) >= 0;

  const depositDue = hasCustomDeposit
    ? Math.min(finalTotal, roundCurrency(Number(rawCustomDeposit)))
    : defaultDepositDue;

  const balanceAfterDeposit = Math.max(
    0,
    roundCurrency(finalTotal - depositDue)
  );

  const rawColor = String(
    params.yarnColorName ?? params.yarnColor ?? 'Natural Linen'
  ).trim();
  const yarnDisplayLabel = formatBuilderYarnLabel(
    rawColor,
    hasPremiumYarnAddOn
  );

  return {
    styleId: matchedStyle.id,
    styleName: matchedStyle.name,
    bagStyleId: matchedStyle.id,
    bagStyleName: matchedStyle.name,
    basePrice: resolvedBasePrice,
    styleEstimatedHours,
    yarnColorName: rawColor,
    yarnColor: rawColor,
    yarnDisplayLabel,
    isPremiumYarn: hasPremiumYarnAddOn,
    isPremiumYarnSelected: hasPremiumYarnAddOn,
    addOns,
    addOnsTotal,
    addOnsEstimatedHours,
    defaultEstimatedHours,
    estimatedHours,
    hourlyRate,
    laborCost,
    includeLaborInPrice,
    estimatedMakeTimeLabel,
    fees,
    feesTotal,
    calculatedSubtotal,
    calculatedTotal: calculatedSubtotal,
    overridePrice,
    overrideReason,
    finalTotal,
    depositPercent,
    defaultDepositDue,
    depositDue,
    balanceAfterDeposit,
    remainingBalanceAfterDeposit: balanceAfterDeposit,
    notes: String(params.notes || '').trim(),
  };
}

export function formatQuoteShareText(quote: Partial<StudioQuote>): string {
  const b = quote.breakdown || quote.itemizedBreakdown;
  const quoteId = String(quote.id || 'HC-QUOTE');
  const customer = String(quote.customerName || 'Valued Patron').trim();

  const styleName = b?.styleName || b?.bagStyleName || quote.styleName || 'Custom Bag';
  const basePrice = Number(b?.basePrice ?? 0);
  const yarnLabel =
    b?.yarnDisplayLabel || quote.yarnDisplayLabel || quote.yarnColorName || 'Natural Linen';

  const lines: string[] = [
    `HOOK & CHAIN STUDIO — CUSTOM ORDER QUOTE (#${quoteId.slice(-6).toUpperCase()})`,
    `Prepared for: ${customer}`,
    `----------------------------------------`,
    `Base Style: ${styleName} — $${basePrice.toFixed(2)}`,
    `Yarn / Colorway: ${yarnLabel}`,
  ];

  if (quote.hardwareOption) {
    lines.push(`Hardware: ${quote.hardwareOption}`);
  }
  if (quote.handleOption) {
    lines.push(`Handle Type: ${quote.handleOption}`);
  }

  if (b && Array.isArray(b.addOns) && b.addOns.length > 0) {
    lines.push(`Add-Ons:`);
    for (const addon of b.addOns) {
      const rateSuffix =
        addon.type === 'percent' || addon.pricingType === 'percent'
          ? ` (${addon.rate}% of base)`
          : '';
      lines.push(
        `  • ${addon.name}${rateSuffix}: +$${Number(addon.amount).toFixed(2)}`
      );
    }
  }

  const estHours = Number(b?.estimatedHours ?? quote.estimatedHours ?? 0);
  const hrRate = Number(b?.hourlyRate ?? quote.hourlyRate ?? 0);
  const laborAmt = Number(b?.laborCost ?? quote.laborCost ?? 0);
  const includeLabor =
    b?.includeLaborInPrice !== undefined
      ? Boolean(b.includeLaborInPrice)
      : quote.includeLaborInPrice ?? true;

  if (estHours > 0 && hrRate > 0) {
    lines.push(
      `Labor (${estHours} hrs × $${hrRate.toFixed(2)}/hr): ${
        includeLabor
          ? `+$${laborAmt.toFixed(2)}`
          : `$${laborAmt.toFixed(2)} (shown separately)`
      }`
    );
  }

  if (b && Array.isArray(b.fees) && b.fees.length > 0) {
    lines.push(`Studio Fees:`);
    for (const fee of b.fees) {
      lines.push(`  • ${fee.name}: +$${Number(fee.amount).toFixed(2)}`);
    }
  }

  const shipTimeline = quote.estimatedShipTime || '1–2 weeks';
  lines.push(`Estimated Ship Time: ${shipTimeline}`);

  const makeTimeLabel =
    b?.estimatedMakeTimeLabel ||
    quote.estimatedMakeTimeLabel ||
    (estHours > 0 ? formatEstimatedMakeTime(estHours) : '');
  if (makeTimeLabel) {
    lines.push(`Make Time: ${makeTimeLabel}`);
  }

  const calcSub = Number(b?.calculatedSubtotal ?? b?.calculatedTotal ?? basePrice);
  const finalTotal = Number(b?.finalTotal ?? basePrice);
  const depositDue = Number(b?.depositDue ?? finalTotal * 0.5);
  const balanceAfter = Number(
    b?.balanceAfterDeposit ?? b?.remainingBalanceAfterDeposit ?? finalTotal - depositDue
  );

  if (b?.overridePrice !== null && b?.overridePrice !== undefined) {
    lines.push(`Itemized Subtotal: $${calcSub.toFixed(2)}`);
    lines.push(
      `Adjusted Total: $${finalTotal.toFixed(2)}${
        b.overrideReason ? ` (${b.overrideReason})` : ''
      }`
    );
  } else {
    lines.push(`Total Investment: $${finalTotal.toFixed(2)}`);
  }

  lines.push(
    `Deposit Due to Begin Crafting: $${depositDue.toFixed(2)} (Remaining Balance: $${balanceAfter.toFixed(2)})`
  );
  if (quote.notes || b?.notes) {
    lines.push(`Atelier Notes: ${quote.notes || b?.notes}`);
  }
  lines.push(`----------------------------------------`);
  lines.push(
    makeTimeLabel || `Handcrafted custom order · Estimated ship time: ${shipTimeline}`
  );

  return lines.join('\n');
}


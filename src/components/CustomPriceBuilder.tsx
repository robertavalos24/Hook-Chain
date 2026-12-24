import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Calculator,
  Check,
  Copy,
  FileText,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  AlertCircle,
  Layers,
  DollarSign,
  Search,
  Clock,
} from 'lucide-react';
import {
  PriceBuilderConfig,
  PriceBuilderBreakdown,
  StudioQuote,
  QuoteStatus,
  DEFAULT_PRICE_BUILDER_CONFIG,
  normalizePriceBuilderConfig,
  calculatePriceBuilderBreakdown,
  formatBuilderYarnLabel,
  formatQuoteShareText,
} from '../lib/priceBuilder';
import { getAdminAuthHeaders } from './OrderPaymentActions';
import { readAnswer } from '../lib/studioSave';
import { dollars } from '../lib/money';
import { matchesQuoteSearch, quoteNumber } from '../lib/quotes';
import { customerRealName } from '../lib/customerName';
import { orderName, orderNumbers } from '../lib/orderRows';
import { auth, db, onAuthStateChanged, triggerAdminDataRefresh } from '../lib/firebase';
import { collection, doc, onSnapshot } from 'firebase/firestore';

interface CustomPriceBuilderProps {
  mode?: 'standalone' | 'manual-order';
  recipes?: any[];
  materials?: any[];
  defaultDepositPercent?: number;
  /** The page says that it was created or saved, and which one it is. */
  onOrderCreated?: (createdOrder: any) => void;
  onQuoteSaved?: (savedQuote: StudioQuote) => void;
  onCloseModal?: () => void;
}

const DEFAULT_YARN_COLORS = [
  'Natural Linen',
  'Warm Sand',
  'Peacock Teal',
  'Sage Green',
  'Terracotta',
  'Espresso',
  'Onyx Black',
  'Champagne Gold',
  'Dusty Rose',
  'Olive Moss',
];

/** "1 hour", "3 hours". */
const hoursText = (hours: unknown) => {
  const n = Number(hours) || 0;
  return `${n} ${n === 1 ? 'hour' : 'hours'}`;
};

/** A stored make-time line, shown as two short sentences instead of one joined by a dot. */
const plainMakeTime = (label?: string | null) => String(label || '').replace(/\s*\u00B7\s*/g, '. ');

const newNumbers = () => ({ order: `hc_order_${Date.now()}`, quote: `hc_quote_${Date.now()}`, payment: `pay_${Date.now()}` });

export const CustomPriceBuilder: React.FC<CustomPriceBuilderProps> = ({
  mode = 'standalone',
  recipes = [],
  materials = [],
  defaultDepositPercent = 50,
  onOrderCreated,
  onQuoteSaved,
  onCloseModal,
}) => {
  const [config, setConfig] = useState<PriceBuilderConfig>(() =>
    normalizePriceBuilderConfig(DEFAULT_PRICE_BUILDER_CONFIG, recipes)
  );
  const [liveDepositPercent, setLiveDepositPercent] = useState<number>(
    Number(defaultDepositPercent) > 0 ? Number(defaultDepositPercent) : 50
  );

  // Builder Selections
  const [selectedStyleId, setSelectedStyleId] = useState<string>('style_sam_clutch');
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);
  const [yarnColorName, setYarnColorName] = useState<string>('Natural Linen');
  const [isPremiumYarn, setIsPremiumYarn] = useState<boolean>(false);
  const [hardwareOption, setHardwareOption] = useState<string>('Standard Hardware');
  const [handleOption, setHandleOption] = useState<string>('Standard Handle');
  const [includeRushFee, setIncludeRushFee] = useState<boolean>(false);
  const [includeCustomDesignFee, setIncludeCustomDesignFee] = useState<boolean>(false);
  const [quoteInitialStatus, setQuoteInitialStatus] = useState<QuoteStatus>('draft');
  const [estimatedShipTime, setEstimatedShipTime] = useState<string>('1-2 weeks');

  // Override fields
  const [overridePriceInput, setOverridePriceInput] = useState<string>('');
  const [overrideReason, setOverrideReason] = useState<string>('');

  // Labor time fields (prefilled from style hours + checked add-ons hours, editable)
  const [customEstimatedHoursInput, setCustomEstimatedHoursInput] = useState<string>('');
  const [isHoursManuallyEdited, setIsHoursManuallyEdited] = useState<boolean>(false);
  const [customHourlyRateInput, setCustomHourlyRateInput] = useState<string>('');
  const [isHourlyRateManuallyEdited, setIsHourlyRateManuallyEdited] = useState<boolean>(false);
  const [includeLaborInPrice, setIncludeLaborInPrice] = useState<boolean>(true);

  // Per-order Deposit Due override
  const [customDepositInput, setCustomDepositInput] = useState<string>('');
  const [isDepositManuallyEdited, setIsDepositManuallyEdited] = useState<boolean>(false);

  // Patron & Order Details
  const [customerName, setCustomerName] = useState<string>('');
  const [customerEmail, setCustomerEmail] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [deliveryMethod, setDeliveryMethod] = useState<'shipping' | 'pickup'>('shipping');
  const [shippingAddress, setShippingAddress] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Optional initial payment collected right now when creating an order (blank = $0 paid)
  const [initialPaymentPaidInput, setInitialPaymentPaidInput] = useState<string>('');
  const [initialPaymentMethod, setInitialPaymentMethod] = useState<string>('cash');

  // UI feedback
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // What is put together here keeps its number until it is saved. When the answer gets lost, the next press sends the same one.
  const [numbers, setNumbers] = useState(newNumbers);

  // Load config from API + live Firestore listener on settings/priceBuilder
  useEffect(() => {
    let isMounted = true;
    // Always through the server: it puts the shop's prices in. An older answer never goes over a newer one.
    let latest = 0;
    const loadConfig = () => {
      const mine = ++latest;
      fetch('/api/config/price-builder')
        .then((r) => r.json())
        .then((res) => {
          if (!isMounted || mine !== latest) return;
          if (res?.data) {
            const normalized = normalizePriceBuilderConfig(res.data, res.data.followsShop ? undefined : recipes);
            const apiRate = Number(res.laborRate);
            if (
              (normalized.hourlyRate === null || normalized.hourlyRate === undefined) &&
              Number.isFinite(apiRate) &&
              apiRate >= 0
            ) {
              normalized.hourlyRate = apiRate;
            }
            setConfig(normalized);
            setIncludeLaborInPrice(normalized.includeLaborInPrice !== false);
          }
          if (Number(res?.depositPercent) > 0) {
            setLiveDepositPercent(Number(res.depositPercent));
          }
        })
        .catch((err) => {
          console.warn('Price builder settings could not be loaded from the server:', err);
        });
    };
    loadConfig();

    let unsubConfig: (() => void) | undefined;
    let unsubGeneral: (() => void) | undefined;

    const applyLaborRate = (rate: unknown) => {
      const numeric = Number(rate);
      if (!isMounted || !Number.isFinite(numeric) || numeric < 0) return;
      setConfig((prev) => {
        if (prev.hourlyRate !== null && prev.hourlyRate !== undefined) return prev;
        return { ...prev, hourlyRate: numeric };
      });
    };

    const attachSettingsListeners = () => {
      if (!db) return;
      if (unsubConfig) unsubConfig();
      if (unsubGeneral) unsubGeneral();
      try {
        unsubConfig = onSnapshot(
          doc(db, 'settings', 'priceBuilder'),
          (snap) => {
            if (snap.exists() && isMounted) loadConfig();
          },
          (err) => {
            console.warn('Price builder settings are waiting for the studio sign-in:', err?.message || err);
          }
        );
        unsubGeneral = onSnapshot(
          doc(db, 'settings', 'general'),
          (snap) => {
            if (snap.exists()) applyLaborRate(snap.data()?.laborRate);
          },
          (err) => {
            console.warn('Labor rate settings are waiting for the studio sign-in:', err?.message || err);
          }
        );
      } catch (err) {
        console.warn('Price builder listener was not attached:', err);
      }
    };

    attachSettingsListeners();
    const unsubAuth = onAuthStateChanged(auth, () => {
      attachSettingsListeners();
    });

    return () => {
      isMounted = false;
      unsubAuth();
      if (unsubConfig) unsubConfig();
      if (unsubGeneral) unsubGeneral();
    };
  }, [recipes]);

  useEffect(() => {
    if (Number(defaultDepositPercent) > 0) {
      setLiveDepositPercent(Number(defaultDepositPercent));
    }
  }, [defaultDepositPercent]);

  // Keep hourly rate input synced with settings unless manually edited in builder
  useEffect(() => {
    if (!isHourlyRateManuallyEdited) {
      setCustomHourlyRateInput(
        config.hourlyRate !== null && config.hourlyRate !== undefined
          ? String(config.hourlyRate)
          : ''
      );
    }
  }, [config.hourlyRate, isHourlyRateManuallyEdited]);

  // Available yarn colors from materials + defaults
  const yarnColorOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_YARN_COLORS);
    if (Array.isArray(materials)) {
      materials.forEach((m: any) => {
        const cat = String(m?.category || '').toLowerCase();
        if (
          m?.name &&
          (cat === 'yarn' || cat.includes('cord') || cat.includes('fiber')) &&
          !String(m.name).toLowerCase().includes('ready-made')
        ) {
          set.add(String(m.name).trim());
        }
      });
    }
    return Array.from(set);
  }, [materials]);

  // Keep premium yarn add-on and isPremiumYarn checkbox in sync
  const premiumAddOn = useMemo(
    () =>
      config.addOns.find(
        (a) =>
          a.id === 'addon_premium_yarn' ||
          a.name.toLowerCase().trim() === 'premium yarn'
      ),
    [config.addOns]
  );

  const goldHardwareAddOn = useMemo(
    () =>
      config.addOns.find(
        (a) =>
          a.id === 'addon_gold_hardware' ||
          a.name.toLowerCase().includes('gold hardware')
      ),
    [config.addOns]
  );

  const braidedHandleAddOn = useMemo(
    () =>
      config.addOns.find(
        (a) =>
          a.id === 'addon_braided_handle' ||
          a.name.toLowerCase().includes('braided handle')
      ),
    [config.addOns]
  );

  const strapAddOn = useMemo(
    () =>
      config.addOns.find(
        (a) =>
          a.id === 'addon_strap' ||
          a.name.toLowerCase().trim() === 'strap'
      ),
    [config.addOns]
  );

  const handleSelectHardwareOption = (nextHw: string) => {
    setHardwareOption(nextHw);
    if (goldHardwareAddOn) {
      const isGold = nextHw.toLowerCase().includes('gold');
      setSelectedAddOnIds((prev) => {
        if (isGold && !prev.includes(goldHardwareAddOn.id)) {
          return [...prev, goldHardwareAddOn.id];
        }
        if (!isGold && prev.includes(goldHardwareAddOn.id)) {
          return prev.filter((id) => id !== goldHardwareAddOn.id);
        }
        return prev;
      });
    }
  };

  const handleSelectHandleOption = (nextHandle: string) => {
    setHandleOption(nextHandle);
    const lower = nextHandle.toLowerCase();
    setSelectedAddOnIds((prev) => {
      let next = [...prev];
      if (braidedHandleAddOn) {
        if (lower.includes('braided')) {
          if (!next.includes(braidedHandleAddOn.id)) next.push(braidedHandleAddOn.id);
        } else {
          next = next.filter((id) => id !== braidedHandleAddOn.id);
        }
      }
      if (strapAddOn) {
        if (lower.includes('strap')) {
          if (!next.includes(strapAddOn.id)) next.push(strapAddOn.id);
        }
      }
      return next;
    });
  };

  const toggleAddOn = (addOnId: string) => {
    setSelectedAddOnIds((prev) => {
      const exists = prev.includes(addOnId);
      const next = exists ? prev.filter((id) => id !== addOnId) : [...prev, addOnId];
      if (premiumAddOn && addOnId === premiumAddOn.id) {
        setIsPremiumYarn(!exists);
      }
      if (goldHardwareAddOn && addOnId === goldHardwareAddOn.id) {
        setHardwareOption(!exists ? 'Gold Hardware' : 'Standard Hardware');
      }
      if (braidedHandleAddOn && addOnId === braidedHandleAddOn.id) {
        setHandleOption(!exists ? 'Braided Handle' : 'Standard Handle');
      }
      return next;
    });
  };

  const handleTogglePremiumYarn = (checked: boolean) => {
    setIsPremiumYarn(checked);
    if (premiumAddOn) {
      setSelectedAddOnIds((prev) => {
        if (checked && !prev.includes(premiumAddOn.id)) {
          return [...prev, premiumAddOn.id];
        }
        if (!checked && prev.includes(premiumAddOn.id)) {
          return prev.filter((id) => id !== premiumAddOn.id);
        }
        return prev;
      });
    }
  };

  // Live Itemized Breakdown
  const breakdown: PriceBuilderBreakdown = useMemo(() => {
    return calculatePriceBuilderBreakdown({
      config,
      styleIdOrName: selectedStyleId,
      selectedAddOnIds,
      yarnColorName,
      isPremiumYarn,
      includeRushFee,
      includeCustomDesignFee,
      estimatedHours:
        isHoursManuallyEdited && customEstimatedHoursInput.trim() !== ''
          ? customEstimatedHoursInput
          : null,
      hourlyRate:
        customHourlyRateInput.trim() !== ''
          ? customHourlyRateInput
          : config.hourlyRate,
      includeLaborInPrice,
      overridePrice: overridePriceInput.trim() !== '' ? overridePriceInput : null,
      overrideReason,
      depositPercent: liveDepositPercent,
      customDepositAmount:
        isDepositManuallyEdited && customDepositInput.trim() !== ''
          ? customDepositInput
          : null,
    });
  }, [
    config,
    selectedStyleId,
    selectedAddOnIds,
    yarnColorName,
    isPremiumYarn,
    includeRushFee,
    includeCustomDesignFee,
    isHoursManuallyEdited,
    customEstimatedHoursInput,
    customHourlyRateInput,
    includeLaborInPrice,
    overridePriceInput,
    overrideReason,
    liveDepositPercent,
    isDepositManuallyEdited,
    customDepositInput,
  ]);

  // Keep estimated hours prefilled from style hours + checked add-ons hours when not manually edited
  useEffect(() => {
    if (!isHoursManuallyEdited) {
      setCustomEstimatedHoursInput(String(breakdown.defaultEstimatedHours));
    }
  }, [breakdown.defaultEstimatedHours, isHoursManuallyEdited]);

  // Keep deposit input synced with default deposit % when not manually edited
  useEffect(() => {
    if (!isDepositManuallyEdited) {
      setCustomDepositInput(breakdown.depositDue.toFixed(2));
    }
  }, [breakdown.depositDue, isDepositManuallyEdited]);

  const hasOverridePrice =
    overridePriceInput.trim() !== '' && Number.isFinite(Number(overridePriceInput));

  const validateBuilder = (requireCustomerName: boolean): boolean => {
    setErrorMsg(null);
    if (requireCustomerName && !customerName.trim()) {
      setErrorMsg("Add the customer's name before you create the order.");
      return false;
    }
    if (hasOverridePrice && !overrideReason.trim()) {
      setErrorMsg('Add a reason for the new final price.');
      return false;
    }
    if (breakdown.finalTotal <= 0) {
      setErrorMsg('The total is $0.00. Pick a bag style that has a price, or type a final price.');
      return false;
    }
    return true;
  };

  const handleCreateOrder = async () => {
    if (!validateBuilder(true)) return;
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const nowIso = new Date().toISOString();
      const orderId = numbers.order;
      const rawPaid = initialPaymentPaidInput.trim();
      const initialPaidAmount =
        rawPaid !== '' && Number.isFinite(Number(rawPaid)) && Number(rawPaid) > 0
          ? Math.round(Number(rawPaid) * 100) / 100
          : 0;

      const initialPayments =
        initialPaidAmount > 0
          ? [
              {
                id: numbers.payment,
                amount: initialPaidAmount,
                date: nowIso,
                method: initialPaymentMethod || 'cash',
                squarePaymentId: null,
                type:
                  initialPaidAmount >= breakdown.finalTotal - 0.009
                    ? ('balance' as const)
                    : ('deposit' as const),
                note: 'Paid when the order was created',
              },
            ]
          : [];

      const amountPaid = initialPaidAmount;
      const balanceDue = Math.max(
        0,
        Math.round((breakdown.finalTotal - amountPaid) * 100) / 100
      );
      const paymentStatus =
        balanceDue <= 0.009 && amountPaid > 0
          ? 'paid_in_full'
          : amountPaid > 0
          ? 'deposit_paid'
          : 'unpaid';

      const orderPayload = {
        id: orderId,
        orderId,
        orderType: 'Custom',
        isCustomOrder: true,
        category: 'Custom',
        estimatedTimeline: estimatedShipTime || '1-2 weeks',
        estimatedShipTime: estimatedShipTime || '1-2 weeks',
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        customerContact: customerEmail.trim() || customerPhone.trim(),
        recipeId: breakdown.styleId,
        recipeName: breakdown.styleName,
        bagName: breakdown.styleName,
        yarnColorName: breakdown.yarnDisplayLabel,
        selectedColor: breakdown.yarnDisplayLabel,
        isPremiumYarn: breakdown.isPremiumYarn,
        hardwareColor: hardwareOption,
        handleStyle: handleOption,
        selectedOptions: breakdown.addOns.map((a) => ({
          stepTitle: 'Add-On',
          optionName: a.name,
          surcharge: a.amount,
        })),
        itemizedBreakdown: breakdown,
        estimatedPrice: breakdown.calculatedSubtotal,
        overridePrice: breakdown.overridePrice,
        overrideReason: breakdown.overrideReason,
        finalPriceReason: breakdown.overrideReason,
        estimatedHours: breakdown.estimatedHours,
        hourlyRate: breakdown.hourlyRate,
        laborCost: breakdown.laborCost,
        includeLaborInPrice: breakdown.includeLaborInPrice,
        total: breakdown.finalTotal,
        customPrice: breakdown.finalTotal,
        totalPrice: breakdown.finalTotal,
        depositOwed: breakdown.depositDue,
        payments: initialPayments,
        amountPaid,
        balanceDue,
        paymentStatus,
        status:
          paymentStatus === 'paid_in_full'
            ? 'Paid In Full'
            : paymentStatus === 'deposit_paid'
            ? 'Deposit Paid'
            : 'Placed',
        deliveryMethod,
        shippingAddress:
          deliveryMethod === 'pickup'
            ? 'Dallas Studio Pickup (75219)'
            : shippingAddress.trim() || 'Free Insured Shipping',
        notes: notes.trim(),
        source: 'price_builder',
        createdAt: nowIso,
      };

      const answer = await readAnswer(
        fetch('/api/orders', {
          method: 'POST',
          headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify(orderPayload),
        })
      );
      if (!answer.ok) {
        setErrorMsg("The order wasn't created. Check your connection and try again.");
        return;
      }

      setNumbers(newNumbers());
      if (onOrderCreated) onOrderCreated(answer.body.order || orderPayload);
      if (onCloseModal) onCloseModal();
    } catch (err: any) {
      setErrorMsg("The order wasn't created. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveAsQuote = async () => {
    if (!validateBuilder(false)) return;
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const quotePayload = {
        id: numbers.quote,
        orderType: 'Custom' as const,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        status: quoteInitialStatus,
        styleId: breakdown.styleId,
        styleName: breakdown.styleName,
        yarnColorName: breakdown.yarnColorName,
        isPremiumYarn: breakdown.isPremiumYarn,
        yarnDisplayLabel: breakdown.yarnDisplayLabel,
        hardwareOption,
        handleOption,
        selectedAddOnIds,
        includeRushFee,
        includeCustomDesignFee,
        estimatedHours: breakdown.estimatedHours,
        hourlyRate: breakdown.hourlyRate,
        laborCost: breakdown.laborCost,
        includeLaborInPrice: breakdown.includeLaborInPrice,
        estimatedMakeTimeLabel: breakdown.estimatedMakeTimeLabel,
        estimatedShipTime: estimatedShipTime || '1-2 weeks',
        notes: notes.trim(),
        breakdown,
      };

      const answer = await readAnswer(
        fetch('/api/quotes', {
          method: 'POST',
          headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify(quotePayload),
        })
      );
      const savedQuote = answer.ok ? answer.body.quote : null;
      if (!savedQuote) {
        setErrorMsg("The quote wasn't saved. Check your connection and try again.");
        return;
      }

      setNumbers(newNumbers());
      triggerAdminDataRefresh();
      if (onQuoteSaved) onQuoteSaved(savedQuote);
    } catch (err: any) {
      setErrorMsg("The quote wasn't saved. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="bg-[#FAF8F5] rounded-2xl border border-[#E7E5E4] p-5 md:p-6 text-[#1C1917]"
      data-testid="custom-price-builder"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-[#E7E5E4]">
        <div>
          <h3 className="font-serif text-xl md:text-2xl text-[#1C1917]">
            Price a custom bag
          </h3>
          <p className="text-xs text-[#78716C] mt-0.5">
            Pick a style, colour and extras to see the price, then save it as a quote or turn it into an order.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-[#7A5D33] bg-white px-3 py-1.5 rounded-lg border border-[#E7E5E4]">
            <Clock size={13} />
            <span>Ships in 1–2 weeks</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#57534E] bg-white px-3 py-1.5 rounded-lg border border-[#E7E5E4]">
            <Sparkles size={14} className="text-[#7A5D33]" />
            <span>Usual deposit: </span>
            <strong className="text-[#1C1917]">{liveDepositPercent}%</strong>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Style, Add-Ons, Yarn, Labor, Fees, Patron Details */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. Bag Style Picker */}
          <div className="bg-white p-4 rounded-xl border border-[#E7E5E4]">
            <label className="block text-[11px] font-bold text-[#57534E] mb-2.5">
              1. Bag style
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {config.bagStyles.map((style) => {
                const isSelected =
                  selectedStyleId === style.id ||
                  selectedStyleId.toLowerCase() === style.name.toLowerCase();
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => setSelectedStyleId(style.id)}
                    data-testid={`builder-style-${style.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-all min-h-[44px] ${
                      isSelected
                        ? 'bg-[#7A5D33]/10 border-[#7A5D33] text-[#1C1917] font-semibold shadow-xs'
                        : 'bg-[#FAF8F5] border-[#E7E5E4] text-[#44403C] hover:border-[#A8A29E]'
                    }`}
                  >
                    <div className="truncate pr-2">
                      <span className="text-sm block truncate">{style.name}</span>
                      {style.estimatedHours !== null && style.estimatedHours !== undefined && (
                        <span className="text-[10px] text-[#78716C]">
                          About {hoursText(style.estimatedHours)} to make
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-[#7A5D33] shrink-0">
                      {style.basePrice !== null && style.basePrice !== undefined
                        ? dollars(style.basePrice)
                        : 'Price not set'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Yarn/Color, Hardware & Handle Options */}
          <div className="bg-white p-4 rounded-xl border border-[#E7E5E4] space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-[11px] font-bold text-[#57534E]">
                2. Yarn colour, hardware and handle
              </label>
              <span
                className="text-xs px-2.5 py-0.5 rounded bg-[#FAF8F5] border border-[#E7E5E4] text-[#7A5D33]"
                data-testid="builder-yarn-preview"
              >
                {formatBuilderYarnLabel(yarnColorName, isPremiumYarn)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#78716C] mb-1">
                  Yarn colour (pick one or type it)
                </label>
                <input
                  type="text"
                  list="studio-builder-yarn-colors"
                  value={yarnColorName}
                  onChange={(e) => setYarnColorName(e.target.value)}
                  placeholder="e.g., Sage Green, Peacock Teal"
                  data-testid="builder-yarn-color-input"
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#D6D3D1] rounded-lg focus:outline-none focus:border-[#7A5D33]"
                />
                <datalist id="studio-builder-yarn-colors">
                  {yarnColorOptions.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <div className="flex items-end">
                <label className="flex items-center gap-2.5 w-full px-3.5 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] cursor-pointer min-h-[42px]">
                  <input
                    type="checkbox"
                    checked={isPremiumYarn}
                    onChange={(e) => handleTogglePremiumYarn(e.target.checked)}
                    data-testid="builder-premium-yarn-checkbox"
                    className="w-4 h-4 accent-[#7A5D33] rounded"
                  />
                  <div className="text-xs">
                    <span className="font-semibold text-[#1C1917] block">
                      Premium yarn
                    </span>
                    <span className="text-[11px] text-[#78716C]">
                      Shows as &ldquo;
                      {formatBuilderYarnLabel(yarnColorName || 'Colour', true)}&rdquo;
                    </span>
                  </div>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] text-[#78716C] mb-1">
                  Hardware
                </label>
                <select
                  value={hardwareOption}
                  onChange={(e) => handleSelectHardwareOption(e.target.value)}
                  data-testid="builder-hardware-select"
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#D6D3D1] rounded-lg focus:outline-none focus:border-[#7A5D33]"
                >
                  <option value="Standard Hardware">Standard Hardware ($0.00)</option>
                  <option value="Gold Hardware">
                    Gold Hardware (
                    {goldHardwareAddOn?.price !== null && goldHardwareAddOn?.price !== undefined
                      ? `+${dollars(goldHardwareAddOn.price)}`
                      : '$0.00'}
                    )
                  </option>
                  <option value="Antique Brass Hardware">Antique Brass Hardware ($0.00)</option>
                  <option value="Matte Black Hardware">Matte Black Hardware ($0.00)</option>
                  <option value="No Metal Hardware">No Metal Hardware ($0.00)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-[#78716C] mb-1">
                  Handle
                </label>
                <select
                  value={handleOption}
                  onChange={(e) => handleSelectHandleOption(e.target.value)}
                  data-testid="builder-handle-select"
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#D6D3D1] rounded-lg focus:outline-none focus:border-[#7A5D33]"
                >
                  <option value="Standard Handle">Standard Handle ($0.00)</option>
                  <option value="Braided Handle">
                    Braided Handle (
                    {braidedHandleAddOn?.price !== null && braidedHandleAddOn?.price !== undefined
                      ? `+${dollars(braidedHandleAddOn.price)}`
                      : '$0.00'}
                    )
                  </option>
                  <option value="Crossbody Strap">
                    Crossbody Strap (
                    {strapAddOn?.price !== null && strapAddOn?.price !== undefined
                      ? `+${dollars(strapAddOn.price)}`
                      : '$0.00'}
                    )
                  </option>
                  <option value="Wristlet / Clutch Loop">Wristlet / Clutch Loop ($0.00)</option>
                </select>
              </div>
            </div>
          </div>

          {/* 3. Bespoke Add-Ons Checklist (Hard Bottom, Fringe, Strap, etc.) */}
          <div className="bg-white p-4 rounded-xl border border-[#E7E5E4]">
            <label className="block text-[11px] font-bold text-[#57534E] mb-2.5">
              3. Add-ons
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {config.addOns.map((addOn) => {
                const checked = selectedAddOnIds.includes(addOn.id);
                const hasPrice =
                  addOn.price !== null &&
                  addOn.price !== undefined &&
                  Number.isFinite(Number(addOn.price));
                const priceTag = hasPrice
                  ? addOn.type === 'percent'
                    ? `+${Number(addOn.price)}% of the bag price`
                    : `+${dollars(addOn.price)}`
                  : 'No price set';
                const hrsTag =
                  addOn.estimatedHours !== null &&
                  addOn.estimatedHours !== undefined &&
                  Number(addOn.estimatedHours) > 0
                    ? `, +${hoursText(addOn.estimatedHours)}`
                    : '';

                return (
                  <label
                    key={addOn.id}
                    data-testid={`builder-addon-${addOn.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border cursor-pointer transition-all min-h-[44px] ${
                      checked
                        ? 'bg-[#7A5D33]/10 border-[#7A5D33] text-[#1C1917]'
                        : 'bg-[#FAF8F5] border-[#E7E5E4] text-[#44403C] hover:border-[#A8A29E]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAddOn(addOn.id)}
                        className="w-4 h-4 accent-[#7A5D33] rounded shrink-0"
                      />
                      <span className="text-xs font-medium capitalize truncate">
                        {addOn.name}
                      </span>
                    </div>
                    <span
                      className={`text-[11px] shrink-0 ${
                        hasPrice ? 'text-[#7A5D33] font-semibold' : 'text-[#A8A29E]'
                      }`}
                    >
                      {priceTag}
                      {hrsTag}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 4. Labor Time & Estimated Hours */}
          <div className="bg-white p-4 rounded-xl border border-[#E7E5E4] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="block text-[11px] font-bold text-[#57534E]">
                  4. Labor
                </label>
                <span className="text-[11px] text-[#78716C]">
                  Filled in from the bag style ({hoursText(breakdown.styleEstimatedHours)}) and the add-ons you ticked ({hoursText(breakdown.addOnsEstimatedHours)}).
                </span>
              </div>
              {isHoursManuallyEdited && (
                <button
                  type="button"
                  onClick={() => {
                    setIsHoursManuallyEdited(false);
                    setCustomEstimatedHoursInput(String(breakdown.defaultEstimatedHours));
                  }}
                  className="text-[11px] text-[#7A5D33] underline cursor-pointer"
                >
                  Reset to {hoursText(breakdown.defaultEstimatedHours)}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-[11px] text-[#78716C] mb-1">
                  Hours to make
                </label>
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  value={customEstimatedHoursInput}
                  onChange={(e) => {
                    setCustomEstimatedHoursInput(e.target.value);
                    setIsHoursManuallyEdited(true);
                  }}
                  placeholder={String(breakdown.defaultEstimatedHours)}
                  data-testid="builder-estimated-hours-input"
                  className="w-full px-3 py-2 text-sm font-bold bg-[#FAF8F5] border border-[#D6D3D1] rounded-lg focus:outline-none focus:border-[#7A5D33]"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#78716C] mb-1">
                  Hourly rate ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={customHourlyRateInput}
                  onChange={(e) => {
                    setCustomHourlyRateInput(e.target.value);
                    setIsHourlyRateManuallyEdited(true);
                  }}
                  placeholder="Set in Settings"
                  data-testid="builder-hourly-rate-input"
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#D6D3D1] rounded-lg focus:outline-none focus:border-[#7A5D33]"
                />
              </div>

              <div>
                <label className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] cursor-pointer min-h-[40px]">
                  <input
                    type="checkbox"
                    checked={includeLaborInPrice}
                    onChange={(e) => setIncludeLaborInPrice(e.target.checked)}
                    data-testid="builder-include-labor-toggle"
                    className="w-4 h-4 accent-[#7A5D33] rounded"
                  />
                  <span className="text-xs font-semibold text-[#1C1917]">
                    Include labor in the price
                  </span>
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FAF8F5] border border-[#E7E5E4] text-xs">
              <span
                className="font-medium text-[#7A5D33]"
                data-testid="builder-make-time-label"
              >
                {plainMakeTime(breakdown.estimatedMakeTimeLabel)}
              </span>
              <span className="text-[#1C1917] font-semibold">
                Labor: {hoursText(breakdown.estimatedHours)} &times; {dollars(breakdown.hourlyRate)} an hour = {dollars(breakdown.laborCost)}
                {!breakdown.includeLaborInPrice ? ' (not added to the price)' : ''}
              </span>
            </div>
          </div>

          {/* 5. Optional Rush & Custom-Design Fees */}
          <div className="bg-white p-4 rounded-xl border border-[#E7E5E4]">
            <label className="block text-[11px] font-bold text-[#57534E] mb-2.5">
              5. Extra fees
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[#E7E5E4] bg-[#FAF8F5] cursor-pointer min-h-[44px]">
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={includeRushFee}
                    onChange={(e) => setIncludeRushFee(e.target.checked)}
                    data-testid="builder-rush-fee-checkbox"
                    className="w-4 h-4 accent-[#7A5D33] rounded"
                  />
                  <span className="text-xs font-medium text-[#1C1917]">Rush fee</span>
                </div>
                <span className="text-xs text-[#92400E] font-semibold">
                  {config.rushFee !== null && config.rushFee !== undefined
                    ? `+${dollars(config.rushFee)}`
                    : 'Not set'}
                </span>
              </label>

              <label className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[#E7E5E4] bg-[#FAF8F5] cursor-pointer min-h-[44px]">
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={includeCustomDesignFee}
                    onChange={(e) => setIncludeCustomDesignFee(e.target.checked)}
                    data-testid="builder-custom-design-fee-checkbox"
                    className="w-4 h-4 accent-[#7A5D33] rounded"
                  />
                  <span className="text-xs font-medium text-[#1C1917]">Custom design fee</span>
                </div>
                <span className="text-xs text-[#92400E] font-semibold">
                  {config.customDesignFee !== null && config.customDesignFee !== undefined
                    ? `+${dollars(config.customDesignFee)}`
                    : 'Not set'}
                </span>
              </label>
            </div>
          </div>

          {/* 6. Customer Details, Quote Status, Ship Time & Notes */}
          <div className="bg-white p-4 rounded-xl border border-[#E7E5E4] space-y-3">
            <label className="block text-[11px] font-bold text-[#57534E]">
              6. Customer, timing and notes
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-[#78716C] mb-1">
                  Customer name (needed to create an order)
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g., Elena Vance"
                  data-testid="builder-customer-name"
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#D6D3D1] rounded-lg focus:outline-none focus:border-[#7A5D33]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#78716C] mb-1">Customer email</label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="name@example.com"
                  data-testid="builder-customer-email"
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#D6D3D1] rounded-lg focus:outline-none focus:border-[#7A5D33]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#78716C] mb-1">Customer phone</label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="(214) 555-0192"
                  data-testid="builder-customer-phone"
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#D6D3D1] rounded-lg focus:outline-none focus:border-[#7A5D33]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-[#78716C] mb-1">
                  Estimated ship time
                </label>
                <input
                  type="text"
                  value={estimatedShipTime}
                  onChange={(e) => setEstimatedShipTime(e.target.value)}
                  data-testid="builder-estimated-ship-time"
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#D6D3D1] rounded-lg focus:outline-none focus:border-[#7A5D33]"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#78716C] mb-1">
                  Quote status
                </label>
                <select
                  value={quoteInitialStatus}
                  onChange={(e) => setQuoteInitialStatus(e.target.value as QuoteStatus)}
                  data-testid="builder-quote-status-select"
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#D6D3D1] rounded-lg focus:outline-none focus:border-[#7A5D33]"
                >
                  <option value="draft">Draft</option>
                  <option value="sent">Sent</option>
                  <option value="accepted">Accepted</option>
                  <option value="declined">Declined</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-[#78716C] mb-1">Shipping or pickup</label>
                <select
                  value={deliveryMethod}
                  onChange={(e) => setDeliveryMethod(e.target.value as 'shipping' | 'pickup')}
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#D6D3D1] rounded-lg focus:outline-none focus:border-[#7A5D33]"
                >
                  <option value="shipping">Free shipping</option>
                  <option value="pickup">Pickup at the Dallas studio (75219)</option>
                </select>
              </div>
            </div>

            {mode === 'manual-order' && (
              <div>
                <label className="block text-[11px] text-[#78716C] mb-1">
                  Paid today, in dollars (leave empty if nothing was paid)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={initialPaymentPaidInput}
                    onChange={(e) => setInitialPaymentPaidInput(e.target.value)}
                    placeholder="0.00"
                    data-testid="builder-initial-paid-input"
                    className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#D6D3D1] rounded-lg focus:outline-none focus:border-[#7A5D33]"
                  />
                  <select
                    value={initialPaymentMethod}
                    onChange={(e) => setInitialPaymentMethod(e.target.value)}
                    className="px-2.5 py-2 text-xs bg-[#FAF8F5] border border-[#D6D3D1] rounded-lg"
                  >
                    <option value="cash">Cash</option>
                    <option value="Zelle">Zelle</option>
                    <option value="card in person">Card</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] text-[#78716C] mb-1">
                Notes for this order
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. hardware placement, handle length, lining"
                data-testid="builder-notes-input"
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#D6D3D1] rounded-lg focus:outline-none focus:border-[#7A5D33]"
              />
            </div>
          </div>
        </div>

        {/* Right Column: Live Itemized Breakdown, Price Override, Deposit Due & Actions */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-[#E7E5E4] p-5 shadow-xs space-y-4 sticky top-4">
            <div className="flex items-center justify-between border-b border-[#E7E5E4] pb-3">
              <div>
                <span className="text-[10px] font-bold text-[#78716C] block">
                  Price
                </span>
                <h4 className="font-serif text-lg text-[#1C1917]">{breakdown.styleName}</h4>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-md bg-[#FAF8F5] border border-[#E7E5E4] text-[#7A5D33]">
                {breakdown.yarnDisplayLabel}
              </span>
            </div>

            {/* Line Items */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between py-1">
                <span className="text-[#44403C]">Bag style ({breakdown.styleName})</span>
                <span className="font-semibold text-[#1C1917]" data-testid="builder-base-price">
                  {dollars(breakdown.basePrice)}
                </span>
              </div>

              <div className="flex items-center justify-between py-0.5 text-[#57534E]">
                <span>Hardware: {hardwareOption}</span>
                <span className="text-[11px] text-[#78716C]">Included, or priced under add-ons</span>
              </div>

              <div className="flex items-center justify-between py-0.5 text-[#57534E]">
                <span>Handle: {handleOption}</span>
                <span className="text-[11px] text-[#78716C]">Included, or priced under add-ons</span>
              </div>

              {breakdown.addOns.length > 0 ? (
                breakdown.addOns.map((addon) => (
                  <div
                    key={addon.id}
                    className="flex items-center justify-between py-1 text-[#44403C]"
                  >
                    <span>
                      + {addon.name}
                      {addon.type === 'percent' ? ` (${addon.rate}% of the bag price)` : ''}
                    </span>
                    <span className="font-medium text-[#7A5D33]">
                      +{dollars(addon.amount)}
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-[11px] italic text-[#A8A29E] py-0.5">
                  No add-ons ticked
                </div>
              )}

              {/* Labor Cost Line Item */}
              <div
                className="flex items-center justify-between py-1 text-[#44403C]"
                data-testid="builder-labor-line"
              >
                <span>
                  + Labor ({hoursText(breakdown.estimatedHours)} &times; {dollars(breakdown.hourlyRate)} an hour)
                  {!breakdown.includeLaborInPrice ? ' (not added)' : ''}
                </span>
                <span
                  className={`font-medium ${
                    breakdown.includeLaborInPrice ? 'text-[#7A5D33]' : 'text-[#78716C]'
                  }`}
                  data-testid="builder-labor-cost"
                >
                  {breakdown.includeLaborInPrice
                    ? `+${dollars(breakdown.laborCost)}`
                    : `${dollars(breakdown.laborCost)} (not added)`}
                </span>
              </div>

              {breakdown.fees.map((fee) => (
                <div
                  key={fee.id}
                  className="flex items-center justify-between py-1 text-[#92400E]"
                >
                  <span>+ {fee.id === 'rush_fee' ? 'Rush fee' : fee.id === 'custom_design_fee' ? 'Custom design fee' : fee.name}</span>
                  <span className="font-medium">+{dollars(fee.amount)}</span>
                </div>
              ))}

              <div className="flex items-center justify-between pt-2 border-t border-dashed border-[#E7E5E4] text-[#57534E]">
                <span>Subtotal</span>
                <span
                  className="font-semibold"
                  data-testid="builder-calculated-subtotal"
                >
                  {dollars(breakdown.calculatedSubtotal)}
                </span>
              </div>

              {breakdown.overridePrice !== null && (
                <div className="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[#92400E]">
                  <div className="pr-2">
                    <span className="font-semibold block">Final price changed by hand</span>
                    {breakdown.overrideReason && (
                      <span className="text-[11px] block">
                        Reason: {breakdown.overrideReason}
                      </span>
                    )}
                  </div>
                  <span className="font-bold">{dollars(breakdown.overridePrice)}</span>
                </div>
              )}
            </div>

            {/* Final Total */}
            <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E7E5E4] flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-[#57534E] block">
                  Total
                </span>
                <span className="text-[11px] text-[#7A5D33] font-medium block">
                  Estimated ship time: {estimatedShipTime || '1-2 weeks'}
                </span>
                <span className="text-[11px] text-[#78716C]">
                  Free shipping or Dallas studio pickup
                </span>
              </div>
              <span
                className="text-2xl font-bold text-[#1C1917]"
                data-testid="builder-final-total"
              >
                {dollars(breakdown.finalTotal)}
              </span>
            </div>

            {/* Price Override Controls */}
            <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E7E5E4] space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-[#57534E]">
                  Change the final price (optional)
                </label>
                {overridePriceInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setOverridePriceInput('');
                      setOverrideReason('');
                    }}
                    className="text-[11px] text-[#7A5D33] underline"
                  >
                    Reset to {dollars(breakdown.calculatedSubtotal)}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-[#78716C] mb-1">
                    New final price ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={overridePriceInput}
                    onChange={(e) => setOverridePriceInput(e.target.value)}
                    placeholder={breakdown.calculatedSubtotal.toFixed(2)}
                    data-testid="builder-override-price-input"
                    className="w-full px-3 py-1.5 text-sm bg-white border border-[#D6D3D1] rounded-lg focus:outline-none focus:border-[#7A5D33]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#78716C] mb-1">
                    Reason for the change{hasOverridePrice ? ' (needed)' : ''}
                  </label>
                  <input
                    type="text"
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="e.g. returning customer discount"
                    data-testid="builder-override-reason-input"
                    className={`w-full px-3 py-1.5 text-xs bg-white border rounded-lg focus:outline-none ${
                      hasOverridePrice && !overrideReason.trim()
                        ? 'border-amber-500 bg-amber-50/30'
                        : 'border-[#D6D3D1] focus:border-[#7A5D33]'
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Deposit Due Per Order */}
            <div className="p-3.5 rounded-xl bg-[#F0FDF4] border border-emerald-200 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-emerald-950 block">
                    Deposit due (usually {liveDepositPercent}%)
                  </span>
                  <span className="text-[11px] text-emerald-800">
                    Remaining balance after deposit: {dollars(breakdown.balanceAfterDeposit)}
                  </span>
                </div>
                {isDepositManuallyEdited && (
                  <button
                    type="button"
                    onClick={() => setIsDepositManuallyEdited(false)}
                    className="text-[11px] text-emerald-800 underline"
                  >
                    Reset to {liveDepositPercent}%
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-emerald-950">$</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={breakdown.finalTotal}
                  value={customDepositInput}
                  onChange={(e) => {
                    setCustomDepositInput(e.target.value);
                    setIsDepositManuallyEdited(true);
                  }}
                  data-testid="builder-deposit-due-input"
                  className="w-full px-3 py-1.5 text-sm font-bold text-emerald-950 bg-white border border-emerald-300 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className={`sticky ${mode === 'manual-order' ? '-bottom-6' : 'bottom-0'} z-20 bg-white pt-3 pb-4 border-t border-[#E7E5E4] grid grid-cols-1 sm:grid-cols-2 gap-2.5`}>
              {errorMsg && (
                <div
                  role="alert"
                  data-testid="builder-error"
                  className="sm:col-span-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2"
                >
                  <AlertCircle size={16} className="shrink-0 text-red-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSaveAsQuote}
                data-testid="builder-save-quote-btn"
                className="w-full py-3 px-4 rounded-xl bg-[#1C1814] hover:bg-[#7A5D33] text-white font-semibold text-xs transition-all flex items-center justify-center gap-2 min-h-[44px] disabled:opacity-50 cursor-pointer"
              >
                <FileText size={15} />
                <span>Save custom quote</span>
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleCreateOrder}
                data-testid="builder-create-order-btn"
                className="w-full py-3 px-4 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-white font-semibold text-xs transition-all flex items-center justify-center gap-2 min-h-[44px] disabled:opacity-50 cursor-pointer"
              >
                <Check size={15} />
                <span>Create custom order</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface QuotesManagerPanelProps {
  /** The studio's orders: a quote that became one shows which. */
  orders: any[];
  onOpenOrder?: (order: any) => void;
  quotes?: StudioQuote[];
  onRefreshQuotes?: () => void;
  onOrderConverted?: (order: any) => void;
}

export const QuotesManagerPanel: React.FC<QuotesManagerPanelProps> = ({
  orders,
  onOpenOrder,
  quotes: externalQuotes,
  onRefreshQuotes,
  onOrderConverted,
}) => {
  const [quotes, setQuotes] = useState<StudioQuote[]>(externalQuotes || []);
  const [loaded, setLoaded] = useState<'not yet' | 'yes' | 'failed'>('not yet');
  const [statusFilter, setStatusFilter] = useState<'all' | QuoteStatus>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    tone: 'ok' | 'error';
    message: string;
    depositLinkUrl?: string;
    orderId?: string;
  } | null>(null);
  const [deleteAskId, setDeleteAskId] = useState<string | null>(null);
  const [depositLinkCopy, setDepositLinkCopy] = useState<'idle' | 'copied' | 'failed'>('idle');

  // The button that was pressed can be far down the list, and what came of it is said at the top.
  const messageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (feedbackBanner) messageRef.current?.scrollIntoView({ block: 'nearest' });
  }, [feedbackBanner]);

  const QUOTES_PAGE_SIZE = 25;

  const fetchQuotes = async () => {
    const answer = await readAnswer(fetch('/api/quotes', { headers: getAdminAuthHeaders() }));
    if (answer.ok && Array.isArray(answer.body.quotes)) {
      setQuotes(answer.body.quotes);
      setLoaded('yes');
    } else setLoaded((now) => (now === 'yes' ? now : 'failed'));
  };

  // One that was just saved above is on the list too
  useEffect(() => {
    window.addEventListener('hc-admin-data-refresh', fetchQuotes);
    return () => window.removeEventListener('hc-admin-data-refresh', fetchQuotes);
  }, []);

  useEffect(() => {
    fetchQuotes();
    let unsub: (() => void) | undefined;

    const attachQuotes = () => {
      if (!db || !auth?.currentUser) return;
      if (unsub) unsub();
      try {
        unsub = onSnapshot(
          collection(db, 'quotes'),
          (snap) => {
            try {
              const list: StudioQuote[] = [];
              snap.forEach((d) => {
                const data = d.data() || {};
                list.push({ ...data, id: d.id } as StudioQuote);
              });
              list.sort(
                (a, b) =>
                  new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
              );
              if (list.length > 0) {
                setQuotes(list);
                setLoaded('yes');
              }
            } catch (err) {
              console.warn('Quotes list could not be read:', err);
            }
          },
          (err) => {
            console.warn('Quotes are waiting for the studio sign-in:', err?.message || err);
          }
        );
      } catch (err) {
        console.warn('Quotes listener was not attached:', err);
      }
    };

    attachQuotes();
    const unsubAuth = onAuthStateChanged(auth, () => attachQuotes());
    return () => {
      unsubAuth();
      if (unsub) unsub();
    };
  }, []);

  useEffect(() => {
    if (Array.isArray(externalQuotes) && externalQuotes.length > 0) {
      setQuotes(externalQuotes);
    }
  }, [externalQuotes]);

  // Reset pagination to page 1 when search or status filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, searchQuery]);

  const filteredQuotes = useMemo(() => {
    return quotes.filter((q) => {
      if (!q || typeof q !== 'object') return false;
      const normalizedStatus = q.status === 'expired' ? 'declined' : q.status;
      if (statusFilter !== 'all' && normalizedStatus !== statusFilter && q.status !== statusFilter) {
        return false;
      }
      return matchesQuoteSearch(q, searchQuery);
    });
  }, [quotes, statusFilter, searchQuery]);

  const totalQuotePages = Math.max(1, Math.ceil(filteredQuotes.length / QUOTES_PAGE_SIZE));
  const safeQuotePage = Math.min(currentPage, totalQuotePages);
  const paginatedQuotes = useMemo(() => {
    const startIdx = (safeQuotePage - 1) * QUOTES_PAGE_SIZE;
    return filteredQuotes.slice(startIdx, startIdx + QUOTES_PAGE_SIZE);
  }, [filteredQuotes, safeQuotePage]);

  const hasActiveQuoteFilters = statusFilter !== 'all' || searchQuery.trim() !== '';

  const ordersById = useMemo(() => new Map(orders.map((order) => [String(order.id || order.orderId), order])), [orders]);
  const numbers = useMemo(() => orderNumbers(orders), [orders]);

  const NOT_SAVED_HINT = 'Check your connection and try again.';
  const sayProblem = (message: string) => setFeedbackBanner({ tone: 'error', message });
  const clearProblem = () => setFeedbackBanner((shown) => (shown?.tone === 'error' ? null : shown));

  const handleStatusChange = async (quote: StudioQuote, nextStatus: QuoteStatus) => {
    const answer = await readAnswer(
      fetch(`/api/quotes/${encodeURIComponent(quote.id)}`, {
        method: 'PUT',
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status: nextStatus }),
      })
    );
    const saved = answer.ok ? answer.body.quote : null;
    if (!saved) {
      sayProblem(`The status wasn't saved. ${NOT_SAVED_HINT}`);
      return;
    }
    clearProblem();
    setQuotes((prev) => prev.map((q) => (q.id === quote.id ? saved : q)));
    if (onRefreshQuotes) onRefreshQuotes();
  };

  const handleCopyQuote = async (quote: StudioQuote) => {
    try {
      await navigator.clipboard.writeText(formatQuoteShareText(quote));
    } catch (_) {
      sayProblem("The quote couldn't be copied. Try again, or open the admin in another browser.");
      return;
    }
    clearProblem();
    setCopiedId(quote.id);
    setTimeout(() => setCopiedId(null), 2500);

    // Keep a note on the quote that its text was copied for the customer.
    const answer = await readAnswer(
      fetch(`/api/quotes/${encodeURIComponent(quote.id)}/messages`, {
        method: 'POST',
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          type: 'quote',
          recipient: quote.customerEmail || customerRealName(quote) || 'Customer',
          subject: `Custom order quote (${quote.styleName || 'Custom bag'}, $${Number(
            quote.breakdown?.finalTotal || 0
          ).toFixed(2)})`,
          status: 'copied by admin',
        }),
      })
    );
    if (answer.ok && answer.body.quote) {
      setQuotes((prev) => prev.map((q) => (q.id === quote.id ? answer.body.quote : q)));
    }
  };

  const handleConvertToOrder = async (quote: StudioQuote) => {
    setConvertingId(quote.id);
    setFeedbackBanner(null);
    setDepositLinkCopy('idle');
    const answer = await readAnswer(
      fetch(`/api/quotes/${encodeURIComponent(quote.id)}/convert-to-order`, {
        method: 'POST',
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          depositDue: quote.breakdown?.depositDue,
          orderType: 'Custom',
          estimatedShipTime: quote.estimatedShipTime || '1-2 weeks',
        }),
      })
    );
    setConvertingId(null);
    const order = answer.ok ? answer.body.order : null;
    if (!order) {
      sayProblem(`The quote wasn't turned into an order. ${NOT_SAVED_HINT}`);
      return;
    }
    if (answer.body.quote) {
      setQuotes((prev) => prev.map((q) => (q.id === quote.id ? answer.body.quote : q)));
    }
    const depositLinkUrl = answer.body.depositLinkUrl;
    setFeedbackBanner({
      tone: 'ok',
      message: `Quote ${quoteNumber(quote)} is now ${orderName(order, orders)}. ${
        depositLinkUrl
          ? 'Send the deposit link below to your customer. No email was sent.'
          : "Square didn't make a deposit link. To try again, use “Send balance link” in the order's menu."
      }`,
      depositLinkUrl,
      orderId: order.id,
    });
    if (onOrderConverted) onOrderConverted(order);
    if (onRefreshQuotes) onRefreshQuotes();
  };

  const handleDeleteQuote = async (quoteId: string) => {
    const answer = await readAnswer(
      fetch(`/api/quotes/${encodeURIComponent(quoteId)}`, {
        method: 'DELETE',
        headers: getAdminAuthHeaders(),
      })
    );
    setDeleteAskId(null);
    if (!answer.ok) {
      sayProblem(`The quote wasn't deleted. ${NOT_SAVED_HINT}`);
      return;
    }
    clearProblem();
    setQuotes((prev) => prev.filter((q) => q.id !== quoteId));
  };

  const handleCopyDepositLink = async () => {
    if (!feedbackBanner?.depositLinkUrl) return;
    try {
      await navigator.clipboard.writeText(feedbackBanner.depositLinkUrl);
    } catch (_) {
      setDepositLinkCopy('failed');
      return;
    }
    setDepositLinkCopy('copied');
    if (!feedbackBanner.orderId) return;
    // Keep a note on the order that the deposit link was copied for the customer.
    await readAnswer(
      fetch(`/api/orders/${encodeURIComponent(feedbackBanner.orderId)}/messages`, {
        method: 'POST',
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          type: 'balance_link',
          recipient: 'Customer',
          subject: 'Deposit payment link',
          status: 'copied by admin',
        }),
      })
    );
  };

  const statusBadgeStyle = (status: QuoteStatus) => {
    switch (status) {
      case 'accepted':
        return 'bg-emerald-50 text-emerald-900 border-emerald-300';
      case 'sent':
        return 'bg-amber-50 text-amber-900 border-amber-300';
      case 'declined':
      case 'expired':
        return 'bg-rose-50 text-rose-800 border-rose-200';
      default:
        return 'bg-[#FAF8F5] text-[#44403C] border-[#D6D3D1]';
    }
  };

  return (
    <div
      className="bg-white rounded-2xl border border-[#E7E5E4] p-5 md:p-6 space-y-4"
      data-testid="quotes-manager-panel"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#E7E5E4]">
        <div>
          <h3 className="font-serif text-xl text-[#1C1917]">
            Saved quotes (
            {hasActiveQuoteFilters ? `${filteredQuotes.length} of ${quotes.length}` : quotes.length})
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#78716C]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by customer, style or number"
              data-testid="quotes-search-input"
              className="w-full pl-8 pr-7 py-1.5 bg-[#FAF8F5] border border-[#E7E5E4] rounded-lg text-xs focus:outline-none focus:border-[#7A5D33]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear the search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[#78716C] hover:text-[#1C1917]"
              >
                &times;
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'draft', 'sent', 'accepted', 'declined'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                data-testid={`quotes-filter-${st}`}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-all cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#1C1917] text-white'
                    : 'bg-[#FAF8F5] text-[#57534E] border border-[#E7E5E4] hover:border-[#A8A29E]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {hasActiveQuoteFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
                setCurrentPage(1);
              }}
              data-testid="quotes-clear-filters-btn"
              className="px-2.5 py-1.5 rounded-lg text-xs text-[#7A5D33] hover:bg-[#FAF8F5] border border-[#E7E5E4] cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {feedbackBanner && (
        <div
          ref={messageRef}
          role={feedbackBanner.tone === 'error' ? 'alert' : 'status'}
          data-testid="quotes-message"
          data-tone={feedbackBanner.tone}
          className={`p-4 rounded-xl border text-xs space-y-2 scroll-my-24 ${
            feedbackBanner.tone === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-[#F0FDF4] border-emerald-300 text-emerald-950'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold">{feedbackBanner.message}</span>
            <button
              type="button"
              onClick={() => setFeedbackBanner(null)}
              className="text-[11px] underline shrink-0 cursor-pointer"
            >
              Close
            </button>
          </div>
          {feedbackBanner.depositLinkUrl && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="px-2.5 py-1 bg-white rounded border border-emerald-200 text-[11px] text-[#7A5D33] break-all select-all">
                {feedbackBanner.depositLinkUrl}
              </span>
              <button
                type="button"
                onClick={handleCopyDepositLink}
                className="px-3 py-2 rounded-lg bg-[#7A5D33] text-white font-semibold text-[11px] flex items-center gap-1 min-h-[44px] cursor-pointer"
              >
                <Copy size={12} />
                <span>{depositLinkCopy === 'copied' ? 'Deposit link copied' : 'Copy deposit link'}</span>
              </button>
              {depositLinkCopy === 'failed' && (
                <span className="text-red-800 font-medium">
                  The link couldn't be copied. Press and hold the link to copy it yourself.
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {quotes.length === 0 && loaded === 'failed' ? (
        <div role="alert" data-testid="quotes-not-loaded" className="py-10 px-4 text-center text-sm text-stone-600 bg-[#FAF8F5] rounded-xl border border-stone-200">
          <AlertCircle size={28} className="mx-auto text-[#8F1D38] mb-3" aria-hidden="true" />
          <p className="font-serif font-bold text-base text-stone-900 mb-1">Your quotes couldn't be loaded</p>
          <p className="mb-4">Nothing has been lost. Check your connection and try again.</p>
          <button
            type="button"
            onClick={fetchQuotes}
            className="min-h-[44px] px-4 rounded-xl bg-[#1C1917] hover:bg-[#7A5D33] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Try again
          </button>
        </div>
      ) : filteredQuotes.length === 0 ? (
        <div className="py-10 px-4 text-center text-sm text-[#78716C] bg-[#FAF8F5] rounded-xl border border-dashed border-[#D6D3D1]">
          {quotes.length > 0
            ? 'No quotes match. Clear the search or pick another status.'
            : loaded === 'yes'
            ? 'No saved quotes yet. Price a bag above, then press “Save custom quote”.'
            : 'Loading your quotes…'}
        </div>
      ) : (
        <div className="space-y-3">
          {paginatedQuotes.map((quote) => {
            const bd = quote.breakdown;
            const addOnsText =
              Array.isArray(bd?.addOns) && bd.addOns.length > 0
                ? bd.addOns
                    .map((a) => `${a.name} (+${dollars(a.amount)})`)
                    .join(', ')
                : 'none';
            const estHours = Number(bd?.estimatedHours ?? quote.estimatedHours ?? 0);
            const hrRate = Number(bd?.hourlyRate ?? quote.hourlyRate ?? 0);
            const laborAmt = Number(bd?.laborCost ?? quote.laborCost ?? 0);
            const shipTimeline = quote.estimatedShipTime || '1–2 weeks';
            const makeTimeText = plainMakeTime(
              bd?.estimatedMakeTimeLabel ||
                quote.estimatedMakeTimeLabel ||
                (estHours > 0
                  ? `About ${hoursText(estHours)} of handwork. Estimated ship time: ${shipTimeline}`
                  : `Estimated ship time: ${shipTimeline}`)
            );
            const customer = customerRealName(quote);
            // Nothing when it isn't an order yet, or when that order was deleted
            const itsOrder = quote.convertedOrderId ? ordersById.get(String(quote.convertedOrderId)) : undefined;
            const itsNumber = numbers.get(String(quote.convertedOrderId));
            const displayStatus: QuoteStatus =
              quote.status === 'expired' ? 'declined' : quote.status;

            return (
              <div
                key={quote.id}
                data-testid={`quote-row-${quote.id}`}
                className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E7E5E4] flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#7A5D33]">
                      {quoteNumber(quote)}
                    </span>
                    <span className={`text-sm ${customer ? 'font-semibold text-[#1C1917]' : 'text-[#78716C]'}`}>
                      {customer || 'No name'}
                    </span>
                    {(quote.customerEmail || quote.customerPhone) && (
                      <span className="text-xs text-[#78716C]">
                        ({[quote.customerEmail, quote.customerPhone].filter(Boolean).join(', ')})
                      </span>
                    )}
                    <select
                      value={displayStatus}
                      onChange={(e) =>
                        handleStatusChange(quote, e.target.value as QuoteStatus)
                      }
                      data-testid={`quote-status-select-${quote.id}`}
                      className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer ${statusBadgeStyle(
                        displayStatus
                      )}`}
                    >
                      <option value="draft">Draft</option>
                      <option value="sent">Sent</option>
                      <option value="accepted">Accepted</option>
                      <option value="declined">Declined</option>
                    </select>
                    {itsOrder && (
                      <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
                        Order #{itsNumber}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#44403C]">
                    <strong>{quote.styleName}</strong> ({dollars(bd?.basePrice)}),{' '}
                    <span className="text-[#7A5D33] font-medium">
                      {quote.yarnDisplayLabel || quote.yarnColorName}
                    </span>
                    {quote.hardwareOption ? `, ${quote.hardwareOption}` : ''}
                    {quote.handleOption ? `, ${quote.handleOption}` : ''}. Add-ons: {addOnsText}.
                    {estHours > 0 && (
                      <>
                        {' '}
                        Labor: {hoursText(estHours)}
                        {hrRate > 0 ? ` × ${dollars(hrRate)} an hour = ${dollars(laborAmt)}` : ''}.
                      </>
                    )}
                  </p>

                  {makeTimeText && (
                    <p
                      className="text-[11px] font-medium text-[#7A5D33]"
                      data-testid={`quote-make-time-${quote.id}`}
                    >
                      {makeTimeText}
                    </p>
                  )}

                  {quote.notes && (
                    <p className="text-[11px] text-[#57534E] italic">
                      Notes: {quote.notes}
                    </p>
                  )}

                  {bd?.overridePrice !== null && bd?.overridePrice !== undefined && (
                    <p className="text-[11px] text-[#92400E]">
                      Final price changed to {dollars(bd.overridePrice)}
                      {bd.overrideReason ? ` (${bd.overrideReason})` : ''}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
                    <span>
                      Total:{' '}
                      <strong className="text-[#1C1917]">
                        {dollars(bd?.finalTotal)}
                      </strong>
                    </span>
                    <span>
                      Deposit due:{' '}
                      <strong className="text-[#7A5D33]">
                        {dollars(bd?.depositDue)}
                      </strong>
                    </span>
                    <span>
                      Balance after deposit:{' '}
                      <strong>{dollars(bd?.balanceAfterDeposit)}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyQuote(quote)}
                    data-testid={`copy-quote-btn-${quote.id}`}
                    className="px-3 py-2 rounded-lg bg-white border border-[#D6D3D1] hover:border-[#1C1917] text-xs font-medium text-[#1C1917] flex items-center gap-1.5 min-h-[44px] cursor-pointer"
                  >
                    <Copy size={13} />
                    <span>
                      {copiedId === quote.id ? 'Quote copied' : 'Copy quote'}
                    </span>
                  </button>

                  {itsOrder ? (
                    <button
                      type="button"
                      onClick={() => onOpenOrder?.(itsOrder)}
                      data-testid={`see-order-btn-${quote.id}`}
                      className="px-3.5 py-2 rounded-lg bg-[#1C1814] hover:bg-[#7A5D33] text-white text-xs font-semibold min-h-[44px] cursor-pointer"
                    >
                      See the order
                    </button>
                  ) : displayStatus === 'accepted' ? (
                    <button
                      type="button"
                      disabled={convertingId === quote.id}
                      onClick={() => handleConvertToOrder(quote)}
                      data-testid={`convert-quote-btn-${quote.id}`}
                      className="px-3.5 py-2 rounded-lg bg-[#1C1814] hover:bg-[#7A5D33] text-white text-xs font-semibold flex items-center gap-1.5 min-h-[44px] disabled:opacity-50 cursor-pointer"
                    >
                      <span>
                        {convertingId === quote.id ? 'Creating the order…' : 'Turn into an order'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(quote, 'accepted')}
                      data-testid={`accept-quote-btn-${quote.id}`}
                      className="px-3 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-medium flex items-center gap-1.5 min-h-[44px] cursor-pointer"
                      title="Mark this quote as accepted. You can then turn it into an order."
                    >
                      <Check size={13} />
                      <span>Mark as accepted</span>
                    </button>
                  )}

                  {deleteAskId === quote.id ? (
                    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Delete this quote?">
                      <span className="text-xs font-medium text-[#1C1917]">Delete this quote?</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuote(quote.id)}
                        data-testid={`confirm-delete-quote-${quote.id}`}
                        className="px-3 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold min-h-[44px] cursor-pointer"
                      >
                        Delete quote
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteAskId(null)}
                        data-testid={`keep-quote-${quote.id}`}
                        className="px-3 py-2 rounded-lg bg-white border border-[#D6D3D1] hover:border-[#1C1917] text-xs font-medium text-[#1C1917] min-h-[44px] cursor-pointer"
                      >
                        Keep
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDeleteAskId(quote.id)}
                      data-testid={`delete-quote-btn-${quote.id}`}
                      aria-label="Delete quote"
                      title="Delete quote"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-lg text-[#78716C] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {filteredQuotes.length > QUOTES_PAGE_SIZE && (
            <div className="pt-3 border-t border-[#E7E5E4] flex items-center justify-between text-xs text-[#78716C]">
              <span>
                Showing {(safeQuotePage - 1) * QUOTES_PAGE_SIZE + 1}&ndash;
                {Math.min(safeQuotePage * QUOTES_PAGE_SIZE, filteredQuotes.length)} of{' '}
                {filteredQuotes.length} quotes
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeQuotePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-[#E7E5E4] bg-white text-[#1C1917] hover:bg-[#FAF8F5] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Previous
                </button>
                <span className="px-1">
                  Page {safeQuotePage} of {totalQuotePages}
                </span>
                <button
                  type="button"
                  disabled={safeQuotePage >= totalQuotePages}
                  onClick={() => setCurrentPage((p) => Math.min(totalQuotePages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-[#E7E5E4] bg-white text-[#1C1917] hover:bg-[#FAF8F5] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};



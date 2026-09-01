import { loadStripe } from '@stripe/stripe-js';
import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAppContext, findMaterial, isDemoRecipe } from '../store';
import { Recipe } from '../types';
import { 
  CheckCircle2, ShoppingBag, Copy, Check, User, Mail, Phone, MapPin, Sparkles, Plus, Minus,
  Link as LinkIcon, ExternalLink, ArrowRight, ArrowLeft, SlidersHorizontal, Layers, Tag, Camera, X, AlertCircle,
  Eye, EyeOff, Lock
} from 'lucide-react';
import { getYarnColorSwatch, cleanCustomerColorName } from '../utils/imageUtils';
import { isPremiumYarn, getMaterialBrandPremium, inferBrand } from '../utils/pricing';
import {
  CLUTCH_PHOTO_HANDLE,
  CLUTCH_PHOTO_NO_HANDLE,
  CLUTCH_PHOTO_SEQUINS,
  CLUTCH_PHOTO_NO_HANDLE_SEQUINS,
  CLUTCH_PHOTO_FRINGE,
  CHELSEA_PHOTO_BEIGE,
  CHELSEA_MINI_PHOTO_BEIGE,
  CHELSEA_DOUBLE_PHOTO_BEIGE,
  SAM_CLUTCH_PHOTO_HANDLE_BEIGE
} from '../utils/clutchVisuals';
import { useDevice } from '../utils/useDevice';
import { Tablet, Smartphone, Sparkle } from 'lucide-react';
import { resolveReadyMadeBagPhoto, resolveReadyMadeBagColor } from '../utils/bagPhotoResolver';
import { cleanImageUrl, handleImageErrorFallback } from '../utils/bagPhotoRegistry';
import { useTheme } from '../context/ThemeContext';
import { ThemeSwitcher, ModeToggle } from './ThemeSwitcher';
import { VipWaitlistModal } from './VipWaitlistModal';
import { VipDropBanner } from './VipDropBanner';
import { SocialFeedGallery } from './SocialFeedGallery';
import { BrandLogo, BrandIconBadge } from './BrandLogo';
import { InteractiveBagVisualizer } from './InteractiveBagVisualizer';
import { BagCareGuideCard } from './BagCareGuideCard';
import { CustomerReviewSubmissionModal } from './CustomerReviewSubmissionModal';
import { Bell, Star, Clock, Bookmark, Calendar, ShieldCheck, Timer } from 'lucide-react';
import { createReservationExpiry, getReservationStatus, findActiveReservationForBag, RESERVATION_HOLD_HOURS } from '../utils/reservations';


interface CustomerOrderPortalProps {
  isStandalone?: boolean;
  onExitStandalone?: () => void;
}

export function CustomerOrderPortal({ isStandalone = false, onExitStandalone }: CustomerOrderPortalProps) {
  const { recipes, materials, orders, addOrder, paymentLink, updateMaterial, hideSoldOutReadyMadeBags: hideSoldOutReadyMade, setHideSoldOutReadyMadeBags: setHideSoldOutReadyMade, openAdminModal, socialPosts } = useAppContext();
  const { mode, currentColors, theme } = useTheme();
  const device = useDevice();
  const [portalMode, setPortalMode] = useState<'commission' | 'ready_made' | 'lookbook' | 'track'>('commission');
  const [activeStep, setActiveStep] = useState<number>(1);
  const [checkoutBag, setCheckoutBag] = useState<any>(null);
  const [reserveBag, setReserveBag] = useState<any>(null);
  const [reservationDeliveryPreference, setReservationDeliveryPreference] = useState<'pickup' | 'shipping' | 'undecided'>('pickup');
  const [reservationNotes, setReservationNotes] = useState<string>('');
  const [readyMadeColorFilter, setReadyMadeColorFilter] = useState<string>('all');

  const readyMadeBags = useMemo(() => {
    return materials
      .filter(m => {
        if (!m || !m.category) return false;
        const c = m.category.toLowerCase().replace(/[^a-z]/g, '');
        return c === 'readymadebags' || c === 'readymadebag' || c === 'readymade' || (c === 'bags' && m.unit === 'bags');
      })
      .sort((a, b) => {
        // 1. Availability first: In-stock (> 0) precedes Sold-Out (<= 0)
        const aAvailable = (a.stock || 0) > 0 ? 1 : 0;
        const bAvailable = (b.stock || 0) > 0 ? 1 : 0;
        if (aAvailable !== bAvailable) {
          return bAvailable - aAvailable;
        }
        // 2. Alphabetical order (A-Z)
        return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      });
  }, [materials]);

  const soldOutReadyMadeCount = useMemo(() => {
    return readyMadeBags.filter(b => (b.stock || 0) <= 0).length;
  }, [readyMadeBags]);

  const availableReadyMadeColors = useMemo(() => {
    const colors = new Set<string>();
    readyMadeBags.forEach(b => {
      const col = resolveReadyMadeBagColor(b, materials);
      if (col.hasColor && col.displayName && col.displayName !== 'As Shown' && col.displayName !== 'Standard') {
        colors.add(col.displayName);
      }
    });
    return Array.from(colors).sort((a, b) => a.localeCompare(b));
  }, [readyMadeBags, materials]);

  const displayedReadyMadeBags = useMemo(() => {
    let list = readyMadeBags;
    if (hideSoldOutReadyMade) {
      list = list.filter(b => (b.stock || 0) > 0);
    }
    if (readyMadeColorFilter !== 'all') {
      list = list.filter(b => {
        const col = resolveReadyMadeBagColor(b, materials);
        return col.displayName.toLowerCase() === readyMadeColorFilter.toLowerCase();
      });
    }
    return list;
  }, [readyMadeBags, hideSoldOutReadyMade, readyMadeColorFilter, materials]);

  // Active Recipes (Deduplicated)
  const activeRecipes = useMemo(() => {
    const valid = recipes.filter(r => !isDemoRecipe(r) && !r.isHidden);
    const deduplicatedMap = new Map();
    for (const r of valid) {
      const lowerName = (r.name || '').trim().toLowerCase();
      if (!deduplicatedMap.has(lowerName)) {
        deduplicatedMap.set(lowerName, r);
      } else {
        if (r.imageUrl && !deduplicatedMap.get(lowerName).imageUrl) {
          deduplicatedMap.set(lowerName, r);
        }
      }
    }
    return Array.from(deduplicatedMap.values()).sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
  }, [recipes]);

  // Group into Families
  const families = useMemo(() => {
    const map = new Map<string, { baseName: string, recipes: Recipe[], mainImage: string }>();
    for (const r of activeRecipes) {
      let base = 'Other';
      const name = r.name.toLowerCase();
      if (name.includes('chelsea')) {
        base = 'Chelsea';
      } else if (name.includes('sam') || name.includes('clutch')) {
        base = 'Sam Clutch';
      } else {
        base = r.name.split(/(w\/|with)/i)[0].trim();
      }
      
      if (!map.has(base)) {
        map.set(base, { baseName: base, recipes: [], mainImage: '' });
      }
      const fam = map.get(base)!;
      fam.recipes.push(r);
      
      // Try to set main image to the base recipe's image
      if (name === base.toLowerCase() && r.imageUrl) {
         fam.mainImage = cleanImageUrl(r.imageUrl);
      }
    }
    // For families without an exact match image, use the first available image
    for (const fam of map.values()) {
      if (!fam.mainImage && fam.recipes.length > 0) {
        const withImg = fam.recipes.find(r => r.imageUrl);
        if (withImg) fam.mainImage = cleanImageUrl(withImg.imageUrl) || '';
      }
      
      // Fallback to default catalog visuals ONLY if no recipe provided a custom photo
      if (!fam.mainImage) {
        if (fam.baseName === 'Chelsea') {
          fam.mainImage = CHELSEA_PHOTO_BEIGE;
        } else if (fam.baseName === 'Sam Clutch') {
          fam.mainImage = CLUTCH_PHOTO_HANDLE;
        }
      }

      // Sort recipes within family so the base one is first
      fam.recipes.sort((a, b) => {
         if (a.name.toLowerCase() === fam.baseName.toLowerCase()) return -1;
         if (b.name.toLowerCase() === fam.baseName.toLowerCase()) return 1;
         return a.name.localeCompare(b.name);
      });
    }
    return Array.from(map.values()).sort((a, b) => a.baseName.localeCompare(b.baseName));
  }, [activeRecipes]);

  // State
  const [selectedFamilyName, setSelectedFamilyName] = useState<string>('');
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>('');

  // Clutch Specific Add-ons & Styling
  const [clutchHandleStyle, setClutchHandleStyle] = useState<'handle' | 'no-handle'>('handle');
  const [clutchSequins, setClutchSequins] = useState(false);
  const [clutchFringe, setClutchFringe] = useState(false);
  
  const [colorMode, setColorMode] = useState<'preset' | 'custom'>('preset');
  const [yarnTierFilter, setYarnTierFilter] = useState<'all' | 'basic' | 'premium'>('all');
  const [selectedYarnId, setSelectedYarnId] = useState<string>('');
  const [customYarnNotes, setCustomYarnNotes] = useState('');
  
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<'shipping' | 'pickup'>('shipping');
  const [shippingFee, setShippingFee] = useState<number>(10); // e.g. 10 for flat rate
  
  // Tracking Portal State
  const [trackOrderId, setTrackOrderId] = useState('');
  const [trackEmail, setTrackEmail] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<any>(null);
  const [trackError, setTrackError] = useState('');
  const [isPortalReviewModalOpen, setIsPortalReviewModalOpen] = useState(false);
  const [portalReviewSuccess, setPortalReviewSuccess] = useState(false);
  
  const [submittedOrder, setSubmittedOrder] = useState<any>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isVipModalOpen, setIsVipModalOpen] = useState(false);

  const openVipModalWithInterest = () => {
    setIsVipModalOpen(true);
  };

  const handleCustomizeFromSocial = (bagName?: string, yarnColor?: string) => {
    setPortalMode('commission');
    if (bagName) {
      const lower = bagName.toLowerCase();
      // Try to find matching family
      const matchingFam = families.find(f => 
        lower.includes(f.baseName.toLowerCase()) || 
        f.recipes.some(r => r.name.toLowerCase().includes(lower))
      );
      if (matchingFam) {
        setSelectedFamilyName(matchingFam.baseName);
        const matchingRecipe = matchingFam.recipes.find(r => r.name.toLowerCase().includes(lower));
        if (matchingRecipe) {
          setSelectedRecipeId(matchingRecipe.id);
        }
      }
    }

    if (yarnColor) {
      const matchingYarn = materials.find(m => 
        (m.category === 'Yarn' || m.unit === 'skeins') && 
        (m.name.toLowerCase().includes(yarnColor.toLowerCase()) || yarnColor.toLowerCase().includes(m.name.toLowerCase()))
      );
      if (matchingYarn) {
        setColorMode('preset');
        setSelectedYarnId(matchingYarn.id);
      } else {
        setColorMode('custom');
        setCustomYarnNotes(`Inspired by lookbook style: ${yarnColor}`);
      }
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Initialize tracking mode if URL has parameters
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'track') {
      setPortalMode('track');
      const oid = params.get('orderId');
      if (oid) setTrackOrderId(oid);
    }
  }, []);

  const handleTrackOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTrackedOrder(null);

    const order = orders.find(o => 
      o.id.toLowerCase() === trackOrderId.trim().toLowerCase() ||
      o.id.slice(-6).toLowerCase() === trackOrderId.trim().toLowerCase()
    );

    if (!order) {
      setTrackError('Order not found. Please check your Order ID.');
      return;
    }

    if (trackEmail && !order.customerContact.toLowerCase().includes(trackEmail.trim().toLowerCase())) {
       setTrackError('The email provided does not match our records for this order.');
       return;
    }

    setTrackedOrder(order);
  };

  // Check if current family is a Clutch
    const getClutchVariantPhoto = (wantNoHandle, wantSequins, wantFringe) => {
    const clutchVariant = activeRecipes.find(r => {
      const lower = r.name.toLowerCase();
      if (!lower.includes('clutch') && !lower.includes('sam')) return false;
      
      const nameHasNoHandle = lower.includes('no handle') || lower.includes('pouch');
      const nameHasSequins = lower.includes('sequin');
      const nameHasFringe = lower.includes('fringe');
      
      if (nameHasNoHandle !== wantNoHandle) return false;
      if (nameHasSequins !== wantSequins) return false;
      if (nameHasFringe !== wantFringe) return false;
      
      return true;
    });

    if (clutchVariant && clutchVariant.imageUrl && clutchVariant.imageUrl.trim() !== '') {
      const cleanVariantImg = cleanImageUrl(clutchVariant.imageUrl);
      if (cleanVariantImg) return cleanVariantImg;
    }
    
    // Fall back to the default hardcoded constants
    if (wantNoHandle) {
      if (wantSequins && wantFringe) return CLUTCH_PHOTO_NO_HANDLE_SEQUINS; // Assuming no fringe combo image in constants
      if (wantSequins) return CLUTCH_PHOTO_NO_HANDLE_SEQUINS;
      if (wantFringe) return CLUTCH_PHOTO_FRINGE; // Needs no handle fringe?
      return CLUTCH_PHOTO_NO_HANDLE;
    } else {
      if (wantSequins && wantFringe) return CLUTCH_PHOTO_SEQUINS;
      if (wantSequins) return CLUTCH_PHOTO_SEQUINS;
      if (wantFringe) return CLUTCH_PHOTO_FRINGE;
      return CLUTCH_PHOTO_HANDLE;
    }
  };

  const isClutchFamily = useMemo(() => {
    const name = (selectedFamilyName || '').toLowerCase();
    return name.includes('clutch') || name.includes('sam');
  }, [selectedFamilyName]);

  // Surcharges from inventory or defaults (Handle / No Handle has $0 surcharge)
  const addonPrices = useMemo(() => {
    const getSurcharge = (keyword: string, fallback: number) => {
      const matched = materials.filter(m => m && m.name && m.name.toLowerCase().includes(keyword.toLowerCase()));
      if (matched.length === 0) return fallback;
      const surcharges = matched.map(m => getMaterialBrandPremium(m));
      return Math.max(...surcharges);
    };
    return {
      sequins: getSurcharge('sequins', 20),
      fringe: getSurcharge('fringe', 10),
    };
  }, [materials]);

  // Clutch Add-ons total (handle vs no handle does not increase price)
  const clutchAddonsTotal = useMemo(() => {
    if (!isClutchFamily) return 0;
    let total = 0;
    if (clutchSequins) total += addonPrices.sequins;
    if (clutchFringe) total += addonPrices.fringe;
    return total;
  }, [isClutchFamily, clutchSequins, clutchFringe, addonPrices]);

  // List of active add-on names for display
  const activeClutchAddons = useMemo(() => {
    if (!isClutchFamily) return [];
    const list: { name: string; price: number; icon: string }[] = [];
    if (clutchSequins) list.push({ name: 'Sequins', price: addonPrices.sequins, icon: '✨' });
    if (clutchFringe) list.push({ name: 'Fringe', price: addonPrices.fringe, icon: '🌿' });
    return list;
  }, [isClutchFamily, clutchSequins, clutchFringe, addonPrices]);

  // Initialize
  useEffect(() => {
    if (!selectedFamilyName && families.length > 0) {
      const initialFamily = families[0];
      setSelectedFamilyName(initialFamily.baseName);
      if (initialFamily.recipes.length > 0) {
        setSelectedRecipeId(initialFamily.recipes[0].id);
      }
    }
  }, [families, selectedFamilyName]);

  const handleSelectFamily = (familyName: string) => {
    setSelectedFamilyName(familyName);
    const fam = families.find(f => f.baseName === familyName);
    if (fam && fam.recipes.length > 0) {
       setSelectedRecipeId(fam.recipes[0].id);
    }
  };

  const selectedFamily = useMemo(() => {
    return families.find(f => f.baseName === selectedFamilyName) || null;
  }, [families, selectedFamilyName]);

  const selectedRecipe = useMemo(() => {
    return activeRecipes.find(r => r.id === selectedRecipeId) || null;
  }, [activeRecipes, selectedRecipeId]);

  // Dynamic configured name
  const configuredBagTitle = useMemo(() => {
    if (!selectedRecipe) return 'Select a Model';
    if (isClutchFamily) {
      const baseName = selectedFamily?.baseName || 'Sam Clutch';
      const handleTag = clutchHandleStyle === 'no-handle' ? ' (No Handle)' : '';
      if (activeClutchAddons.length === 0) {
        return `${baseName}${handleTag}`;
      }
      const addonsStr = activeClutchAddons.map(a => a.name.replace('Sparkle ', '').replace('Boho ', '')).join(' + ');
      return `${baseName}${handleTag} (w/ ${addonsStr})`;
    }
    return selectedRecipe.name;
  }, [selectedRecipe, isClutchFamily, selectedFamily, activeClutchAddons, clutchHandleStyle]);

  // Extract yarns and separate Basic vs Premium
  const availableYarns = useMemo(() => {
    return materials
      .filter(m => m.category === 'Yarn' || m.unit === 'skeins' || m.name.toLowerCase().includes('yarn'))
      .sort((a, b) => cleanCustomerColorName(a.name).localeCompare(cleanCustomerColorName(b.name), undefined, { sensitivity: 'base' }));
  }, [materials]);

  const displayedYarns = availableYarns;

  const { basicYarns, premiumYarns } = useMemo(() => {
    const basic: typeof materials = [];
    const premium: typeof materials = [];
    displayedYarns.forEach(y => {
      if (isPremiumYarn(y)) {
        premium.push(y);
      } else {
        basic.push(y);
      }
    });
    return { basicYarns: basic, premiumYarns: premium };
  }, [displayedYarns]);

  // Currently selected yarn object & premium calculations
  const selectedYarn = useMemo(() => {
    return availableYarns.find(m => m.id === selectedYarnId) || null;
  }, [availableYarns, selectedYarnId]);

  const selectedYarnPremium = useMemo(() => {
    if (colorMode === 'custom' || !selectedYarn) return 0;
    return getMaterialBrandPremium(selectedYarn);
  }, [colorMode, selectedYarn]);

  const isSelectedYarnPremium = useMemo(() => {
    return selectedYarn ? isPremiumYarn(selectedYarn) : false;
  }, [selectedYarn]);

  // Set default yarn
  useEffect(() => {
    if (!selectedYarnId && availableYarns.length > 0) {
      setSelectedYarnId(availableYarns[0].id);
    }
  }, [availableYarns, selectedYarnId]);

  const currentYarnColorSummary = useMemo(() => {
    if (colorMode === 'custom') return `Custom Request: ${customYarnNotes}`;
    const y = selectedYarn;
    return y ? cleanCustomerColorName(y.name) : 'Standard';
  }, [colorMode, customYarnNotes, selectedYarn]);

  // Compute Active Display Photo
  const activeDisplayPhoto = useMemo(() => {
    if (!selectedRecipe) return '';

    if (isClutchFamily) {
      // 1. First try to find an exact matching recipe variant among the activeRecipes
      const wantNoHandle = clutchHandleStyle === 'no-handle';
      const clutchVariant = activeRecipes.find(r => {
        const lower = r.name.toLowerCase();
        if (!lower.includes('clutch') && !lower.includes('sam')) return false;
        
        const nameHasNoHandle = lower.includes('no handle') || lower.includes('pouch');
        const nameHasSequins = lower.includes('sequin');
        const nameHasFringe = lower.includes('fringe');
        
        if (nameHasNoHandle !== wantNoHandle) return false;
        if (nameHasSequins !== clutchSequins) return false;
        if (nameHasFringe !== clutchFringe) return false;
        
        return true;
      });

      if (clutchVariant && clutchVariant.imageUrl && clutchVariant.imageUrl.trim() !== '') {
        const cleanVariantImg = cleanImageUrl(clutchVariant.imageUrl);
        if (cleanVariantImg) return cleanVariantImg;
      }
      
      // If we couldn't find a variant with an image, check if the base recipe has an image
      if (selectedRecipe.imageUrl && selectedRecipe.imageUrl.trim() !== '') {
        const clean = cleanImageUrl(selectedRecipe.imageUrl);
        if (clean) return clean;
      }

      // 2. Fall back to the default hardcoded constants
      if (clutchHandleStyle === 'no-handle') {
        if (clutchSequins && clutchFringe) return CLUTCH_PHOTO_NO_HANDLE_SEQUINS;
        if (clutchSequins) return CLUTCH_PHOTO_NO_HANDLE_SEQUINS;
        if (clutchFringe) return CLUTCH_PHOTO_FRINGE;
        return CLUTCH_PHOTO_NO_HANDLE;
      } else {
        if (clutchSequins && clutchFringe) return CLUTCH_PHOTO_SEQUINS;
        if (clutchSequins) return CLUTCH_PHOTO_SEQUINS;
        if (clutchFringe) return CLUTCH_PHOTO_FRINGE;
        return CLUTCH_PHOTO_HANDLE;
      }
    }

    // If the recipe has an authentic photo or Imgur link, ALWAYS prioritize and use it
    if (selectedRecipe.imageUrl && selectedRecipe.imageUrl.trim() !== '') {
      const clean = cleanImageUrl(selectedRecipe.imageUrl);
      if (clean) return clean;
    }

    const recipeNameLower = selectedRecipe.name.toLowerCase();
    if (recipeNameLower.includes('chelsea')) {
      if (recipeNameLower.includes('mini')) return CHELSEA_MINI_PHOTO_BEIGE;
      if (recipeNameLower.includes('double')) return CHELSEA_DOUBLE_PHOTO_BEIGE;
      return CHELSEA_PHOTO_BEIGE;
    }

    return cleanImageUrl(selectedRecipe.imageUrl) || '';
  }, [selectedRecipe, activeRecipes, isClutchFamily, clutchSequins, clutchFringe, clutchHandleStyle]);

  const activeColorSwatch = useMemo(() => {
    if (colorMode === 'preset' && selectedYarnId) {
      const yarn = availableYarns.find(y => y.id === selectedYarnId);
      if (yarn) {
        if (yarn.imageUrl) {
          return { bg: `url("${cleanImageUrl(yarn.imageUrl)}")`, border: '#d6d3d1', isPattern: true };
        }
        return getYarnColorSwatch(yarn.name);
      }
    }
    return { bg: '', border: '' };
  }, [colorMode, selectedYarnId, availableYarns]);


  // Compute Base Price
  const basePrice = useMemo(() => {
    if (!selectedRecipe) return 0;
    return typeof selectedRecipe.retailPrice === 'number' ? selectedRecipe.retailPrice : (parseFloat(String(selectedRecipe.retailPrice)) || 0);
  }, [selectedRecipe]);

  // Compute Final Price (including base + clutch add-ons + yarn premium surcharge)
  const finalPrice = useMemo(() => {
    const addons = isClutchFamily ? clutchAddonsTotal : 0;
    return basePrice + addons + selectedYarnPremium;
  }, [basePrice, isClutchFamily, clutchAddonsTotal, selectedYarnPremium]);

  const handleCopyLink = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('mode', 'order');
    navigator.clipboard.writeText(url.toString());
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecipe) return;
    
    let colorName = '';
    let yarnTierInfo = 'Basic (Standard)';
    if (colorMode === 'custom') {
      colorName = `Custom: ${customYarnNotes.trim()}`;
      yarnTierInfo = 'Custom Yarn Request';
    } else {
      const y = selectedYarn;
      colorName = y ? cleanCustomerColorName(y.name) : 'Standard';
      if (y) {
        const prem = getMaterialBrandPremium(y);
        const yBrand = y.brand || inferBrand(y);
        yarnTierInfo = prem > 0 
          ? `Premium Tier (+${prem.toFixed(2)}${yBrand ? ` | ${yBrand}` : ''})` 
          : `Basic Tier (Included${yBrand ? ` | ${yBrand}` : ''})`;
      }
    }

    const configurationNotesList: string[] = [];
    if (isClutchFamily) {
      const handleNote = clutchHandleStyle === 'no-handle' ? 'Handle: No Handle (Pouch)' : 'Handle: Top Handle';
      configurationNotesList.push(handleNote);
      const addonNotes = activeClutchAddons.length > 0
        ? `Add-ons: ${activeClutchAddons.map(a => `${a.name} (+${a.price})`).join(', ')}`
        : 'Add-ons: None';
      configurationNotesList.push(addonNotes);
    }
    configurationNotesList.push(`Yarn Tier: ${yarnTierInfo}`);

    let finalNotes = configurationNotesList.join(' | ');
    if (orderNotes.trim()) {
      finalNotes = `${finalNotes} | Notes: ${orderNotes.trim()}`;
    }

    // Build actualMaterials based on customer selection and proper gram auto-calculation
    const computedActualMaterials = selectedRecipe.materials.map(rm => {
      const mat = materials.find(m => m.id === rm.materialId);
      const isYarn = mat ? (mat.category === 'Yarn' || mat.unit === 'skeins' || mat.name.toLowerCase().includes('yarn')) : rm.roleName?.toLowerCase().includes('yarn');
      
      let newMaterialId = rm.materialId;
      if (isYarn && selectedYarn && colorMode !== 'custom') {
        newMaterialId = selectedYarn.id; // overwrite with the exact yarn they chose
      }
      
      let newQuantity = Number(rm.quantity) || 1;
      
      // Auto-calculate exact quantity required for the chosen yarn
      const targetMat = materials.find(m => m.id === newMaterialId);
      const originalMat = materials.find(m => m.id === rm.materialId);

      if (targetMat && (targetMat.category === 'Yarn' || targetMat.unit === 'skeins' || targetMat.name.toLowerCase().includes('yarn'))) {
         const origMatNameLower = (originalMat?.name || '').toLowerCase();
         const origGramsPerSkein = originalMat?.gramsPerUnit || (origMatNameLower.includes('leopard') || origMatNameLower.includes('800g') ? 800 : (origMatNameLower.includes('burgundy') || origMatNameLower.includes('burgandy') || origMatNameLower.includes('400g') ? 400 : 200));
         
         const grams = newQuantity * origGramsPerSkein;

         const matNameLower = (targetMat.name || '').toLowerCase();
         const gramsPerSkein = targetMat.gramsPerUnit || (matNameLower.includes('leopard') || matNameLower.includes('800g') ? 800 : (matNameLower.includes('burgundy') || matNameLower.includes('burgandy') || matNameLower.includes('400g') ? 400 : 200));
         
         newQuantity = Number((grams / gramsPerSkein).toFixed(2));
      }
      
      return {
        materialId: newMaterialId,
        quantity: newQuantity,
        roleName: rm.roleName
      };
    });

    const contactValue = customerContact.trim() || customerEmail.trim() || 'Not Provided';
    const finalOrderNotes = [
      finalNotes,
      deliveryMethod === 'shipping' && shippingAddress.trim() ? `Shipping Address: ${shippingAddress.trim()}` : '',
      deliveryMethod === 'pickup' ? 'Delivery: Local Pickup' : ''
    ].filter(Boolean).join(' | ');

    const createdOrder = addOrder({
      recipeId: selectedRecipe.id,
      status: 'Placed',
      customerName: customerName.trim() || 'Anonymous Customer',
      customerContact: contactValue,
      customerEmail: customerEmail.trim() || (customerContact.includes('@') ? customerContact.trim() : undefined),
      shippingAddress: deliveryMethod === 'shipping' ? shippingAddress.trim() : undefined,
      yarnColorName: colorName,
      actualMaterials: computedActualMaterials, 
      notes: finalOrderNotes,
      source: 'online',
      deliveryMethod,
      shippingFee
    });

    const stripeSuccess = await handleStripePayment(
      {
        name: configuredBagTitle,
        price: finalPrice + shippingFee,
        image: activeDisplayPhoto?.startsWith('http') ? activeDisplayPhoto : undefined,
      },
      createdOrder.id,
      createdOrder
    );
    if (stripeSuccess) return;

    setSubmittedOrder({
      orderId: createdOrder.id,
      recipeName: configuredBagTitle,
      basePrice,
      yarnPremium: selectedYarnPremium,
      yarnTier: isSelectedYarnPremium ? 'Premium' : 'Basic',
      price: finalPrice + shippingFee,
      yarnColor: colorName,
      customerName: customerName.trim(),
      customerContact: contactValue,
      customerEmail: customerEmail.trim(),
      shippingAddress: deliveryMethod === 'shipping' ? shippingAddress.trim() : undefined,
      imageUrl: activeDisplayPhoto,
      addons: activeClutchAddons,
      deliveryMethod,
      shippingFee,
      status: 'Placed'
    });
    
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  
  const handleStripePayment = async (orderItem: any, orderId: string, orderData: any) => {
    try {
      const stripePubKey = (import.meta as any).env.VITE_STRIPE_PUBLIC_KEY || 'pk_live_51U9SckBYq8fcg4lVQUA0l4qqAwn79Dh5zcPUQo5ngKavERzhI8VUCwnpNKb6VkjS4fLYqLLT1blpWD0GM0G7vnTV00mJbPcfVT';
      if (!stripePubKey) return false; // Fallback to normal flow if no stripe

      const response = await fetch('/api/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: [orderItem],
          successUrl: `${window.location.origin}/?orderSuccess=${orderId}`,
          cancelUrl: `${window.location.origin}/`,
        }),
      });

      const session = await response.json();
      if (session.error) {
        console.error('Stripe error:', session.error);
        return false;
      }

      if (session.url) {
        window.location.href = session.url;
        return true;
      }
      return false;
    } catch (e) {
      console.error('Failed to initiate stripe checkout', e);
      return false;
    }
  };

  const handleReadyMadeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutBag) return;

    if (deliveryMethod === 'shipping') {
      if (!customerEmail.trim()) {
        alert('Please provide your email address for shipping tracking.');
        return;
      }
      if (!shippingAddress.trim()) {
        alert('Please provide your shipping address.');
        return;
      }
    }

    const finalPrice = ((checkoutBag?.retailSurcharge || 0) > 0 ? (checkoutBag?.retailSurcharge || 0) : (checkoutBag?.unitCost || 0));
    const initialStatus = deliveryMethod === 'pickup' ? 'Unpaid Complete' : 'Placed';
    const contactValue = customerContact.trim() || customerEmail.trim() || 'Not Provided';
    const orderNote = deliveryMethod === 'pickup'
      ? `Ready-Made Bag Purchase: ${checkoutBag.name} (Local Pickup - Ready for Pickup)`
      : `Ready-Made Bag Purchase: ${checkoutBag.name} (Ship to: ${shippingAddress.trim()})`;

    const checkoutColorInfo = resolveReadyMadeBagColor(checkoutBag, materials);

    const createdOrder = addOrder({
      recipeId: checkoutBag.id, // We use the bag's ID as the recipeId since it's a unique item
      status: initialStatus,
      customerName: customerName.trim() || 'Anonymous Customer',
      customerContact: contactValue,
      customerEmail: customerEmail.trim() || (customerContact.includes('@') ? customerContact.trim() : undefined),
      shippingAddress: deliveryMethod === 'shipping' ? shippingAddress.trim() : undefined,
      yarnColorName: checkoutColorInfo.displayName || 'As Shown',
      notes: orderNote,
      customPrice: finalPrice,
      source: 'online',
      deliveryMethod,
      shippingFee
    });

    // Mark the bag as sold (decrement stock)
    updateMaterial(checkoutBag.id, { stock: Math.max(0, checkoutBag.stock - 1) });

    const resolvedPhoto = resolveReadyMadeBagPhoto(checkoutBag, recipes, materials);

    const rPriceFixed = ((checkoutBag?.retailSurcharge || 0) > 0 ? (checkoutBag?.retailSurcharge || 0) : (checkoutBag?.unitCost || 0));
    const stripeSuccessRM = await handleStripePayment(
      {
        name: checkoutBag.name,
        price: rPriceFixed + shippingFee,
        image: checkoutBag.imageUrl?.startsWith('http') ? checkoutBag.imageUrl : undefined,
      },
      createdOrder.id,
      createdOrder
    );
    if (stripeSuccessRM) return;

    setSubmittedOrder({
      orderId: createdOrder.id,
      recipeName: checkoutBag.name,
      basePrice: finalPrice,
      yarnPremium: 0,
      yarnTier: 'Basic',
      price: finalPrice + shippingFee,
      yarnColor: 'As Shown',
      customerName: customerName.trim(),
      customerContact: contactValue,
      customerEmail: customerEmail.trim(),
      shippingAddress: deliveryMethod === 'shipping' ? shippingAddress.trim() : undefined,
      imageUrl: resolvedPhoto.imageUrl,
      addons: [],
      deliveryMethod,
      shippingFee,
      status: initialStatus
    });

    setCheckoutBag(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReservationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reserveBag) return;

    if (!customerName.trim()) {
      alert('Please enter your full name to reserve this bag.');
      return;
    }
    const contactValue = customerContact.trim() || customerEmail.trim();
    if (!contactValue) {
      alert('Please provide an email or phone / Instagram handle so we can hold this bag for you.');
      return;
    }

    const finalPrice = ((reserveBag?.retailSurcharge || 0) > 0 ? (reserveBag?.retailSurcharge || 0) : (reserveBag?.unitCost || 0));
    const expiresAt = createReservationExpiry(48);
    const colorInfo = resolveReadyMadeBagColor(reserveBag, materials);

    const deliveryNote = reservationDeliveryPreference === 'shipping'
      ? `Delivery Preference: Shipping (${shippingAddress.trim() || 'Address to be confirmed'})`
      : reservationDeliveryPreference === 'pickup'
        ? 'Delivery Preference: Free Local Pickup'
        : 'Delivery Preference: Undecided / Discuss during hold';

    const noteSegments = [
      `⏳ 48-HOUR HOLD RESERVATION: Exclusively reserved for ${customerName.trim()} until ${new Date(expiresAt).toLocaleString()}`,
      deliveryNote,
      reservationNotes.trim() ? `Customer Note: ${reservationNotes.trim()}` : ''
    ].filter(Boolean);

    const fee = reservationDeliveryPreference === 'shipping' ? 10 : 0;

    const createdOrder = addOrder({
      recipeId: reserveBag.id,
      status: 'Unpaid Complete',
      customerName: customerName.trim(),
      customerContact: contactValue,
      customerEmail: customerEmail.trim() || (customerContact.includes('@') ? customerContact.trim() : undefined),
      shippingAddress: reservationDeliveryPreference === 'shipping' && shippingAddress.trim() ? shippingAddress.trim() : undefined,
      yarnColorName: colorInfo.displayName || 'As Shown',
      notes: noteSegments.join(' | '),
      customPrice: finalPrice,
      source: 'online',
      deliveryMethod: reservationDeliveryPreference === 'shipping' ? 'shipping' : 'pickup',
      shippingFee: fee,
      isReservation: true,
      reservationExpiresAt: expiresAt,
      reservationStatus: 'active',
      reservationNotes: reservationNotes.trim() || undefined
    });

    // Mark as reserved by decrementing stock
    updateMaterial(reserveBag.id, { stock: Math.max(0, (reserveBag.stock || 1) - 1) });

    const resolvedPhoto = resolveReadyMadeBagPhoto(reserveBag, recipes, materials);

    setSubmittedOrder({
      orderId: createdOrder.id,
      recipeName: reserveBag.name,
      basePrice: finalPrice,
      yarnPremium: 0,
      yarnTier: 'Basic',
      price: finalPrice + fee,
      yarnColor: colorInfo.displayName || 'As Shown',
      customerName: customerName.trim(),
      customerContact: contactValue,
      customerEmail: customerEmail.trim(),
      shippingAddress: reservationDeliveryPreference === 'shipping' ? shippingAddress.trim() : undefined,
      imageUrl: resolvedPhoto.imageUrl,
      addons: [],
      deliveryMethod: reservationDeliveryPreference === 'shipping' ? 'shipping' : 'pickup',
      shippingFee: fee,
      status: 'Unpaid Complete',
      isReservation: true,
      reservationExpiresAt: expiresAt
    });

    setReserveBag(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (submittedOrder) {
    const trackingUrl = typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?mode=track&orderId=${submittedOrder.orderId}`
      : '';

    const reservationStatus = submittedOrder.isReservation ? getReservationStatus(submittedOrder) : null;

    return (
      <div className="min-h-screen bg-stone-50 text-stone-900 flex items-center justify-center p-4 sm:p-6 transition-colors">
        <div className="bg-white rounded-2xl shadow-xl border border-stone-200/80 max-w-md w-full p-6 sm:p-8 text-center space-y-6">
          <div className="flex justify-end -mt-2 -mr-2">
            <ModeToggle />
          </div>

          <div className="flex justify-center mb-2">
            <BrandLogo variant="full" size="md" />
          </div>
          
          {submittedOrder.isReservation ? (
            <div className="w-16 h-16 bg-amber-500/15 text-amber-600 rounded-full flex items-center justify-center mx-auto shadow-sm ring-8 ring-amber-500/10">
              <Clock size={34} className="text-amber-600 animate-pulse" />
            </div>
          ) : (
            <div className="w-16 h-16 bg-emerald-500/15 text-emerald-500 rounded-full flex items-center justify-center mx-auto shadow-sm ring-8 ring-emerald-500/10">
              <CheckCircle2 size={36} className="text-emerald-500" />
            </div>
          )}

          <div>
            <h2 className="text-3xl font-serif tracking-tight text-stone-900 mb-2">
              {submittedOrder.isReservation ? 'Bag Reserved for 48 Hours!' : 'Order Received!'}
            </h2>
            <p className="text-stone-500 text-sm">
              {submittedOrder.isReservation
                ? `Thank you, ${submittedOrder.customerName || 'friend'}! We have set aside your ${submittedOrder.recipeName} on exclusive hold.`
                : `Thank you, ${submittedOrder.customerName || 'friend'}. We have received your request for a ${submittedOrder.recipeName}.`}
            </p>
          </div>
          
          {submittedOrder.isReservation && (
            <div className="bg-amber-50/90 border border-amber-300/80 rounded-xl p-4 text-left space-y-2 shadow-xs">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                <Timer size={16} className="text-amber-700 shrink-0" />
                <span>Complimentary 48-Hour Hold Active</span>
              </div>
              <p className="text-xs text-amber-800 leading-relaxed">
                This one-of-a-kind bag is held exclusively under your name. No upfront payment was required today.
              </p>
              <div className="mt-2 pt-2 border-t border-amber-200/70 flex items-center justify-between text-xs font-semibold text-amber-950">
                <span>Hold Expires:</span>
                <span className="bg-white/80 px-2 py-0.5 rounded border border-amber-300/60 font-mono">
                  {reservationStatus?.formattedExpiryDate || '48 Hours from now'}
                </span>
              </div>
            </div>
          )}

          <div className="bg-stone-50 p-5 rounded-xl border border-stone-200/70 text-left space-y-3 shadow-inner">
             {submittedOrder.imageUrl && (
                <div className="w-full h-48 rounded-xl overflow-hidden mb-4 bg-stone-100/60 border border-stone-200/80">
                  <img 
                    src={submittedOrder.imageUrl || undefined} 
                    alt={submittedOrder.recipeName} 
                    className="w-full h-full object-contain object-center scale-[1.15]"
                    referrerPolicy="no-referrer"
                    onError={handleImageErrorFallback}
                  />
                </div>
             )}
             <div className="flex justify-between items-center text-sm">
                <span className="text-stone-500 font-medium">{submittedOrder.isReservation ? 'Hold Reference #' : 'Order Number'}</span>
                <span className="font-mono font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200/70 text-xs">
                  #{submittedOrder.orderId ? submittedOrder.orderId.slice(-6).toUpperCase() : 'PENDING'}
                </span>
             </div>
             <div className="flex justify-between items-center text-sm">
                <span className="text-stone-500 font-medium">Model</span>
                <span className="font-semibold text-stone-900">{submittedOrder.recipeName}</span>
             </div>
             <div className="flex justify-between items-center text-sm">
                <span className="text-stone-500 font-medium">Colorway</span>
                <div className="text-right">
                  <span className="font-semibold text-stone-900 block truncate max-w-[170px]">{submittedOrder.yarnColor}</span>
                  <span className={`text-[11px] font-medium inline-block ${submittedOrder.yarnTier === 'Premium' ? 'text-amber-600 font-bold' : 'text-stone-500'}`}>
                    {submittedOrder.yarnTier === 'Premium' ? `✨ Premium Tier (+${submittedOrder.yarnPremium.toFixed(2)})` : '🧶 Basic Tier (Included)'}
                  </span>
                </div>
             </div>
             {submittedOrder.addons && submittedOrder.addons.length > 0 && (
               <div className="flex justify-between items-start text-sm pt-1 border-t border-stone-200/60">
                 <span className="text-stone-500 font-medium">Add-ons</span>
                 <span className="font-medium text-stone-800 text-right text-xs">
                   {submittedOrder.addons.map((a: any) => `${a.name} (+${a.price})`).join(', ')}
                 </span>
               </div>
             )}
             <div className="flex justify-between items-center text-sm pt-1 border-t border-stone-200/60">
               <span className="text-stone-500 font-medium">Fulfillment</span>
               <span className="font-semibold text-stone-900 flex items-center gap-1 text-xs">
                 {submittedOrder.deliveryMethod === 'pickup' ? (
                   <span className="text-emerald-700 font-bold flex items-center gap-1">
                     <ShoppingBag size={13} /> Local Pickup (Free)
                   </span>
                 ) : (
                   <span className="text-stone-800 flex items-center gap-1">
                     <MapPin size={13} /> Shipping (+$10.00)
                   </span>
                 )}
               </span>
             </div>
             {submittedOrder.shippingAddress && (
               <div className="text-xs text-stone-600 bg-white p-2.5 rounded-lg border border-stone-200/70">
                 <span className="font-bold text-stone-700 block mb-0.5">Shipping To:</span>
                 {submittedOrder.shippingAddress}
               </div>
             )}
             <div className="flex justify-between items-center text-sm pt-1 border-t border-stone-200/60">
               <span className="text-stone-500 font-medium">{submittedOrder.isReservation ? 'Hold Status' : 'Order Status'}</span>
               <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                 submittedOrder.isReservation
                   ? 'bg-amber-100 text-amber-900 border border-amber-300'
                   : submittedOrder.status === 'Unpaid Complete'
                     ? 'bg-amber-100 text-amber-900 border border-amber-300'
                     : 'bg-blue-50 text-blue-800 border border-blue-200'
               }`}>
                 {submittedOrder.isReservation ? 'Active 48h Hold' : (submittedOrder.status || 'Placed')}
               </span>
             </div>
             <div className="flex justify-between items-center text-sm pt-2 border-t border-stone-200">
                <span className="text-stone-700 font-bold">{submittedOrder.isReservation ? 'Amount Due Upon Pickup/Checkout' : 'Total'}</span>
                <span className="text-base font-bold text-stone-900">${submittedOrder.price.toFixed(2)}</span>
             </div>
          </div>

          {submittedOrder.status === 'Unpaid Complete' && !submittedOrder.isReservation && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-xl text-xs text-left">
              <strong>📍 Ready for Pickup:</strong> Your ready-made bag is handcrafted and set aside! You can pay in person upon pickup or via the link below.
            </div>
          )}

          <div className="space-y-2.5">
            {paymentLink ? (
              <a 
                href={paymentLink} 
                target="_blank" 
                rel="noopener noreferrer"
                className="w-full py-3.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold shadow-md transition-colors flex items-center justify-center gap-2 cursor-pointer no-underline block"
              >
                <span>{submittedOrder.isReservation ? 'Pay Online Now (Optional)' : 'Pay to Complete Order'}</span>
                <ExternalLink size={16} />
              </a>
            ) : (
              <div className="text-xs text-stone-500 bg-stone-100/70 p-3 rounded-lg border border-stone-200 leading-relaxed">
                {submittedOrder.isReservation
                  ? 'Payment is not required now. You can pay upon pickup or finalize details directly with the artist.'
                  : 'Payment is not collected here. We will contact you to confirm details and finalize!'}
              </div>
            )}
            
            <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
              onClick={() => {
                if (window.history && window.history.pushState) {
                  const url = new URL(window.location.href);
                  url.searchParams.set('mode', 'track');
                  url.searchParams.set('orderId', submittedOrder.orderId);
                  window.history.pushState({}, '', url.toString());
                  window.dispatchEvent(new Event('popstate'));
                }
              }}
              className="w-full py-3.5 rounded-xl bg-purple-700 hover:bg-purple-600 text-white font-semibold shadow-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{submittedOrder.isReservation ? 'View Live Hold Countdown & Tracker' : 'Track Order Status'}</span>
              <ArrowRight size={16} />
            </motion.button>

            <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
              onClick={() => {
                navigator.clipboard.writeText(trackingUrl);
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 2500);
              }}
              className="w-full py-2.5 rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 font-medium text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
            >
              {copiedLink ? (
                <>
                  <Check size={15} className="text-emerald-500" />
                  <span className="text-emerald-600 font-semibold">Hold Link Copied!</span>
                </>
              ) : (
                <>
                  <LinkIcon size={15} className="text-stone-400" />
                  <span>Copy Reference Link</span>
                </>
              )}
            </motion.button>
          </div>
          
          <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout 
            onClick={() => setSubmittedOrder(null)} 
            className="w-full py-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-medium text-sm transition-colors cursor-pointer"
          >
            Return to Boutique
          </motion.button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 pb-20 font-sans selection:bg-stone-200">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-stone-200 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <BrandIconBadge size={42} />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-serif tracking-tight text-stone-900 leading-tight">Hook & Chain</h1>
                {device.isIPad && (
                  <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 text-[10px] font-bold border border-purple-200">
                    <Tablet size={10} />
                    <span>iPad Mode</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-500 font-medium">Custom Bag Builder & Ready-Made Collection</p>
            </div>
          </div>
          
          <div className="hidden sm:flex bg-stone-200/70 dark:bg-stone-900 p-1 rounded-xl shadow-inner border border-stone-300/60 dark:border-stone-800">
             <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
               type="button"
               onClick={() => setPortalMode('commission')}
               className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                 portalMode === 'commission'
                   ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-white shadow-sm border border-stone-200/80 dark:border-stone-700'
                   : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
               }`}
             >
               <span>🧶</span>
               <span>Commissioned Bags</span>
             </motion.button>
             <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
               type="button"
               onClick={() => setPortalMode('ready_made')}
               className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                 portalMode === 'ready_made'
                   ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-white shadow-sm border border-stone-200/80 dark:border-stone-700'
                   : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
               }`}
             >
               <span>🛍️</span>
               <span>Ready-Made Bags</span>
               {readyMadeBags.length > 0 && (
                 <span className={`ml-1 text-xs px-1.5 py-0.2 rounded-full font-bold ${
                   portalMode === 'ready_made' 
                     ? 'bg-stone-200 dark:bg-stone-700 text-stone-800 dark:text-stone-200' 
                     : 'bg-stone-200 dark:bg-stone-800 text-stone-600 dark:text-stone-400'
                 }`}>
                   {readyMadeBags.length}
                 </span>
               )}
             </motion.button>
             {socialPosts.length > 0 && (
               <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                 type="button"
                 onClick={() => setPortalMode('lookbook')}
                 className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                   portalMode === 'lookbook'
                     ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-white shadow-sm border border-stone-200/80 dark:border-stone-700'
                     : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                 }`}
               >
                 <span>✨</span>
                 <span>Inspiration</span>
               </motion.button>
             )}
             <button
               type="button"
               onClick={() => setPortalMode('track')}
               className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                 portalMode === 'track'
                   ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-white shadow-sm border border-stone-200/80 dark:border-stone-700'
                   : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
               }`}
             >
               <span>📦</span>
               <span>Track Order</span>
             </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">

             <button
              type="button"
              onClick={openAdminModal}
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-300 transition-colors cursor-pointer"
              title="Studio Access"
             >
               <Lock size={18} />
             </button>
             <button
               type="button"
               onClick={() => openVipModalWithInterest()}
               className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white dark:bg-stone-100 dark:hover:bg-white dark:text-stone-900 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-md active:scale-95 cursor-pointer min-h-[40px]"
               title="Join Mailing List"
             >
               <Bell size={15} />
               <span>Mailing List</span>
             </button>
             
             <ModeToggle />

             <button 
                onClick={handleCopyLink}
                className="hidden sm:flex items-center gap-2 px-3.5 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer shadow-sm min-h-[40px]"
                title="Copy customer storefront link"
             >
                {copiedLink ? <Check size={16} className="text-emerald-500" /> : <Copy size={16} />}
                <span>{copiedLink ? 'Link Copied!' : 'Share Store'}</span>
             </button>

             {!isStandalone && (
               <div className="text-xs font-semibold px-2.5 py-1 bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400 border border-stone-200 dark:border-stone-700 rounded-lg hidden lg:block">
                 Admin Preview Mode
               </div>
             )}
          </div>
        </div>

        {/* Mobile Sub-Navigation for iPhone & Mobile Browsers */}
        <div className="sm:hidden px-3 py-2 bg-stone-100 dark:bg-stone-900 border-t border-stone-200 dark:border-stone-800 flex gap-2 overflow-x-auto snap-x no-scrollbar">
          <button
            type="button"
            onClick={() => setPortalMode('commission')}
            className={`flex-1 min-w-fit px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 min-h-[44px] cursor-pointer snap-start ${
              portalMode === 'commission'
                ? 'bg-stone-900 text-white shadow-sm'
                : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-50'
            }`}
          >
            <span>🧶</span>
            <span>Custom Commission</span>
          </button>
          <button
            type="button"
            onClick={() => setPortalMode('ready_made')}
            className={`flex-1 min-w-fit px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 min-h-[44px] cursor-pointer snap-start ${
              portalMode === 'ready_made'
                ? 'bg-stone-900 text-white shadow-sm'
                : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-50'
            }`}
          >
            <span>🛍️</span>
            <span>Ready-Made ({readyMadeBags.length})</span>
          </button>
          {socialPosts.length > 0 && (
            <button
              type="button"
              onClick={() => setPortalMode('lookbook')}
              className={`flex-1 min-w-fit px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 min-h-[44px] cursor-pointer snap-start ${
                portalMode === 'lookbook'
                  ? 'bg-stone-900 text-white shadow-sm'
                  : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-50'
              }`}
            >
              <span>✨</span>
              <span>Inspiration</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setPortalMode('track')}
            className={`flex-1 min-w-fit px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 min-h-[44px] cursor-pointer snap-start ${
              portalMode === 'track'
                ? 'bg-stone-900 text-white shadow-sm'
                : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-50'
            }`}
          >
            <span>📦</span>
            <span>Track Order</span>
          </button>
        </div>
      </header>

      {portalMode === 'commission' && (
        <form onSubmit={handleSubmit} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col lg:flex-row gap-8 lg:gap-12 relative">
          
          {/* Left Column: Sticky Visualizer on Desktop, Normal flow on Mobile/Tablet */}
          <div className="w-full lg:w-[42%] lg:max-w-md shrink-0 space-y-4">
            <div className="relative lg:sticky lg:top-24 flex flex-col space-y-4">
              
              {/* Interactive 3D & Color Preview Visualizer */}
              <InteractiveBagVisualizer
                photoUrl={activeDisplayPhoto}
                bagTitle={configuredBagTitle || 'Custom Bag'}
                baseFamilyName={selectedFamily?.baseName || 'Atelier Model'}
                colorwayName={currentYarnColorSummary}
                colorHex={colorMode === 'preset' ? selectedYarn?.colorHex : undefined}
                yarnType={selectedYarn?.name || 'Recycled T-Shirt Yarn'}
                handleStyle={clutchHandleStyle}
                hasSequins={clutchSequins}
                hasFringe={clutchFringe}
                totalPrice={finalPrice}
                isCustomBuild={true}
                estimatedDays="5–7 business days"
                onImageError={handleImageErrorFallback}
              />

              {/* Price & Configuration Card */}
              <div className="p-5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-sm space-y-3.5">
                <div>
                  <h2 className="text-xl font-serif tracking-tight text-stone-900 dark:text-stone-100 mb-1 leading-tight">{configuredBagTitle}</h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400 font-medium uppercase tracking-wider">
                    {selectedFamily?.baseName || 'Custom Build'}
                  </p>
                </div>

                {/* Real-time Clutch Customization Badges & Add-on Breakdown */}
                {isClutchFamily && (
                  <div className="bg-stone-50 dark:bg-stone-800/60 rounded-xl p-3 border border-stone-200/70 dark:border-stone-700 space-y-2">
                    <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 font-medium">
                      <span>Configuration</span>
                      <span className="font-semibold text-stone-900 dark:text-stone-100">
                        {activeClutchAddons.length > 0 ? `+ $${clutchAddonsTotal.toFixed(2)} Add-ons` : 'Standard Base'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {/* Handle badge */}
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-stone-700 border border-stone-200 dark:border-stone-600 text-stone-800 dark:text-stone-200 text-xs font-semibold shadow-2xs">
                        <span>{clutchHandleStyle === 'no-handle' ? '👛' : '🧶'}</span>
                        <span>{clutchHandleStyle === 'no-handle' ? 'No Handle (Pouch)' : 'Top Handle'}</span>
                        <span className="text-stone-400 font-normal">($0)</span>
                      </span>

                      {/* Add-on badges */}
                      {activeClutchAddons.map(addon => (
                        <span 
                          key={addon.name} 
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-stone-700 border border-stone-200 dark:border-stone-600 text-stone-800 dark:text-stone-200 text-xs font-semibold shadow-2xs"
                        >
                          <span>{addon.icon}</span>
                          <span>{addon.name}</span>
                          <span className="text-stone-400 font-normal">(+${addon.price})</span>
                        </span>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-stone-200/60 dark:border-stone-700 flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                      <span>Base (${basePrice.toFixed(2)}) + Add-ons (${clutchAddonsTotal.toFixed(2)})</span>
                      <span className="font-bold text-stone-900 dark:text-stone-100">${finalPrice.toFixed(2)}</span>
                    </div>
                  </div>
                )}

                {/* Price Breakdown Details */}
                <div className="bg-stone-50 dark:bg-stone-800/60 rounded-xl p-3 border border-stone-200/70 dark:border-stone-700 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center text-stone-600 dark:text-stone-400">
                    <span>Base Bag Model</span>
                    <span className="font-semibold text-stone-900 dark:text-stone-100">${basePrice.toFixed(2)}</span>
                  </div>
                  {selectedYarnPremium > 0 && (
                    <div className="flex justify-between items-center text-amber-900 dark:text-amber-300 font-medium">
                      <span className="flex items-center gap-1">
                        <Sparkles size={12} className="text-amber-600 dark:text-amber-400" />
                        <span>Premium Yarn Upgrade</span>
                      </span>
                      <span className="font-bold">+${selectedYarnPremium.toFixed(2)}</span>
                    </div>
                  )}
                  {isClutchFamily && clutchAddonsTotal > 0 && (
                    <div className="flex justify-between items-center text-stone-600 dark:text-stone-400">
                      <span>Clutch Add-ons</span>
                      <span className="font-semibold text-stone-900 dark:text-stone-100">+${clutchAddonsTotal.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-stone-200 dark:border-stone-700 flex justify-between items-center text-stone-900 dark:text-stone-100 font-bold text-sm">
                    <span>Estimated Total</span>
                    <span>${finalPrice.toFixed(2)}</span>
                  </div>
                </div>

                {/* Checkout / Purchase Action Button on Sidebar */}
                <div className="pt-1">
                  {activeStep < 4 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveStep(4);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="w-full py-3.5 px-4 bg-stone-900 dark:bg-stone-100 hover:bg-stone-800 text-white dark:text-stone-900 rounded-xl font-bold text-sm shadow-md transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ShoppingBag size={18} />
                      <span>Proceed to Checkout — ${finalPrice.toFixed(2)}</span>
                    </button>
                  ) : (
                    <button
                      type="submit"
                      className="w-full py-3.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold text-sm shadow-md transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <CheckCircle2 size={18} />
                      <span>Complete Purchase — ${(finalPrice + shippingFee).toFixed(2)}</span>
                    </button>
                  )}
                  <p className="text-[11px] text-center text-stone-400 mt-2 font-medium">
                    {activeStep < 4 ? 'You will review shipping & payment details on the next step.' : 'Instant order confirmation & secure receipt provided.'}
                  </p>
                </div>

              </div>

              {/* Expandable Fiber & Care Guide Card */}
              <BagCareGuideCard
                bagName={configuredBagTitle}
                yarnType={selectedYarn?.name || 'Recycled T-Shirt Yarn'}
                yarnColor={currentYarnColorSummary}
                isReadyMade={false}
                defaultExpanded={false}
              />

            </div>
          </div>

          {/* Right Column: Steps Builder */}
        <div className="w-full lg:w-[58%] flex-1">
          {/* WIZARD TABS */}
          <div className="flex items-center gap-1 mb-8 p-1.5 bg-white border border-stone-200/80 rounded-xl overflow-x-auto no-scrollbar shrink-0 shadow-sm sticky top-[72px] z-30">
            {[
              { step: 1, label: '1. Model' },
              { step: 2, label: '2. Variations' },
              { step: 3, label: '3. Yarn Color' },
              { step: 4, label: '4. Checkout 🛍️' }
            ].map((s) => (
              <button
                key={s.step}
                type="button"
                onClick={() => setActiveStep(s.step)}
                className={`flex-1 min-w-[90px] flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-[10px] sm:text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeStep === s.step
                    ? 'bg-stone-900 text-white shadow-sm ring-1 ring-stone-900/5'
                    : 'text-stone-500 hover:text-stone-700 hover:bg-stone-50'
                }`}
              >
                <span className={`flex items-center justify-center w-5 h-5 rounded-full text-[10px] shrink-0 ${activeStep === s.step ? 'bg-white/20 text-white' : 'bg-stone-200 text-stone-600'}`}>{s.step}</span>
                <span>{s.label}</span>
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
          {activeStep === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="w-full"
          >
          
          {/* STEP 1: BASE MODEL (FAMILIES) */}
          <section className="scroll-mt-32">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center text-sm font-bold shadow-md">1</div>
              <h3 className="text-xl font-serif tracking-tight text-stone-900">Choose Base Model</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {families.map(family => (
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                  key={family.baseName}
                  type="button"
                  onClick={() => handleSelectFamily(family.baseName)}
                  className={`relative p-4 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between overflow-hidden ${
                    selectedFamilyName === family.baseName 
                      ? 'border-stone-900 bg-stone-900/5 ring-4 ring-stone-900/10 shadow-md' 
                      : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-bold text-stone-900 text-lg">{family.baseName}</h4>
                    {selectedFamilyName === family.baseName && <CheckCircle2 className="text-stone-900" size={20} />}
                  </div>
                  {family.mainImage && (
                    <div className="mt-2 w-full h-36 rounded-xl overflow-hidden bg-stone-50 border border-stone-200/50">
                      <img 
                        src={cleanImageUrl(family.mainImage) || undefined} 
                        alt={family.baseName} 
                        className="w-full h-full object-contain object-center scale-[1.15]"
                        referrerPolicy="no-referrer" 
                        onError={handleImageErrorFallback}
                      />
                    </div>
                  )}
                </motion.button>
              ))}
            </div>
          </section>

                       <div className="mt-8 flex justify-end border-t border-stone-200 pt-6">
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout type="button" onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setActiveStep(2); }} className="bg-stone-900 text-white px-6 py-3.5 rounded-xl font-bold hover:bg-stone-800 shadow-md transition-all active:scale-[0.98]">Continue to Variations &rarr;</motion.button>
              </div>
          </motion.div>
          )}
          
          {activeStep === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="w-full"
          >
          {/* STEP 2: CUSTOMIZATION & ADD-ONS */}
          {isClutchFamily ? (
            <section className="scroll-mt-32 space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center text-sm font-bold shadow-md">2</div>
                  <div>
                    <h3 className="text-xl font-serif tracking-tight text-stone-900">Customization & Add-ons</h3>
                    <p className="text-xs text-stone-500 font-medium">Fine-tune handle style, sparkle sequins, and boho fringe trim</p>
                  </div>
                </div>
                {activeClutchAddons.length > 0 && (
                  <span className="text-xs font-semibold px-2.5 py-1 bg-stone-900 text-white rounded-full">
                    {activeClutchAddons.length} Add-on{activeClutchAddons.length > 1 ? 's' : ''} (+${clutchAddonsTotal.toFixed(2)})
                  </span>
                )}
              </div>

              {/* Quick Presets */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-stone-400 uppercase tracking-wider mr-1">Presets:</span>
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                  type="button"
                  onClick={() => { setClutchHandleStyle('handle'); setClutchSequins(false); setClutchFringe(false); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    clutchHandleStyle === 'handle' && !clutchSequins && !clutchFringe
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  Classic Top Handle
                </motion.button>
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                  type="button"
                  onClick={() => { setClutchHandleStyle('no-handle'); setClutchSequins(false); setClutchFringe(false); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    clutchHandleStyle === 'no-handle' && !clutchSequins && !clutchFringe
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  No Handle (Pouch)
                </motion.button>
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                  type="button"
                  onClick={() => { setClutchHandleStyle('handle'); setClutchSequins(true); setClutchFringe(false); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    clutchSequins && !clutchFringe
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  Sequins
                </motion.button>
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                  type="button"
                  onClick={() => { setClutchHandleStyle('handle'); setClutchSequins(false); setClutchFringe(true); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    !clutchSequins && clutchFringe
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  Fringe
                </motion.button>
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                  type="button"
                  onClick={() => { setClutchHandleStyle('handle'); setClutchSequins(true); setClutchFringe(true); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    clutchSequins && clutchFringe
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  Full Deluxe
                </motion.button>
              </div>

              {/* Group 1: Handle Preference (No extra cost) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-stone-900">1. Handle Style</span>
                    <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60">
                      No Price Change ($0.00)
                    </span>
                  </div>
                  <span className="text-xs text-stone-400">Choose preferred carrying style</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Top Handle */}
                  <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                    type="button"
                    onClick={() => setClutchHandleStyle('handle')}
                    className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between relative group ${
                      clutchHandleStyle === 'handle' 
                        ? 'border-stone-900 bg-stone-900/5 shadow-md ring-2 ring-stone-900/10' 
                        : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/50'
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">🧶</span>
                          <h4 className="font-bold text-stone-900 text-base">Top Handle</h4>
                        </div>
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                          clutchHandleStyle === 'handle' ? 'bg-stone-900 text-white' : 'border border-stone-300 bg-white'
                        }`}>
                          {clutchHandleStyle === 'handle' && <Check size={14} strokeWidth={3} />}
                        </div>
                      </div>
                      
                      <div className="w-full h-44 rounded-xl overflow-hidden bg-stone-50 border border-stone-200/60 mb-2.5 p-1">
                        {getClutchVariantPhoto(false, clutchSequins, clutchFringe) ? (
                          <img 
                            src={getClutchVariantPhoto(false, clutchSequins, clutchFringe) || undefined} 
                            alt="Top Handle Clutch" 
                            className="w-full h-full object-contain object-center scale-[1.15]" 
                            referrerPolicy="no-referrer" 
                            onError={handleImageErrorFallback}
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-stone-300 bg-stone-100/50 rounded-lg">
                            <ShoppingBag size={24} className="mb-1 opacity-40" />
                            <span className="text-[10px] font-medium uppercase tracking-wider opacity-60">Custom Built</span>
                          </div>
                        )}
                      </div>
                      
                      <p className="text-xs text-stone-500 leading-relaxed">
                        Classic crocheted top loop handle for comfortable hand or forearm carry
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-stone-200/60 flex items-center justify-between">
                      <span className="text-xs font-medium text-stone-400">Included Choice</span>
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">Included ($0)</span>
                    </div>
                  </motion.button>

                  {/* No Handle */}
                  <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                    type="button"
                    onClick={() => setClutchHandleStyle('no-handle')}
                    className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between relative group ${
                      clutchHandleStyle === 'no-handle' 
                        ? 'border-stone-900 bg-stone-900/5 shadow-md ring-2 ring-stone-900/10' 
                        : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/50'
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">👛</span>
                          <h4 className="font-bold text-stone-900 text-base">No Handle (Pouch)</h4>
                        </div>
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                          clutchHandleStyle === 'no-handle' ? 'bg-stone-900 text-white' : 'border border-stone-300 bg-white'
                        }`}>
                          {clutchHandleStyle === 'no-handle' && <Check size={14} strokeWidth={3} />}
                        </div>
                      </div>
                      
                      <div className="w-full h-44 rounded-xl overflow-hidden bg-stone-50 border border-stone-200/60 mb-2.5 p-1">
                        {getClutchVariantPhoto(true, clutchSequins, clutchFringe) ? (
                          <img 
                            src={getClutchVariantPhoto(true, clutchSequins, clutchFringe) || undefined} 
                            alt="No Handle Clutch Pouch" 
                            className="w-full h-full object-contain object-center scale-[1.15]" 
                            referrerPolicy="no-referrer" 
                            onError={handleImageErrorFallback}
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-stone-300 bg-stone-100/50 rounded-lg">
                            <ShoppingBag size={24} className="mb-1 opacity-40" />
                            <span className="text-[10px] font-medium uppercase tracking-wider opacity-60">Custom Built</span>
                          </div>
                        )}
                      </div>
                      
                      <p className="text-xs text-stone-500 leading-relaxed">
                        Sleek minimalist handheld pouch design with smooth uninterrupted lines
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-stone-200/60 flex items-center justify-between">
                      <span className="text-xs font-medium text-stone-400">Included Choice</span>
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">Included ($0)</span>
                    </div>
                  </motion.button>
                </div>
              </div>

              {/* Group 2: Embellishments & Trims (Add to Price) */}
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-stone-900">2. Embellishments & Trims</span>
                    <span className="text-xs text-stone-500">Combine any options below</span>
                  </div>
                  <span className="text-xs text-stone-400">Tap to toggle</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Sequins */}
                  <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                    type="button"
                    onClick={() => setClutchSequins(!clutchSequins)}
                    className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between relative group ${
                      clutchSequins 
                        ? 'border-stone-900 bg-stone-900/5 shadow-md ring-2 ring-stone-900/10' 
                        : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/50'
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">✨</span>
                          <h4 className="font-bold text-stone-900 text-base">Sequins</h4>
                        </div>
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                          clutchSequins ? 'bg-stone-900 text-white' : 'border border-stone-300 bg-white'
                        }`}>
                          {clutchSequins && <Check size={14} strokeWidth={3} />}
                        </div>
                      </div>
                      
                      <div className="w-full h-44 rounded-xl overflow-hidden bg-stone-50 border border-stone-200/60 mb-2.5 p-1">
                        {getClutchVariantPhoto(clutchHandleStyle === 'no-handle', true, clutchFringe) ? (
                          <img 
                            src={getClutchVariantPhoto(clutchHandleStyle === 'no-handle', true, clutchFringe) || undefined} 
                            alt="Sequins Clutch" 
                            className="w-full h-full object-contain object-center scale-[1.15]" 
                            referrerPolicy="no-referrer" 
                            onError={handleImageErrorFallback}
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-stone-300 bg-stone-100/50 rounded-lg">
                            <ShoppingBag size={24} className="mb-1 opacity-40" />
                            <span className="text-[10px] font-medium uppercase tracking-wider opacity-60">Custom Built</span>
                          </div>
                        )}
                      </div>
                      
                      <p className="text-xs text-stone-500 leading-relaxed">
                        Hand-woven shimmering metallic sequins woven delicately into the body
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-stone-200/60 flex items-center justify-between">
                      <span className="text-xs font-medium text-stone-400">Add-on</span>
                      <span className="text-sm font-bold text-stone-900">{addonPrices.sequins > 0 ? `+$${addonPrices.sequins.toFixed(2)}` : 'Included'}</span>
                    </div>
                  </motion.button>

                  {/* Fringe */}
                  <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                    type="button"
                    onClick={() => setClutchFringe(!clutchFringe)}
                    className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between relative group ${
                      clutchFringe 
                        ? 'border-stone-900 bg-stone-900/5 shadow-md ring-2 ring-stone-900/10' 
                        : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/50'
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">🌿</span>
                          <h4 className="font-bold text-stone-900 text-base">Fringe</h4>
                        </div>
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                          clutchFringe ? 'bg-stone-900 text-white' : 'border border-stone-300 bg-white'
                        }`}>
                          {clutchFringe && <Check size={14} strokeWidth={3} />}
                        </div>
                      </div>
                      
                      <div className="w-full h-44 rounded-xl overflow-hidden bg-stone-50 border border-stone-200/60 mb-2.5 p-1">
                        {getClutchVariantPhoto(clutchHandleStyle === 'no-handle', clutchSequins, true) ? (
                          <img 
                            src={getClutchVariantPhoto(clutchHandleStyle === 'no-handle', clutchSequins, true) || undefined} 
                            alt="Fringe Clutch" 
                            className="w-full h-full object-contain object-center scale-[1.15]" 
                            referrerPolicy="no-referrer" 
                            onError={handleImageErrorFallback}
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-stone-300 bg-stone-100/50 rounded-lg">
                            <ShoppingBag size={24} className="mb-1 opacity-40" />
                            <span className="text-[10px] font-medium uppercase tracking-wider opacity-60">Custom Built</span>
                          </div>
                        )}
                      </div>
                      
                      <p className="text-xs text-stone-500 leading-relaxed">
                        Handcrafted cascading fringe along the bottom edge for a boho statement
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-stone-200/60 flex items-center justify-between">
                      <span className="text-xs font-medium text-stone-400">Add-on</span>
                      <span className="text-sm font-bold text-stone-900">{addonPrices.fringe > 0 ? `+$${addonPrices.fringe.toFixed(2)}` : 'Included'}</span>
                    </div>
                  </motion.button>
                </div>
              </div>
            </section>
          ) : (
            selectedFamily && selectedFamily.recipes.length > 1 && (
              <section className="scroll-mt-32">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center text-sm font-bold shadow-md">2</div>
                  <h3 className="text-xl font-serif tracking-tight text-stone-900">Select Variation</h3>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {selectedFamily.recipes.map(recipe => (
                    <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                      key={recipe.id}
                      type="button"
                      onClick={() => setSelectedRecipeId(recipe.id)}
                      className={`p-4 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                        selectedRecipeId === recipe.id 
                          ? 'border-stone-900 bg-stone-900/5 shadow-md ring-2 ring-stone-900/10' 
                          : 'border-stone-200 bg-white hover:border-stone-300'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-bold text-stone-900 pr-4 leading-tight">{recipe.name}</h4>
                        {selectedRecipeId === recipe.id && <CheckCircle2 className="text-stone-900 shrink-0" size={20} />}
                      </div>
                      
                      {/* Recipe Image */}
                      {(() => {
                        const finalSrc = cleanImageUrl(recipe.imageUrl) || (recipe.name.toLowerCase().includes('chelsea') ? (recipe.name.toLowerCase().includes('double') ? CHELSEA_DOUBLE_PHOTO_BEIGE : (recipe.name.toLowerCase().includes('mini') ? CHELSEA_MINI_PHOTO_BEIGE : CHELSEA_PHOTO_BEIGE)) : '');
                        return finalSrc ? (
                          <div className="mt-2 mb-3 w-full h-44 rounded-lg overflow-hidden bg-stone-50 border border-stone-200/50">
                            <img 
                              src={finalSrc || undefined} 
                              alt={recipe.name} 
                              className="w-full h-full object-contain object-center scale-[1.15]" 
                              referrerPolicy="no-referrer" 
                              onError={handleImageErrorFallback}
                            />
                          </div>
                        ) : (
                          <div className="mt-2 mb-3 w-full h-44 rounded-lg bg-stone-100/50 flex flex-col items-center justify-center text-stone-300 border border-stone-200/50 border-dashed">
                            <ShoppingBag size={32} className="mb-2 opacity-40" />
                            <span className="text-[10px] font-medium uppercase tracking-wider opacity-60">No Photo</span>
                          </div>
                        );
                      })()}

                      <div className="mt-auto pt-3 border-t border-stone-200/60 flex justify-between items-center">
                        <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
                           {recipe.name.toLowerCase() === selectedFamily.baseName.toLowerCase() ? 'Base Model' : 'Variation'}
                        </span>
                        <span className="font-semibold text-stone-900">
                          ${(typeof recipe.retailPrice === 'number' ? recipe.retailPrice : (parseFloat(String(recipe.retailPrice)) || 0)).toFixed(2)}
                        </span>
                      </div>
                    </motion.button>
                  ))}
                </div>
              </section>
            )
          )}

                       {(!isClutchFamily && (!selectedFamily || selectedFamily.recipes.length <= 1)) && (
                <div className="text-center py-16 bg-white rounded-xl border border-stone-200 shadow-sm">
                   <div className="w-14 h-14 bg-stone-50 border border-stone-100 rounded-full flex items-center justify-center mx-auto mb-4 text-stone-400">
                     <CheckCircle2 size={24} className="text-stone-300" />
                   </div>
                   <h4 className="text-stone-900 font-bold mb-1 text-lg">Standard Model</h4>
                   <p className="text-stone-500 font-medium text-sm">This bag model does not require additional structural variations.</p>
                </div>
             )}
             <div className="mt-8 flex justify-between items-center border-t border-stone-200 pt-6">
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout type="button" onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setActiveStep(1); }} className="px-5 py-3 rounded-xl font-bold text-stone-600 hover:bg-stone-200 bg-stone-100 transition-colors">&larr; Back</motion.button>
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout type="button" onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setActiveStep(3); }} className="bg-stone-900 text-white px-6 py-3.5 rounded-xl font-bold hover:bg-stone-800 shadow-md transition-all active:scale-[0.98]">Continue to Color &rarr;</motion.button>
              </div>
          </motion.div>
          )}

          {activeStep === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="w-full"
          >
          {/* STEP 3: COLOR */}
          <section className="scroll-mt-32">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center text-sm font-bold shadow-md">3</div>
                <div>
                  <h3 className="text-xl font-serif tracking-tight text-stone-900">Select Color & Yarn Tier</h3>
                  <p className="text-xs text-stone-500 font-medium">Choose from our curated basic colorways or upgrade to a luxury premium yarn</p>
                </div>
              </div>
            </div>
            
            {/* Color Mode Switcher */}
            <div className="bg-white p-1.5 rounded-xl border border-stone-200 shadow-sm flex items-center mb-4 overflow-hidden">
               <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout 
                  type="button" 
                  onClick={() => setColorMode('preset')}
                  className={`flex-1 py-2.5 text-sm font-semibold rounded-xl transition-all cursor-pointer ${colorMode === 'preset' ? 'bg-stone-900 text-white shadow-md' : 'text-stone-600 hover:bg-stone-50'}`}
               >
                 Curated Yarn Catalog
               </motion.button>
               <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout 
                  type="button" 
                  onClick={() => setColorMode('custom')}
                  className={`flex-1 py-2.5 text-sm font-semibold rounded-xl transition-all cursor-pointer ${colorMode === 'custom' ? 'bg-stone-900 text-white shadow-md' : 'text-stone-600 hover:bg-stone-50'}`}
               >
                 Custom Request
               </motion.button>
            </div>

            {colorMode === 'preset' ? (
              <div className="space-y-6">
                {/* Yarn Tier Filter Pills & Sold Out Toggle */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-stone-100/60 p-2.5 rounded-xl border border-stone-200/80">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-stone-400 mr-1 uppercase tracking-wider">Filter:</span>
                    
                    <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                      type="button"
                      onClick={() => setYarnTierFilter('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        yarnTierFilter === 'all'
                          ? 'bg-stone-900 text-white shadow-sm ring-2 ring-stone-900/20'
                          : 'bg-white text-stone-600 border border-stone-200 hover:border-stone-300 hover:bg-stone-50'
                      }`}
                    >
                      All Colors ({displayedYarns.length})
                    </motion.button>
                    {basicYarns.length > 0 && (
                      <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                        type="button"
                        onClick={() => setYarnTierFilter('basic')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          yarnTierFilter === 'basic'
                            ? 'bg-stone-800 text-white shadow-sm ring-2 ring-stone-800/20'
                            : 'bg-white text-stone-700 border border-stone-200 hover:border-stone-300 hover:bg-stone-50'
                        }`}
                      >
                        <span>🧶 Basic ({basicYarns.length})</span>
                        <span className="text-[10px] opacity-80 font-normal">($0)</span>
                      </motion.button>
                    )}
                    {premiumYarns.length > 0 && (
                      <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                        type="button"
                        onClick={() => setYarnTierFilter('premium')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          yarnTierFilter === 'premium'
                            ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-500/20'
                            : 'bg-amber-50/70 text-amber-900 border border-amber-200 hover:bg-amber-100/70'
                        }`}
                      >
                        <Sparkles size={12} className={yarnTierFilter === 'premium' ? 'text-amber-200' : 'text-amber-600'} />
                        <span>✨ Premium ({premiumYarns.length})</span>
                      </motion.button>
                    )}
                  </div>
                </div>

                {/* Swatches Grid */}
                {/* 1. PREMIUM YARNS SECTION (if viewing All or Premium) */}
                {(yarnTierFilter === 'all' || yarnTierFilter === 'premium') && premiumYarns.length > 0 && (
                  <div className="space-y-3 bg-amber-50/40 rounded-xl p-4 sm:p-5 border border-amber-200/60 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-xs shadow-2xs">
                          <Sparkles size={13} className="text-amber-700" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-stone-900 font-serif">✨ Premium & Luxury Yarns</h4>
                          <p className="text-[11px] text-amber-800 font-medium">Includes luxury yarn upgrades</p>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold text-amber-900 bg-amber-100/80 px-2.5 py-1 rounded-full border border-amber-300/60">
                        {premiumYarns.length} Premium Options
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                      {premiumYarns.map(yarn => {
                        const isSelected = selectedYarnId === yarn.id;
                        const cleanName = cleanCustomerColorName(yarn.name);
                        const swatch = getYarnColorSwatch(cleanName);
                        const cleanedImg = yarn.imageUrl ? cleanImageUrl(yarn.imageUrl) : "";
                        const prem = getMaterialBrandPremium(yarn);
                        const brand = yarn.brand || inferBrand(yarn);

                        return (
                          <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                            key={yarn.id}
                            type="button"
                            onClick={() => setSelectedYarnId(yarn.id)}
                            className={`relative p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between group ${
                              isSelected 
                                ? 'border-amber-600 bg-white shadow-md ring-4 ring-amber-500/15' 
                                : 'border-amber-200/80 bg-white hover:border-amber-400 hover:shadow-sm'
                            }`}
                          >
                            <div>
                              <div 
                                className={`w-full aspect-square rounded-xl shadow-inner border border-amber-100 mb-2.5 relative overflow-hidden `}
                                style={ !cleanedImg ? (swatch.isPattern ? { backgroundImage: swatch.bg, backgroundSize: 'cover' } : { backgroundColor: swatch.bg }) : undefined }
                              >
                                {cleanedImg && (
                                  <img
                                    src={cleanedImg} 
                                    alt={cleanName}
                                    className="absolute inset-0 w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                    onError={(e) => {
                                      handleImageErrorFallback(e);
                                      if (e.currentTarget.style.display === 'none') {
                                        e.currentTarget.parentElement.style.background = swatch.isPattern ? swatch.bg : swatch.bg;
                                        if (swatch.isPattern) e.currentTarget.parentElement.style.backgroundSize = 'cover';
                                      }
                                    }}
                                  />
                                )}
                                <div className="absolute top-1.5 left-1.5 bg-amber-900/90 text-amber-100 backdrop-blur-xs text-[10px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-1 shadow-2xs z-10">
                                  <Sparkles size={9} />
                                  <span>+${prem.toFixed(2)}</span>
                                </div>
                              </div>
                              <p className="text-sm font-bold text-stone-900 leading-snug line-clamp-2">{cleanName}</p>
                              {brand && (
                                <p className="text-[11px] text-stone-400 font-medium truncate mt-0.5">{brand}</p>
                              )}
                            </div>

                            <div className="mt-2 pt-2 border-t border-amber-100/70 flex items-center justify-between">
                              <span className="text-[10px] font-bold text-amber-900 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                Upgrade
                              </span>
                              <span className="text-xs font-bold text-amber-950">
                                +${prem.toFixed(2)}
                              </span>
                            </div>

                            {isSelected && (
                              <div className="absolute top-2 right-2 bg-amber-600 text-white rounded-full p-0.5 shadow-sm">
                                <CheckCircle2 size={16} />
                              </div>
                            )}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 2. BASIC YARNS SECTION (if viewing All or Basic) */}
                {(yarnTierFilter === 'all' || yarnTierFilter === 'basic') && basicYarns.length > 0 && (
                  <div className="space-y-3 bg-white rounded-xl p-4 sm:p-5 border border-stone-200 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-stone-100 text-stone-800 flex items-center justify-center font-bold text-xs shadow-2xs">
                          🧶
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-stone-900 font-serif">Basic & Classic Colorways</h4>
                          <p className="text-[11px] text-stone-500 font-medium">Standard atelier yarn colors included in the base price ($0 surcharge)</p>
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-stone-600 bg-stone-100 px-2.5 py-1 rounded-full border border-stone-200">
                        {basicYarns.length} Included Colors
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                      {basicYarns.map(yarn => {
                        const isSelected = selectedYarnId === yarn.id;
                        const cleanName = cleanCustomerColorName(yarn.name);
                        const swatch = getYarnColorSwatch(cleanName);
                        const cleanedImg = yarn.imageUrl ? cleanImageUrl(yarn.imageUrl) : "";
                        const brand = yarn.brand || inferBrand(yarn);

                        return (
                          <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} layout
                            key={yarn.id}
                            type="button"
                            onClick={() => setSelectedYarnId(yarn.id)}
                            className={`relative p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                              isSelected 
                                ? 'border-stone-900 bg-stone-900/5 shadow-md ring-4 ring-stone-900/10' 
                                : 'border-stone-200 bg-white hover:border-stone-300 hover:shadow-2xs'
                            }`}
                          >
                            <div>
                              <div 
                                className={`w-full aspect-square rounded-xl shadow-inner border border-stone-200/50 mb-2.5 relative overflow-hidden `}
                                style={ !cleanedImg ? (swatch.isPattern ? { backgroundImage: swatch.bg, backgroundSize: 'cover' } : { backgroundColor: swatch.bg }) : undefined }
                              >
                                {cleanedImg && (
                                  <img
                                    src={cleanedImg} 
                                    alt={cleanName}
                                    className="absolute inset-0 w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                    onError={(e) => {
                                      handleImageErrorFallback(e);
                                      if (e.currentTarget.style.display === 'none') {
                                        e.currentTarget.parentElement.style.background = swatch.isPattern ? swatch.bg : swatch.bg;
                                        if (swatch.isPattern) e.currentTarget.parentElement.style.backgroundSize = 'cover';
                                      }
                                    }}
                                  />
                                )}
                              </div>
                              <p className="text-sm font-bold text-stone-900 leading-snug line-clamp-2">{cleanName}</p>
                            </div>

                            <div className="mt-2 pt-2 border-t border-stone-100 flex items-center justify-between">
                              <span className="text-[10px] font-medium text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded border border-stone-200">
                                Included
                              </span>
                              <span className="text-xs font-semibold text-stone-600">
                                $0.00
                              </span>
                            </div>

                            {isSelected && (
                              <div className="absolute top-2 right-2 bg-stone-900 text-white rounded-full p-0.5 shadow-sm">
                                <CheckCircle2 size={16} />
                              </div>
                            )}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {displayedYarns.length === 0 && (
                  <div className="text-center py-10 bg-white rounded-xl border border-stone-200 p-6 space-y-2">
                    <p className="text-sm font-semibold text-stone-700">No yarn colors match your current filter.</p>
                    <p className="text-xs text-stone-400">Try turning off "Hiding Sold Out Yarns" or switching your filter tier.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setYarnTierFilter('all');
                      }}
                      className="mt-2 text-xs font-bold text-stone-900 underline cursor-pointer"
                    >
                      Show All {availableYarns.length} Colors
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white p-6 rounded-xl border border-stone-200 shadow-sm">
                <label className="block mb-4">
                  <span className="block text-sm font-bold text-stone-900 mb-1">Describe Your Custom Colorway or Blend</span>
                  <p className="text-sm text-stone-500 mb-4">Looking for a specific shade, multi-color mix, or unique yarn composition? Let us know what you have in mind.</p>
                  <textarea 
                    value={customYarnNotes}
                    onChange={e => setCustomYarnNotes(e.target.value)}
                    placeholder="E.g., A deep emerald green, or a mix of black and gold with subtle metallic sparkle..."
                    rows={4}
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-stone-900 focus:outline-none focus:border-stone-500 focus:ring-1 focus:ring-stone-500 transition-all resize-none shadow-inner text-sm"
                  />
                </label>
              </div>
            )}
          </section>

                       <div className="mt-8 flex justify-between items-center border-t border-stone-200 pt-6">
                <button type="button" onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setActiveStep(2); }} className="px-5 py-3 rounded-xl font-bold text-stone-600 hover:bg-stone-200 bg-stone-100 transition-colors cursor-pointer">&larr; Back</button>
                <div className="flex items-center gap-3">
                  <button type="button" onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setActiveStep(4); }} className="bg-stone-900 text-white px-6 py-3.5 rounded-xl font-bold hover:bg-stone-800 shadow-md transition-all active:scale-[0.98] flex items-center gap-2 cursor-pointer">
                    <ShoppingBag size={17} />
                    <span>Proceed to Checkout &rarr;</span>
                  </button>
                </div>
              </div>
          </motion.div>
          )}

          {activeStep === 4 && (
          <motion.div
            key="step4"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="w-full"
          >
          {/* STEP 4: DETAILS & CHECKOUT */}
          <section id="step-4-details" className="scroll-mt-32">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center text-sm font-bold shadow-md">4</div>
              <div>
                <h3 className="text-xl font-serif tracking-tight text-stone-900">Checkout & Delivery Details</h3>
                <p className="text-xs text-stone-500 font-medium">Provide your contact and delivery info to finalize your purchase.</p>
              </div>
            </div>
            
            <div className="bg-white p-6 sm:p-8 rounded-xl border border-stone-200 shadow-sm space-y-5">
              <div>
                <label className="block text-sm font-bold text-stone-900 mb-2">Full Name *</label>
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" size={18} />
                  <input 
                    type="text" 
                    required
                    value={customerName}
                    onChange={e => setCustomerName(e.target.value)}
                    placeholder="Jane Doe"
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-11 pr-4 py-3.5 text-stone-900 focus:outline-none focus:border-stone-500 focus:ring-1 focus:ring-stone-500 transition-all font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-stone-900 mb-2">Delivery Method</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setDeliveryMethod('shipping');
                      setShippingFee(10);
                    }}
                    className={`p-3.5 rounded-xl border-2 text-left transition-colors flex items-center justify-between cursor-pointer ${
                      deliveryMethod === 'shipping' 
                        ? 'border-stone-900 bg-stone-50 shadow-xs' 
                        : 'border-stone-200 bg-white hover:border-stone-300'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                        <MapPin size={14} />
                        <span>Shipping</span>
                      </div>
                      <div className="text-xs text-stone-500 mt-0.5">+$10.00 Flat Rate</div>
                    </div>
                    {deliveryMethod === 'shipping' && <CheckCircle2 size={18} className="text-stone-900" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeliveryMethod('pickup');
                      setShippingFee(0);
                    }}
                    className={`p-3.5 rounded-xl border-2 text-left transition-colors flex items-center justify-between cursor-pointer ${
                      deliveryMethod === 'pickup' 
                        ? 'border-stone-900 bg-stone-50 shadow-xs' 
                        : 'border-stone-200 bg-white hover:border-stone-300'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                        <ShoppingBag size={14} />
                        <span>Local Pickup</span>
                      </div>
                      <div className="text-xs text-emerald-600 font-semibold mt-0.5">Free</div>
                    </div>
                    {deliveryMethod === 'pickup' && <CheckCircle2 size={18} className="text-stone-900" />}
                  </button>
                </div>
              </div>
              
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-bold text-stone-900">
                    Email Address {deliveryMethod === 'shipping' ? '*' : '(Optional)'}
                  </label>
                  {deliveryMethod === 'shipping' && (
                    <span className="text-xs text-stone-500 font-medium">Required for order tracking & updates</span>
                  )}
                </div>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" size={18} />
                  <input 
                    type="email" 
                    required={deliveryMethod === 'shipping'}
                    value={customerEmail}
                    onChange={e => setCustomerEmail(e.target.value)}
                    placeholder="jane@example.com"
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-11 pr-4 py-3.5 text-stone-900 focus:outline-none focus:border-stone-500 focus:ring-1 focus:ring-stone-500 transition-all font-medium"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-bold text-stone-900">
                    Phone / Instagram {deliveryMethod === 'pickup' && !customerEmail ? '*' : '(Optional)'}
                  </label>
                  {deliveryMethod === 'pickup' && (
                    <span className="text-xs text-stone-500 font-medium">For pickup notification</span>
                  )}
                </div>
                <div className="relative">
                  <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" size={18} />
                  <input 
                    type="text" 
                    required={deliveryMethod === 'pickup' && !customerEmail}
                    value={customerContact}
                    onChange={e => setCustomerContact(e.target.value)}
                    placeholder="(555) 000-0000 or @handle"
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-11 pr-4 py-3.5 text-stone-900 focus:outline-none focus:border-stone-500 focus:ring-1 focus:ring-stone-500 transition-all font-medium"
                  />
                </div>
              </div>

              {deliveryMethod === 'shipping' && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-bold text-stone-900">Shipping Address *</label>
                    <span className="text-xs text-stone-500 font-medium">Where should we deliver?</span>
                  </div>
                  <div className="relative">
                    <MapPin className="absolute left-4 top-3.5 text-stone-400" size={18} />
                    <textarea 
                      required
                      rows={2}
                      value={shippingAddress}
                      onChange={e => setShippingAddress(e.target.value)}
                      placeholder="Street Address, Apt / Suite, City, State, ZIP code"
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-11 pr-4 py-3 text-stone-900 focus:outline-none focus:border-stone-500 focus:ring-1 focus:ring-stone-500 transition-all resize-none shadow-inner text-sm font-medium"
                    />
                  </div>
                </div>
              )}
              
              <div>
                <label className="block text-sm font-bold text-stone-900 mb-2">Additional Notes (Optional)</label>
                <textarea 
                  value={orderNotes}
                  onChange={e => setOrderNotes(e.target.value)}
                  placeholder="Any special requests or sizing notes..."
                  rows={2}
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-stone-900 focus:outline-none focus:border-stone-500 focus:ring-1 focus:ring-stone-500 transition-all resize-none shadow-inner text-sm"
                />
              </div>

              <div className="pt-6 mt-6 border-t border-stone-100">
                <div className="bg-stone-50/50 rounded-xl p-4 mb-6 border border-stone-200 flex items-center gap-4">
                  {activeDisplayPhoto ? (
                    <div className="relative w-16 h-16 rounded-lg overflow-hidden shrink-0 border border-stone-200 shadow-sm">
                      <img 
                        src={activeDisplayPhoto || undefined} 
                        alt="Preview" 
                        className="absolute inset-0 w-full h-full object-cover" 
                        referrerPolicy="no-referrer"
                        onError={handleImageErrorFallback}
                      />
                      {activeColorSwatch.bg && !activeColorSwatch.isPattern && (
                        <>
                          <div 
                            className="absolute inset-0 mix-blend-color opacity-70 pointer-events-none transition-colors duration-500"
                            style={ activeColorSwatch.isPattern ? { backgroundImage: activeColorSwatch.bg, backgroundSize: '150px' } : { backgroundColor: activeColorSwatch.bg } }
                          />
                          <div 
                            className="absolute inset-0 mix-blend-multiply opacity-30 pointer-events-none transition-colors duration-500"
                            style={ activeColorSwatch.isPattern ? { backgroundImage: activeColorSwatch.bg, backgroundSize: '150px' } : { backgroundColor: activeColorSwatch.bg } }
                          />
                        </>
                      )}
                      {activeColorSwatch.isPattern && (
                        <div 
                          className="absolute inset-0 mix-blend-overlay opacity-90 pointer-events-none transition-colors duration-500 bg-repeat "
                          style={ activeColorSwatch.isPattern ? { backgroundImage: activeColorSwatch.bg, backgroundSize: '150px' } : { backgroundColor: activeColorSwatch.bg } }
                        />
                      )}
                    </div>
                  ) : (
                    <div className="w-16 h-16 rounded-lg bg-stone-200 flex items-center justify-center text-stone-400">
                      <ShoppingBag size={24} />
                    </div>
                  )}
                  <div>
                    <h4 className="font-bold text-stone-900 leading-tight">{configuredBagTitle || 'Custom Bag'}</h4>
                    <p className="text-xs text-stone-500 mt-0.5">Color: {currentYarnColorSummary}</p>
                  </div>
                </div>

                <div className="bg-amber-50/80 rounded-xl p-3.5 border border-amber-200/80 flex items-start gap-2.5 shadow-2xs mb-5">
                  <AlertCircle className="text-amber-700 shrink-0 mt-0.5" size={15} />
                  <div className="text-[11px] text-amber-950/90 leading-relaxed">
                    <span className="font-bold text-amber-950">Handmade & AI Preview Disclaimer: </span>
                    Preview colors are digitally simulated via AI to demonstrate potential color variations. Each bag is uniquely handcrafted to order, so exact colors and textures may vary slightly. Materials are ordered once your commission is confirmed.
                  </div>
                </div>

                <button 
                  type="submit"
                  className="w-full bg-stone-900 text-white rounded-xl py-4 font-bold shadow-md hover:bg-stone-800 transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-lg cursor-pointer"
                >
                  <ShoppingBag size={20} />
                  <span>Complete Purchase & Place Order — ${(finalPrice + shippingFee).toFixed(2)}</span>
                </button>
                <p className="text-center text-xs text-stone-400 mt-4 font-medium">
                  {paymentLink ? 'Instant payment link & order receipt provided immediately upon placement.' : 'Instant order confirmation will be sent to your email and saved for creation!'}
                </p>
              </div>
            </div>
          </section>
              <div className="mt-8 flex justify-start border-t border-stone-200 pt-6">
                <button type="button" onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setActiveStep(3); }} className="px-5 py-3 rounded-xl font-bold text-stone-600 hover:bg-stone-200 bg-stone-100 transition-colors">&larr; Back to Color</button>
              </div>
          </motion.div>
          )}
          </AnimatePresence>
        </div>
      </form>
      )}

      {portalMode === 'ready_made' && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          {/* Mailing List Early Access Alert Banner */}
          <VipDropBanner 
            onOpenModal={() => openVipModalWithInterest()}
            context="ready_made"
          />

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-serif tracking-tight text-stone-900 mb-2">Ready-Made Bags</h2>
              <p className="text-stone-500 max-w-2xl">Browse our inventory of already completed, ready-to-ship bags. These are one-of-a-kind items and ship immediately without the wait of a custom commission.</p>
            </div>

            {readyMadeBags.length > 0 && (
              <div className="flex items-center gap-3 shrink-0 flex-wrap">
                {/* Color Filter Dropdown / Pill */}
                {availableReadyMadeColors.length > 0 && (
                  <div className="flex items-center gap-1.5 bg-stone-100/90 px-3 py-1.5 rounded-xl border border-stone-200/80">
                    <span className="text-xs font-semibold text-stone-600">Color:</span>
                    <select
                      value={readyMadeColorFilter}
                      onChange={e => setReadyMadeColorFilter(e.target.value)}
                      className="bg-white border border-stone-200 rounded-lg px-2 py-1 text-xs font-semibold text-stone-800 focus:outline-none cursor-pointer"
                    >
                      <option value="all">All Colors ({readyMadeBags.length})</option>
                      {availableReadyMadeColors.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setHideSoldOutReadyMade(!hideSoldOutReadyMade)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-xs ${
                    hideSoldOutReadyMade
                      ? 'bg-stone-900 text-white shadow-sm ring-2 ring-stone-900/20'
                      : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  {hideSoldOutReadyMade ? <EyeOff size={15} className="text-amber-400" /> : <Eye size={15} className="text-stone-500" />}
                  <span>{hideSoldOutReadyMade ? 'Hiding Sold Out' : 'Hide Sold Out'}</span>
                  {soldOutReadyMadeCount > 0 && (
                    <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                      hideSoldOutReadyMade ? 'bg-stone-800 text-amber-300' : 'bg-stone-100 text-stone-500 border border-stone-200'
                    }`}>
                      {soldOutReadyMadeCount} sold out
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {readyMadeBags.length === 0 ? (
              <div className="col-span-full py-16 text-center bg-white rounded-xl border border-stone-200">
                <p className="text-stone-500 mb-2">Our ready-made inventory is currently empty.</p>
                <button
                  type="button"
                  onClick={() => setPortalMode('commission')}
                  className="text-stone-900 font-bold underline cursor-pointer"
                >
                  Build a custom bag instead
                </button>
              </div>
            ) : displayedReadyMadeBags.length === 0 ? (
              <div className="col-span-full py-16 text-center bg-white rounded-xl border border-stone-200 p-8 space-y-3">
                <div className="w-14 h-14 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center mx-auto border border-amber-200">
                  <EyeOff size={28} />
                </div>
                <h3 className="text-lg font-bold text-stone-900 font-serif">No Bags Match Filter</h3>
                <p className="text-stone-500 text-sm max-w-md mx-auto">
                  Try adjusting your color filter or toggling sold-out items to view more finished bags.
                </p>
                <div className="flex justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setHideSoldOutReadyMade(false);
                      setReadyMadeColorFilter('all');
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-800 transition-colors cursor-pointer"
                  >
                    Show All Bags ({readyMadeBags.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPortalMode('commission')}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-stone-900 hover:bg-stone-800 text-white transition-colors cursor-pointer"
                  >
                    Build Custom Commission
                  </button>
                </div>
              </div>
            ) : (
              displayedReadyMadeBags.map(bag => {
                const resolved = resolveReadyMadeBagPhoto(bag, recipes, materials);
                const colorInfo = resolveReadyMadeBagColor(bag, materials);
                const hasPhoto = !!resolved.imageUrl;
                const activeReservation = findActiveReservationForBag(bag.id, orders);

                return (
                  <div key={bag.id} className="bg-white rounded-xl border border-stone-200 shadow-sm overflow-hidden flex flex-col hover:shadow-md transition-shadow group">
                    <div className="aspect-[4/5] bg-stone-100 relative overflow-hidden flex items-center justify-center">
                      {hasPhoto ? (
                        <img 
                          src={resolved.imageUrl || undefined} 
                          alt={bag.name} 
                          className={`w-full h-full object-contain transition-transform duration-500 scale-[1.15] group-hover:scale-[1.20] ${resolved.filterClass}`}
                          referrerPolicy="no-referrer"
                          onError={handleImageErrorFallback}
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-stone-100/70 text-stone-400">
                          <div className="w-16 h-16 rounded-xl bg-white flex items-center justify-center shadow-xs text-stone-400 mb-3 border border-stone-200/80">
                            <ShoppingBag size={32} />
                          </div>
                          <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">Photo Coming Soon</span>
                          <span className="text-[11px] text-stone-400 mt-1">One-of-a-kind ready-to-ship bag</span>
                        </div>
                      )}

                      {/* Photo indicator badge */}
                      {resolved.isCustom && (
                        <div className="absolute top-3 left-3 bg-emerald-950/80 backdrop-blur-md text-emerald-300 text-[10px] font-bold px-2.5 py-1 rounded-full border border-emerald-500/30 flex items-center gap-1 shadow-sm z-10">
                          <Camera size={11} />
                          <span>Authentic Photo</span>
                        </div>
                      )}

                      {/* Floating Colorway Badge on Photo (Top Right) */}
                      {colorInfo.displayName && (
                        <div className="absolute top-3 right-3 bg-stone-900/80 backdrop-blur-md text-white text-[11px] font-semibold px-2.5 py-1 rounded-full border border-white/20 flex items-center gap-1.5 shadow-sm z-10">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/60 shadow-2xs"
                            style={{ backgroundColor: colorInfo.swatch.bg, borderColor: colorInfo.swatch.border }}
                          />
                          <span>{colorInfo.displayName}</span>
                        </div>
                      )}

                      {bag.stock <= 0 && activeReservation && (
                        <div className="absolute inset-0 bg-stone-950/45 backdrop-blur-[2px] flex items-center justify-center z-20 p-4">
                          <span className="bg-amber-900/90 text-amber-100 font-semibold tracking-wide px-3.5 py-2 rounded-full text-xs shadow-md border border-amber-500/40 flex items-center gap-1.5 text-center">
                            <Timer size={14} className="text-amber-300 shrink-0" />
                            <span>On 48-Hour Hold</span>
                          </span>
                        </div>
                      )}

                      {bag.stock <= 0 && !activeReservation && (
                        <div className="absolute inset-0 bg-white/60 backdrop-blur-sm flex items-center justify-center z-20">
                          <span className="bg-stone-900 text-white font-semibold tracking-wide px-4 py-2 rounded-full uppercase tracking-wider text-sm shadow-md">Sold Out</span>
                        </div>
                      )}
                    </div>
                    <div className="p-6 flex flex-col flex-1">
                      <div className="flex justify-between items-start gap-4 mb-2">
                        <div className="flex flex-col gap-1.5">
                          <h3 className="font-serif tracking-tight text-lg text-stone-900 leading-tight">{bag.name}</h3>
                          
                          {/* Prominent Colorway Badge under Title */}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-stone-100 border border-stone-200/90 text-stone-800 text-[11px] font-medium shadow-2xs">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15 shadow-2xs"
                                style={{ backgroundColor: colorInfo.swatch.bg, borderColor: colorInfo.swatch.border }}
                              />
                              <span className="text-stone-500 font-normal">Color:</span>
                              <strong className="font-semibold text-stone-900">{colorInfo.displayName}</strong>
                            </div>
                            {colorInfo.isPremium && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-amber-200/60 bg-amber-50 text-amber-800 text-[10px] font-bold uppercase tracking-wider shadow-xs">
                                <Sparkles size={10} className="text-amber-500" /> Premium Yarn
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="font-bold text-stone-900 bg-stone-100 px-2 py-1 rounded border border-stone-200 whitespace-nowrap">${(((bag?.retailSurcharge || 0) > 0 ? (bag?.retailSurcharge || 0) : (bag?.unitCost || 0))).toFixed(2)}</span>
                      </div>
                      {bag.description && (
                        <p className="text-sm text-stone-500 mb-3 flex-1 whitespace-pre-wrap">{bag.description}</p>
                      )}

                      {/* Ready-to-Ship Turnaround & Care Card */}
                      <div className="mb-4 space-y-2.5">
                        <div className="flex items-center gap-1.5 text-xs text-emerald-800 bg-emerald-50/80 px-2.5 py-1 rounded-lg border border-emerald-200/60 font-medium">
                          <Clock size={13} className="text-emerald-600 shrink-0" />
                          <span>In-Stock: Ships within 24 hours (or free local pickup)</span>
                        </div>
                        
                        <BagCareGuideCard
                          bagName={bag.name}
                          yarnType={colorInfo.displayName ? `${colorInfo.displayName} Recycled T-Shirt Yarn` : 'Recycled T-Shirt Yarn'}
                          isReadyMade={true}
                          defaultExpanded={false}
                        />
                      </div>

                      {bag.stock > 0 ? (
                        <div className="mt-auto pt-2 space-y-2">
                          <button 
                            className="w-full py-2.5 px-3 rounded-xl font-bold text-sm bg-stone-900 text-white hover:bg-stone-800 cursor-pointer shadow-sm active:scale-95 transition-all flex items-center justify-center gap-2"
                            type="button"
                            onClick={() => {
                              setCustomerName('');
                              setCustomerContact('');
                              setCheckoutBag(bag);
                            }}
                          >
                            <ShoppingBag size={15} />
                            <span>Buy Now — ${(((bag?.retailSurcharge || 0) > 0 ? (bag?.retailSurcharge || 0) : (bag?.unitCost || 0))).toFixed(2)}</span>
                          </button>

                          <button 
                            className="w-full py-2 px-3 rounded-xl font-semibold text-xs bg-amber-50 text-amber-950 border border-amber-300 hover:bg-amber-100 hover:border-amber-400 cursor-pointer transition-all flex items-center justify-center gap-1.5 active:scale-95 shadow-2xs"
                            type="button"
                            onClick={() => {
                              setCustomerName('');
                              setCustomerContact('');
                              setCustomerEmail('');
                              setShippingAddress('');
                              setReservationDeliveryPreference('pickup');
                              setReservationNotes('');
                              setReserveBag(bag);
                            }}
                          >
                            <Bookmark size={13} className="text-amber-700" />
                            <span>Reserve (48h Hold)</span>
                          </button>
                        </div>
                      ) : activeReservation ? (
                        <div className="mt-auto pt-2 space-y-2">
                          <div className="w-full py-2.5 px-3 rounded-xl bg-amber-50/90 border border-amber-300/80 text-amber-900 text-xs font-semibold flex items-center justify-center gap-1.5 text-center shadow-2xs">
                            <Clock size={14} className="text-amber-700 shrink-0" />
                            <span>Reserved on Hold ({activeReservation.details.formattedRemaining})</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => openVipModalWithInterest()}
                            className="w-full py-1.5 text-[11px] font-semibold text-stone-600 hover:text-stone-900 transition-colors underline cursor-pointer text-center"
                          >
                            Notify me if hold expires or bag restocks
                          </button>
                        </div>
                      ) : (
                        <button 
                          className="w-full py-3 rounded-xl font-bold text-sm bg-stone-100 text-stone-400 cursor-not-allowed mt-auto flex items-center justify-center"
                          disabled
                          type="button"
                        >
                          Sold Out
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {portalMode === 'lookbook' && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          <SocialFeedGallery
            onCustomizeBag={handleCustomizeFromSocial}
            onOpenVipModal={() => openVipModalWithInterest()}
          />

          <VipDropBanner
            onOpenModal={() => openVipModalWithInterest()}
            context="general"
          />
        </div>
      )}

      {portalMode === 'track' && (
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="bg-white rounded-lg shadow-sm border border-stone-200/60 p-8 md:p-12 text-center relative overflow-hidden">
            <h2 className="text-3xl font-serif tracking-tight text-stone-900 mb-4">Track My Order</h2>
            
            {!trackedOrder ? (
              <>
                <p className="text-stone-500 mb-8 max-w-md mx-auto">Enter your Order ID (or the last 6 characters) to check the status of your bespoke commission.</p>
                <form onSubmit={handleTrackOrder} className="max-w-sm mx-auto space-y-4 text-left">
                  {trackError && (
                    <div className="p-3 bg-red-50 text-red-600 text-sm font-medium rounded-xl border border-red-100 flex items-start gap-2">
                      <AlertCircle size={16} className="mt-0.5 shrink-0" />
                      <span>{trackError}</span>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">Order ID *</label>
                    <input 
                      type="text" 
                      required
                      value={trackOrderId}
                      onChange={e => setTrackOrderId(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-stone-500 focus:border-stone-500" 
                      placeholder="e.g. 8f2a1b" 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">Email Address (Optional)</label>
                    <input 
                      type="email" 
                      value={trackEmail}
                      onChange={e => setTrackEmail(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-stone-500 focus:border-stone-500" 
                      placeholder="e.g. jane@example.com" 
                    />
                  </div>
                  <button type="submit" className="w-full py-3 mt-4 rounded-xl bg-stone-900 text-white font-semibold tracking-wide text-sm hover:bg-stone-800 transition-colors shadow-md">
                    Track Order
                  </button>
                </form>
              </>
            ) : (
              <div className="max-w-md mx-auto text-left space-y-6">
                <button 
                  onClick={() => setTrackedOrder(null)} 
                  className="text-sm font-bold text-stone-500 hover:text-stone-900 flex items-center gap-1 transition-colors"
                >
                  <ArrowLeft size={16} /> Back to tracking
                </button>
                
                <div className="bg-stone-50 p-6 rounded-xl border border-stone-200">
                  <div className="flex items-center gap-3 mb-6">
                    <div className={`p-2 rounded-xl ${
                      trackedOrder.status === 'Completed' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/50' :
                      trackedOrder.status === 'In Progress' ? 'bg-amber-100 text-amber-700' :
                      'bg-stone-200 text-stone-700'
                    }`}>
                      <CheckCircle2 size={24} />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-stone-500 uppercase tracking-wider">Status</div>
                      <div className="text-lg font-bold text-stone-900">{trackedOrder.status}</div>
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <div>
                      <div className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-1">Customer</div>
                      <div className="text-stone-900 font-medium">{trackedOrder.customerName}</div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-1">Order Details</div>
                      <div className="text-stone-900 font-medium">{trackedOrder.notes.split('|')[0] || 'Custom Item'}</div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-1">Order ID</div>
                      <div className="text-stone-900 font-mono text-sm">{trackedOrder.id}</div>
                    </div>
                  </div>
                </div>

                {/* Bag Care & Fiber Guide Card */}
                <BagCareGuideCard
                  bagName={trackedOrder.notes?.split('|')[0] || 'Handcrafted Bag'}
                  yarnType={trackedOrder.yarnType}
                  yarnColor={trackedOrder.yarnColorName}
                  isReadyMade={false}
                  defaultExpanded={false}
                />

                {/* Customer Photo & Review Submission */}
                <div className="p-6 rounded-2xl bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/25 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-700 flex items-center justify-center shrink-0 border border-amber-500/30">
                      <Camera size={20} />
                    </div>
                    <div>
                      <h4 className="text-sm font-serif font-bold text-stone-900 flex items-center gap-1.5">
                        <span>Share Your Bag in the Wild</span>
                        <span className="text-[10px] font-sans px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 font-bold uppercase tracking-wider">
                          Community
                        </span>
                      </h4>
                      <p className="text-xs text-stone-600 leading-snug">
                        Submit a styled photo wearing your bag to be featured in the community lookbook!
                      </p>
                    </div>
                  </div>

                  {portalReviewSuccess ? (
                    <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold flex items-center gap-2 border border-emerald-200">
                      <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                      <span>Thank you! Your photo and review are now featured on our Social Feed!</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsPortalReviewModalOpen(true)}
                      className="w-full py-3 bg-stone-900 hover:bg-stone-800 text-white rounded-xl font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                    >
                      <Star size={14} className="fill-amber-400 text-amber-400" />
                      <span>Submit Photo & Review</span>
                    </button>
                  )}
                </div>

              </div>
            )}
          </div>
        </div>
      )}

      {/* Review Submission Modal for Track Order */}
      {trackedOrder && (
        <CustomerReviewSubmissionModal
          orderId={trackedOrder.id}
          customerName={trackedOrder.customerName}
          bagName={trackedOrder.notes?.split('|')[0] || 'Custom Bag'}
          yarnColor={trackedOrder.yarnColorName}
          isOpen={isPortalReviewModalOpen}
          onClose={() => setIsPortalReviewModalOpen(false)}
          onSubmitted={() => {
            setPortalReviewSuccess(true);
            setIsPortalReviewModalOpen(false);
          }}
        />
      )}

      {/* Floating Action / Price Bar for Mobile Devices */}
      {portalMode === 'commission' && !submittedOrder && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-stone-200 px-4 py-3 z-30 shadow-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div 
              className={`w-8 h-8 rounded-full shadow-inner border border-stone-300 shrink-0 `}
              style={ (colorMode === 'preset' && activeColorSwatch.isPattern) ? { backgroundImage: activeColorSwatch.bg, backgroundSize: 'cover' } : { backgroundColor: colorMode === 'preset' ? (activeColorSwatch.bg || '#d6d3d1') : '#d6d3d1' } } 
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-stone-900 truncate leading-tight">{configuredBagTitle || 'Custom Bag'}</p>
              <p className="text-[11px] text-stone-500 font-medium leading-tight">${finalPrice.toFixed(2)} total</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const step4 = document.getElementById('step-4-details');
              if (step4) {
                step4.scrollIntoView({ behavior: 'smooth' });
              }
            }}
            className="px-4 py-2.5 bg-stone-900 text-white rounded-xl text-xs font-bold shadow-md hover:bg-stone-800 active:scale-95 transition-all flex items-center gap-1.5 shrink-0 min-h-[44px] cursor-pointer"
          >
            <span>Review & Order</span>
            <ArrowRight size={14} />
          </button>
        </div>
      )}

      {/* Ready-Made Bag Checkout Modal */}
      {checkoutBag && (() => {
        const resolvedCheckoutPhoto = resolveReadyMadeBagPhoto(checkoutBag, recipes, materials);
        const checkoutColorInfo = resolveReadyMadeBagColor(checkoutBag, materials);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/50 backdrop-blur-sm overflow-y-auto">
            <div className="bg-white rounded-lg shadow-sm border border-stone-200/60 w-full max-w-md my-auto relative overflow-hidden flex flex-col">
              <div className="p-6 border-b border-stone-100 flex items-center justify-between shrink-0 bg-stone-50/50">
                <div className="flex items-center gap-3">
                  {resolvedCheckoutPhoto.imageUrl ? (
                    <img 
                      src={resolvedCheckoutPhoto.imageUrl || undefined} 
                      alt={checkoutBag.name} 
                      className={`w-12 h-12 rounded-xl object-contain p-1.5 bg-white border border-stone-200 shadow-sm ${resolvedCheckoutPhoto.filterClass}`} 
                      referrerPolicy="no-referrer"
                      onError={handleImageErrorFallback}
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shadow-sm border border-purple-200/50">
                      <ShoppingBag size={20} />
                    </div>
                  )}
                  <div>
                    <h2 className="text-xl font-serif tracking-tight text-stone-900">Checkout</h2>
                    <p className="text-xs font-medium text-stone-500">{checkoutBag.name}</p>
                    {checkoutColorInfo.displayName && (
                      <div className="inline-flex items-center gap-1.5 mt-1 px-2 py-0.5 rounded-md bg-stone-100 border border-stone-200 text-stone-800 text-[11px] font-medium">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-stone-300 shadow-2xs"
                          style={{ backgroundColor: checkoutColorInfo.swatch.bg, borderColor: checkoutColorInfo.swatch.border }}
                        />
                        <span className="text-stone-500">Color:</span>
                        <strong className="font-semibold text-stone-900">{checkoutColorInfo.displayName}</strong>
                      </div>
                    )}
                  </div>
                </div>
                <button onClick={() => setCheckoutBag(null)} className="p-2 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-full transition-colors cursor-pointer">
                  <X size={20} />
                </button>
              </div>
              
              <form onSubmit={handleReadyMadeSubmit} className="p-6 space-y-4">
                <div className="flex items-center justify-between p-4 bg-stone-50 rounded-xl border border-stone-200/60 mb-2">
                   <div>
                     <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider block">Total Price</span>
                     <span className="text-[11px] text-stone-400">
                       {deliveryMethod === 'shipping' ? 'Includes $10.00 flat rate shipping' : 'Free local pickup'}
                     </span>
                   </div>
                   <span className="text-2xl font-bold text-stone-900">${((((checkoutBag?.retailSurcharge || 0) > 0 ? (checkoutBag?.retailSurcharge || 0) : (checkoutBag?.unitCost || 0))) + shippingFee).toFixed(2)}</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">Delivery Method *</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setDeliveryMethod('shipping');
                        setShippingFee(10);
                      }}
                      className={`p-3 rounded-xl border-2 text-left transition-colors flex items-center justify-between cursor-pointer ${
                        deliveryMethod === 'shipping' 
                          ? 'border-purple-600 bg-purple-50/80 shadow-xs' 
                          : 'border-stone-200 bg-white hover:border-stone-300'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-stone-900 text-xs flex items-center gap-1.5">
                          <MapPin size={13} className="text-purple-600" />
                          <span>Shipping</span>
                        </div>
                        <div className="text-[11px] text-stone-500 mt-0.5">+$10.00 Flat Rate</div>
                      </div>
                      {deliveryMethod === 'shipping' && <CheckCircle2 size={16} className="text-purple-600 shrink-0" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeliveryMethod('pickup');
                        setShippingFee(0);
                      }}
                      className={`p-3 rounded-xl border-2 text-left transition-colors flex items-center justify-between cursor-pointer ${
                        deliveryMethod === 'pickup' 
                          ? 'border-purple-600 bg-purple-50/80 shadow-xs' 
                          : 'border-stone-200 bg-white hover:border-stone-300'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-stone-900 text-xs flex items-center gap-1.5">
                          <ShoppingBag size={13} className="text-purple-600" />
                          <span>Local Pickup</span>
                        </div>
                        <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">Free</div>
                      </div>
                      {deliveryMethod === 'pickup' && <CheckCircle2 size={16} className="text-purple-600 shrink-0" />}
                    </button>
                  </div>
                </div>

                {deliveryMethod === 'pickup' && (
                  <div className="bg-emerald-50 border border-emerald-200/80 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-emerald-900">
                    <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="font-bold block text-emerald-950 mb-0.5">Ready for Pickup (Unpaid Complete)</strong>
                      This bag is finished and in stock. It will be reserved under your name as <em>Unpaid Complete</em> and held for local pickup.
                    </div>
                  </div>
                )}
              
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">Your Full Name *</label>
                  <div className="relative">
                    <User size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={e => setCustomerName(e.target.value)}
                      placeholder="Jane Doe"
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
                    />
                  </div>
                </div>

                {/* Email Address - Strictly REQUIRED if Shipping is selected */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                      Email Address {deliveryMethod === 'shipping' ? '*' : '(Optional)'}
                    </label>
                    {deliveryMethod === 'shipping' && (
                      <span className="text-[10px] text-purple-700 font-semibold bg-purple-50 px-2 py-0.5 rounded border border-purple-200/60">
                        Required for tracking
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Mail size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                      type="email"
                      required={deliveryMethod === 'shipping'}
                      value={customerEmail}
                      onChange={e => setCustomerEmail(e.target.value)}
                      placeholder="jane@example.com"
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
                    />
                  </div>
                </div>

                {/* Phone or Contact Handle */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                      Phone / Instagram {deliveryMethod === 'pickup' && !customerEmail ? '*' : '(Optional)'}
                    </label>
                    {deliveryMethod === 'pickup' && (
                      <span className="text-[10px] text-stone-500">For pickup notice</span>
                    )}
                  </div>
                  <div className="relative">
                    <Phone size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      required={deliveryMethod === 'pickup' && !customerEmail}
                      value={customerContact}
                      onChange={e => setCustomerContact(e.target.value)}
                      placeholder="(555) 000-0000 or @handle"
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
                    />
                  </div>
                </div>

                {/* Shipping Address - Strictly REQUIRED if Shipping is selected */}
                {deliveryMethod === 'shipping' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                        Shipping Address *
                      </label>
                      <span className="text-[10px] text-purple-700 font-semibold bg-purple-50 px-2 py-0.5 rounded border border-purple-200/60">
                        Required
                      </span>
                    </div>
                    <div className="relative">
                      <MapPin size={17} className="absolute left-3.5 top-3 text-stone-400" />
                      <textarea
                        required
                        rows={2}
                        value={shippingAddress}
                        onChange={e => setShippingAddress(e.target.value)}
                        placeholder="Street Address, Apt / Suite, City, State, ZIP code"
                        className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all resize-none shadow-xs"
                      />
                    </div>
                  </div>
                )}

                <div className="pt-3 mt-2 border-t border-stone-100">
                  <button
                    type="submit"
                    className="w-full py-3.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-sm transition-colors shadow-md flex justify-center items-center gap-2 cursor-pointer"
                  >
                    <ShoppingBag size={17} />
                    <span>
                      {deliveryMethod === 'pickup' 
                        ? 'Reserve for Free Local Pickup' 
                        : `Complete Purchase & Pay — $${((((checkoutBag?.retailSurcharge || 0) > 0 ? (checkoutBag?.retailSurcharge || 0) : (checkoutBag?.unitCost || 0))) + shippingFee).toFixed(2)}`}
                    </span>
                  </button>
                  <p className="text-center text-xs text-stone-400 mt-2.5 font-medium">
                    {deliveryMethod === 'pickup'
                      ? 'No upfront payment required. Your bag will be held for pickup.'
                      : paymentLink 
                        ? 'Instant payment link and order tracking provided upon confirmation.' 
                        : 'Order confirmation and tracking details will be sent to your email!'}
                  </p>
                </div>
              </form>
          </div>
        </div>
        );
      })()}

      {/* Ready-Made Bag 48-Hour Reservation Modal */}
      {reserveBag && (() => {
        const resolvedReservePhoto = resolveReadyMadeBagPhoto(reserveBag, recipes, materials);
        const reserveColorInfo = resolveReadyMadeBagColor(reserveBag, materials);
        const bagPrice = ((reserveBag?.retailSurcharge || 0) > 0 ? (reserveBag?.retailSurcharge || 0) : (reserveBag?.unitCost || 0));
        const previewExpiry = new Date(Date.now() + 48 * 60 * 60 * 1000).toLocaleString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        });

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm overflow-y-auto">
            <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-lg my-auto relative overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
              
              {/* Header */}
              <div className="p-5 sm:p-6 border-b border-stone-100 flex items-center justify-between shrink-0 bg-stone-50/80">
                <div className="flex items-center gap-3.5">
                  {resolvedReservePhoto.imageUrl ? (
                    <img 
                      src={resolvedReservePhoto.imageUrl || undefined} 
                      alt={reserveBag.name} 
                      className={`w-14 h-14 rounded-xl object-contain p-1 bg-white border border-stone-200 shadow-sm ${resolvedReservePhoto.filterClass}`} 
                      referrerPolicy="no-referrer"
                      onError={handleImageErrorFallback}
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shadow-xs border border-amber-200/60">
                      <Bookmark size={22} />
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="bg-amber-100 text-amber-900 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border border-amber-300">
                        48-Hour Hold
                      </span>
                      <span className="text-xs font-semibold text-stone-500">${bagPrice.toFixed(2)}</span>
                    </div>
                    <h2 className="text-xl font-serif tracking-tight text-stone-900 mt-0.5 leading-tight">{reserveBag.name}</h2>
                    {reserveColorInfo.displayName && (
                      <div className="inline-flex items-center gap-1.5 mt-1 px-2 py-0.5 rounded-md bg-stone-100 border border-stone-200 text-stone-800 text-[11px] font-medium">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-stone-300 shadow-2xs"
                          style={{ backgroundColor: reserveColorInfo.swatch.bg, borderColor: reserveColorInfo.swatch.border }}
                        />
                        <span className="text-stone-500">Color:</span>
                        <strong className="font-semibold text-stone-900">{reserveColorInfo.displayName}</strong>
                      </div>
                    )}
                  </div>
                </div>
                <button 
                  onClick={() => setReserveBag(null)} 
                  className="p-2 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-full transition-colors cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              {/* 48-Hour Hold Policy Banner */}
              <div className="bg-amber-50/90 border-b border-amber-200/80 p-4 px-6 flex items-start gap-3">
                <Timer size={20} className="text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900 space-y-1">
                  <p className="font-bold text-amber-950">
                    Complimentary 48-Hour Reservation Hold
                  </p>
                  <p className="text-amber-800 leading-relaxed">
                    We will save this bag exclusively under your name for <strong>48 hours</strong>. No upfront payment or credit card is required today.
                  </p>
                  <p className="font-medium text-[11px] text-amber-900/80 pt-0.5">
                    ⏳ Hold will expire on: <span className="font-bold text-amber-950">{previewExpiry}</span>
                  </p>
                </div>
              </div>
              
              <form onSubmit={handleReservationSubmit} className="p-6 space-y-4">
                
                {/* Full Name */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">Your Full Name *</label>
                  <div className="relative">
                    <User size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={e => setCustomerName(e.target.value)}
                      placeholder="Jane Doe"
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
                    />
                  </div>
                </div>

                {/* Email Address */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                      Email Address *
                    </label>
                    <span className="text-[10px] text-stone-500">For hold confirmation & receipt</span>
                  </div>
                  <div className="relative">
                    <Mail size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                      type="email"
                      required
                      value={customerEmail}
                      onChange={e => setCustomerEmail(e.target.value)}
                      placeholder="jane@example.com"
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
                    />
                  </div>
                </div>

                {/* Phone / Instagram Handle */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                      Phone Number or Instagram Handle
                    </label>
                    <span className="text-[10px] text-stone-500">For pickup notice</span>
                  </div>
                  <div className="relative">
                    <Phone size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      value={customerContact}
                      onChange={e => setCustomerContact(e.target.value)}
                      placeholder="(555) 000-0000 or @instagram"
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
                    />
                  </div>
                </div>

                {/* Delivery / Pickup Preference */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-2">
                    Fulfillment Preference
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setReservationDeliveryPreference('pickup')}
                      className={`p-2.5 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${
                        reservationDeliveryPreference === 'pickup'
                          ? 'border-amber-500 bg-amber-50 text-amber-950 ring-2 ring-amber-500/20'
                          : 'border-stone-200 bg-stone-50/60 text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      <ShoppingBag size={15} className={reservationDeliveryPreference === 'pickup' ? 'text-amber-700' : 'text-stone-400'} />
                      <span>Local Pickup (Free)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setReservationDeliveryPreference('shipping')}
                      className={`p-2.5 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${
                        reservationDeliveryPreference === 'shipping'
                          ? 'border-amber-500 bg-amber-50 text-amber-950 ring-2 ring-amber-500/20'
                          : 'border-stone-200 bg-stone-50/60 text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      <MapPin size={15} className={reservationDeliveryPreference === 'shipping' ? 'text-amber-700' : 'text-stone-400'} />
                      <span>Ship (+$10)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setReservationDeliveryPreference('undecided')}
                      className={`p-2.5 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${
                        reservationDeliveryPreference === 'undecided'
                          ? 'border-amber-500 bg-amber-50 text-amber-950 ring-2 ring-amber-500/20'
                          : 'border-stone-200 bg-stone-50/60 text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      <Clock size={15} className={reservationDeliveryPreference === 'undecided' ? 'text-amber-700' : 'text-stone-400'} />
                      <span>Decide Later</span>
                    </button>
                  </div>
                </div>

                {/* Optional Shipping Address if shipping chosen */}
                {reservationDeliveryPreference === 'shipping' && (
                  <div className="space-y-1.5 animate-in fade-in duration-150">
                    <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                      Shipping Address (Optional for hold)
                    </label>
                    <textarea
                      rows={2}
                      value={shippingAddress}
                      onChange={e => setShippingAddress(e.target.value)}
                      placeholder="Street Address, City, State, ZIP"
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2 text-xs font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all resize-none"
                    />
                  </div>
                )}

                {/* Notes or questions */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Questions or Special Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={reservationNotes}
                    onChange={e => setReservationNotes(e.target.value)}
                    placeholder="e.g., I will pick up on Saturday afternoon"
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2 text-xs font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
                  />
                </div>

                {/* Submit & Guarantee */}
                <div className="pt-3 border-t border-stone-100 space-y-2.5">
                  <button
                    type="submit"
                    className="w-full py-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm transition-colors shadow-md flex justify-center items-center gap-2 cursor-pointer active:scale-98"
                  >
                    <Bookmark size={17} />
                    <span>Confirm 48-Hour Hold (No Charge Today)</span>
                  </button>
                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-stone-500 text-center">
                    <ShieldCheck size={14} className="text-emerald-600 shrink-0" />
                    <span>Guaranteed reserved for 48 hours. Zero obligation or upfront fee.</span>
                  </div>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Mailing List & Drop Alert Modal */}
      <VipWaitlistModal
        isOpen={isVipModalOpen}
        onClose={() => setIsVipModalOpen(false)}
      />

      {/* Customer Storefront Footer */}
      <footer className="mt-16 border-t border-stone-200 dark:border-stone-800 py-10 px-4 sm:px-6 lg:px-8 text-center text-xs text-stone-500 dark:text-stone-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BrandIconBadge size={28} />
            <span className="font-serif font-semibold text-stone-800 dark:text-stone-200 text-sm">Hook & Chain Studio</span>
          </div>

          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setPortalMode('track')}
              className="hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Order Status Tracker
            </button>
            <button
              type="button"
              onClick={() => openVipModalWithInterest()}
              className="hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Mailing List & Drops
            </button>
            
          </div>

          <div>
            <span>© {new Date().getFullYear()} Hook & Chain. Handcrafted with care.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}


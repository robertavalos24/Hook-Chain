import React, { useState, useMemo, useEffect } from 'react';
import { useAppContext, findMaterial } from '../store';
import { Order, OrderStatus, RecipeMaterial } from '../types';
import { 
  Pencil, Trash2, Plus, Sparkles, AlertCircle, CheckCircle2, ShoppingBag, 
  ShieldCheck, Globe, Mail, Phone, MessageSquare, Copy, Check, Camera, DollarSign, 
  Percent, Link as LinkIcon, ArrowUpDown, ArrowUp, ArrowDown, Search, 
  SlidersHorizontal, RefreshCw, X, Zap, Truck, MapPin, Trophy, Crown, 
  Layers, Box, Scissors, Star, CheckSquare, Square, ChevronRight, ChevronDown, ChevronUp, ExternalLink,
  Users
} from 'lucide-react';
import { 
  analyzeRecipePricing, 
  getYarnMaterialPremium, 
  inferYarnType, 
  calculate70PercentMarginPrice 
} from '../utils/pricing';
import { cleanImageUrl, handleImageErrorFallback } from '../utils/bagPhotoRegistry';
import { 
  getStudioOrderMilestone, 
  getCustomerOrderMilestone, 
  getOrderMilestones, 
  toggleMilestoneOnOrder, 
  getCarrierTrackingUrl, 
  CRAFTING_MILESTONE_DEFS 
} from '../utils/milestones';

type SortKey = 'smart' | 'date' | 'customer' | 'model' | 'color' | 'price' | 'status';
type SortDirection = 'asc' | 'desc';

export function Orders() {
  const { 
    materials, 
    recipes, 
    orders, 
    addOrder, 
    updateOrder, 
    deleteOrder, 
    updateOrderStatus,
    autoSendCrochetEmail,
    setAutoSendCrochetEmail,
    sendCustomerEmail,
    emailTemplatePlaced,
    emailTemplateCrocheting,
    emailTemplateCompleted,
    emailTemplateDelayed,
    sendOwnerOrderNotification,
    ownerNotificationEmails,
    customers
  } = useAppContext();

  const [isAdding, setIsAdding] = useState(false);
  const [simpleEditOrder, setSimpleEditOrder] = useState<Order | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);
  const [milestoneOrderModal, setMilestoneOrderModal] = useState<Order | null>(null);

  // Email Modal State
  const [emailModalOrder, setEmailModalOrder] = useState<Order | null>(null);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isSendingOwnerAlert, setIsSendingOwnerAlert] = useState(false);
  const [emailSendStatus, setEmailSendStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [copiedEmailText, setCopiedEmailText] = useState(false);

  // Sorting & Filtering State
  const [sortKey, setSortKey] = useState<SortKey>(() => {
    return (localStorage.getItem('hc_orders_sort_key') as SortKey) || 'smart';
  });
  const [sortDirection, setSortDirection] = useState<SortDirection>(() => {
    return (localStorage.getItem('hc_orders_sort_dir') as SortDirection) || 'asc';
  });
  const [autoSortEnabled, setAutoSortEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem('hc_orders_autosort');
    return saved !== null ? saved === 'true' : true;
  });
  const [statusFilter, setStatusFilter] = useState<'all' | 'milestones' | OrderStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortToastMessage, setSortToastMessage] = useState<string | null>(null);
  const [highlightOrderId, setHighlightOrderId] = useState<string | null>(null);
  // Default completed & paid orders to collapsed as requested
  const [isCompletedOrdersCollapsed, setIsCompletedOrdersCollapsed] = useState<boolean>(true);
  const [expandedMobileOrderIds, setExpandedMobileOrderIds] = useState<Set<string>>(new Set());

  const toggleMobileOrderExpanded = (orderId: string) => {
    setExpandedMobileOrderIds(prev => {
      const next = new Set(prev);
      if (next.has(orderId)) {
        next.delete(orderId);
      } else {
        next.add(orderId);
      }
      return next;
    });
  };

  // Persist sort preferences
  useEffect(() => {
    try {
      localStorage.setItem('hc_orders_sort_key', sortKey);
      localStorage.setItem('hc_orders_sort_dir', sortDirection);
      localStorage.setItem('hc_orders_autosort', String(autoSortEnabled));
    } catch (e) {}
  }, [sortKey, sortDirection, autoSortEnabled]);

  // Flash highlight timeout
  useEffect(() => {
    if (highlightOrderId) {
      const timer = setTimeout(() => setHighlightOrderId(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [highlightOrderId]);

  // Trigger manual sort button action with feedback
  const handleManualSort = () => {
    let desc = '';
    if (sortKey === 'smart') {
      desc = sortDirection === 'asc' 
        ? 'Crocheting → Placed → Unpaid/Paid (Oldest First)' 
        : 'Crocheting → Placed → Unpaid/Paid (Newest First)';
    } else if (sortKey === 'date') {
      desc = sortDirection === 'asc' ? 'Oldest Date First' : 'Newest Date First';
    } else if (sortKey === 'customer') {
      desc = sortDirection === 'asc' ? 'Customer A → Z' : 'Customer Z → A';
    } else if (sortKey === 'model') {
      desc = sortDirection === 'asc' ? 'Bag Model A → Z' : 'Bag Model Z → A';
    } else if (sortKey === 'price') {
      desc = sortDirection === 'desc' ? 'Highest Value First' : 'Lowest Value First';
    } else if (sortKey === 'status') {
      desc = sortDirection === 'asc' ? 'Crocheting → Placed → Unpaid/Paid' : 'Paid/Unpaid → Placed → Crocheting';
    } else {
      desc = 'Sorted';
    }

    setSortToastMessage(`✓ Orders Sorted: ${desc}`);
    setTimeout(() => setSortToastMessage(null), 2500);
  };

  // Column header click handler
  const handleColumnHeaderSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      // Sensible defaults when switching columns
      if (key === 'smart' || key === 'status') {
        setSortDirection('asc'); // Default to Crocheting -> Placed -> Completed (oldest first)
      } else if (key === 'date' || key === 'price') {
        setSortDirection('desc');
      } else {
        setSortDirection('asc');
      }
    }
  };

  // Helper to extract yarn color display string
  const getOrderColorDisplay = (order: Order) => {
    if (order.yarnColorName) return order.yarnColorName;
    if (order.actualMaterials && order.actualMaterials.length > 0) {
      const yarnMats = order.actualMaterials.filter(rm => {
        const m = findMaterial(materials, rm.materialId);
        return m ? (m.category === 'Yarn' || m.unit === 'skeins') : (rm.roleName?.toLowerCase().includes('yarn') ?? true);
      });
      if (yarnMats.length > 0) {
        return yarnMats.map(rm => {
          const m = findMaterial(materials, rm.materialId);
          return `${m?.name || 'Yarn'} (${rm.quantity} skeins)`;
        }).join(', ');
      }
    }
    return 'Custom Colorway';
  };

  // Load specific template into Email Modal
  const loadTemplateIntoEmailModal = (type: 'placed' | 'crocheting' | 'completed' | 'delayed', ord?: Order) => {
    const targetOrder = ord || emailModalOrder;
    if (!targetOrder) return;
    const recipe = recipes.find(r => r.id === targetOrder.recipeId);
    const recipeName = recipe?.name || 'Custom Bag';
    const colorway = getOrderColorDisplay(targetOrder);

    let tSubject = '';
    let tBody = '';

    if (type === 'completed') {
      tSubject = `✨ Great news! Your handcrafted ${recipeName} is finished and ready!`;
      tBody = emailTemplateCompleted
        .replace(/\{\{customerName\}\}/g, targetOrder.customerName || 'there')
        .replace(/\{\{recipeName\}\}/g, recipeName)
        .replace(/\{\{yarnColor\}\}/g, colorway)
        .replace(/\{\{orderId\}\}/g, targetOrder.id.slice(-6).toUpperCase());
    } else if (type === 'placed') {
      tSubject = `🧶 Order Received: Your Handcrafted ${recipeName}!`;
      tBody = emailTemplatePlaced
        .replace(/\{\{customerName\}\}/g, targetOrder.customerName || 'there')
        .replace(/\{\{recipeName\}\}/g, recipeName)
        .replace(/\{\{yarnColor\}\}/g, colorway)
        .replace(/\{\{orderId\}\}/g, targetOrder.id.slice(-6).toUpperCase());
    } else if (type === 'delayed') {
      tSubject = `⚠️ Update on your handcrafted ${recipeName} (Material Sourcing)`;
      tBody = emailTemplateDelayed
        .replace(/\{\{customerName\}\}/g, targetOrder.customerName || 'there')
        .replace(/\{\{recipeName\}\}/g, recipeName)
        .replace(/\{\{yarnColor\}\}/g, colorway)
        .replace(/\{\{orderId\}\}/g, targetOrder.id.slice(-6).toUpperCase());
    } else {
      tSubject = `🧶 Update on your handcrafted ${recipeName}: We've started crocheting!`;
      tBody = emailTemplateCrocheting
        .replace(/\{\{customerName\}\}/g, targetOrder.customerName || 'there')
        .replace(/\{\{recipeName\}\}/g, recipeName)
        .replace(/\{\{yarnColor\}\}/g, colorway)
        .replace(/\{\{orderId\}\}/g, targetOrder.id.slice(-6).toUpperCase());
    }

    setEmailSubject(tSubject);
    setEmailBody(tBody);
  };

  // Open Email / Notification Modal for an order
  const openEmailModal = (order: Order) => {
    setEmailModalOrder(order);
    setEmailSendStatus(null);
    setCopiedEmailText(false);
    if (order.status === 'Paid & Complete' || order.status === 'Unpaid & Complete' || (order.status as string) === 'Completed') {
      loadTemplateIntoEmailModal('completed', order);
    } else if (order.status === 'Placed') {
      loadTemplateIntoEmailModal('placed', order);
    } else if (order.status === 'Delayed') {
      loadTemplateIntoEmailModal('delayed', order);
    } else {
      loadTemplateIntoEmailModal('crocheting', order);
    }
  };

  // Send Email via Apps Script backend or mailto
  const handleSendEmailViaAppsScript = async () => {
    if (!emailModalOrder) return;
    setIsSendingEmail(true);
    setEmailSendStatus(null);

    const result = await sendCustomerEmail(emailModalOrder.id, {
      to: emailModalOrder.customerContact,
      subject: emailSubject,
      body: emailBody
    });

    setIsSendingEmail(false);
    if (result.success) {
      updateOrder(emailModalOrder.id, {
        lastEmailSentAt: new Date().toISOString(),
        lastEmailType: emailSubject.includes('Order Received') ? 'placed' 
                     : emailSubject.includes('Material Sourcing') ? 'delayed'
                     : emailSubject.includes('finished') ? 'completed'
                     : 'crocheting'
      });
      setEmailSendStatus({ type: 'success', message: result.message });
      setSortToastMessage(`✓ Email notification sent to ${emailModalOrder.customerContact}!`);
      setTimeout(() => {
        setEmailModalOrder(null);
        setSortToastMessage(null);
      }, 2500);
    } else {
      setEmailSendStatus({ type: 'error', message: result.message });
    }
  };

  // Helper to get order price
  const getOrderRetailPrice = (order: Order) => {
    if (order.customPrice !== undefined && order.customPrice !== null) {
      return order.customPrice;
    }
    const recipe = recipes.find(r => r.id === order.recipeId);
    if (recipe) {
      return typeof recipe.retailPrice === 'number' ? recipe.retailPrice : (parseFloat(String(recipe.retailPrice)) || 0);
    }
    const material = materials.find(m => m.id === order.recipeId);
    if (material) {
      return (material?.retailSurcharge || 0) + (material?.unitCost || 0);
    }
    return 0;
  };

  // Filtered & Auto-Sorted Orders list
  const sortedOrders = useMemo(() => {
    let result = [...orders];

    // 1. Status / Milestone filter
    if (statusFilter === 'milestones') {
      result = result.filter(o => getStudioOrderMilestone(o.id, orders) !== null);
    } else if (statusFilter !== 'all') {
      result = result.filter(o => o.status === statusFilter);
    }

    // 2. Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(o => {
        const custName = (o.customerName || '').toLowerCase();
        const contact = (o.customerContact || '').toLowerCase();
        const notesText = (o.notes || '').toLowerCase();
        const recipe = recipes.find(r => r.id === o.recipeId);
        const material = !recipe ? materials.find(m => m.id === o.recipeId) : null;
        const recipeName = (recipe?.name || material?.name || '').toLowerCase();
        const color = getOrderColorDisplay(o).toLowerCase();
        const yarnType = (o.yarnType || '').toLowerCase();
        const priceStr = getOrderRetailPrice(o).toFixed(2);
        
        // Digit-tolerant search for phone numbers (e.g. 210 241-4789 vs 2102414789)
        const cleanContactDigits = (o.customerContact || '').replace(/\D/g, '');
        const cleanQueryDigits = q.replace(/\D/g, '');
        const matchesPhoneDigits = cleanQueryDigits.length >= 3 && cleanContactDigits.includes(cleanQueryDigits);
        
        return custName.includes(q) || 
               contact.includes(q) || 
               matchesPhoneDigits ||
               notesText.includes(q) || 
               recipeName.includes(q) || 
               color.includes(q) || 
               yarnType.includes(q) || 
               priceStr.includes(q) ||
               (o.status || '').toLowerCase().includes(q);
      });
    }

    // 3. Sorting (if autoSortEnabled or default)
    result.sort((a, b) => {
      const aTime = new Date(a.date).getTime() || 0;
      const bTime = new Date(b.date).getTime() || 0;

      if (sortKey === 'smart') {
        const statusWeight: Record<OrderStatus | string, number> = {
          'Crocheting': 1,
          'In Progress': 1,
          'Delayed': 2,
          'Placed': 3,
          'Unpaid & Complete': 4,
          'Paid & Complete': 5
        };
        const aWeight = statusWeight[a.status] || 99;
        const bWeight = statusWeight[b.status] || 99;
        
        if (aWeight !== bWeight) {
          return aWeight - bWeight; // Crocheting on top (1), Placed next (2), Unpaid/Paid at the bottom (3,4)
        }
        
        // Within the same status category, sort by date (default: oldest orders first)
        if (sortDirection === 'desc') {
          return bTime - aTime; // Newest first
        } else {
          return aTime - bTime; // Oldest first
        }
      }

      if (sortKey === 'date') {
        return sortDirection === 'asc' ? aTime - bTime : bTime - aTime;
      }

      if (sortKey === 'customer') {
        const aName = (a.customerName || '').trim();
        const bName = (b.customerName || '').trim();
        const cmp = aName.localeCompare(bName, undefined, { sensitivity: 'base' });
        return sortDirection === 'asc' ? cmp : -cmp;
      }

      if (sortKey === 'model') {
        const aRecipe = recipes.find(r => r.id === a.recipeId)?.name || materials.find(m => m.id === a.recipeId)?.name || '';
        const bRecipe = recipes.find(r => r.id === b.recipeId)?.name || materials.find(m => m.id === b.recipeId)?.name || '';
        const cmp = aRecipe.localeCompare(bRecipe, undefined, { sensitivity: 'base' });
        return sortDirection === 'asc' ? cmp : -cmp;
      }

      if (sortKey === 'color') {
        const aColor = getOrderColorDisplay(a);
        const bColor = getOrderColorDisplay(b);
        const cmp = aColor.localeCompare(bColor, undefined, { sensitivity: 'base' });
        return sortDirection === 'asc' ? cmp : -cmp;
      }

      if (sortKey === 'price') {
        const aPrice = getOrderRetailPrice(a);
        const bPrice = getOrderRetailPrice(b);
        return sortDirection === 'asc' ? aPrice - bPrice : bPrice - aPrice;
      }

      if (sortKey === 'status') {
        const statusWeight: Record<OrderStatus | string, number> = {
          'Crocheting': 1,
          'In Progress': 1,
          'Delayed': 2,
          'Placed': 3,
          'Unpaid & Complete': 4,
          'Paid & Complete': 5
        };
        const aWeight = statusWeight[a.status] || 99;
        const bWeight = statusWeight[b.status] || 99;
        if (aWeight !== bWeight) {
          return sortDirection === 'asc' ? aWeight - bWeight : bWeight - aWeight;
        }
        return sortDirection === 'asc' ? aTime - bTime : bTime - aTime; // secondary tiebreak by date
      }

      return aTime - bTime;
    });

    return result;
  }, [orders, statusFilter, searchQuery, sortKey, sortDirection, recipes, materials]);

  // Helper to check if an order is completed and paid
  const isCompletedAndPaid = (order: Order) => 
    order.status === 'Paid & Complete' || (order.status as string) === 'Completed';

  // Partition sorted orders into active vs completed & paid
  const activeOrders = useMemo(() => {
    if (statusFilter === 'all') {
      return sortedOrders.filter(o => !isCompletedAndPaid(o));
    }
    if (statusFilter === 'Paid & Complete') {
      return [];
    }
    return sortedOrders;
  }, [sortedOrders, statusFilter]);

  const completedPaidOrders = useMemo(() => {
    if (statusFilter === 'all') {
      return sortedOrders.filter(o => isCompletedAndPaid(o));
    }
    if (statusFilter === 'Paid & Complete') {
      return sortedOrders;
    }
    return [];
  }, [sortedOrders, statusFilter]);

  // Total revenue of completed & paid orders
  const completedPaidRevenue = useMemo(() => {
    return orders
      .filter(isCompletedAndPaid)
      .reduce((sum, o) => sum + getOrderRetailPrice(o), 0);
  }, [orders, recipes, materials]);

  // Counts for status tabs
  const orderCounts = useMemo(() => {
    return {
      all: orders.length,
      placed: orders.filter(o => o.status === 'Placed').length,
      crocheting: orders.filter(o => o.status === 'Crocheting' || (o.status as any) === 'In Progress').length,
      paidComplete: orders.filter(o => o.status === 'Paid & Complete').length,
      unpaidComplete: orders.filter(o => o.status === 'Unpaid & Complete').length,
      milestones: orders.filter(o => getStudioOrderMilestone(o.id, orders) !== null).length,
    };
  }, [orders]);

  const [customerName, setCustomerName] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [recipeId, setRecipeId] = useState('');
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [orderMaterials, setOrderMaterials] = useState<RecipeMaterial[]>([]);
  const [notes, setNotes] = useState('');
  const [customPriceInput, setCustomPriceInput] = useState<string>('');

  const handleSelectCustomer = (customerId: string) => {
    setSelectedCustomerId(customerId);
    if (!customerId) return;
    const client = customers.find(c => c.id === customerId);
    if (client) {
      setCustomerName(client.name || '');
      const contact = client.email || client.phone || (client.instagram ? `@${client.instagram}` : '');
      setCustomerContact(contact);
      const addr = client.shippingAddress || [
        client.addressLine1,
        client.addressLine2,
        [client.city, client.state, client.postalCode].filter(Boolean).join(' '),
        client.country !== 'USA' ? client.country : ''
      ].filter(Boolean).join(', ');
      setShippingAddress(addr);
    }
  };

  const handleCopyCustomerLink = () => {
    const baseUrl = window.location.href.split('?')[0].split('#')[0];
    const customerUrl = `${baseUrl}?mode=order`;
    navigator.clipboard.writeText(customerUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 3000);
  };

  // Sorted Yarns for Color Picker (Alphabetical by Name)
  const yarnOptions = useMemo(() => {
    return materials
      .filter(m => m.category === 'Yarn' || m.unit === 'skeins')
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [materials]);

  // Sorted non-yarn materials (Alphabetical by Category then Name)
  const nonYarnOptions = useMemo(() => {
    return materials
      .filter(m => m.category !== 'Yarn' && m.unit !== 'skeins')
      .sort((a, b) => {
        const cat = (a.category || 'Other').localeCompare(b.category || 'Other');
        if (cat !== 0) return cat;
        return a.name.localeCompare(b.name);
      });
  }, [materials]);

  const selectedRecipe = useMemo(() => {
    return recipes.find(r => r.id === recipeId);
  }, [recipes, recipeId]);

  const availableVariants = useMemo(() => {
    return selectedRecipe?.yarnVariants || [];
  }, [selectedRecipe]);

  const chosenVariant = useMemo(() => {
    if (!selectedRecipe) return undefined;
    if (availableVariants.length > 0) {
      if (selectedVariantId) {
        const found = availableVariants.find(v => v.id === selectedVariantId);
        if (found) return found;
      }
      return availableVariants.find(v => v.isDefault) || availableVariants[0];
    }
    return undefined;
  }, [selectedRecipe, availableVariants, selectedVariantId]);

  // When recipe selection changes
  const handleRecipeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    setRecipeId(id);
    const recipe = recipes.find(r => r.id === id);
    if (recipe && Array.isArray(recipe.materials)) {
      const defaultVar = recipe.yarnVariants?.find(v => v.isDefault) || recipe.yarnVariants?.[0];
      setSelectedVariantId(defaultVar?.id || '');
      
      const newMats = recipe.materials.map(m => {
        const mat = findMaterial(materials, m.materialId);
        const isYarn = mat ? (mat.category === 'Yarn' || mat.unit === 'skeins') : (m.roleName?.toLowerCase().includes('yarn') ?? true);
        if (isYarn) {
          if (defaultVar) {
            return { ...m, quantity: defaultVar.yarnQuantity };
          }
        }
        return { ...m };
      });
      setOrderMaterials(newMats);
      if (defaultVar?.retailPrice) {
        setCustomPriceInput(defaultVar.retailPrice.toFixed(2));
      } else {
        setCustomPriceInput('');
      }
    } else {
      setSelectedVariantId('');
      setOrderMaterials([]);
      setCustomPriceInput('');
    }
  };

  const handleSelectVariant = (variantId: string) => {
    setSelectedVariantId(variantId);
    const variant = availableVariants.find(v => v.id === variantId);
    if (variant) {
      setOrderMaterials(prev => prev.map(m => {
        const mat = findMaterial(materials, m.materialId);
        const isYarn = mat ? (mat.category === 'Yarn' || mat.unit === 'skeins') : (m.roleName?.toLowerCase().includes('yarn') ?? true);
        if (isYarn) {
          return { ...m, quantity: variant.yarnQuantity };
        }
        return m;
      }));
      if (variant.retailPrice) {
        setCustomPriceInput(variant.retailPrice.toFixed(2));
      }
    }
  };

  // Derive chosen yarn color name(s) for the order summary
  const chosenYarnColorSummary = useMemo(() => {
    const yarnsUsed = orderMaterials.filter(om => {
      const mat = findMaterial(materials, om.materialId);
      return mat ? (mat.category === 'Yarn' || mat.unit === 'skeins') : (om.roleName?.toLowerCase().includes('yarn') ?? true);
    });

    if (yarnsUsed.length === 0) return '';
    return yarnsUsed
      .map(y => {
        const mat = findMaterial(materials, y.materialId);
        return `${mat?.name || 'Yarn'} (${y.quantity} ${mat?.unit || 'skeins'})`;
      })
      .join(', ');
  }, [orderMaterials, materials]);

  // Calculate COGS for current order selection
  const orderCogs = useMemo(() => {
    return orderMaterials.reduce((sum, om) => {
      const mat = findMaterial(materials, om.materialId);
      return sum + (mat?.unitCost || 0) * (om.quantity || 0);
    }, 0);
  }, [orderMaterials, materials]);

  // Find primary yarn material in current order
  const primaryOrderYarnMat = useMemo(() => {
    const yarnRm = orderMaterials.find(om => {
      const mat = findMaterial(materials, om.materialId);
      return mat ? (mat.category === 'Yarn' || mat.unit === 'skeins') : (om.roleName?.toLowerCase().includes('yarn') ?? true);
    });
    return yarnRm ? findMaterial(materials, yarnRm.materialId) : undefined;
  }, [orderMaterials, materials]);

  // Pricing analysis for selected recipe + selected yarn
  const orderPricingAnalysis = useMemo(() => {
    if (!selectedRecipe) return null;
    return analyzeRecipePricing(selectedRecipe, primaryOrderYarnMat, materials);
  }, [selectedRecipe, primaryOrderYarnMat, materials]);

  const effectiveRetailPrice = useMemo(() => {
    if (customPriceInput.trim() !== '') {
      const parsed = parseFloat(customPriceInput);
      return isNaN(parsed) ? 0 : parsed;
    }
    if (orderPricingAnalysis) {
      return orderPricingAnalysis.calculatedRetailPrice;
    }
    return selectedRecipe ? (typeof selectedRecipe.retailPrice === 'number' ? selectedRecipe.retailPrice : (parseFloat(String(selectedRecipe.retailPrice)) || 0)) : 0;
  }, [customPriceInput, orderPricingAnalysis, selectedRecipe]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName || !recipeId) return;

    const yarnName = chosenYarnColorSummary;
    const finalPrice = effectiveRetailPrice;
    const appliedPrem = orderPricingAnalysis ? orderPricingAnalysis.selectedYarnPremium : 0;
    const yarnType = orderPricingAnalysis ? orderPricingAnalysis.selectedYarnType : undefined;

    addOrder({
      customerName,
      customerContact: customerContact.trim() || undefined,
      shippingAddress: shippingAddress.trim() || undefined,
      recipeId,
      status: 'Placed',
      yarnColorName: yarnName,
      actualMaterials: orderMaterials,
      notes,
      source: 'manual',
      customPrice: finalPrice,
      appliedPremium: appliedPrem,
      yarnType
    });
    setSortToastMessage('✓ New Order Added & Auto-Sorted');
    setTimeout(() => setSortToastMessage(null), 2500);

    resetForm();
  };

  const handleEdit = (order: Order) => {
    setSimpleEditOrder(order);
  };

  const resetForm = () => {
    setCustomerName('');
    setCustomerContact('');
    setShippingAddress('');
    setSelectedCustomerId('');
    setRecipeId('');
    setSelectedVariantId('');
    setOrderMaterials([]);
    setNotes('');
    setCustomPriceInput('');
    setIsAdding(false);
  };

  const handleStatusChange = (id: string, newStatus: string) => {
    const ord = orders.find(o => o.id === id);
    updateOrderStatus(id, newStatus as OrderStatus);
    
    if (newStatus === 'Crocheting') {
      if (ord && ord.customerContact && ord.customerContact.includes('@')) {
        if (autoSendCrochetEmail) {
          setSortToastMessage(`🧶 Status: Crocheting & Email dispatched to ${ord.customerContact}!`);
        } else {
          setSortToastMessage(`🧶 Status: Crocheting! (Tip: Click ✉️ to email customer)`);
        }
      } else {
        setSortToastMessage(`🧶 Status updated to Crocheting!`);
      }
    } else if (newStatus === 'Paid & Complete') {
      setSortToastMessage(`✓ Order marked as Paid & Complete!`);
    } else if (newStatus === 'Unpaid & Complete') {
      setSortToastMessage(`✓ Order marked as Unpaid & Complete!`);
    } else {
      setSortToastMessage(`✓ Order status set to ${newStatus}`);
    }
    setTimeout(() => setSortToastMessage(null), 3000);
  };

  const recipeRetailPrice = selectedRecipe ? (typeof selectedRecipe.retailPrice === 'number' ? selectedRecipe.retailPrice : (parseFloat(String(selectedRecipe.retailPrice)) || 0)) : 0;

  const formatOrderDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    const cleanStr = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
    try {
      const parts = cleanStr.split('-');
      if (parts.length === 3) {
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const day = parseInt(parts[2], 10);
        const d = new Date(year, month, day);
        if (!isNaN(d.getTime())) {
          return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        }
      }
      const d = new Date(cleanStr);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      }
    } catch (e) {
      // Fallback
    }
    return cleanStr;
  };

  const renderMobileOrderCard = (order: Order) => {
    const recipe = recipes.find(r => r.id === order.recipeId);
    const material = !recipe ? materials.find(m => m.id === order.recipeId) : null;
    const orderPrice = getOrderRetailPrice(order);
    const isHighlighted = highlightOrderId === order.id;
    const colorDisplay = getOrderColorDisplay(order);
    const isExpanded = expandedMobileOrderIds.has(order.id);

    const studioMilestone = getStudioOrderMilestone(order.id, orders);
    const currentMilestones = getOrderMilestones(order);
    const completedMilestonesCount = currentMilestones.filter(m => m.completed).length;

    const actualOrderCogs = (order.actualMaterials || recipe?.materials || []).reduce((sum, rm) => {
      const m = findMaterial(materials, rm.materialId);
      return sum + (m?.unitCost || 0) * (rm.quantity || 0);
    }, 0);
    const marginPct = orderPrice > 0 ? ((orderPrice - actualOrderCogs) / orderPrice) * 100 : 0;

    const rawPhoto = recipe?.imageUrl || (material?.category === 'Ready-Made Bags' || material?.unit === 'bags' ? material?.imageUrl : undefined);
    const orderBagPhoto = rawPhoto ? cleanImageUrl(rawPhoto) : undefined;
    const primaryEmail = order.customerEmail || (order.customerContact && order.customerContact.includes('@') ? order.customerContact : null);
    const phoneDigits = (order.customerContact || '').replace(/\D/g, '');
    const hasPhone = phoneDigits.length >= 7;

    return (
      <div 
        key={order.id}
        className={`bg-white rounded-xl border transition-all shadow-sm overflow-hidden shrink-0 snap-center flex flex-col min-w-[280px] w-[85vw] max-w-sm ${
          isHighlighted ? 'border-purple-400 ring-2 ring-purple-300' : 'border-stone-200'
        }`}
      >
        <div className="p-3">
          {/* Top Row: Date, Customer, Status */}
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] font-mono text-stone-500 font-medium">
                {formatOrderDate(order.date)}
              </span>
              <span className="text-stone-300">&bull;</span>
              <span className="font-bold text-stone-900 text-sm truncate max-w-[130px]" title={order.customerName}>
                {order.customerName}
              </span>
              {order.status === 'Placed' && (
                <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100/90 px-1 py-0.5 rounded border border-emerald-200 uppercase tracking-wider shrink-0">
                  New
                </span>
              )}
              {studioMilestone && (
                <span className="text-[10px] px-1 py-0.2 rounded bg-amber-50 text-amber-900 border border-amber-300 shrink-0" title={studioMilestone.description}>
                  {studioMilestone.iconEmoji}
                </span>
              )}
              {order.lastEmailSentAt && (
                <span className="text-[10px] px-1 py-0.2 rounded bg-blue-50 text-blue-900 border border-blue-300 shrink-0 inline-flex items-center gap-0.5" title={`Email: ${order.lastEmailType}`}>
                  <Mail size={10} />
                </span>
              )}
            </div>

            <select
              value={order.status}
              onChange={(e) => {
                handleStatusChange(order.id, e.target.value);
                if (autoSortEnabled && sortKey === 'smart') {
                  setSortToastMessage('✓ Status Updated & Re-Sorted');
                  setTimeout(() => setSortToastMessage(null), 2000);
                }
              }}
              className={`text-[11px] font-semibold rounded-full px-2.5 py-1 border cursor-pointer outline-none shrink-0 ${
                order.status === 'Paid & Complete'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : order.status === 'Unpaid & Complete'
                  ? 'bg-rose-100 text-rose-700 border-rose-200'
                  : order.status === 'Crocheting' || (order.status as any) === 'In Progress'
                  ? 'bg-amber-100 text-amber-900 border-amber-300 font-semibold'
                  : 'bg-stone-100 text-stone-700 border-stone-200'
              }`}
            >
              <option value="Placed">Placed</option>
              <option value="Crocheting">🧶 Crocheting</option>
              <option value="Delayed">⚠️ Delayed</option>
              <option value="Paid & Complete">Paid & Complete</option>
              <option value="Unpaid & Complete">Unpaid & Complete</option>
            </select>
          </div>

          {/* Middle Row: Product Thumbnail, Model, Yarn, Price */}
          <div className="flex items-center justify-between gap-2.5 pt-1">
            <div className="flex items-center gap-2 min-w-0">
              {orderBagPhoto ? (
                <img 
                  src={orderBagPhoto} 
                  alt={recipe?.name || 'Bag'} 
                  className="w-10 h-10 rounded-lg object-cover border border-stone-200 shrink-0"
                  referrerPolicy="no-referrer"
                  onError={handleImageErrorFallback}
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-400 shrink-0">
                  <ShoppingBag size={16} />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-stone-900 truncate leading-tight">
                  {recipe?.name || material?.name || 'Custom Handcrafted Bag'}
                </p>
                <p className="text-[11px] text-purple-700 font-medium truncate mt-0.5">
                  🎨 {colorDisplay || 'Custom Color'}
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="text-sm font-bold text-stone-900 font-mono">
                ${orderPrice.toFixed(2)}
              </span>
              <div className="text-[10px] text-stone-500 font-medium">
                Margin: <span className={marginPct >= 70 ? 'text-emerald-700 font-bold' : marginPct >= 40 ? 'text-amber-700 font-bold' : 'text-rose-600 font-bold'}>{marginPct.toFixed(0)}%</span>
              </div>
            </div>
          </div>

          {/* Quick Action & Expand Bar */}
          <div className="flex items-center justify-between pt-2.5 mt-2 border-t border-stone-100 text-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              {order.deliveryMethod === 'shipping' && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded border border-sky-200">
                  <Truck size={10} /> Ship
                </span>
              )}
              {order.shippingAddress && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                  <MapPin size={10} /> Address
                </span>
              )}
              <button
                type="button"
                onClick={() => setMilestoneOrderModal(order)}
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-stone-600 bg-stone-100 hover:bg-stone-200 px-1.5 py-0.5 rounded border border-stone-200 cursor-pointer"
              >
                <Trophy size={11} className="text-amber-600" />
                <span>{completedMilestonesCount}/{CRAFTING_MILESTONE_DEFS.length} stages</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => toggleMobileOrderExpanded(order.id)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-700 hover:text-stone-900 bg-stone-50 hover:bg-stone-100 px-2 py-1 rounded-md border border-stone-200/80 cursor-pointer transition-colors"
            >
              <span>{isExpanded ? 'Less' : 'Details'}</span>
              {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
          </div>
        </div>

        {/* Expandable Details Drawer */}
        {isExpanded && (
          <div className="p-3 bg-stone-50 border-t border-stone-200 space-y-2.5 text-xs">
            {/* Customer Contact */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-stone-400 tracking-wider">Contact</span>
              <div className="flex items-center gap-2 flex-wrap">
                {primaryEmail && (
                  <a 
                    href={`mailto:${primaryEmail}`}
                    className="inline-flex items-center gap-1 text-xs text-amber-900 bg-white px-2 py-1 rounded border border-stone-200 hover:bg-amber-50"
                  >
                    <Mail size={12} className="text-amber-700" />
                    <span>{primaryEmail}</span>
                  </a>
                )}
                {hasPhone && (
                  <div className="flex items-center gap-1">
                    <a 
                      href={`tel:${phoneDigits}`} 
                      className="inline-flex items-center gap-1 text-xs text-emerald-900 bg-white px-2 py-1 rounded border border-stone-200 hover:bg-emerald-50"
                    >
                      <Phone size={12} className="text-emerald-700" />
                      <span>{order.customerContact}</span>
                    </a>
                    <a 
                      href={`sms:${phoneDigits}`}
                      className="text-[11px] font-bold text-sky-700 bg-sky-50 px-2 py-1 rounded border border-sky-200 hover:bg-sky-100"
                    >
                      SMS
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Shipping Address */}
            {order.shippingAddress && (
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-stone-400 tracking-wider">Shipping Address</span>
                <div className="flex items-center justify-between gap-2 p-2 bg-white rounded border border-stone-200">
                  <div className="flex items-start gap-1.5 text-xs text-stone-700 min-w-0">
                    <MapPin size={13} className="text-amber-700 shrink-0 mt-0.5" />
                    <span className="break-words leading-tight">{order.shippingAddress}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`${order.customerName}\n${order.shippingAddress}`);
                      setSortToastMessage(`✓ Copied shipping address for ${order.customerName}`);
                      setTimeout(() => setSortToastMessage(null), 2500);
                    }}
                    className="p-1 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded border border-stone-200 shrink-0 cursor-pointer"
                    title="Copy address"
                  >
                    <Copy size={13} />
                  </button>
                </div>
              </div>
            )}

            {/* Notes */}
            {order.notes && (
              <div className="p-2 bg-amber-50/80 border border-amber-300/80 rounded-lg text-[11px] text-stone-700 shadow-2xs">
                <span className="font-bold text-amber-900 uppercase tracking-wider text-[9px] block mb-0.5">Add-ons & Notes</span>
                {order.notes}
              </div>
            )}

            {/* Cost & Profit Breakdown */}
            <div className="flex items-center justify-between text-[11px] text-stone-500 bg-white p-2 rounded border border-stone-200">
              <span>Material Cost (COGS): <strong>${actualOrderCogs.toFixed(2)}</strong></span>
              <span>Net Profit: <strong className="text-emerald-700">${(orderPrice - actualOrderCogs).toFixed(2)}</strong></span>
            </div>

            {/* Action Buttons Strip */}
            <div className="flex items-center gap-1.5 pt-1 flex-wrap">
              <button
                type="button"
                onClick={() => openEmailModal(order)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 bg-amber-100/70 hover:bg-amber-200 text-amber-900 rounded-lg font-semibold text-xs border border-amber-200 cursor-pointer"
              >
                <Mail size={13} />
                <span>Email Customer</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const url = new URL(window.location.href);
                  url.searchParams.set('mode', 'track');
                  url.searchParams.set('orderId', order.id);
                  navigator.clipboard.writeText(url.toString());
                  setCopiedOrderId(order.id);
                  setTimeout(() => setCopiedOrderId(null), 2000);
                }}
                className="inline-flex items-center gap-1 py-1.5 px-2.5 bg-purple-50 hover:bg-purple-100 text-purple-800 rounded-lg font-semibold text-xs border border-purple-200 cursor-pointer"
              >
                {copiedOrderId === order.id ? <Check size={13} /> : <LinkIcon size={13} />}
                <span>{copiedOrderId === order.id ? 'Copied' : 'Tracker Link'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSimpleEditOrder(order)}
                className="inline-flex items-center gap-1 py-1.5 px-2 bg-white hover:bg-stone-100 text-stone-700 rounded-lg font-semibold text-xs border border-stone-200 cursor-pointer"
                title="Edit Order"
              >
                <Pencil size={13} />
                <span>Edit</span>
              </button>

              <button
                type="button"
                onClick={() => setOrderToDelete(order)}
                className="inline-flex items-center justify-center p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg border border-transparent hover:border-red-200 cursor-pointer"
                title="Delete Order"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderTableHeader = () => (
    <thead className="bg-stone-50/90 text-stone-600">
      <tr>
        {/* Date Column Header (Clickable Sort) */}
        <th 
          onClick={() => handleColumnHeaderSort('date')}
          className="px-3 py-3 text-xs font-semibold uppercase tracking-wider min-w-[60px] cursor-pointer hover:bg-stone-100/70 transition-colors select-none group"
          title="Click to sort by Date"
        >
          <div className="flex items-center gap-1.5">
            <span className={sortKey === 'date' ? 'text-stone-900 font-bold' : ''}>Date</span>
            {sortKey === 'date' ? (
              sortDirection === 'asc' ? <ArrowUp size={13} className="text-purple-600" /> : <ArrowDown size={13} className="text-purple-600" />
            ) : (
              <ArrowUpDown size={12} className="text-stone-300 group-hover:text-stone-500 transition-colors" />
            )}
          </div>
        </th>

        {/* Customer Column Header (Clickable Sort) */}
        <th 
          onClick={() => handleColumnHeaderSort('customer')}
          className="px-3 py-3 text-xs font-semibold uppercase tracking-wider min-w-[60px] cursor-pointer hover:bg-stone-100/70 transition-colors select-none group"
          title="Click to sort by Customer Name"
        >
          <div className="flex items-center gap-1.5">
            <span className={sortKey === 'customer' ? 'text-stone-900 font-bold' : ''}>Customer</span>
            {sortKey === 'customer' ? (
              sortDirection === 'asc' ? <ArrowUp size={13} className="text-purple-600" /> : <ArrowDown size={13} className="text-purple-600" />
            ) : (
              <ArrowUpDown size={12} className="text-stone-300 group-hover:text-stone-500 transition-colors" />
            )}
          </div>
        </th>

        {/* Bag Model Column Header (Clickable Sort) */}
        <th 
          onClick={() => handleColumnHeaderSort('model')}
          className="px-3 py-3 text-xs font-semibold uppercase tracking-wider min-w-[60px] cursor-pointer hover:bg-stone-100/70 transition-colors select-none group"
          title="Click to sort by Bag Model"
        >
          <div className="flex items-center gap-1.5">
            <span className={sortKey === 'model' ? 'text-stone-900 font-bold' : ''}>Bag Model</span>
            {sortKey === 'model' ? (
              sortDirection === 'asc' ? <ArrowUp size={13} className="text-purple-600" /> : <ArrowDown size={13} className="text-purple-600" />
            ) : (
              <ArrowUpDown size={12} className="text-stone-300 group-hover:text-stone-500 transition-colors" />
            )}
          </div>
        </th>

        {/* Yarn Color Column Header (Clickable Sort) */}
        <th 
          onClick={() => handleColumnHeaderSort('color')}
          className="px-3 py-3 text-xs font-semibold uppercase tracking-wider min-w-[70px] cursor-pointer hover:bg-stone-100/70 transition-colors select-none group"
          title="Click to sort by Yarn Color"
        >
          <div className="flex items-center gap-1.5">
            <span className={sortKey === 'color' ? 'text-stone-900 font-bold' : ''}>Yarn Color</span>
            {sortKey === 'color' ? (
              sortDirection === 'asc' ? <ArrowUp size={13} className="text-purple-600" /> : <ArrowDown size={13} className="text-purple-600" />
            ) : (
              <ArrowUpDown size={12} className="text-stone-300 group-hover:text-stone-500 transition-colors" />
            )}
          </div>
        </th>

        {/* Retail Value Column Header (Clickable Sort) */}
        <th 
          onClick={() => handleColumnHeaderSort('price')}
          className="px-3 py-3 text-xs font-semibold uppercase tracking-wider min-w-[60px] cursor-pointer hover:bg-stone-100/70 transition-colors select-none group"
          title="Click to sort by Retail Price"
        >
          <div className="flex items-center gap-1.5">
            <span className={sortKey === 'price' ? 'text-stone-900 font-bold' : ''}>Retail Value</span>
            {sortKey === 'price' ? (
              sortDirection === 'asc' ? <ArrowUp size={13} className="text-purple-600" /> : <ArrowDown size={13} className="text-purple-600" />
            ) : (
              <ArrowUpDown size={12} className="text-stone-300 group-hover:text-stone-500 transition-colors" />
            )}
          </div>
        </th>

        {/* Status Column Header (Clickable Sort) */}
        <th 
          onClick={() => handleColumnHeaderSort('status')}
          className="px-3 py-3 text-xs font-semibold uppercase tracking-wider min-w-[70px] cursor-pointer hover:bg-stone-100/70 transition-colors select-none group"
          title="Click to sort by Status"
        >
          <div className="flex items-center gap-1.5">
            <span className={sortKey === 'status' ? 'text-stone-900 font-bold' : ''}>Status</span>
            {sortKey === 'status' ? (
              sortDirection === 'asc' ? <ArrowUp size={13} className="text-purple-600" /> : <ArrowDown size={13} className="text-purple-600" />
            ) : (
              <ArrowUpDown size={12} className="text-stone-300 group-hover:text-stone-500 transition-colors" />
            )}
          </div>
        </th>

        <th className="px-3 py-3 text-right text-xs font-semibold uppercase tracking-wider min-w-[60px]">
          Actions
        </th>
      </tr>
    </thead>
  );

  const renderTableRow = (order: Order) => {
    const recipe = recipes.find(r => r.id === order.recipeId);
    const material = !recipe ? materials.find(m => m.id === order.recipeId) : null;
    const orderPrice = getOrderRetailPrice(order);
    const isHighlighted = highlightOrderId === order.id;
    const colorDisplay = getOrderColorDisplay(order);

    const studioMilestone = getStudioOrderMilestone(order.id, orders);
    const customerMilestone = getCustomerOrderMilestone(order, orders);
    const currentMilestones = getOrderMilestones(order);
    const completedMilestonesCount = currentMilestones.filter(m => m.completed).length;

    const actualOrderCogs = (order.actualMaterials || recipe?.materials || []).reduce((sum, rm) => {
      const m = findMaterial(materials, rm.materialId);
      return sum + (m?.unitCost || 0) * (rm.quantity || 0);
    }, 0);

    const marginPct = orderPrice > 0 ? ((orderPrice - actualOrderCogs) / orderPrice) * 100 : 0;

    return (
      <tr 
        key={order.id} 
        className={`transition-colors ${
          isHighlighted 
            ? 'bg-purple-50/90 ring-2 ring-purple-400/50' 
            : 'hover:bg-stone-50/70'
        }`}
      >
        {/* Date */}
        <td className="px-3 py-3 text-xs sm:text-sm text-stone-600 font-medium font-mono">
          {formatOrderDate(order.date)}
        </td>

        {/* Customer */}
        <td className="px-3 py-3 text-sm">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-stone-900">{order.customerName}</span>
            {order.status === 'Placed' && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-100/90 px-1.5 py-0.5 rounded border border-emerald-200 uppercase tracking-wider">
                New
              </span>
            )}
            {studioMilestone && (
              <span 
                className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border shadow-2xs bg-amber-50 text-amber-900 border-amber-300"
                title={studioMilestone.description}
              >
                <span>{studioMilestone.iconEmoji}</span>
                <span>{studioMilestone.title}</span>
              </span>
            )}
            {customerMilestone && (
              <span 
                className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-stone-100 text-stone-700 border border-stone-200"
                title={customerMilestone.label}
              >
                <span>{customerMilestone.badge}</span>
              </span>
            )}
            {order.source === 'online' && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-purple-700 bg-purple-100/90 px-1.5 py-0.5 rounded border border-purple-200">
                <Globe size={10} />
                <span>Online</span>
              </span>
            )}
            {order.deliveryMethod === 'shipping' && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-sky-700 bg-sky-100 px-1.5 py-0.5 rounded border border-sky-200" title={`Shipping Fee: $${order.shippingFee || 0}${order.trackingNumber ? ` | Tracking: ${order.trackingNumber}` : ''}`}>
                <Truck size={10} />
                <span>Ship</span>
              </span>
            )}
            {order.deliveryMethod === 'pickup' && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-200">
                <MapPin size={10} />
                <span>Pickup</span>
              </span>
            )}
            {order.lastEmailSentAt && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded border border-blue-200" title={`Last email sent: ${new Date(order.lastEmailSentAt).toLocaleDateString()}`}>
                <Mail size={10} />
                <span className="capitalize">{order.lastEmailType || 'Sent'}</span>
              </span>
            )}
            {isHighlighted && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.2 rounded border border-amber-300 animate-pulse">
                ✨ Updated
              </span>
            )}
          </div>
          {(order.customerContact || order.customerEmail) && (() => {
            const primaryEmail = order.customerEmail || (order.customerContact && order.customerContact.includes('@') ? order.customerContact : null);
            const phoneDigits = (order.customerContact || '').replace(/\D/g, '');
            const hasPhone = phoneDigits.length >= 7;

            return (
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                {primaryEmail && (
                  <span className="text-xs text-stone-600 flex items-center gap-1 font-sans">
                    <Mail size={11} className="text-amber-700" />
                    <span>{primaryEmail}</span>
                  </span>
                )}
                {hasPhone && (
                  <span className="text-xs text-stone-600 flex items-center gap-1 font-sans">
                    <Phone size={11} className="text-emerald-700" />
                    <span>{order.customerContact}</span>
                  </span>
                )}
                {hasPhone && (
                  <div className="flex items-center gap-1">
                    <a 
                      href={`tel:${phoneDigits}`} 
                      className="text-[10px] text-emerald-800 bg-emerald-50 px-1 py-0.5 rounded border border-emerald-200 hover:bg-emerald-100 transition-colors"
                      title={`Call ${order.customerContact}`}
                    >
                      Call
                    </a>
                    <a 
                      href={`sms:${phoneDigits}`} 
                      className="text-[10px] text-sky-800 bg-sky-50 px-1 py-0.5 rounded border border-sky-200 hover:bg-sky-100 transition-colors"
                      title={`SMS / Text ${order.customerContact}`}
                    >
                      SMS
                    </a>
                  </div>
                )}
              </div>
            );
          })()}
          {order.shippingAddress && (
            <div className="flex items-center gap-1.5 text-[11px] text-stone-600 mt-1 bg-stone-50 px-1.5 py-0.5 rounded border border-stone-200/80 w-fit" title={order.shippingAddress}>
              <MapPin size={11} className="text-amber-700 shrink-0" />
              <span className="line-clamp-1 max-w-[170px] font-sans">{order.shippingAddress}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigator.clipboard.writeText(`${order.customerName}\n${order.shippingAddress}`);
                  setSortToastMessage(`✓ Copied shipping address for ${order.customerName}`);
                  setTimeout(() => setSortToastMessage(null), 2500);
                }}
                className="p-0.5 text-stone-400 hover:text-stone-800 hover:bg-stone-200 rounded cursor-pointer"
                title="Copy shipping address to clipboard"
              >
                <Copy size={10} />
              </button>
            </div>
          )}
          {order.notes && (
            <div className="mt-1 p-1.5 bg-amber-50/80 border border-amber-200/70 rounded text-[10px] text-stone-700 max-w-xs break-words" title={order.notes}>
              <span className="font-semibold text-stone-800">Add-ons / Notes: </span>
              {order.notes}
            </div>
          )}
        </td>

        {/* Bag Model */}
        <td className="px-3 py-3 text-sm text-stone-700 font-medium">
          {(() => {
            const rawPhoto = recipe?.imageUrl || (material?.category === 'Ready-Made Bags' || material?.unit === 'bags' ? material?.imageUrl : undefined);
            const orderBagPhoto = rawPhoto ? cleanImageUrl(rawPhoto) : undefined;
            return (
              <div className="flex items-center gap-2.5">
                {orderBagPhoto ? (
                  <img 
                    src={orderBagPhoto || undefined} 
                    alt={recipe?.name || material?.name || 'Bag'} 
                    className="w-9 h-9 rounded-lg object-cover border border-stone-200 shadow-2xs flex-shrink-0"
                    referrerPolicy="no-referrer"
                    onError={handleImageErrorFallback}
                  />
                ) : (
                  <div className="w-9 h-9 rounded-lg bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-400 flex-shrink-0">
                    <ShoppingBag size={15} />
                  </div>
                )}
                <span className="leading-tight">{recipe?.name || material?.name || 'Custom Bag'}</span>
              </div>
            );
          })()}
        </td>

        {/* Yarn Color & Type */}
        <td className="px-3 py-3 text-sm">
          <div className="flex flex-col gap-1">
            {colorDisplay ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 w-fit">
                🎨 {colorDisplay}
              </span>
            ) : (
              <span className="text-xs text-stone-400 italic">Standard</span>
            )}
            {order.yarnType && (
              <span className="text-[10px] text-stone-500 font-medium">
                Fiber: <strong>{order.yarnType}</strong>
              </span>
            )}
          </div>
        </td>

        {/* Price & Yarn Premium */}
        <td className="px-3 py-3 text-sm">
          <div className="flex flex-col">
            <span className="font-semibold text-stone-900">${orderPrice.toFixed(2)}</span>
            {order.appliedPremium && order.appliedPremium > 0 ? (
              <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-1.5 py-0.2 rounded w-fit border border-purple-200 mt-0.5">
                +${order.appliedPremium.toFixed(2)} prem
              </span>
            ) : null}
            <div className="flex items-center gap-1 mt-1">
              <span className="text-[10px] font-medium text-stone-500" title={`Material Cost: $${actualOrderCogs.toFixed(2)}`}>
                Cost: ${actualOrderCogs.toFixed(2)}
              </span>
              <span className={`text-[10px] font-bold px-1 py-0.5 rounded ${
                marginPct >= 70 ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/50' : 
                marginPct >= 40 ? 'bg-amber-100 text-amber-700' : 
                'bg-rose-100 text-rose-700'
              }`} title={`${marginPct.toFixed(1)}% Profit Margin`}>
                {marginPct.toFixed(0)}%
              </span>
            </div>
          </div>
        </td>

        {/* Status Dropdown */}
        <td className="px-3 py-3 text-sm">
          <div className="flex flex-col items-start gap-1">
          <select
            value={order.status}
            onChange={(e) => {
              handleStatusChange(order.id, e.target.value);
              if (autoSortEnabled && sortKey === 'smart') {
                setSortToastMessage('✓ Status Updated & Re-Sorted');
                setTimeout(() => setSortToastMessage(null), 2000);
              }
            }}
            className={`text-xs font-semibold rounded-full px-3 py-1.5 border cursor-pointer outline-none focus:ring-2 focus:ring-stone-300 transition-colors shadow-2xs ${
              order.status === 'Paid & Complete'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/50 border-emerald-200'
                : order.status === 'Unpaid & Complete'
                ? 'bg-rose-100 text-rose-700 border-rose-200'
                : order.status === 'Crocheting' || (order.status as any) === 'In Progress'
                ? 'bg-amber-100 text-amber-900 border-amber-300 font-semibold'
                : 'bg-stone-100 text-stone-700 border-stone-200'
            }`}
          >
            <option value="Placed">Placed</option>
            <option value="Crocheting">🧶 Crocheting</option>
            <option value="Delayed">⚠️ Delayed (Sourcing)</option>
            <option value="Paid & Complete">Paid & Complete</option>
            <option value="Unpaid & Complete">Unpaid & Complete</option>
          </select>

          {order.receiptEmailSent && (
            <div className="mt-1 flex items-center justify-center gap-1 text-[10px] text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full border border-emerald-100" title={`Receipt sent at ${order.receiptSentAt ? new Date(order.receiptSentAt).toLocaleDateString() : 'recently'}`}>
              <Check size={10} />
              <span>Receipt Sent</span>
            </div>
          )}

          </div>
        </td>

        {/* Actions */}
        <td className="px-3 py-3 text-right text-sm font-medium">
          <div className="flex items-center justify-end gap-1.5">
            {/* Milestone & Tracking Stages Button */}
            <button
              type="button"
              onClick={() => setMilestoneOrderModal(order)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-all cursor-pointer shadow-2xs ${
                completedMilestonesCount === CRAFTING_MILESTONE_DEFS.length
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200/50 border-emerald-200 hover:bg-emerald-100'
                  : completedMilestonesCount > 0
                  ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                  : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
              }`}
              title={`Milestones & Crafting Progress: ${completedMilestonesCount}/${CRAFTING_MILESTONE_DEFS.length} steps completed`}
            >
              <Trophy size={13} className={completedMilestonesCount === CRAFTING_MILESTONE_DEFS.length ? 'text-emerald-600' : 'text-amber-600'} />
              <span className="hidden sm:inline">Stages</span>
              <span className="text-[10px] font-bold px-1 py-0.2 rounded-full bg-white/70">
                {completedMilestonesCount}/{CRAFTING_MILESTONE_DEFS.length}
              </span>
            </button>

            {/* Email Customer Button */}
            <button
              type="button"
              onClick={() => openEmailModal(order)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-amber-900 hover:text-amber-950 transition-colors bg-amber-50 rounded-lg border border-amber-200 hover:bg-amber-100 cursor-pointer shadow-2xs"
              title="Send update or notification email to customer"
            >
              <Mail size={13} className="text-amber-700" />
              <span className="hidden xl:inline">Email</span>
            </button>

            {/* Customer Tracker Link */}
            <button 
              onClick={() => {
                const url = new URL(window.location.href);
                url.searchParams.set('mode', 'track');
                url.searchParams.set('orderId', order.id);
                navigator.clipboard.writeText(url.toString());
                setCopiedOrderId(order.id);
                setTimeout(() => setCopiedOrderId(null), 2000);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-purple-700 hover:text-purple-900 transition-colors bg-purple-50 rounded-lg border border-purple-200 hover:bg-purple-100 cursor-pointer shadow-2xs"
              title="Copy Customer Tracking Link"
            >
              {copiedOrderId === order.id ? <Check size={13} /> : <LinkIcon size={13} />}
              <span className="hidden xl:inline">{copiedOrderId === order.id ? 'Copied' : 'Tracker'}</span>
            </button>

            <button 
              onClick={() => setSimpleEditOrder(order)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-stone-700 hover:text-stone-900 transition-colors bg-stone-50 rounded-lg border border-stone-200 hover:bg-stone-100 cursor-pointer shadow-2xs"
              title="Quick Edit Order"
            >
              <Pencil size={13} />
              <span className="hidden xl:inline">Edit</span>
            </button>
            <button 
              onClick={() => setOrderToDelete(order)}
              className="inline-flex items-center justify-center p-1 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
              title={`Delete order for "${order.customerName}"`}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 sm:mb-8">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl sm:text-3xl font-serif text-stone-700">Customer Orders</h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 rounded-full">
              <ShieldCheck size={12} className="text-emerald-600" />
              Auto-Saved & Protected
            </span>
          </div>
          <p className="text-stone-500 text-xs sm:text-sm mt-1">
            Pick the bag model and custom yarn color. Skein usage is automatically deducted and all orders are permanently recorded.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
          <button
            onClick={handleCopyCustomerLink}
            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all cursor-pointer shadow-xs ${
              copiedLink
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white hover:bg-stone-50 text-stone-700 border border-stone-200 hover:border-stone-300'
            }`}
            title="Copy shareable link for customers to place online orders"
          >
            {copiedLink ? (
              <>
                <Check size={15} className="stroke-[2.5]" />
                <span>Link Copied!</span>
              </>
            ) : (
              <>
                <Globe size={15} className="text-purple-600" />
                <span>Copy Customer Form Link</span>
              </>
            )}
          </button>

          <button 
            onClick={() => {
              if (isAdding) {
                resetForm();
              } else {
                setIsAdding(true);
              }
            }}
            className="inline-flex items-center justify-center gap-1.5 bg-stone-900 text-white px-4 py-2 rounded-lg font-medium text-xs sm:text-sm hover:bg-stone-700 transition-colors shadow-sm cursor-pointer"
          >
            {isAdding ? 'Cancel' : <><Plus size={16} /> Log New Order</>}
          </button>
        </div>
      </div>

      {/* Order Creation / Edit Modal/Form */}
      {isAdding && (
        <div className="bg-white p-6 rounded-xl border border-stone-200 shadow-md mb-8">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-6">
            <h3 className="text-xl font-serif text-stone-900">
              {'🛍️ Log a New Bag Order'}
            </h3>
            <span className="text-xs text-stone-500 bg-stone-100 px-3 py-1 rounded-full">
                Auto-deducts yarn skeins & materials
              </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Quick Client Auto-Fill Selector */}
            {customers && customers.length > 0 && (
              <div className="bg-amber-50/80 p-3 rounded-lg border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <div className="p-1 rounded bg-amber-200/80 text-amber-900">
                    <Users size={15} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-stone-900">Auto-fill from Saved Client</p>
                    <p className="text-[11px] text-stone-500">Pulls client name, contact, and shipping address instantly</p>
                  </div>
                </div>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => handleSelectCustomer(e.target.value)}
                  className="text-xs bg-white border border-amber-300 rounded-lg px-3 py-1.5 text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-600 w-full sm:w-64"
                >
                  <option value="">-- Choose saved client (optional) --</option>
                  {customers
                    .slice()
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.shippingAddress ? '📍' : ''} {c.email ? `(${c.email})` : ''}
                      </option>
                    ))}
                </select>
              </div>
            )}

            {/* Customer & Contact & Shipping & Bag Selection */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1">Customer Name</label>
                <input 
                  type="text" 
                  value={customerName} 
                  onChange={e => setCustomerName(e.target.value)} 
                  required 
                  className="w-full border-stone-300 rounded-md shadow-sm focus:border-stone-500 focus:ring-stone-500 px-3 py-2 border text-sm" 
                  placeholder="e.g. Jane Doe" 
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1">Customer Contact (Optional)</label>
                <input 
                  type="text" 
                  value={customerContact} 
                  onChange={e => setCustomerContact(e.target.value)} 
                  className="w-full border-stone-300 rounded-md shadow-sm focus:border-stone-500 focus:ring-stone-500 px-3 py-2 border text-sm" 
                  placeholder="e.g. jane@email.com or @jane_crochet" 
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1">Bag Model (Recipe)</label>
                <select
                  value={recipeId}
                  onChange={handleRecipeChange}
                  className="w-full border-stone-300 rounded-md shadow-sm focus:border-stone-500 focus:ring-stone-500 px-3 py-2 border bg-white text-sm"
                  required
                >
                  <option value="">Select a bag model...</option>
                  <optgroup label="Active Recipes">
                    {recipes
                      .filter(r => !r.isHidden)
                      .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }))
                      .map(r => (
                        <option key={r.id} value={r.id}>
                          {r.name} — ${(r.retailPrice || 0).toFixed(2)}
                        </option>
                      ))}
                  </optgroup>
                  {recipes.some(r => r.isHidden) && (
                    <optgroup label="Hidden / Archived Recipes">
                      {recipes
                        .filter(r => r.isHidden)
                        .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }))
                        .map(r => (
                          <option key={r.id} value={r.id}>
                            {r.name} (Hidden) — ${(r.retailPrice || 0).toFixed(2)}
                          </option>
                        ))}
                    </optgroup>
                  )}
                </select>
              </div>
            </div>

            {/* Shipping Address Row */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-stone-700 flex items-center gap-1.5">
                  <MapPin size={14} className="text-amber-800" />
                  <span>Client Shipping Address (Optional)</span>
                </label>
                <span className="text-xs text-stone-400">Street, Apt/Suite, City, State, ZIP</span>
              </div>
              <input 
                type="text" 
                value={shippingAddress} 
                onChange={e => setShippingAddress(e.target.value)} 
                className="w-full border-stone-300 rounded-md shadow-sm focus:border-stone-500 focus:ring-stone-500 px-3 py-2 border text-sm" 
                placeholder="e.g. 742 Evergreen Terrace, Apt 4B, Springfield, OR 97477" 
              />
            </div>

            {/* Bag Variant / Construction Option Selector */}
            {selectedRecipe && availableVariants.length > 0 && (
              <div className="bg-stone-50 border border-stone-200 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-700">
                    Style &amp; Construction Option (for {selectedRecipe.name})
                  </label>
                  <span className="text-[10px] text-purple-700 font-semibold bg-purple-100 px-2 py-0.5 rounded-full">
                    Auto-Adjusts Skeins &amp; Price
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {availableVariants.map(v => {
                    const isVarSelected = chosenVariant?.id === v.id;
                    const price = v.retailPrice ?? (typeof selectedRecipe.retailPrice === 'number' ? selectedRecipe.retailPrice : (parseFloat(String(selectedRecipe.retailPrice)) || 0));

                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => handleSelectVariant(v.id)}
                        className={`p-3 rounded-lg border text-left transition-all cursor-pointer flex items-center justify-between ${
                          isVarSelected
                            ? 'bg-purple-50 border-purple-700 ring-2 ring-purple-600/20 shadow-2xs'
                            : 'bg-white border-stone-200 hover:bg-stone-50 hover:border-stone-300'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-bold text-stone-900">{v.name}</p>
                            {v.isDefault && (
                              <span className="text-[9px] font-semibold bg-stone-200 text-stone-600 px-1 rounded">Default</span>
                            )}
                          </div>
                          <p className="text-[11px] text-stone-500 mt-0.5">
                            🧶 {v.yarnQuantity} {v.yarnQuantity === 1 ? 'skein' : 'skeins'}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="text-xs font-serif tracking-tight text-stone-900">
                            ${price.toFixed(2)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Dynamic Yarn & Materials Selection */}
            {selectedRecipe && orderMaterials.length > 0 && (
              <div className="space-y-6 pt-2">
                {/* 1. Dedicated Yarn Color Picker Section */}
                <div className="bg-purple-50/70 border border-purple-200/70 rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles className="text-purple-600" size={18} />
                    <h4 className="text-sm font-semibold text-purple-950">
                      Bag Yarn Color Selection
                    </h4>
                  </div>
                  <p className="text-xs text-purple-700 mb-4">
                    The <strong>{selectedRecipe.name}</strong> blueprint designates the skein quantity below. Choose the yarn color from your categorized inventory:
                  </p>

                  <div className="space-y-3">
                    {orderMaterials.map((rm, idx) => {
                      const mat = findMaterial(materials, rm.materialId);
                      const isYarn = mat ? (mat.category === 'Yarn' || mat.unit === 'skeins') : (rm.roleName?.toLowerCase().includes('yarn') ?? true);
                      if (!isYarn) return null;

                      const isLowStock = mat ? mat.stock < (rm.quantity || 0) : true;

                      return (
                        <div key={idx} className="bg-white p-4 rounded-lg border border-purple-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="flex-1">
                            <label className="block text-xs font-semibold text-stone-700 mb-1">
                              {rm.roleName || 'Primary Yarn'} Color:
                            </label>
                            <select
                              value={rm.materialId}
                              onChange={e => {
                                const newMats = [...orderMaterials];
                                const selectedMatId = e.target.value;
                                newMats[idx].materialId = selectedMatId;
                                
                                // Auto-calculate exact skeins required based on grams
                                const newMat = findMaterial(materials, selectedMatId);
                                if (newMat && selectedRecipe) {
                                  const origMat = selectedRecipe.materials[idx];
                                  if (origMat) {
                                    const originalMatObj = findMaterial(materials, origMat.materialId);
                                    const origMatNameLower = (originalMatObj?.name || '').toLowerCase();
                                    const origGramsPerSkein = originalMatObj?.gramsPerUnit || (origMatNameLower.includes('leopard') || origMatNameLower.includes('800g') ? 800 : (origMatNameLower.includes('burgundy') || origMatNameLower.includes('burgandy') || origMatNameLower.includes('400g') ? 400 : 200));
                                    
                                    const grams = (origMat.quantity || 1) * origGramsPerSkein;

                                    if (grams > 0) {
                                      const matNameLower = (newMat.name || '').toLowerCase();
                                      const gramsPerSkein = newMat.gramsPerUnit || (matNameLower.includes('leopard') || matNameLower.includes('800g') ? 800 : (matNameLower.includes('burgundy') || matNameLower.includes('burgandy') || matNameLower.includes('400g') ? 400 : 200));
                                      newMats[idx].quantity = Number((grams / gramsPerSkein).toFixed(2));
                                    }
                                  }
                                }
                                
                                setOrderMaterials(newMats);
                              }}
                              className="w-full text-sm font-medium border-stone-300 rounded-md shadow-sm border px-3 py-2 bg-white focus:ring-purple-500 focus:border-purple-500"
                              required
                            >
                              <option value="">Select yarn color from inventory...</option>
                              {yarnOptions.map(y => (
                                <option key={y.id} value={y.id}>
                                  🧶 {y.name} — {y.stock} {y.unit} in stock (${(y.unitCost || 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 4})}/skein)
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Skein Amount Display */}
                          <div className="flex items-center gap-3">
                            <div className="bg-purple-100/70 border border-purple-200 rounded-lg px-3 py-2 text-center min-w-[60px]">
                              <p className="text-[10px] text-purple-700 font-semibold uppercase tracking-wider">Required</p>
                              <p className="text-base font-bold text-purple-950">{rm.quantity} {mat?.unit || 'skeins'}</p>
                            </div>

                            {/* Stock status indicator */}
                            <div className="text-xs">
                              {mat && (
                                <div className={`px-2.5 py-1.5 rounded-md flex items-center gap-1 font-medium ${
                                  isLowStock 
                                    ? 'bg-red-50 text-red-700 border border-red-200' 
                                    : 'bg-green-50 text-green-700 border border-green-200'
                                }`}>
                                  {isLowStock ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}
                                  <span>{mat.stock} {mat.unit} in stock</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Hardware & Accessories Components (if any) */}
                {orderMaterials.some(rm => {
                  const mat = findMaterial(materials, rm.materialId);
                  return mat ? (mat.category !== 'Yarn' && mat.unit !== 'skeins') : (!rm.roleName?.toLowerCase().includes('yarn'));
                }) && (
                  <div className="bg-stone-50 border border-stone-200 rounded-xl p-5">
                    <h4 className="text-sm font-semibold text-stone-700 mb-1">
                      Hardware & Accessories
                    </h4>
                    <p className="text-xs text-stone-500 mb-4">
                      Default hardware from the recipe blueprint. You can swap clasp/chain colors if this is a custom order.
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {orderMaterials.map((rm, idx) => {
                        const mat = findMaterial(materials, rm.materialId);
                        const isYarn = mat ? (mat.category === 'Yarn' || mat.unit === 'skeins') : (rm.roleName?.toLowerCase().includes('yarn') ?? true);
                        if (isYarn) return null;

                        return (
                          <div key={idx} className="bg-white p-3 rounded-lg border border-stone-200 shadow-sm flex items-center gap-3">
                            <span className="text-xs font-semibold text-stone-600 min-w-[60px]">
                              {rm.quantity}x
                            </span>
                            <div className="flex-1">
                              <span className="block text-[11px] text-stone-400 font-medium mb-0.5">
                                {rm.roleName || mat?.category || 'Hardware'}
                              </span>
                              <select
                                value={rm.materialId}
                                onChange={e => {
                                  const newMats = [...orderMaterials];
                                  newMats[idx].materialId = e.target.value;
                                  setOrderMaterials(newMats);
                                }}
                                className="w-full text-xs font-medium border-stone-300 rounded-md border px-2 py-1.5 bg-white"
                                required
                              >
                                <option value="">Select hardware...</option>
                                {nonYarnOptions.map(m => (
                                  <option key={m.id} value={m.id}>
                                    [{m.category}] {m.name} ({m.stock} {m.unit} in stock)
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3. Financial Summary & 70% Margin Control Card */}
                <div className="bg-stone-900 text-white rounded-xl p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-stone-700">
                    <div>
                      <span className="text-xs text-stone-400 uppercase tracking-wider block font-semibold">
                        Order Pricing & 70%+ Margin Control
                      </span>
                      <p className="text-sm font-medium text-stone-200 mt-0.5">
                        {selectedRecipe.name} &bull; <span className="text-purple-300 font-semibold">{chosenYarnColorSummary || 'Custom Color'}</span>
                      </p>
                    </div>

                    {orderPricingAnalysis && (
                      <div className="flex items-center gap-2">
                        {orderPricingAnalysis.selectedYarnPremium > 0 && (
                          <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-purple-900/70 text-purple-200 border border-purple-700">
                            ✨ +${(orderPricingAnalysis.selectedYarnPremium || 0).toFixed(2)} ({orderPricingAnalysis.selectedYarnType || 'Yarn'} yarn)
                          </span>
                        )}
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-md border ${
                          (orderPricingAnalysis.isAbove70PercentMargin ?? orderPricingAnalysis.is70MarginGuaranteed)
                            ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700'
                            : 'bg-amber-950/70 text-amber-300 border-amber-700'
                        }`}>
                          {((orderPricingAnalysis.grossMarginPercentage ?? orderPricingAnalysis.calculatedMarginPercent) || 0).toFixed(1)}% Gross Margin
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                    <div className="bg-stone-700/70 p-3 rounded-lg border border-stone-700/60">
                      <span className="text-stone-400 text-xs block font-medium">COGS (Materials)</span>
                      <span className="font-semibold text-stone-100 text-base">${orderCogs.toFixed(2)}</span>
                    </div>

                    <div className="bg-stone-700/70 p-3 rounded-lg border border-stone-700/60">
                      <span className="text-stone-400 text-xs block font-medium">70% Margin Floor</span>
                      <span className="font-semibold text-emerald-400 text-base">
                        ${(orderCogs / 0.2).toFixed(2)}
                      </span>
                    </div>

                    <div className="bg-stone-700/70 p-3 rounded-lg border border-stone-700/60">
                      <span className="text-stone-400 text-xs block font-medium">Final Retail Price</span>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-stone-400 text-xs">$</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={customPriceInput !== '' ? customPriceInput : (orderPricingAnalysis ? orderPricingAnalysis.calculatedRetailPrice.toFixed(2) : recipeRetailPrice.toFixed(2))}
                          onChange={e => setCustomPriceInput(e.target.value)}
                          className="w-24 bg-stone-900 border border-stone-600 rounded px-2 py-0.5 text-sm font-bold text-white focus:border-purple-400 focus:outline-none"
                          placeholder={orderPricingAnalysis ? orderPricingAnalysis.calculatedRetailPrice.toFixed(2) : '0.00'}
                        />
                      </div>
                    </div>

                    <div className="bg-stone-700/70 p-3 rounded-lg border border-stone-700/60">
                      <span className="text-stone-400 text-xs block font-medium">Est. Gross Profit</span>
                      <span className="font-bold text-emerald-400 text-base">
                        ${(effectiveRetailPrice - orderCogs).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Submit Buttons */}
            <div className="flex items-center justify-between gap-3 pt-4 border-t border-stone-100">
              <div />

              <div className="flex items-center gap-3">
                <button 
                  type="button" 
                  onClick={resetForm}
                  className="px-4 py-2 rounded-lg text-sm text-stone-600 hover:bg-stone-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="bg-stone-900 text-white px-8 py-2.5 rounded-lg font-medium text-sm hover:bg-stone-700 transition-colors shadow-sm cursor-pointer"
                >
                  {'Place Order & Deduct Inventory'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Toast Feedback Notification */}
      {sortToastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-stone-900 text-white px-4 py-2.5 rounded-xl shadow-sm flex items-center gap-2 border border-stone-700 animate-fadeIn text-xs sm:text-sm font-medium">
          <Sparkles size={16} className="text-amber-400 animate-pulse" />
          <span>{sortToastMessage}</span>
        </div>
      )}

      {/* Filter, Search & Sort Control Toolbar */}
      <div className="bg-white rounded-xl border border-stone-200 p-4 mb-4 shadow-xs space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-stone-900 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-500 border border-stone-200 hover:bg-stone-200/70 hover:text-stone-900'
              }`}
            >
              All Orders ({orderCounts.all})
            </button>
            <button
              onClick={() => setStatusFilter('Placed')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === 'Placed'
                  ? 'bg-stone-700 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-500 border border-stone-200 hover:bg-stone-200/70 hover:text-stone-900'
              }`}
            >
              Placed ({orderCounts.placed})
            </button>
            <button
              onClick={() => setStatusFilter('Crocheting')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === 'Crocheting'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
              }`}
            >
              🧶 Crocheting ({orderCounts.crocheting})
            </button>
            
            <button
              onClick={() => setStatusFilter('Paid & Complete')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === 'Paid & Complete'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              Paid & Complete ({orderCounts.paidComplete})
            </button>
            <button
              onClick={() => setStatusFilter('Unpaid & Complete')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === 'Unpaid & Complete'
                  ? 'bg-rose-700 text-white shadow-xs'
                  : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
              }`}
            >
              Unpaid & Complete ({orderCounts.unpaidComplete})
            </button>
            <button
              onClick={() => setStatusFilter('milestones')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1 ${
                statusFilter === 'milestones'
                  ? 'bg-amber-500 text-stone-900 shadow-xs ring-1 ring-amber-400'
                  : 'bg-amber-50 text-amber-900 border border-amber-200/80 hover:bg-amber-100'
              }`}
              title="Filter to historical milestone orders (e.g. 1st, 5th, 10th, 25th, 50th, 100th orders)"
            >
              <Trophy size={13} className={statusFilter === 'milestones' ? 'text-stone-900' : 'text-amber-700'} />
              <span>Milestone Orders ({orderCounts.milestones})</span>
            </button>
          </div>

          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search customer, bag, color, notes..."
              className="w-full pl-9 pr-8 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs sm:text-sm focus:bg-white focus:border-stone-400 focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-0.5 cursor-pointer"
                title="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Sorting Row with Sort Button, Preset Selector, Auto-Email Toggle, and Auto-Sort Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-stone-500 flex items-center gap-1">
              <SlidersHorizontal size={13} className="text-stone-400" />
              <span>Sort Order:</span>
            </span>

            {/* Sort Mode Dropdown */}
            <select
              value={`${sortKey}-${sortDirection}`}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'smart-asc') { setSortKey('smart'); setSortDirection('asc'); }
                else if (val === 'smart-desc') { setSortKey('smart'); setSortDirection('desc'); }
                else if (val === 'date-asc') { setSortKey('date'); setSortDirection('asc'); }
                else if (val === 'date-desc') { setSortKey('date'); setSortDirection('desc'); }
                else if (val === 'status-asc') { setSortKey('status'); setSortDirection('asc'); }
                else if (val === 'customer-asc') { setSortKey('customer'); setSortDirection('asc'); }
                else if (val === 'customer-desc') { setSortKey('customer'); setSortDirection('desc'); }
                else if (val === 'model-asc') { setSortKey('model'); setSortDirection('asc'); }
                else if (val === 'price-desc') { setSortKey('price'); setSortDirection('desc'); }
                else if (val === 'price-asc') { setSortKey('price'); setSortDirection('asc'); }
              }}
              className="text-xs font-medium border border-stone-200 rounded-lg px-2.5 py-1.5 bg-white text-stone-700 shadow-2xs focus:ring-1 focus:ring-stone-400 cursor-pointer"
            >
              <option value="smart-asc">⚡ Crocheting → Placed → Unpaid/Paid (Oldest First)</option>
              <option value="smart-desc">⚡ Crocheting → Placed → Unpaid/Paid (Newest First)</option>
              <option value="date-asc">⏳ Oldest Date First (Earliest)</option>
              <option value="date-desc">📅 Newest Date First (Recent)</option>
              <option value="status-asc">📊 Status: Crocheting → Placed → Unpaid/Paid</option>
              <option value="customer-asc">👤 Customer Name (A → Z)</option>
              <option value="customer-desc">👤 Customer Name (Z → A)</option>
              <option value="model-asc">🛍️ Bag Model (A → Z)</option>
              <option value="price-desc">💰 Retail Value ($ High → Low)</option>
              <option value="price-asc">💰 Retail Value ($ Low → High)</option>
            </select>

            {/* Manual Trigger Sort Button */}
            <button
              type="button"
              onClick={handleManualSort}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-stone-900 hover:bg-stone-700 text-white rounded-lg text-xs font-semibold transition-all shadow-2xs active:scale-95 cursor-pointer"
              title="Apply sort to customer order list"
            >
              <ArrowUpDown size={13} />
              <span>Sort Orders</span>
            </button>
          </div>

          {/* Action Toggles: Auto-Email & Auto-Sort */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Auto-Email on Crocheting Toggle */}
            <button
              type="button"
              onClick={() => {
                const nextState = !autoSendCrochetEmail;
                setAutoSendCrochetEmail(nextState);
                setSortToastMessage(nextState ? '✓ Auto-Email on Crocheting: ENABLED (Emails customer when crocheting begins)' : 'Auto-Email on Crocheting: OFF');
                setTimeout(() => setSortToastMessage(null), 3000);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                autoSendCrochetEmail
                  ? 'bg-purple-50 border-purple-300 text-purple-700 hover:bg-purple-100 shadow-2xs'
                  : 'bg-stone-100 border-stone-200 text-stone-600 hover:bg-stone-200'
              }`}
              title={autoSendCrochetEmail ? 'Automatically sends email when order status changes to Crocheting' : 'Click to enable automatic emails on Crocheting'}
            >
              <Mail size={13} className={autoSendCrochetEmail ? 'text-purple-600' : 'text-stone-400'} />
              <span>{autoSendCrochetEmail ? 'Auto-Email: ON' : 'Auto-Email: OFF'}</span>
            </button>

            {/* Auto-Sort Toggle Badge / Switch */}
            <button
              type="button"
              onClick={() => {
                setAutoSortEnabled(prev => !prev);
                const nextState = !autoSortEnabled;
                setSortToastMessage(nextState ? '✓ Auto-Sort Enabled (Orders sort automatically)' : 'Auto-Sort Paused');
                setTimeout(() => setSortToastMessage(null), 2500);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                autoSortEnabled
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100/70 shadow-2xs'
                  : 'bg-stone-100 border-stone-200 text-stone-600 hover:bg-stone-200'
              }`}
              title={autoSortEnabled ? 'Auto-sorting incoming and updated orders' : 'Click to enable auto-sort on new orders'}
            >
              <span className={`w-2 h-2 rounded-full ${autoSortEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-stone-400'}`} />
              <span>{autoSortEnabled ? 'Auto-Sort: ON' : 'Auto-Sort: OFF'}</span>
            </button>

            <span className="text-[11px] text-stone-400 hidden lg:inline">
              {sortedOrders.length} of {orders.length}
            </span>
          </div>
        </div>
      </div>

      {/* Orders List Container: Responsive Mobile Cards & Desktop Table */}
      {statusFilter === 'all' ? (
        <div className="space-y-4">
          {/* Active Orders Section */}
          {activeOrders.length === 0 ? (
            <div className="bg-white rounded-xl border border-stone-200 p-8 text-center text-stone-500 shadow-xs">
              <CheckCircle2 size={32} className="mx-auto text-emerald-500 mb-2" />
              <p className="font-semibold text-stone-800 text-sm">No active orders right now!</p>
              <p className="text-xs text-stone-400 mt-1">
                All orders are completed and archived in the section below. Click &quot;Log New Order&quot; to add a new project.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Cards for Active Orders */}
              <div className="md:hidden flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 -mx-4 px-4 pt-1 items-stretch" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                {activeOrders.map(renderMobileOrderCard)}
              </div>

              {/* Desktop Table for Active Orders */}
              <div className="hidden md:block bg-white rounded-xl border border-stone-200 overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-stone-200 text-left">
                    {renderTableHeader()}
                    <tbody className="bg-white divide-y divide-stone-200/70">
                      {activeOrders.map(renderTableRow)}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* Collapsed by Default: Completed & Paid Orders Accordion */}
          {completedPaidOrders.length > 0 && (
            <div className="bg-stone-50 rounded-xl border border-stone-200 overflow-hidden shadow-2xs">
              <button
                type="button"
                onClick={() => setIsCompletedOrdersCollapsed(prev => !prev)}
                className="w-full flex items-center justify-between px-4 py-3 bg-stone-100/90 hover:bg-stone-200/60 transition-colors text-left cursor-pointer select-none"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs shrink-0">
                    <CheckCircle2 size={16} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-bold text-stone-800">
                        Completed &amp; Paid Orders
                      </span>
                      <span className="text-[11px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.2 rounded-full border border-emerald-200">
                        {completedPaidOrders.length}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      ${completedPaidRevenue.toFixed(2)} total revenue &bull; {isCompletedOrdersCollapsed ? 'Collapsed by default (tap to view)' : 'Tap to collapse'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 bg-white px-2.5 py-1 rounded-lg border border-stone-200 shadow-2xs shrink-0">
                  <span>{isCompletedOrdersCollapsed ? `Show (${completedPaidOrders.length})` : 'Collapse'}</span>
                  {isCompletedOrdersCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                </div>
              </button>

              {!isCompletedOrdersCollapsed && (
                <div className="p-2 sm:p-3 border-t border-stone-200 bg-stone-50/40">
                  {/* Mobile Cards for Completed Orders */}
                  <div className="md:hidden flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 -mx-4 px-4 pt-1 items-stretch" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                    {completedPaidOrders.map(renderMobileOrderCard)}
                  </div>

                  {/* Desktop Table for Completed Orders */}
                  <div className="hidden md:block bg-white rounded-xl border border-stone-200 overflow-hidden shadow-xs">
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-stone-200 text-left">
                        {renderTableHeader()}
                        <tbody className="bg-white divide-y divide-stone-200/70">
                          {completedPaidOrders.map(renderTableRow)}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {sortedOrders.length === 0 ? (
            <div className="bg-white rounded-xl border border-stone-200 p-8 text-center text-stone-500 shadow-xs">
              <ShoppingBag className="mx-auto text-stone-300 mb-2" size={32} />
              <p className="text-sm font-medium">
                {searchQuery || statusFilter !== 'all' ? 'No orders match your filter criteria.' : 'No orders recorded yet.'}
              </p>
              <p className="text-xs text-stone-400 mt-1">
                Try resetting filters or searching for another term.
              </p>
              {(searchQuery || statusFilter !== 'all') && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-purple-700 hover:text-purple-900 underline cursor-pointer"
                >
                  Reset All Filters
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Mobile Cards for Filtered Orders */}
              <div className="md:hidden flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 -mx-4 px-4 pt-1 items-stretch" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                {sortedOrders.map(renderMobileOrderCard)}
              </div>

              {/* Desktop Table for Filtered Orders */}
              <div className="hidden md:block bg-white rounded-xl border border-stone-200 overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-stone-200 text-left">
                    {renderTableHeader()}
                    <tbody className="bg-white divide-y divide-stone-200/70">
                      {sortedOrders.map(renderTableRow)}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Confirmation Modal for Order Deletion */}
      {orderToDelete && (
        <div 
          className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn overflow-y-auto"
          onClick={() => setOrderToDelete(null)}
        >
          <div 
            className="bg-white rounded-xl max-w-md w-full p-6 shadow-md border border-stone-200 animate-scaleIn max-h-[90vh] overflow-y-auto my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-4">
              <div className="p-3 bg-red-100 text-red-600 rounded-xl flex-shrink-0">
                <Trash2 size={24} />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-serif tracking-tight text-stone-900">
                  Delete Customer Order?
                </h3>
                <p className="text-xs text-stone-500 mt-1">
                  Are you sure you want to permanently delete this order record?
                </p>

                {/* Order Summary Box */}
                <div className="mt-4 p-3.5 bg-stone-50 rounded-xl border border-stone-200/70 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-stone-500">Customer:</span>
                    <span className="font-semibold text-stone-900 truncate max-w-[200px]">{orderToDelete.customerName}</span>
                  </div>
                  {orderToDelete.customerContact && (
                    <div className="flex justify-between">
                      <span className="text-stone-500">Contact:</span>
                      <span className="font-medium text-stone-700">{orderToDelete.customerContact}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-stone-500">Bag Model:</span>
                    <span className="font-medium text-stone-700">
                      {recipes.find(r => r.id === orderToDelete.recipeId)?.name || materials.find(m => m.id === orderToDelete.recipeId)?.name || 'Custom Bag'}
                    </span>
                  </div>
                  {orderToDelete.yarnColorName && (
                    <div className="flex justify-between">
                      <span className="text-stone-500">Colorway:</span>
                      <span className="font-medium text-purple-700">{orderToDelete.yarnColorName}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-stone-500">Status:</span>
                    <span className="font-semibold text-stone-700">{orderToDelete.status}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">Date:</span>
                    <span className="font-mono text-stone-700">{orderToDelete.date}</span>
                  </div>
                </div>

                <p className="text-[11px] text-stone-400 mt-2">
                  This will remove the order from your studio log and Google Sheets.
                </p>

                {/* Actions */}
                <div className="flex items-center justify-end gap-2.5 mt-6">
                  <button
                    type="button"
                    onClick={() => setOrderToDelete(null)}
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteOrder(orderToDelete.id);
                      if (simpleEditOrder && simpleEditOrder.id === orderToDelete.id) {
                        setSimpleEditOrder(null);
                      }
                      setOrderToDelete(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 shadow-sm transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} />
                    <span>Yes, Delete Order</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Modal for Emailing Customer */}
      
      {/* Simple Edit Modal */}
      {simpleEditOrder && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn overflow-y-auto" onClick={() => setSimpleEditOrder(null)}>
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl border border-stone-200 animate-scaleIn max-h-[90vh] overflow-y-auto my-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-stone-100 text-stone-800 rounded-lg">
                  <Pencil size={18} />
                </div>
                <div>
                  <h3 className="text-base font-serif font-bold text-stone-900">Edit Order</h3>
                  <p className="text-xs text-stone-500">Quick edit customer details, price, and status</p>
                </div>
              </div>
              <button onClick={() => setSimpleEditOrder(null)} className="text-stone-400 hover:text-stone-600 p-1 rounded-md hover:bg-stone-100 transition-colors">
                <X size={18} />
              </button>
            </div>
            
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-700 font-semibold mb-1">Status</label>
                  <select 
                    value={simpleEditOrder.status} 
                    onChange={e => setSimpleEditOrder({...simpleEditOrder, status: e.target.value as any})}
                    className="w-full border-stone-300 rounded-lg px-3 py-2 border text-xs font-medium focus:ring-1 focus:ring-stone-500 bg-white"
                  >
                    <option value="Placed">Placed</option>
                    <option value="Crocheting">🧶 Crocheting</option>
                    <option value="Delayed">⚠️ Delayed (Sourcing)</option>
                    <option value="Paid & Complete">✓ Paid & Complete</option>
                    <option value="Unpaid & Complete">⏳ Unpaid & Complete</option>
                  </select>
                </div>
                <div>
                  <label className="block text-stone-700 font-semibold mb-1">Price ($)</label>
                  <input 
                    type="number" 
                    step="0.01"
                    value={simpleEditOrder.customPrice ?? ''}
                    onChange={e => setSimpleEditOrder({...simpleEditOrder, customPrice: e.target.value === '' ? undefined : parseFloat(e.target.value) || 0})}
                    placeholder="Auto from recipe"
                    className="w-full border-stone-300 rounded-lg px-3 py-2 border text-xs font-semibold focus:ring-1 focus:ring-stone-500 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-stone-700 font-semibold mb-1">Bag Model</label>
                <select 
                  value={simpleEditOrder.recipeId} 
                  onChange={e => setSimpleEditOrder({...simpleEditOrder, recipeId: e.target.value})}
                  className="w-full border-stone-300 rounded-lg px-3 py-2 border text-xs bg-white focus:ring-1 focus:ring-stone-500"
                >
                  <option value="">Select bag model...</option>
                  {recipes.map(r => (
                    <option key={r.id} value={r.id}>
                      {r.name} (${(typeof r.retailPrice === 'number' ? r.retailPrice : parseFloat(String(r.retailPrice)) || 0).toFixed(2)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-700 font-semibold mb-1">Customer Name</label>
                  <input 
                    type="text" 
                    value={simpleEditOrder.customerName || ''}
                    onChange={e => setSimpleEditOrder({...simpleEditOrder, customerName: e.target.value})}
                    className="w-full border-stone-300 rounded-lg px-3 py-2 border text-xs focus:ring-1 focus:ring-stone-500"
                  />
                </div>
                <div>
                  <label className="block text-stone-700 font-semibold mb-1">Email / Contact</label>
                  <input 
                    type="text" 
                    value={simpleEditOrder.customerContact || ''}
                    onChange={e => setSimpleEditOrder({...simpleEditOrder, customerContact: e.target.value})}
                    placeholder="Email or phone"
                    className="w-full border-stone-300 rounded-lg px-3 py-2 border text-xs focus:ring-1 focus:ring-stone-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-stone-700 font-semibold mb-1">Shipping Address</label>
                <input 
                  type="text" 
                  value={simpleEditOrder.shippingAddress || ''}
                  onChange={e => setSimpleEditOrder({...simpleEditOrder, shippingAddress: e.target.value})}
                  placeholder="e.g. 742 Evergreen Terrace, Springfield, OR 97477"
                  className="w-full border-stone-300 rounded-lg px-3 py-2 border text-xs focus:ring-1 focus:ring-stone-500"
                />
              </div>

              <div>
                <label className="block text-stone-700 font-semibold mb-1">Yarn / Colorway</label>
                <input 
                  type="text" 
                  value={simpleEditOrder.yarnColorName || ''}
                  onChange={e => setSimpleEditOrder({...simpleEditOrder, yarnColorName: e.target.value})}
                  placeholder="e.g. Lavender Dusk / Natural"
                  className="w-full border-stone-300 rounded-lg px-3 py-2 border text-xs focus:ring-1 focus:ring-stone-500"
                />
              </div>

              <div>
                <label className="block text-stone-700 font-semibold mb-1">Notes / Instructions</label>
                <textarea 
                  value={simpleEditOrder.notes || ''}
                  onChange={e => setSimpleEditOrder({...simpleEditOrder, notes: e.target.value})}
                  className="w-full border-stone-300 rounded-lg px-3 py-2 border text-xs h-20 resize-y focus:ring-1 focus:ring-stone-500"
                  placeholder="Special custom requests, strap length, etc."
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-4 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => {
                    const ord = simpleEditOrder;
                    setSimpleEditOrder(null);
                    setOrderToDelete(ord);
                  }}
                  className="px-3 py-2 text-red-600 hover:bg-red-50 font-semibold rounded-lg transition-colors cursor-pointer border border-red-200"
                >
                  Delete Order
                </button>
                <div className="flex gap-2">
                  <button onClick={() => setSimpleEditOrder(null)} className="px-4 py-2 text-stone-600 hover:bg-stone-100 font-medium rounded-lg transition-colors cursor-pointer">
                    Cancel
                  </button>
                  <button 
                    onClick={() => {
                      updateOrder(simpleEditOrder.id, {
                        status: simpleEditOrder.status,
                        customPrice: simpleEditOrder.customPrice,
                        recipeId: simpleEditOrder.recipeId,
                        yarnColorName: simpleEditOrder.yarnColorName,
                        customerName: simpleEditOrder.customerName,
                        customerContact: simpleEditOrder.customerContact,
                        shippingAddress: simpleEditOrder.shippingAddress,
                        notes: simpleEditOrder.notes
                      });
                      setSimpleEditOrder(null);
                      setSortToastMessage('✓ Order Updated');
                      setTimeout(() => setSortToastMessage(null), 2500);
                    }}
                    className="px-6 py-2 bg-stone-900 text-white font-semibold rounded-lg hover:bg-stone-800 transition-colors shadow-sm cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {emailModalOrder && (
        <div 
          className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn overflow-y-auto"
          onClick={() => setEmailModalOrder(null)}
        >
          <div 
            className="bg-white rounded-xl max-w-md w-full p-6 shadow-md border border-stone-200 animate-scaleIn max-h-[90vh] overflow-y-auto my-auto flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 bg-amber-100 text-amber-700 rounded-xl">
                  <Mail size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-serif tracking-tight text-stone-900">
                    Email Customer Notification
                  </h3>
                  <p className="text-xs text-stone-500">
                    Notify {emailModalOrder.customerName} regarding their handcrafted order.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEmailModalOrder(null)}
                className="text-stone-400 hover:text-stone-600 p-1.5 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Quick Template Switcher */}
            <div className="mt-3 flex items-center gap-1.5 bg-stone-50 p-1.5 rounded-lg border border-stone-200 overflow-x-auto">
              <span className="text-[11px] font-semibold text-stone-500 px-1">Template:</span>
              <button
                type="button"
                onClick={() => loadTemplateIntoEmailModal('placed')}
                className="text-[11px] font-semibold px-2.5 py-1 rounded bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 transition-colors cursor-pointer shrink-0"
              >
                📋 Placed
              </button>
              <button
                type="button"
                onClick={() => loadTemplateIntoEmailModal('crocheting')}
                className="text-[11px] font-semibold px-2.5 py-1 rounded bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 transition-colors cursor-pointer shrink-0"
              >
                🧶 Crocheting
              </button>
              <button
                type="button"
                onClick={() => loadTemplateIntoEmailModal('delayed')}
                className="text-[11px] font-semibold px-2.5 py-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 transition-colors cursor-pointer shrink-0"
              >
                ⚠️ Delayed
              </button>
              <button
                type="button"
                onClick={() => loadTemplateIntoEmailModal('completed')}
                className="text-[11px] font-semibold px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-colors cursor-pointer shrink-0"
              >
                ✨ Completed
              </button>
            </div>

            {/* Email Form */}
            <div className="mt-4 space-y-4 text-xs">
              {/* Recipient */}
              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Recipient Email
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={emailModalOrder.customerContact || ''}
                    onChange={(e) => {
                      const newContact = e.target.value;
                      setEmailModalOrder(prev => prev ? { ...prev, customerContact: newContact } : null);
                      updateOrder(emailModalOrder.id, { customerContact: newContact });
                    }}
                    placeholder="customer@email.com"
                    className="flex-1 px-3 py-2 border border-stone-300 rounded-lg text-xs font-mono focus:ring-1 focus:ring-amber-500 focus:outline-none"
                  />
                  {(!emailModalOrder.customerContact || !emailModalOrder.customerContact.includes('@')) && (
                    <span className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded">
                      Add email
                    </span>
                  )}
                </div>
              </div>

              {/* Subject */}
              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Email Subject Line
                </label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs focus:ring-1 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              {/* Message Body */}
              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Email Message Body
                </label>
                <textarea
                  rows={7}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs font-sans focus:ring-1 focus:ring-amber-500 focus:outline-none resize-none leading-relaxed"
                />
              </div>

              {/* Status Message */}
              {emailSendStatus && (
                <div className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                  emailSendStatus.type === 'success' 
                    ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                    : 'bg-amber-50 text-amber-900 border-amber-200'
                }`}>
                  {emailSendStatus.type === 'success' ? (
                    <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                  )}
                  <span>{emailSendStatus.message}</span>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 mt-6 pt-4 border-t border-stone-100">
              <div className="flex items-center gap-2">
                {/* Mailto link launcher */}
                {emailModalOrder.customerContact && emailModalOrder.customerContact.includes('@') && (
                  <a
                    href={`mailto:${encodeURIComponent(emailModalOrder.customerContact)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 transition-colors cursor-pointer"
                    title="Open in your default email client (e.g. Gmail, Apple Mail)"
                  >
                    <Mail size={13} />
                    <span>Open in Email App</span>
                  </a>
                )}

                {/* Copy Text Button */}
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(`Subject: ${emailSubject}\n\n${emailBody}`);
                    setCopiedEmailText(true);
                    setTimeout(() => setCopiedEmailText(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 transition-colors cursor-pointer"
                  title="Copy email text to clipboard (for DM or SMS)"
                >
                  {copiedEmailText ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                  <span>{copiedEmailText ? 'Copied' : 'Copy Text'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEmailModalOrder(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100 transition-colors cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={isSendingOwnerAlert}
                  onClick={async () => {
                    if (!emailModalOrder) return;
                    setIsSendingOwnerAlert(true);
                    setEmailSendStatus(null);
                    const res = await sendOwnerOrderNotification(emailModalOrder.id);
                    setIsSendingOwnerAlert(false);
                    if (res.success) {
                      setEmailSendStatus({ type: 'success', message: res.message });
                    } else {
                      setEmailSendStatus({ type: 'error', message: res.message });
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-stone-800 bg-stone-100 hover:bg-stone-200 border border-stone-300 disabled:opacity-50 transition-all cursor-pointer"
                  title={`Send order summary alert to owners (${ownerNotificationEmails.join(', ')})`}
                >
                  {isSendingOwnerAlert ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Alerting...</span>
                    </>
                  ) : (
                    <>
                      <Mail size={13} className="text-amber-600" />
                      <span>Alert Owners</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={isSendingEmail || !emailModalOrder.customerContact || !emailModalOrder.customerContact.includes('@')}
                  onClick={handleSendEmailViaAppsScript}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-700 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm transition-all cursor-pointer"
                  title="Send directly using Google account"
                >
                  {isSendingEmail ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <Zap size={13} />
                      <span>Send via Google</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Milestone & Tracking Stages Modal */}
      {milestoneOrderModal && (() => {
        const order = milestoneOrderModal;
        const recipe = recipes.find(r => r.id === order.recipeId);
        const material = !recipe ? materials.find(m => m.id === order.recipeId) : null;
        const bagTitle = recipe?.name || material?.name || 'Custom Bag';
        const studioMilestone = getStudioOrderMilestone(order.id, orders);
        const customerMilestone = getCustomerOrderMilestone(order, orders);
        const currentMilestones = getOrderMilestones(order);
        const completedCount = currentMilestones.filter(m => m.completed).length;
        const trackingUrl = getCarrierTrackingUrl(order.carrier, order.trackingNumber);

        const handleToggleMilestone = (stageId: string) => {
          const updatedOrder = toggleMilestoneOnOrder(order, stageId);
          updateOrder(updatedOrder);
          setMilestoneOrderModal(updatedOrder);
        };

        const handleCarrierChange = (carrier: string) => {
          const updatedOrder: Order = {
            ...order,
            carrier: carrier
          };
          updateOrder(updatedOrder);
          setMilestoneOrderModal(updatedOrder);
        };

        const handleTrackingNumberChange = (num: string) => {
          const updatedOrder: Order = {
            ...order,
            trackingNumber: num
          };
          updateOrder(updatedOrder);
          setMilestoneOrderModal(updatedOrder);
        };

        return (
          <div 
            className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn overflow-y-auto"
            onClick={() => setMilestoneOrderModal(null)}
          >
            <div 
              className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-stone-200 animate-scaleIn max-h-[90vh] overflow-y-auto my-auto"
              onClick={e => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between pb-4 border-b border-stone-100">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-amber-100 text-amber-900 rounded-xl border border-amber-200">
                    <Trophy size={22} className="text-amber-700" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg font-serif font-bold text-stone-900">
                        Order Milestones &amp; Production Stages
                      </h3>
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-stone-100 text-stone-600">
                        #{order.id.slice(-6).toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {order.customerName} &bull; {bagTitle} &bull; {order.date}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setMilestoneOrderModal(null)} 
                  className="text-stone-400 hover:text-stone-600 p-1.5 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Studio Milestone Award Banner if applicable */}
              {studioMilestone && (
                <div className="mt-4 p-3.5 rounded-xl border flex items-center gap-3 shadow-xs bg-amber-50 border-amber-300 text-amber-900">
                  <span className="text-2xl shrink-0">{studioMilestone.iconEmoji}</span>
                  <div className="min-w-0 flex-1 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold uppercase tracking-wider text-[11px] bg-amber-200/80 text-amber-950 px-2 py-0.5 rounded-full">
                        {studioMilestone.award}
                      </span>
                      <span className="font-semibold text-stone-900">{studioMilestone.title}</span>
                    </div>
                    <p className="text-stone-600 mt-0.5 leading-relaxed">{studioMilestone.description}</p>
                  </div>
                </div>
              )}

              {/* Customer Loyalty Milestone Badge */}
              {customerMilestone && !studioMilestone && (
                <div className="mt-4 p-3 rounded-xl bg-purple-50 border border-purple-200 flex items-center gap-2.5 text-xs text-purple-950">
                  <span className="text-base">{customerMilestone.badge}</span>
                  <div>
                    <span className="font-bold">{customerMilestone.label}</span>
                  </div>
                </div>
              )}

              {/* Progress Summary Bar */}
              <div className="mt-5 p-4 bg-stone-50 rounded-xl border border-stone-200/70">
                <div className="flex items-center justify-between text-xs font-semibold text-stone-700 mb-2">
                  <span className="flex items-center gap-1.5">
                    <Layers size={14} className="text-stone-500" />
                    <span>Crafting Progression</span>
                  </span>
                  <span className="text-stone-900 font-bold">
                    {completedCount} of {CRAFTING_MILESTONE_DEFS.length} Stages Completed ({Math.round((completedCount / CRAFTING_MILESTONE_DEFS.length) * 100)}%)
                  </span>
                </div>
                <div className="w-full bg-stone-200 rounded-full h-2.5 overflow-hidden">
                  <div 
                    className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                    style={{ width: `${(completedCount / CRAFTING_MILESTONE_DEFS.length) * 100}%` }}
                  />
                </div>
              </div>

              {/* Interactive Crafting Milestones Checklist */}
              <div className="mt-5 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Production Checkpoints (Click to update)
                </h4>

                <div className="space-y-2">
                  {CRAFTING_MILESTONE_DEFS.map((def, idx) => {
                    const milestone = currentMilestones.find(m => m.id === def.id);
                    const isDone = Boolean(milestone?.completed);
                    return (
                      <button
                        key={def.id}
                        type="button"
                        onClick={() => handleToggleMilestone(def.id)}
                        className={`w-full p-3 rounded-xl border text-left transition-all flex items-start gap-3 cursor-pointer ${
                          isDone 
                            ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950 hover:bg-emerald-50' 
                            : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50 hover:border-stone-300'
                        }`}
                      >
                        <div className="mt-0.5 shrink-0">
                          {isDone ? (
                            <CheckSquare size={18} className="text-emerald-600" />
                          ) : (
                            <Square size={18} className="text-stone-400" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`font-semibold ${isDone ? 'text-emerald-950 font-bold' : 'text-stone-900'}`}>
                              {idx + 1}. {def.name}
                            </span>
                            {isDone && milestone?.completedAt && (
                              <span className="text-[10px] text-emerald-700 font-medium">
                                ✓ {new Date(milestone.completedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                              </span>
                            )}
                          </div>
                          <p className={`text-[11px] mt-0.5 ${isDone ? 'text-emerald-800/80' : 'text-stone-500'}`}>
                            {def.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Carrier & Tracking Number Configuration */}
              <div className="mt-5 p-4 bg-stone-50 rounded-xl border border-stone-200 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
                  <Truck size={14} className="text-sky-600" />
                  <span>Carrier &amp; Tracking Information</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">Carrier</label>
                    <select
                      value={order.carrier || 'USPS'}
                      onChange={e => handleCarrierChange(e.target.value)}
                      className="w-full bg-white border border-stone-300 rounded-lg px-2.5 py-1.5 text-xs text-stone-800 focus:outline-none focus:ring-1 focus:ring-stone-400"
                    >
                      <option value="USPS">USPS (Postal Service)</option>
                      <option value="UPS">UPS</option>
                      <option value="FedEx">FedEx</option>
                      <option value="DHL">DHL Express</option>
                      <option value="Local Pickup">Local Pickup (No Tracking)</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">Tracking Number</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={order.trackingNumber || ''}
                        onChange={e => handleTrackingNumberChange(e.target.value)}
                        placeholder="e.g. 9400111899562537628812"
                        className="flex-1 bg-white border border-stone-300 rounded-lg px-2.5 py-1.5 text-xs text-stone-800 font-mono focus:outline-none focus:ring-1 focus:ring-stone-400"
                      />
                      {trackingUrl && (
                        <a
                          href={trackingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold transition-colors shrink-0"
                          title="Open official carrier package tracking page"
                        >
                          <span>Track</span>
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Share Customer Live Tracker */}
              <div className="mt-5 p-3.5 bg-purple-50/70 border border-purple-200 rounded-xl flex items-center justify-between gap-3">
                <div className="min-w-0 text-xs">
                  <p className="font-bold text-purple-950">Customer Live Tracker Page</p>
                  <p className="text-[11px] text-purple-800 mt-0.5">Customers can view their milestone progress &amp; parcel tracking in real-time.</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const url = new URL(window.location.href);
                      url.searchParams.set('mode', 'track');
                      url.searchParams.set('orderId', order.id);
                      navigator.clipboard.writeText(url.toString());
                      setCopiedOrderId(order.id);
                      setTimeout(() => setCopiedOrderId(null), 2500);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-purple-600 hover:bg-purple-700 text-white shadow-2xs transition-colors cursor-pointer"
                  >
                    {copiedOrderId === order.id ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedOrderId === order.id ? 'Copied Link!' : 'Copy Link'}</span>
                  </button>

                  <a
                    href={`?mode=track&orderId=${order.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg border border-purple-300 text-purple-700 hover:bg-purple-100 transition-colors"
                    title="Open live preview of customer tracking screen"
                  >
                    <ExternalLink size={15} />
                  </a>
                </div>
              </div>

              {/* Footer */}
              <div className="mt-6 pt-4 border-t border-stone-100 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setMilestoneOrderModal(null)}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-stone-900 hover:bg-stone-800 transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

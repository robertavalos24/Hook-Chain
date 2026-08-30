import React, { useRef, useState } from 'react';
import { useAppContext } from '../store';
import { Download, Upload, Database, Check, Clock, RotateCcw, Copy, Code2, ChevronDown, ChevronUp, ExternalLink, Camera, Palette, RefreshCw, Link as LinkIcon, CheckCircle2, AlertCircle, LogOut, ShieldCheck, Lock, Mail, Bell, Send, DollarSign, ChevronsUpDown, SlidersHorizontal, Cloud, Radio } from 'lucide-react';
import { ThemeSwitcher } from './ThemeSwitcher';

const APPS_SCRIPT_TEMPLATE = `// === GOOGLE APPS SCRIPT FOR CROCHET INVENTORY & DATABASE ===
// Paste this code into Extensions > Apps Script in your Google Sheet.
// Then click "Deploy" > "New deployment" > Select type: "Web app"
// Configuration: Execute as: "Me", Who has access: "Anyone"

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'getAll';
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSetup(ss);

  if (action === 'getMaterials') {
    return responseJSON(getSheetObjects(ss, 'Materials'));
  }
  if (action === 'getRecipes') {
    return responseJSON(getSheetObjects(ss, 'Recipes'));
  }
  if (action === 'getOrders') {
    return responseJSON(getSheetObjects(ss, 'Orders'));
  }
  if (action === 'getMailingList') {
    return responseJSON(getSheetObjects(ss, 'MailingList'));
  }
  if (action === 'getSocialFeed') {
    return responseJSON(getSheetObjects(ss, 'SocialFeed'));
  }

  return responseJSON({
    materials: getSheetObjects(ss, 'Materials'),
    recipes: getSheetObjects(ss, 'Recipes'),
    orders: getSheetObjects(ss, 'Orders'),
    mailingList: getSheetObjects(ss, 'MailingList'),
    socialFeed: getSheetObjects(ss, 'SocialFeed')
  });
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var action = body.action;
    var payload = body.payload;
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureSetup(ss);

    if (action === 'addMaterial' || action === 'updateMaterial') {
      var brand = payload.brand || payload['Brand'] || '';
      var yarnType = payload.yarnType || payload['Yarn Type'] || '';
      var premSurcharge = payload.premiumSurcharge !== undefined ? payload.premiumSurcharge : (payload['Premium Surcharge'] !== undefined ? payload['Premium Surcharge'] : (payload.brandPremium || 0));
      var retSurcharge = payload.retailSurcharge !== undefined ? payload.retailSurcharge : (payload['Retail Surcharge'] || 0);
      var pkgType = payload.purchasePackageType || payload['Package Type'] || 'single';
      var pkgQty = payload.packageQuantity !== undefined ? payload.packageQuantity : (payload['Package Quantity'] || 1);
      var pkgPrice = payload.packagePrice !== undefined ? payload.packagePrice : (payload['Package Price'] || 0);
      var imgUrl = payload.imageUrl || payload['Image URL'] || '';
      var link = payload.link || payload['Product Link'] || payload['Amazon Link'] || '';
      var gramsPerUnit = payload.gramsPerUnit !== undefined ? payload.gramsPerUnit : (payload['Grams Per Unit'] || '');
      var description = payload.description || payload['Description'] || '';

      upsertRow(ss, 'Materials', payload.id, [
        payload.id,
        payload.name || payload['Material Name'] || '',
        payload.category || payload['Category'] || 'Other',
        brand,
        Number(payload.unitCost !== undefined ? payload.unitCost : payload['Unit Cost']) || 0,
        Number(payload.stock !== undefined ? payload.stock : payload['Stock']) || 0,
        payload.unit || payload['Unit'] || 'skeins',
        Number(payload.lowStockThreshold !== undefined ? payload.lowStockThreshold : payload['Low Stock Threshold']) || 5,
        yarnType,
        Number(premSurcharge) || 0,
        Number(retSurcharge) || 0,
        pkgType,
        Number(pkgQty) || 1,
        Number(pkgPrice) || 0,
        link,
        imgUrl,
        gramsPerUnit,
        description
      ], ['id', 'name', 'category', 'brand', 'unitCost', 'stock', 'unit', 'lowStockThreshold', 'yarnType', 'premiumSurcharge', 'retailSurcharge', 'purchasePackageType', 'packageQuantity', 'packagePrice', 'link', 'imageUrl', 'gramsPerUnit', 'description']);
      return responseJSON({ success: true });
    }

    if (action === 'deleteMaterial') {
      deleteRowById(ss, 'Materials', payload.id);
      return responseJSON({ success: true });
    }

    if (action === 'addRecipe' || action === 'updateRecipe') {
      var price = Number(payload.retailPrice !== undefined ? payload.retailPrice : (payload.price || payload['Retail Price'] || 0)) || 0;
      var matsStr = typeof payload.materials === 'string' ? payload.materials : JSON.stringify(payload.materials || []);
      var isHiddenStr = (payload.isHidden || payload.hidden) ? 'true' : 'false';
      var isLockedStr = (payload.isLocked || payload.locked) ? 'true' : 'false';
      var colorwaysStr = payload.colorwayImages ? JSON.stringify(payload.colorwayImages) : '';
      var galleryStr = payload.galleryImages ? JSON.stringify(payload.galleryImages) : '';
      
      upsertRow(ss, 'Recipes', payload.id, [
        payload.id,
        payload.name || '',
        price,
        matsStr,
        payload.notes || '',
        isHiddenStr,
        isLockedStr,
        payload.imageUrl || '',
        colorwaysStr,
        galleryStr
      ], ['id', 'name', 'retailPrice', 'materials', 'notes', 'isHidden', 'isLocked', 'imageUrl', 'colorwayImages', 'galleryImages']);
      return responseJSON({ success: true, savedPrice: price });
    }

    if (action === 'deleteRecipe') {
      deleteRowById(ss, 'Recipes', payload.id);
      return responseJSON({ success: true });
    }

    if (action === 'addOrder' || action === 'updateOrder' || action === 'updateOrderStatus') {
      var matsStr = typeof payload.actualMaterials === 'string' ? payload.actualMaterials : JSON.stringify(payload.actualMaterials || []);
      upsertRow(ss, 'Orders', payload.id, [
        payload.id,
        payload.recipeId || '',
        payload.status || 'Placed',
        payload.date || new Date().toISOString().split('T')[0],
        payload.customerName || '',
        payload.customerContact || '',
        payload.yarnColorName || '',
        matsStr,
        payload.notes || '',
        payload.source || 'online',
        payload.yarnType || '',
        Number(payload.customPrice) || 0,
        Number(payload.appliedPremium) || 0,
        payload.deliveryMethod || 'shipping',
        Number(payload.shippingFee) || 0
      ], ['id', 'recipeId', 'status', 'date', 'customerName', 'customerContact', 'yarnColorName', 'actualMaterials', 'notes', 'source', 'yarnType', 'customPrice', 'appliedPremium', 'deliveryMethod', 'shippingFee']);
      return responseJSON({ success: true });
    }

    if (action === 'deleteOrder') {
      deleteRowById(ss, 'Orders', payload.id);
      return responseJSON({ success: true });
    }

    if (action === 'addVipSubscriber' || action === 'updateVipSubscriber') {
      var interestsStr = Array.isArray(payload.interests) ? payload.interests.join(', ') : (payload.interests || '');
      upsertRow(ss, 'MailingList', payload.id, [
        payload.id,
        payload.name || '',
        payload.email || '',
        interestsStr,
        payload.dateSubscribed || new Date().toISOString().split('T')[0],
        payload.notes || ''
      ], ['id', 'name', 'email', 'interests', 'dateSubscribed', 'notes']);
      return responseJSON({ success: true });
    }

    if (action === 'deleteVipSubscriber') {
      deleteRowById(ss, 'MailingList', payload.id);
      return responseJSON({ success: true });
    }

    if (action === 'addSocialPost' || action === 'updateSocialPost') {
      upsertRow(ss, 'SocialFeed', payload.id, [
        payload.id,
        payload.platform || 'instagram',
        payload.caption || '',
        payload.handle || '@hookandchain',
        payload.imageUrl || '',
        Number(payload.likesCount) || 0,
        payload.bagName || ''
      ], ['id', 'platform', 'caption', 'handle', 'imageUrl', 'likesCount', 'bagName']);
      return responseJSON({ success: true });
    }

    if (action === 'deleteSocialPost') {
      deleteRowById(ss, 'SocialFeed', payload.id);
      return responseJSON({ success: true });
    }

    return responseJSON({ error: 'Unknown action: ' + action });
  } catch (err) {
    return responseJSON({ error: err.toString() });
  }
}

function ensureSetup(ss) {
  var sheets = {
    'Materials': ['id', 'name', 'category', 'brand', 'unitCost', 'stock', 'unit', 'lowStockThreshold', 'yarnType', 'premiumSurcharge', 'retailSurcharge', 'purchasePackageType', 'packageQuantity', 'packagePrice', 'link', 'imageUrl', 'gramsPerUnit', 'description'],
    'Recipes': ['id', 'name', 'retailPrice', 'materials', 'notes', 'isHidden', 'isLocked', 'imageUrl', 'colorwayImages', 'galleryImages'],
    'Orders': ['id', 'recipeId', 'status', 'date', 'customerName', 'customerContact', 'yarnColorName', 'actualMaterials', 'notes', 'source', 'yarnType', 'customPrice', 'appliedPremium', 'deliveryMethod', 'shippingFee'],
    'MailingList': ['id', 'name', 'email', 'interests', 'dateSubscribed', 'notes'],
    'SocialFeed': ['id', 'platform', 'caption', 'handle', 'imageUrl', 'likesCount', 'bagName']
  };

  for (var name in sheets) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      sheet.appendRow(sheets[name]);
      sheet.setFrozenRows(1);
    }
  }
}

function getSheetObjects(ss, sheetName) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];
  var headers = data[0];
  var results = [];
  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      obj[headers[j]] = row[j];
    }
    results.push(obj);
  }
  return results;
}

function upsertRow(ss, sheetName, id, rowData, headers) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  }
  var data = sheet.getDataRange().getValues();
  var foundIndex = -1;
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(id)) {
      foundIndex = i + 1;
      break;
    }
  }
  if (foundIndex > 0) {
    sheet.getRange(foundIndex, 1, 1, rowData.length).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }
}

function deleteRowById(ss, sheetName, id) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) return;
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(id)) {
      sheet.deleteRow(i + 1);
      break;
    }
  }
}

function responseJSON(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}`;

export function Settings() {
  const { 
    materials, 
    recipes, updateRecipe, 
    orders, 
    vipSubscribers,
    socialPosts,
    customCategories,
    importData, 
    exportBackup, 
    lastBackupTime, 
    openRestoreModal,
    gasUrl, 
    setGasUrl,
    paymentLink, 
    setPaymentLink,
    emailTemplatePlaced,
    setEmailTemplatePlaced,
    emailTemplateCrocheting,
    setEmailTemplateCrocheting,
    emailTemplateCompleted,
    setEmailTemplateCompleted,
    forceSync, 
    isLoadingCloud, 
    syncError,
    googleUser,
    googleToken,
    googleSpreadsheetId,
    googleSpreadsheetUrl,
    setGoogleSpreadsheetId,
    connectGoogleAccount,
    disconnectGoogleAccount,
    createOrConnectSpreadsheet,
    syncEverythingToGoogleSheets,
    isSyncingGoogleSheets,
    googleSyncMessage,
    adminPin,
    setAdminPin,
    logoutAdmin,
    ownerNotificationEmails,
    setOwnerNotificationEmails
  } = useAppContext();
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tempUrl, setTempUrl] = useState(gasUrl);
  const [tempSheetId, setTempSheetId] = useState(googleSpreadsheetId);
  const [tempPaymentLink, setTempPaymentLink] = useState(paymentLink);
  const [tempAdminPin, setTempAdminPin] = useState(adminPin);
  const [pinSaveMessage, setPinSaveMessage] = useState('');
  const [tempOwnerEmails, setTempOwnerEmails] = useState(ownerNotificationEmails.join(', '));
  const [ownerEmailSaveMessage, setOwnerEmailSaveMessage] = useState('');
  const [isTestingOwnerEmail, setIsTestingOwnerEmail] = useState(false);
  const [ownerEmailTestResult, setOwnerEmailTestResult] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [tempTemplatePlaced, setTempTemplatePlaced] = useState(emailTemplatePlaced);
  const [tempTemplateCrocheting, setTempTemplateCrocheting] = useState(emailTemplateCrocheting);
  const [tempTemplateCompleted, setTempTemplateCompleted] = useState(emailTemplateCompleted);
  const [templateSaveMessage, setTemplateSaveMessage] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [sheetSaveMessage, setSheetSaveMessage] = useState('');
  const [paymentSaveMessage, setPaymentSaveMessage] = useState('');
  const [backupSaved, setBackupSaved] = useState(false);
  const [importMessage, setImportMessage] = useState('');
  const [showScript, setShowScript] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('hc_settings_collapsed_sections');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {
      theme: false,
      googleSheets: false,
      notifications: false,
      securityPin: false,
      paymentLink: false,
      emailTemplates: true,
      backup: true,
      restore: true,
      appsScript: true,
    };
  });

  const toggleSection = (key: string) => {
    setCollapsedSections(prev => {
      const updated = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem('hc_settings_collapsed_sections', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  };

  const expandAll = () => {
    const allExpanded = {
      firebaseCloud: false,
      theme: false,
      googleSheets: false,
      notifications: false,
      securityPin: false,
      paymentLink: false,
      emailTemplates: false,
      backup: false,
      restore: false,
      appsScript: false,
    };
    setCollapsedSections(allExpanded);
    try {
      localStorage.setItem('hc_settings_collapsed_sections', JSON.stringify(allExpanded));
    } catch (e) {}
  };

  const collapseAll = () => {
    const allCollapsed = {
      firebaseCloud: true,
      theme: true,
      googleSheets: true,
      notifications: true,
      securityPin: true,
      paymentLink: true,
      emailTemplates: true,
      backup: true,
      restore: true,
      appsScript: true,
    };
    setCollapsedSections(allCollapsed);
    try {
      localStorage.setItem('hc_settings_collapsed_sections', JSON.stringify(allCollapsed));
    } catch (e) {}
  };

  const handleResetAllImages = () => {
    if (window.confirm("Are you sure you want to remove ALL images from all recipes and start fresh? This cannot be undone.")) {
      localStorage.removeItem('hc_custom_real_bag_photos');
      recipes.forEach(r => {
        updateRecipe(r.id, {
          imageUrl: undefined,
          colorwayImages: undefined,
          galleryImages: []
        });
      });
      alert("All bag pictures and colorways have been removed. You can now start fresh.");
      window.location.reload();
    }
  };

  const handleExport = () => {
    exportBackup();
    setBackupSaved(true);
    setTimeout(() => setBackupSaved(false), 3000);
  };

  const handleCopyScript = () => {
    navigator.clipboard.writeText(APPS_SCRIPT_TEMPLATE);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 3000);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        importData({
          materials: json.materials || [],
          recipes: json.recipes || [],
          orders: json.orders || [],
          customCategories: json.customCategories || []
        });
        setImportMessage('Data successfully imported and restored!');
        setTimeout(() => setImportMessage(''), 4000);
      } catch (error) {
        setImportMessage('Error: Invalid JSON backup file.');
        setTimeout(() => setImportMessage(''), 4000);
      }
      
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleGoogleConnect = async () => {
    setIsConnectingGoogle(true);
    try {
      await connectGoogleAccount();
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleCreateOrLinkSheet = async (customId?: string) => {
    const res = await createOrConnectSpreadsheet(customId || tempSheetId);
    setSheetSaveMessage(res.message);
    setTimeout(() => setSheetSaveMessage(''), 4500);
  };

  return (
    <div className="p-4 sm:p-8 max-w-4xl mx-auto w-full space-y-6">
      {/* Page Header with Expand/Collapse All Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200">
        <div>
          <h2 className="text-2xl sm:text-3xl font-serif text-stone-800">Settings & Database</h2>
          <p className="text-stone-500 text-xs sm:text-sm mt-1">
            Manage your Cloud database, Google Sheets integration, owner alerts, aesthetics, access PIN, and automated emails.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={expandAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-stone-700 bg-white hover:bg-stone-100 border border-stone-300 rounded-lg shadow-2xs transition-colors cursor-pointer"
            title="Expand all settings sections"
          >
            <ChevronDown size={14} className="text-stone-500" />
            <span>Expand All</span>
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-stone-700 bg-white hover:bg-stone-100 border border-stone-300 rounded-lg shadow-2xs transition-colors cursor-pointer"
            title="Collapse all settings sections"
          >
            <ChevronUp size={14} className="text-stone-500" />
            <span>Collapse All</span>
          </button>
        </div>
      </div>

      {/* 1. Visual Aesthetic & Theme Section */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-2xs overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleSection('theme')}
          className="w-full p-5 sm:p-6 flex items-center justify-between gap-4 text-left hover:bg-stone-50/70 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Palette size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-semibold text-stone-900">Visual Theme & Studio Aesthetics</h3>
                <span className="bg-stone-100 text-stone-600 text-[11px] px-2 py-0.5 rounded-full font-medium border border-stone-200">
                  Aesthetics
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Choose from handcrafted colorways or create custom palettes for your studio interface.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-stone-400 shrink-0">
            <span className="text-xs text-stone-400 font-medium hidden sm:inline">
              {collapsedSections.theme ? 'Show' : 'Hide'}
            </span>
            <ChevronDown
              size={18}
              className={`transform transition-transform duration-200 ${collapsedSections.theme ? '' : 'rotate-180'}`}
            />
          </div>
        </button>

        {!collapsedSections.theme && (
          <div className="p-5 sm:p-6 pt-0 border-t border-stone-100 animate-fadeIn">
            <div className="pt-4">
              <ThemeSwitcher showLabel={true} />
            </div>
          </div>
        )}
      </div>

      {/* 2. Google Sheets Database Card (Direct OAuth + Drive Sync) */}
      <div className="bg-stone-900 text-white rounded-2xl border border-stone-800 shadow-md overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleSection('googleSheets')}
          className="w-full p-5 sm:p-6 flex items-center justify-between gap-4 text-left hover:bg-stone-800/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
              <Database size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-medium text-white">Google Sheets Live Database</h3>
                <span className="bg-emerald-500/20 text-emerald-300 text-[11px] px-2 py-0.5 rounded-full font-medium border border-emerald-500/30">
                  {googleUser ? 'Connected' : 'Direct Sync'}
                </span>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Automatically saves Materials, Recipes, Orders, Mailing List, and Social Feed into Google Sheets.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {googleUser && (
              <span className="hidden sm:inline-flex items-center gap-1.5 bg-emerald-950 text-emerald-300 text-xs px-2.5 py-1 rounded-md border border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>{googleUser.email || 'Linked'}</span>
              </span>
            )}
            <ChevronDown
              size={18}
              className={`text-stone-400 transform transition-transform duration-200 ${collapsedSections.googleSheets ? '' : 'rotate-180'}`}
            />
          </div>
        </button>

        {!collapsedSections.googleSheets && (
          <div className="p-5 sm:p-6 pt-0 border-t border-stone-800 animate-fadeIn space-y-6">
            <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs sm:text-sm text-stone-300">
                  Direct Google Workspace integration. Every change syncs automatically to your connected Google Sheet.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {googleUser ? (
                  <div className="flex items-center gap-2 bg-stone-800/80 px-3 py-1.5 rounded-xl border border-stone-700">
                    <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs text-stone-200 font-medium truncate max-w-[150px]">
                      {googleUser.email || googleUser.displayName || 'Connected'}
                    </span>
                    <button
                      onClick={disconnectGoogleAccount}
                      title="Disconnect Google Account"
                      className="text-stone-400 hover:text-rose-400 ml-1 cursor-pointer transition-colors"
                    >
                      <LogOut size={14} />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={handleGoogleConnect}
                    disabled={isConnectingGoogle}
                    className="flex items-center gap-2 bg-white text-stone-950 px-4 py-2 rounded-xl text-sm font-semibold hover:bg-stone-100 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                    </svg>
                    <span>{isConnectingGoogle ? 'Connecting...' : 'Connect Google Account'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Database Tables Overview & Quick Sync */}
            <div className="py-4 grid grid-cols-2 sm:grid-cols-5 gap-2.5 border-y border-stone-800 text-center">
              <div className="bg-stone-800/50 p-2.5 rounded-xl border border-stone-800">
                <span className="text-[11px] text-stone-400 block font-medium">Materials</span>
                <span className="text-base font-bold text-white">{materials.length} rows</span>
              </div>
              <div className="bg-stone-800/50 p-2.5 rounded-xl border border-stone-800">
                <span className="text-[11px] text-stone-400 block font-medium">Recipes</span>
                <span className="text-base font-bold text-white">{recipes.length} rows</span>
              </div>
              <div className="bg-stone-800/50 p-2.5 rounded-xl border border-stone-800">
                <span className="text-[11px] text-stone-400 block font-medium">Orders</span>
                <span className="text-base font-bold text-white">{orders.length} rows</span>
              </div>
              <div className="bg-stone-800/50 p-2.5 rounded-xl border border-stone-800">
                <span className="text-[11px] text-stone-400 block font-medium">Mailing List</span>
                <span className="text-base font-bold text-white">{vipSubscribers.length} subs</span>
              </div>
              <div className="bg-stone-800/50 p-2.5 rounded-xl border border-stone-800 col-span-2 sm:col-span-1">
                <span className="text-[11px] text-stone-400 block font-medium">Social Feed</span>
                <span className="text-base font-bold text-white">{socialPosts.length} posts</span>
              </div>
            </div>

            {/* Spreadsheet Link or Creation Action */}
            <div className="space-y-4">
              {googleSpreadsheetUrl ? (
                <div className="bg-emerald-950/40 border border-emerald-800/50 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-emerald-400 font-medium text-sm">
                      <CheckCircle2 size={16} />
                      <span>Linked Google Sheets Database</span>
                    </div>
                    <p className="text-xs text-stone-300 mt-1 font-mono break-all">
                      {googleSpreadsheetId}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <a
                      href={googleSpreadsheetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors"
                    >
                      <span>Open in Google Sheets</span>
                      <ExternalLink size={13} />
                    </a>
                    <button
                      onClick={() => syncEverythingToGoogleSheets()}
                      disabled={isSyncingGoogleSheets}
                      className="flex items-center gap-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw size={13} className={isSyncingGoogleSheets ? 'animate-spin' : ''} />
                      <span>{isSyncingGoogleSheets ? 'Syncing...' : 'Sync Database Now'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-stone-800/40 border border-stone-800 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-sm font-medium text-stone-200 block">No Google Spreadsheet linked yet</span>
                    <span className="text-xs text-stone-400">Click below to auto-generate a formatted Google Sheet in your Google Drive with all tabs & columns ready.</span>
                  </div>
                  <button
                    onClick={() => handleCreateOrLinkSheet()}
                    disabled={isSyncingGoogleSheets}
                    className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Database size={15} />
                    <span>{isSyncingGoogleSheets ? 'Creating Database...' : 'Create Spreadsheet in Drive'}</span>
                  </button>
                </div>
              )}

              {/* Link Existing Spreadsheet by ID / URL */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={tempSheetId}
                  onChange={(e) => setTempSheetId(e.target.value)}
                  placeholder="Or paste an existing Google Spreadsheet ID or URL..."
                  className="flex-1 bg-stone-800 border border-stone-700 rounded-lg px-4 py-2 text-white placeholder-stone-500 focus:outline-none focus:border-stone-500 text-xs font-mono"
                />
                <button
                  onClick={() => handleCreateOrLinkSheet(tempSheetId)}
                  disabled={isSyncingGoogleSheets || !tempSheetId.trim()}
                  className="bg-stone-700 text-stone-200 px-4 py-2 rounded-lg text-xs font-medium hover:bg-stone-600 transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
                >
                  Link Spreadsheet
                </button>
              </div>

              {sheetSaveMessage && (
                <p className="text-emerald-400 text-xs font-medium animate-pulse">{sheetSaveMessage}</p>
              )}
              {googleSyncMessage && (
                <p className="text-stone-300 text-xs font-medium">{googleSyncMessage}</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 3. Owner Order Notification Emails */}
      <div className="bg-stone-900 text-white rounded-2xl border border-stone-800 shadow-md overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleSection('notifications')}
          className="w-full p-5 sm:p-6 flex items-center justify-between gap-4 text-left hover:bg-stone-800/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-900/50 text-amber-400 flex items-center justify-center shrink-0">
              <Bell size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-medium text-white">Owner Order Notification Emails</h3>
                <span className="bg-amber-500/20 text-amber-300 text-[11px] px-2 py-0.5 rounded-full font-medium border border-amber-500/30">
                  {ownerNotificationEmails.length} Recipient{ownerNotificationEmails.length === 1 ? '' : 's'}
                </span>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Receive immediate email alerts when customers place commission requests or reserve ready-made bags.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-stone-400 font-medium hidden sm:inline">
              {collapsedSections.notifications ? 'Show' : 'Hide'}
            </span>
            <ChevronDown
              size={18}
              className={`text-stone-400 transform transition-transform duration-200 ${collapsedSections.notifications ? '' : 'rotate-180'}`}
            />
          </div>
        </button>

        {!collapsedSections.notifications && (
          <div className="p-5 sm:p-6 pt-0 border-t border-stone-800 animate-fadeIn space-y-4">
            <div className="pt-4 bg-stone-950/60 p-5 rounded-xl border border-stone-800/80 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-300 uppercase tracking-wider mb-1.5">
                  Notification Recipient Emails (comma separated)
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
                    <input
                      type="text"
                      value={tempOwnerEmails}
                      onChange={(e) => setTempOwnerEmails(e.target.value)}
                      placeholder="e.g. hookanchain@gmail.com, robertavalos24@gmail.com"
                      className="w-full bg-stone-900 border border-stone-700 rounded-lg pl-10 pr-4 py-2.5 text-white placeholder-stone-500 focus:outline-none focus:border-amber-500 text-sm font-sans"
                    />
                  </div>
                  <button
                    onClick={() => {
                      const splitEmails = tempOwnerEmails.split(',').map(e => e.trim()).filter(Boolean);
                      setOwnerNotificationEmails(splitEmails);
                      setOwnerEmailSaveMessage('✓ Notification recipients updated!');
                      setTimeout(() => setOwnerEmailSaveMessage(''), 3500);
                    }}
                    className="bg-amber-600 hover:bg-amber-500 text-white px-5 py-2.5 rounded-lg font-semibold text-xs transition-colors whitespace-nowrap cursor-pointer shadow-sm"
                  >
                    Save Recipients
                  </button>
                </div>
                {ownerEmailSaveMessage && (
                  <p className="text-emerald-400 text-xs font-medium mt-2 animate-pulse">{ownerEmailSaveMessage}</p>
                )}
              </div>

              {/* Active Emails Badge List & Test Button */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-stone-800/60">
                <div className="flex items-center gap-2 flex-wrap text-xs text-stone-400">
                  <span className="font-medium text-stone-300">Active Recipients:</span>
                  {ownerNotificationEmails.map((email) => (
                    <span key={email} className="inline-flex items-center gap-1 bg-stone-800 text-stone-200 px-2.5 py-1 rounded-md border border-stone-700 font-mono text-[11px]">
                      <Mail size={11} className="text-amber-400" />
                      {email}
                    </span>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={isTestingOwnerEmail}
                  onClick={async () => {
                    setIsTestingOwnerEmail(true);
                    setOwnerEmailTestResult(null);
                    try {
                      const res = await fetch('/api/email/send', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          to: ownerNotificationEmails,
                          subject: `🧶 Hook & Chain: Test Owner Notification (${new Date().toLocaleTimeString()})`,
                          text: `Hi from Hook & Chain Studio!\n\nThis is a test email confirming that your order notification system is active and routing correctly to ${ownerNotificationEmails.join(', ')}.\n\nWhenever a customer purchases a custom commission or ready-made bag, you'll receive full customer details (name, contact info, shipping/pickup) and bag configuration.\n\nHappy Crocheting! ✨`,
                          html: `
                            <div style="font-family: sans-serif; background-color: #f7f6f4; padding: 24px; border-radius: 12px; max-width: 500px; margin: auto; border: 1px solid #e7e5e4;">
                              <h2 style="color: #1c1917; margin-top: 0;">🧶 Hook & Chain Test Notification</h2>
                              <p style="color: #44403c; line-height: 1.5; font-size: 14px;">
                                This is a test email confirming that your order notification system is active and routing correctly to <strong>${ownerNotificationEmails.join(', ')}</strong>.
                              </p>
                              <p style="color: #44403c; line-height: 1.5; font-size: 14px;">
                                Whenever an order is submitted online, you'll receive customer contact details, delivery method, and full bag specifications immediately.
                              </p>
                              <div style="background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 10px 14px; color: #065f46; font-size: 13px; font-weight: 600; margin-top: 16px;">
                                ✓ Notification System Ready
                              </div>
                            </div>
                          `
                        })
                      });
                      const data = await res.json();
                      if (res.ok && data.success) {
                        setOwnerEmailTestResult({ type: 'success', message: `Test email successfully dispatched to ${ownerNotificationEmails.join(', ')}!` });
                      } else {
                        setOwnerEmailTestResult({ type: 'error', message: data.error || 'Failed to send test email.' });
                      }
                    } catch (err: any) {
                      setOwnerEmailTestResult({ type: 'error', message: err.message || 'Network error while sending test email.' });
                    } finally {
                      setIsTestingOwnerEmail(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Send size={12} className={isTestingOwnerEmail ? 'animate-spin' : ''} />
                  <span>{isTestingOwnerEmail ? 'Sending Test...' : 'Send Test Notification Email'}</span>
                </button>
              </div>

              {ownerEmailTestResult && (
                <div className={`p-3 rounded-lg text-xs font-medium ${
                  ownerEmailTestResult.type === 'success'
                    ? 'bg-emerald-950/60 border border-emerald-800 text-emerald-300'
                    : 'bg-rose-950/60 border border-rose-800 text-rose-300'
                }`}>
                  {ownerEmailTestResult.message}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 4. Studio Owner Access PIN & Security */}
      <div className="bg-stone-900 text-white rounded-2xl border border-stone-800 shadow-md overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleSection('securityPin')}
          className="w-full p-5 sm:p-6 flex items-center justify-between gap-4 text-left hover:bg-stone-800/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-900/50 text-rose-400 flex items-center justify-center shrink-0">
              <ShieldCheck size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-medium text-white">Studio Owner Access PIN</h3>
                <span className="bg-rose-500/20 text-rose-300 text-[11px] px-2 py-0.5 rounded-full font-medium border border-rose-500/30">
                  Protected
                </span>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Lock internal wholesale costs, blueprints, and inventory from public customer views.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-stone-400 font-medium hidden sm:inline">
              {collapsedSections.securityPin ? 'Show' : 'Hide'}
            </span>
            <ChevronDown
              size={18}
              className={`text-stone-400 transform transition-transform duration-200 ${collapsedSections.securityPin ? '' : 'rotate-180'}`}
            />
          </div>
        </button>

        {!collapsedSections.securityPin && (
          <div className="p-5 sm:p-6 pt-0 border-t border-stone-800 animate-fadeIn space-y-4">
            <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-stone-300 leading-relaxed max-w-xl">
                Anyone opening your customer storefront (e.g. <code className="bg-stone-800 text-stone-200 px-1.5 py-0.5 rounded font-mono text-[11px]">?mode=order</code>) only sees the order catalog. Entering your PIN unlocks full studio admin tools.
              </p>

              <button
                type="button"
                onClick={logoutAdmin}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-stone-800 hover:bg-stone-700 text-rose-300 border border-rose-900/40 hover:border-rose-700 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0"
                title="Lock dashboard right now"
              >
                <Lock size={13} />
                <span>Lock Dashboard Now</span>
              </button>
            </div>

            <div className="bg-stone-950/60 p-4 rounded-xl border border-stone-800/80">
              <label className="block text-xs font-semibold text-stone-300 uppercase tracking-wider mb-2">
                Set Owner Security PIN
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input 
                  type="text"
                  maxLength={8}
                  value={tempAdminPin}
                  onChange={(e) => setTempAdminPin(e.target.value)}
                  placeholder="Set custom 4-8 digit owner PIN"
                  className="w-full sm:w-64 bg-stone-900 border border-stone-700 rounded-lg px-4 py-2 text-white placeholder-stone-500 focus:outline-none focus:border-purple-500 text-sm font-mono tracking-wider"
                />
                <button
                  onClick={() => {
                    const clean = tempAdminPin.trim() || '1234';
                    setAdminPin(clean);
                    setTempAdminPin(clean);
                    setPinSaveMessage('Admin PIN updated successfully!');
                    setTimeout(() => setPinSaveMessage(''), 3500);
                  }}
                  className="bg-stone-100 hover:bg-white text-stone-900 px-5 py-2 rounded-lg font-semibold text-xs transition-colors whitespace-nowrap cursor-pointer"
                >
                  Update Owner PIN
                </button>
              </div>
              {pinSaveMessage && (
                <p className="text-emerald-400 text-xs font-medium mt-2 animate-pulse">{pinSaveMessage}</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 5. Payment Link (Venmo/Square/Stripe) */}
      <div className="bg-stone-900 text-white rounded-2xl border border-stone-800 shadow-md overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleSection('paymentLink')}
          className="w-full p-5 sm:p-6 flex items-center justify-between gap-4 text-left hover:bg-stone-800/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-900/50 text-purple-400 flex items-center justify-center shrink-0">
              <DollarSign size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-medium text-white">Payment Link (Venmo / Square / Stripe)</h3>
                <span className="bg-purple-500/20 text-purple-300 text-[11px] px-2 py-0.5 rounded-full font-medium border border-purple-500/30">
                  {paymentLink ? 'Configured' : 'Optional'}
                </span>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Checkout or payment URL shown to customers when reserving ready-made bags.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-stone-400 font-medium hidden sm:inline">
              {collapsedSections.paymentLink ? 'Show' : 'Hide'}
            </span>
            <ChevronDown
              size={18}
              className={`text-stone-400 transform transition-transform duration-200 ${collapsedSections.paymentLink ? '' : 'rotate-180'}`}
            />
          </div>
        </button>

        {!collapsedSections.paymentLink && (
          <div className="p-5 sm:p-6 pt-0 border-t border-stone-800 animate-fadeIn space-y-4">
            <div className="pt-4">
              <p className="text-xs text-stone-400 mb-3">
                Paste your direct payment link (e.g. Venmo handle URL, CashApp, Square invoice link, or Stripe payment link).
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <input 
                  type="url" 
                  value={tempPaymentLink}
                  onChange={(e) => setTempPaymentLink(e.target.value)}
                  placeholder="e.g. https://venmo.com/MyStudio or https://cash.app/$MyStudio"
                  className="flex-1 bg-stone-800 border border-stone-700 rounded-lg px-4 py-2 text-white placeholder-stone-500 focus:outline-none focus:border-purple-500 text-sm"
                />
                <button
                  onClick={() => {
                    setPaymentLink(tempPaymentLink);
                    setPaymentSaveMessage('Payment link saved successfully!');
                    setTimeout(() => setPaymentSaveMessage(''), 3000);
                  }}
                  className="bg-purple-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-purple-500 transition-colors whitespace-nowrap cursor-pointer text-xs"
                >
                  Save Payment Link
                </button>
              </div>
              {paymentSaveMessage && (
                <p className="text-purple-400 text-xs mt-2 animate-pulse">{paymentSaveMessage}</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 6. Customer Automated Email Templates */}
      <div className="bg-stone-900 text-white rounded-2xl border border-stone-800 shadow-md overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleSection('emailTemplates')}
          className="w-full p-5 sm:p-6 flex items-center justify-between gap-4 text-left hover:bg-stone-800/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-900/50 text-amber-400 flex items-center justify-center shrink-0">
              <Mail size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-medium text-white">Automated Customer Email Templates</h3>
                <span className="bg-amber-500/20 text-amber-300 text-[11px] px-2 py-0.5 rounded-full font-medium border border-amber-500/30">
                  3 Templates
                </span>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Customize automated customer notifications for order receipt, crocheting started, and completion.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-stone-400 font-medium hidden sm:inline">
              {collapsedSections.emailTemplates ? 'Show' : 'Hide'}
            </span>
            <ChevronDown
              size={18}
              className={`text-stone-400 transform transition-transform duration-200 ${collapsedSections.emailTemplates ? '' : 'rotate-180'}`}
            />
          </div>
        </button>

        {!collapsedSections.emailTemplates && (
          <div className="p-5 sm:p-6 pt-0 border-t border-stone-800 animate-fadeIn space-y-5">
            <div className="pt-4">
              <p className="text-xs text-stone-400 mb-4">
                Available placeholder variables: <code className="bg-stone-800 px-1.5 py-0.5 rounded text-amber-300 font-mono text-[11px]">{"{{customerName}}"}</code>, <code className="bg-stone-800 px-1.5 py-0.5 rounded text-amber-300 font-mono text-[11px]">{"{{recipeName}}"}</code>, <code className="bg-stone-800 px-1.5 py-0.5 rounded text-amber-300 font-mono text-[11px]">{"{{yarnColor}}"}</code>, <code className="bg-stone-800 px-1.5 py-0.5 rounded text-amber-300 font-mono text-[11px]">{"{{orderId}}"}</code>.
              </p>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    "Order Received" Email (Sent immediately when order is placed)
                  </label>
                  <textarea 
                    value={tempTemplatePlaced}
                    onChange={(e) => setTempTemplatePlaced(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 rounded-lg px-4 py-3 text-stone-300 placeholder-stone-600 focus:outline-none focus:border-amber-500 text-xs font-mono h-28 resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    "Started Crocheting" Email (Sent when status changes to Crocheting)
                  </label>
                  <textarea 
                    value={tempTemplateCrocheting}
                    onChange={(e) => setTempTemplateCrocheting(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 rounded-lg px-4 py-3 text-stone-300 placeholder-stone-600 focus:outline-none focus:border-amber-500 text-xs font-mono h-28 resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    "Order Completed" Email (Sent when status changes to Completed)
                  </label>
                  <textarea 
                    value={tempTemplateCompleted}
                    onChange={(e) => setTempTemplateCompleted(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 rounded-lg px-4 py-3 text-stone-300 placeholder-stone-600 focus:outline-none focus:border-amber-500 text-xs font-mono h-28 resize-y"
                  />
                </div>

                <div className="flex justify-end items-center gap-3 pt-2">
                  {templateSaveMessage && (
                    <p className="text-emerald-400 text-xs font-medium animate-pulse">{templateSaveMessage}</p>
                  )}
                  <button
                    onClick={() => {
                      setEmailTemplatePlaced(tempTemplatePlaced);
                      setEmailTemplateCrocheting(tempTemplateCrocheting);
                      setEmailTemplateCompleted(tempTemplateCompleted);
                      setTemplateSaveMessage('Email templates saved successfully!');
                      setTimeout(() => setTemplateSaveMessage(''), 3000);
                    }}
                    className="bg-amber-600 hover:bg-amber-500 text-white px-6 py-2 rounded-lg font-semibold text-xs transition-colors cursor-pointer shadow-sm"
                  >
                    Save Templates
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 7. Backup & Export Studio Data */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-2xs overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleSection('backup')}
          className="w-full p-5 sm:p-6 flex items-center justify-between gap-4 text-left hover:bg-stone-50/70 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-stone-100 text-stone-800 flex items-center justify-center shrink-0">
              <Download size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-semibold text-stone-900">Backup & Export Data</h3>
                <span className="bg-stone-100 text-stone-600 text-[11px] px-2 py-0.5 rounded-full font-medium border border-stone-200">
                  {materials.length} mats · {recipes.length} recipes · {orders.length} orders
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Download a complete JSON backup file containing all materials, recipes, categories, and orders.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-stone-400 shrink-0">
            {lastBackupTime && (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-stone-500 bg-stone-50 border border-stone-200 px-2 py-0.5 rounded-full">
                <Clock size={11} />
                <span>Last: {lastBackupTime}</span>
              </span>
            )}
            <ChevronDown
              size={18}
              className={`transform transition-transform duration-200 ${collapsedSections.backup ? '' : 'rotate-180'}`}
            />
          </div>
        </button>

        {!collapsedSections.backup && (
          <div className="p-5 sm:p-6 pt-0 border-t border-stone-100 animate-fadeIn space-y-4">
            <div className="pt-4">
              <p className="text-xs text-stone-600 mb-4 leading-relaxed">
                Instantly save and download a complete JSON backup of all your raw materials ({materials.length}), bag recipes ({recipes.length}), custom categories, and orders ({orders.length}).
              </p>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={handleExport}
                  className={`flex-1 flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs transition-all duration-200 cursor-pointer shadow-sm ${
                    backupSaved
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-stone-900 text-white hover:bg-stone-800'
                  }`}
                >
                  {backupSaved ? (
                    <>
                      <Check size={16} className="stroke-[2.5]" />
                      <span>Backup File Downloaded!</span>
                    </>
                  ) : (
                    <>
                      <Download size={16} />
                      <span>Save Backup (Download JSON)</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleResetAllImages}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-medium text-xs transition-all duration-200 cursor-pointer bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                >
                  <RotateCcw size={15} />
                  <span>Reset All Images (Start Fresh)</span>
                </button>
              </div>

              {backupSaved && (
                <p className="text-xs text-emerald-600 font-medium text-center mt-2 animate-fadeIn">
                  ✓ Full backup saved to your downloads folder
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 8. Import & Restore Backup */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-2xs overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleSection('restore')}
          className="w-full p-5 sm:p-6 flex items-center justify-between gap-4 text-left hover:bg-stone-50/70 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100/80 text-amber-800 flex items-center justify-center shrink-0">
              <RotateCcw size={22} className="stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-semibold text-stone-900">Import & Restore</h3>
                <span className="bg-amber-50 text-amber-700 text-[11px] px-2 py-0.5 rounded-full font-medium border border-amber-200">
                  Safeguard Center
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Restore materials, blueprints, and orders from a previously saved JSON backup or auto snapshot.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-stone-400 shrink-0">
            <span className="text-xs text-stone-400 font-medium hidden sm:inline">
              {collapsedSections.restore ? 'Show' : 'Hide'}
            </span>
            <ChevronDown
              size={18}
              className={`transform transition-transform duration-200 ${collapsedSections.restore ? '' : 'rotate-180'}`}
            />
          </div>
        </button>

        {!collapsedSections.restore && (
          <div className="p-5 sm:p-6 pt-0 border-t border-stone-100 animate-fadeIn space-y-4">
            <div className="pt-4">
              <p className="text-xs text-stone-600 mb-4 leading-relaxed">
                Restore your materials, blueprints, and orders from a previously saved JSON backup file or automatic safeguard snapshot.
              </p>

              <input 
                type="file" 
                accept=".json" 
                ref={fileInputRef} 
                onChange={handleImport} 
                className="hidden" 
              />

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={openRestoreModal}
                  className="flex-1 flex items-center justify-center gap-2 bg-stone-900 hover:bg-stone-800 text-white px-5 py-2.5 rounded-xl font-semibold text-xs transition-colors cursor-pointer shadow-sm"
                >
                  <RotateCcw size={15} />
                  <span>Restore Backup (Open Safeguard Center)</span>
                </button>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-white text-stone-700 border border-stone-300 hover:bg-stone-50 px-4 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer"
                >
                  Quick Pick JSON File
                </button>
              </div>

              {importMessage && (
                <p className={`text-xs mt-2 font-medium ${importMessage.includes('Error') ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {importMessage}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 9. Google Apps Script Webhook (Optional Webhook Sync) */}
      <div className="bg-stone-900 text-white rounded-2xl border border-stone-800 shadow-md overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleSection('appsScript')}
          className="w-full p-5 sm:p-6 flex items-center justify-between gap-4 text-left hover:bg-stone-800/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-stone-800 text-stone-300 flex items-center justify-center shrink-0">
              <LinkIcon size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-medium text-white">Google Apps Script Webhook (Optional Webhook Sync)</h3>
                <span className="bg-stone-800 text-stone-300 text-[11px] px-2 py-0.5 rounded-full font-medium border border-stone-700">
                  {gasUrl ? 'Webhook Set' : 'Optional'}
                </span>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Alternative webhook endpoint and ready-to-deploy Code.gs Google Apps Script.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-stone-400 font-medium hidden sm:inline">
              {collapsedSections.appsScript ? 'Show' : 'Hide'}
            </span>
            <ChevronDown
              size={18}
              className={`text-stone-400 transform transition-transform duration-200 ${collapsedSections.appsScript ? '' : 'rotate-180'}`}
            />
          </div>
        </button>

        {!collapsedSections.appsScript && (
          <div className="p-5 sm:p-6 pt-0 border-t border-stone-800 animate-fadeIn space-y-4">
            <div className="pt-4">
              {syncError && (
                <div className="bg-red-900/50 border border-red-500/50 text-red-200 px-4 py-3 rounded-lg mb-4 text-xs">
                  <strong className="font-semibold block mb-0.5">Sync Error</strong>
                  {syncError}
                </div>
              )}
              
              <div className="flex flex-col sm:flex-row gap-3 mb-3">
                <input 
                  type="text" 
                  value={tempUrl}
                  onChange={(e) => setTempUrl(e.target.value)}
                  placeholder="Paste your Google Apps Script Web App URL here..."
                  className="flex-1 bg-stone-800 border border-stone-700 rounded-lg px-4 py-2 text-white placeholder-stone-500 focus:outline-none focus:border-stone-500 text-xs font-mono"
                />
                <button
                  onClick={() => {
                    setGasUrl(tempUrl);
                    setSaveMessage('URL Saved! Syncing...');
                    setTimeout(() => setSaveMessage(''), 3000);
                  }}
                  className="bg-white text-stone-900 px-5 py-2 rounded-lg font-medium hover:bg-stone-100 transition-colors whitespace-nowrap cursor-pointer text-xs"
                >
                  Save URL
                </button>
                <button
                  onClick={() => forceSync()}
                  disabled={isLoadingCloud || !gasUrl}
                  className="bg-stone-800 text-stone-300 border border-stone-700 px-5 py-2 rounded-lg font-medium hover:bg-stone-700 transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer text-xs"
                >
                  Force Sync
                </button>
              </div>
              {saveMessage && (
                <p className="text-green-400 text-xs mb-3 animate-pulse">{saveMessage}</p>
              )}

              {/* Quick Help & Script Code Toggle */}
              <div className="pt-3 border-t border-stone-800 flex flex-col gap-3">
                <div className="bg-amber-900/40 border border-amber-800/60 rounded-lg p-3 text-xs text-amber-200">
                  <strong className="block text-amber-400 mb-1">Updated Apps Script</strong>
                  Creates all 5 database sheets (<code>Materials</code>, <code>Recipes</code>, <code>Orders</code>, <code>MailingList</code>, and <code>SocialFeed</code>) and auto-populates headers.
                </div>

                <div className="flex items-center justify-between">
                  <div className="text-xs text-stone-400">
                    <p className="font-semibold text-stone-200 mb-0.5">Database Tables:</p>
                    <p className="text-[11px]">
                      <code className="text-amber-300">Materials</code>, <code className="text-amber-300">Recipes</code>, <code className="text-amber-300">Orders</code>, <code className="text-amber-300">MailingList</code>, <code className="text-amber-300">SocialFeed</code>.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowScript(!showScript)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-300 hover:text-white bg-stone-800 hover:bg-stone-700 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                  >
                    <Code2 size={14} />
                    <span>{showScript ? 'Hide Script Code' : 'View / Copy Script Code'}</span>
                    {showScript ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                </div>

                {/* Expandable Apps Script Code Block */}
                {showScript && (
                  <div className="mt-2 p-4 bg-stone-950 rounded-xl border border-stone-800 animate-fadeIn">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-semibold text-stone-300">
                        Google Apps Script (Code.gs)
                      </span>
                      <button
                        onClick={handleCopyScript}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-stone-800 hover:bg-stone-700 text-white transition-colors cursor-pointer"
                      >
                        {copiedScript ? (
                          <>
                            <Check size={13} className="text-emerald-400" />
                            <span className="text-emerald-400">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy size={13} />
                            <span>Copy Script Code</span>
                          </>
                        )}
                      </button>
                    </div>

                    <pre className="text-[11px] font-mono text-stone-300 overflow-x-auto max-h-64 p-3 bg-stone-900/90 rounded-lg border border-stone-800">
                      {APPS_SCRIPT_TEMPLATE}
                    </pre>

                    <p className="text-[11px] text-stone-500 mt-2">
                      Tip: In Google Sheets, click <strong>Extensions &gt; Apps Script</strong>, paste this code into <code>Code.gs</code>, then click <strong>Deploy &gt; Manage deployments &gt; New deployment</strong> and set access to <strong>"Anyone"</strong>.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}



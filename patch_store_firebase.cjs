const fs = require('fs');
let content = fs.readFileSync('src/store.tsx', 'utf8');

// Add import
const importFirebase = "import { fetchFromFirebase, pushToFirebase, saveDocument, deleteDocument } from './services/firebaseSync';\n";
content = content.replace("import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';", "import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';\n" + importFirebase);

// We replace forceSync body
content = content.replace(
  /const forceSync = async \(\) => {[\s\S]*?(?=const addCustomCategory)/,
  `const forceSync = async () => {
    setIsLoadingCloud(true);
    setSyncError(null);
    try {
      const fbData = await fetchFromFirebase();
      
      if (fbData.materials && fbData.materials.length > 0) {
        setMaterials(prev => {
          const remoteNormalized = normalizeMaterials(fbData.materials, prev).filter(m => !isDemoMaterial(m));
          const cleanPrev = prev.filter(m => !isDemoMaterial(m));
          
          const merged = remoteNormalized.map(remoteMat => {
            const localMat = cleanPrev.find(
              l => l.id === remoteMat.id || (l.name && remoteMat.name && l.name.trim().toLowerCase() === remoteMat.name.trim().toLowerCase())
            );
            
            const isReadyMade = remoteMat.category === 'Ready-Made Bags' || localMat?.category === 'Ready-Made Bags' || remoteMat.unit === 'bags';
            const storedReadyMadePhoto = isReadyMade ? getReadyMadeBagPhoto(remoteMat.id, remoteMat.name) : null;
            
            let preservedImage = undefined;
            if (isReadyMade) {
              if (storedReadyMadePhoto) {
                preservedImage = cleanImageUrl(storedReadyMadePhoto) || undefined;
              } else if (localMat?.imageUrl) {
                preservedImage = cleanImageUrl(localMat.imageUrl) || undefined;
                if (preservedImage) saveReadyMadeBagPhoto(remoteMat.id, remoteMat.name, preservedImage);
              } else if (remoteMat.imageUrl) {
                preservedImage = cleanImageUrl(remoteMat.imageUrl) || undefined;
                if (preservedImage) saveReadyMadeBagPhoto(remoteMat.id, remoteMat.name, preservedImage);
              }
            } else {
              preservedImage = remoteMat.imageUrl || localMat?.imageUrl || undefined;
            }
            
            return {
              ...remoteMat,
              brand: remoteMat.brand || localMat?.brand || undefined,
              link: remoteMat.link || localMat?.link || undefined,
              imageUrl: preservedImage,
              description: remoteMat.description || localMat?.description || undefined,
              yarnType: remoteMat.yarnType || localMat?.yarnType || undefined,
              premiumSurcharge: remoteMat.premiumSurcharge !== undefined ? remoteMat.premiumSurcharge : localMat?.premiumSurcharge,
              brandPremium: remoteMat.brandPremium !== undefined ? remoteMat.brandPremium : (remoteMat.premiumSurcharge !== undefined ? remoteMat.premiumSurcharge : localMat?.brandPremium),
              retailSurcharge: remoteMat.retailSurcharge !== undefined ? remoteMat.retailSurcharge : localMat?.retailSurcharge,
              purchasePackageType: remoteMat.purchasePackageType || localMat?.purchasePackageType || undefined,
              packageQuantity: remoteMat.packageQuantity !== undefined ? remoteMat.packageQuantity : localMat?.packageQuantity,
              packagePrice: remoteMat.packagePrice !== undefined ? remoteMat.packagePrice : localMat?.packagePrice,
            };
          });
          
          cleanPrev.forEach(localMat => {
            const existsInRemote = merged.some(
              rm => rm.id === localMat.id || (rm.name && localMat.name && rm.name.trim().toLowerCase() === localMat.name.trim().toLowerCase())
            );
            if (!existsInRemote) {
              merged.push(localMat);
            }
          });
          
          merged.forEach(m => {
            if (m.category && !DEFAULT_CATEGORIES.includes(m.category)) {
              addCustomCategory(m.category);
            }
          });
          
          return merged;
        });
      }
      
      if (fbData.recipes && fbData.recipes.length > 0) {
        setRecipes(prev => {
          const remoteNormalized = normalizeRecipes(fbData.recipes, prev);
          const cleanPrev = prev.filter(r => !isDemoRecipe(r));
          
          const merged = remoteNormalized.map(remoteRec => {
            const localRec = cleanPrev.find(l => l.id === remoteRec.id || (l.name && remoteRec.name && l.name.trim().toLowerCase() === remoteRec.name.trim().toLowerCase()));
            const storedPhoto = getRecipePhoto(remoteRec.id, remoteRec.name);
            let preservedImage = undefined;
            
            if (storedPhoto) {
              preservedImage = cleanImageUrl(storedPhoto) || undefined;
            } else if (localRec?.imageUrl) {
              preservedImage = cleanImageUrl(localRec.imageUrl) || undefined;
              if (preservedImage) saveRecipePhoto(remoteRec.id, remoteRec.name, preservedImage);
            } else if (remoteRec.imageUrl) {
              preservedImage = cleanImageUrl(remoteRec.imageUrl) || undefined;
              if (preservedImage) saveRecipePhoto(remoteRec.id, remoteRec.name, preservedImage);
            }
            
            return {
              ...remoteRec,
              notes: remoteRec.notes || localRec?.notes || undefined,
              isHidden: remoteRec.isHidden !== undefined ? remoteRec.isHidden : localRec?.isHidden,
              isLocked: remoteRec.isLocked !== undefined ? remoteRec.isLocked : localRec?.isLocked,
              imageUrl: preservedImage,
              colorwayImages: Object.keys(remoteRec.colorwayImages || {}).length > 0 ? remoteRec.colorwayImages : localRec?.colorwayImages,
              galleryImages: (remoteRec.galleryImages || []).length > 0 ? remoteRec.galleryImages : localRec?.galleryImages,
              yarnVariants: (remoteRec.yarnVariants || []).length > 0 ? remoteRec.yarnVariants : localRec?.yarnVariants,
            };
          });
          
          cleanPrev.forEach(localRec => {
            if (!merged.some(rm => rm.id === localRec.id || (rm.name && localRec.name && rm.name.trim().toLowerCase() === localRec.name.trim().toLowerCase()))) {
              merged.push(localRec);
            }
          });
          
          return merged;
        });
      }
      
      if (fbData.orders && fbData.orders.length > 0) {
        setOrders(prev => {
          const remoteNormalized = normalizeOrders(fbData.orders);
          const cleanPrev = prev.filter(o => !isDemoOrder(o));
          
          const merged = remoteNormalized.map(remoteOrd => {
            const localOrd = cleanPrev.find(l => l.id === remoteOrd.id);
            return {
              ...remoteOrd,
              status: remoteOrd.status || localOrd?.status || 'Placed',
              notes: remoteOrd.notes || localOrd?.notes || undefined
            };
          });
          
          cleanPrev.forEach(localOrd => {
            if (!merged.some(rm => rm.id === localOrd.id)) {
              merged.push(localOrd);
            }
          });
          
          return merged;
        });
      }

      if (fbData.vipSubscribers && fbData.vipSubscribers.length > 0) {
        setVipSubscribers(fbData.vipSubscribers);
      }
      if (fbData.socialPosts && fbData.socialPosts.length > 0) {
        setSocialPosts(fbData.socialPosts);
      }
      
      return { success: true, message: \`Successfully pulled latest data from Firebase!\` };
    } catch (err: any) {
      console.error('Firebase pull error:', err);
      setSyncError(err.message || 'Failed to sync with Firebase');
      return { success: false, message: 'Failed to sync with Firebase.' };
    } finally {
      setIsLoadingCloud(false);
    }
  };

  `
);

// We replace pushAllToCloud body
content = content.replace(
  /const pushAllToCloud = async \(\) => {[\s\S]*?(?=const autoSendCrochetEmail =)/,
  `const pushAllToCloud = async () => {
    setIsLoadingCloud(true);
    try {
      await pushToFirebase(
        materials.filter(m => !isDemoMaterial(m)),
        recipes.filter(r => !isDemoRecipe(r)),
        orders.filter(o => !isDemoOrder(o)),
        vipSubscribers,
        socialPosts
      );
      return { success: true, message: 'Successfully backed up to Firebase!' };
    } catch (e: any) {
      console.error('Failed to push to Firebase:', e);
      return { success: false, message: 'Failed to push data. Check console.' };
    } finally {
      setIsLoadingCloud(false);
    }
  };

  `
);

// Also replace the auto-gas sync logic
// e.g. instead of GAS fetch, use Firebase saveDocument
content = content.replace(
  /const addMaterial = \(material: Omit<Material, 'id'>\) => {[\s\S]*?setMaterials\(prev => \[newMat, \.\.\.prev\]\);\n    try {[\s\S]*?fetch\(cleanUrl \+ '\?action=addMaterial'[\s\S]*?\}\n  };/,
  `const addMaterial = (material: Omit<Material, 'id'>) => {
    const newMat = { ...material, id: Date.now().toString() };
    setMaterials(prev => [newMat, ...prev]);
    saveDocument('materials', newMat.id, newMat).catch(console.error);
  };`
);

content = content.replace(
  /const updateMaterial = \(id: string, updates: Partial<Material>\) => {[\s\S]*?setMaterials\(prev =>\n      prev\.map\(m => \(m\.id === id \? updatedMat = \{ \.\.\.m, \.\.\.updates \} : m\)\)\n    \);[\s\S]*?try {[\s\S]*?fetch\(cleanUrl \+ '\?action=updateMaterial'[\s\S]*?\}\n  };/,
  `const updateMaterial = (id: string, updates: Partial<Material>) => {
    let updatedMat: Material | null = null;
    setMaterials(prev =>
      prev.map(m => (m.id === id ? updatedMat = { ...m, ...updates } : m))
    );
    if (updatedMat) {
      saveDocument('materials', id, updatedMat).catch(console.error);
    }
  };`
);

content = content.replace(
  /const deleteMaterial = \(id: string\) => {[\s\S]*?setMaterials\(prev => prev\.filter\(m => m\.id !== id\)\);[\s\S]*?try {[\s\S]*?fetch\(cleanUrl \+ '\?action=deleteMaterial'[\s\S]*?\}\n  };/,
  `const deleteMaterial = (id: string) => {
    setMaterials(prev => prev.filter(m => m.id !== id));
    deleteDocument('materials', id).catch(console.error);
  };`
);

// Recipes
content = content.replace(
  /const addRecipe = \(recipe: Omit<Recipe, 'id'>\) => {[\s\S]*?setRecipes\(prev => \[newRec, \.\.\.prev\]\);\n    try {[\s\S]*?fetch\(cleanUrl \+ '\?action=addRecipe'[\s\S]*?\}\n  };/,
  `const addRecipe = (recipe: Omit<Recipe, 'id'>) => {
    const newRec = { ...recipe, id: Date.now().toString() };
    setRecipes(prev => [newRec, ...prev]);
    saveDocument('recipes', newRec.id, newRec).catch(console.error);
  };`
);

content = content.replace(
  /const updateRecipe = \(id: string, updates: Partial<Recipe>\) => {[\s\S]*?setRecipes\(prev =>\n      prev\.map\(r => \(r\.id === id \? updatedRec = \{ \.\.\.r, \.\.\.updates \} : r\)\)\n    \);[\s\S]*?try {[\s\S]*?fetch\(cleanUrl \+ '\?action=updateRecipe'[\s\S]*?\}\n  };/,
  `const updateRecipe = (id: string, updates: Partial<Recipe>) => {
    let updatedRec: Recipe | null = null;
    setRecipes(prev =>
      prev.map(r => (r.id === id ? updatedRec = { ...r, ...updates } : r))
    );
    if (updatedRec) {
      saveDocument('recipes', id, updatedRec).catch(console.error);
    }
  };`
);

content = content.replace(
  /const deleteRecipe = \(id: string\) => {[\s\S]*?setRecipes\(prev => prev\.filter\(r => r\.id !== id\)\);[\s\S]*?try {[\s\S]*?fetch\(cleanUrl \+ '\?action=deleteRecipe'[\s\S]*?\}\n  };/,
  `const deleteRecipe = (id: string) => {
    setRecipes(prev => prev.filter(r => r.id !== id));
    deleteDocument('recipes', id).catch(console.error);
  };`
);

// Orders
content = content.replace(
  /const addOrder = \(order: Omit<Order, 'id' \| 'date'>\) => {[\s\S]*?setOrders\(prev => \[newOrder, \.\.\.prev\]\);\n    try {[\s\S]*?fetch\(cleanUrl \+ '\?action=addOrder'[\s\S]*?\}\n  };/,
  `const addOrder = (order: Omit<Order, 'id' | 'date'>) => {
    const newOrder: Order = {
      ...order,
      id: Date.now().toString(),
      date: new Date().toISOString()
    };
    setOrders(prev => [newOrder, ...prev]);
    saveDocument('orders', newOrder.id, newOrder).catch(console.error);
  };`
);

content = content.replace(
  /const updateOrder = \(id: string, updates: Partial<Order>\) => {[\s\S]*?setOrders\(prev =>\n      prev\.map\(o => \(o\.id === id \? updatedOrder = \{ \.\.\.o, \.\.\.updates \} : o\)\)\n    \);[\s\S]*?try {[\s\S]*?fetch\(cleanUrl \+ '\?action=updateOrder'[\s\S]*?\}\n  };/,
  `const updateOrder = (id: string, updates: Partial<Order>) => {
    let updatedOrder: Order | null = null;
    setOrders(prev =>
      prev.map(o => (o.id === id ? updatedOrder = { ...o, ...updates } : o))
    );
    if (updatedOrder) {
      saveDocument('orders', id, updatedOrder).catch(console.error);
    }
  };`
);

content = content.replace(
  /const updateOrderStatus = \(id: string, status: Order\['status'\]\) => {[\s\S]*?setOrders\(prev =>\n      prev\.map\(o => \(o\.id === id \? updatedOrder = \{ \.\.\.o, status \} : o\)\)\n    \);[\s\S]*?try {[\s\S]*?fetch\(cleanUrl \+ '\?action=updateOrderStatus'[\s\S]*?\}\n  };/,
  `const updateOrderStatus = (id: string, status: Order['status']) => {
    let updatedOrder: Order | null = null;
    setOrders(prev =>
      prev.map(o => (o.id === id ? updatedOrder = { ...o, status } : o))
    );
    if (updatedOrder) {
      saveDocument('orders', id, updatedOrder).catch(console.error);
    }
  };`
);

content = content.replace(
  /const deleteOrder = \(id: string\) => {[\s\S]*?setOrders\(prev => prev\.filter\(o => o\.id !== id\)\);[\s\S]*?try {[\s\S]*?fetch\(cleanUrl \+ '\?action=deleteOrder'[\s\S]*?\}\n  };/,
  `const deleteOrder = (id: string) => {
    setOrders(prev => prev.filter(o => o.id !== id));
    deleteDocument('orders', id).catch(console.error);
  };`
);

fs.writeFileSync('src/store.tsx', content);

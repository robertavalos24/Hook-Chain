// === GOOGLE APPS SCRIPT FOR CROCHET INVENTORY & BLUEPRINTS ===
// Paste this code into Extensions > Apps Script in your Google Sheet.
// Then click "Deploy" > "Manage Deployments" > Edit > Select "New Version" > Click "Deploy".
// Configuration: Execute as: "Me", Who has access: "Anyone"

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'getAll';
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  if (action === 'getMaterials') {
    return responseJSON(getSheetObjects(ss, 'Materials'));
  }
  if (action === 'getRecipes') {
    return responseJSON(getSheetObjects(ss, 'Recipes'));
  }
  if (action === 'getOrders') {
    return responseJSON(getSheetObjects(ss, 'Orders'));
  }

  return responseJSON({
    materials: getSheetObjects(ss, 'Materials'),
    recipes: getSheetObjects(ss, 'Recipes'),
    orders: getSheetObjects(ss, 'Orders')
  });
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var action = body.action;
    var payload = body.payload;
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'addMaterial' || action === 'updateMaterial') {
      upsertRow(ss, 'Materials', payload.id, [
        payload.id,
        payload.name || '',
        payload.category || 'Other',
        Number(payload.unitCost) || 0,
        Number(payload.stock) || 0,
        payload.unit || 'skeins',
        Number(payload.lowStockThreshold) || 5,
        payload.link || '',
        payload.imageUrl || '',
        payload.brand || '',
        payload.premiumSurcharge || '',
        payload.retailSurcharge || '',
        payload.purchasePackageType || '',
        payload.packageQuantity || '',
        payload.packagePrice || '',
        payload.gramsPerUnit || '',
        payload.description || ''
      ], ['id', 'name', 'category', 'unitCost', 'stock', 'unit', 'lowStockThreshold', 'link', 'imageUrl', 'brand', 'premiumSurcharge', 'retailSurcharge', 'purchasePackageType', 'packageQuantity', 'packagePrice', 'gramsPerUnit', 'description']);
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
        payload.source || 'online'
      ], ['id', 'recipeId', 'status', 'date', 'customerName', 'customerContact', 'yarnColorName', 'actualMaterials', 'notes', 'source']);
      return responseJSON({ success: true });
    }

    if (action === 'deleteOrder') {
      deleteRowById(ss, 'Orders', payload.id);
      return responseJSON({ success: true });
    }

    if (action === 'sendEmail') {
      var recipient = payload.to;
      var subject = payload.subject || '🧶 Update on your handcrafted bag';
      var body = payload.body || '';
      if (!recipient) {
        return responseJSON({ error: 'No recipient email provided' });
      }
      MailApp.sendEmail({
        to: recipient,
        subject: subject,
        body: body
      });
      return responseJSON({ success: true, message: 'Email sent successfully to ' + recipient });
    }

    return responseJSON({ error: 'Unknown action: ' + action });
  } catch (err) {
    return responseJSON({ error: err.toString() });
  }
}

// Helpers
function getSheetObjects(ss, sheetName) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];
  var headers = data[0].map(function(h) { return String(h).trim(); });
  var rows = data.slice(1);
  return rows.map(function(row) {
    var obj = {};
    headers.forEach(function(h, i) {
      if (h) obj[h] = row[i];
    });
    return obj;
  });
}

function upsertRow(ss, sheetName, id, rowData, defaultHeaders) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.appendRow(defaultHeaders);
  }
  var data = sheet.getDataRange().getValues();
  if (data.length === 0 || (data.length === 1 && data[0].length === 0)) {
    sheet.appendRow(defaultHeaders);
    data = [defaultHeaders];
  }
  
  var rowIndex = -1;
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(id)) {
      rowIndex = i + 1;
      break;
    }
  }

  if (rowIndex > 0) {
    sheet.getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);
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
}

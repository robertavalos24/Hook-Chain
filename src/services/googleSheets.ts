import { Material, Recipe, Order, VipSubscriber, SocialFeedPost } from '../types';

export const SHEET_CONFIG = {
  Materials: [
    'id', 'name', 'category', 'brand', 'unitCost', 'stock', 'unit', 'lowStockThreshold', 
    'yarnType', 'premiumSurcharge', 'retailSurcharge', 'purchasePackageType', 'packageQuantity', 
    'packagePrice', 'link', 'imageUrl', 'gramsPerUnit', 'description', 'lengthMeters'
  ],
  Recipes: [
    'id', 'name', 'retailPrice', 'materials', 'notes', 'isHidden', 'isLocked', 
    'imageUrl', 'colorwayImages', 'galleryImages', 'yarnVariants'
  ],
  Orders: [
    'id', 'recipeId', 'status', 'date', 'customerName', 'customerContact', 
    'yarnColorName', 'actualMaterials', 'notes', 'source', 'yarnType', 'customPrice', 
    'appliedPremium', 'deliveryMethod', 'shippingFee'
  ],
  MailingList: [
    'id', 'name', 'email', 'interests', 'dateSubscribed', 'notes'
  ],
  SocialFeed: [
    'id', 'platform', 'caption', 'handle', 'imageUrl', 'videoUrl', 'postUrl', 
    'likesCount', 'recipeId', 'bagName', 'yarnColor', 'tags'
  ]
};

export interface GoogleSheetsSyncResult {
  success: boolean;
  message: string;
  spreadsheetId?: string;
  spreadsheetUrl?: string;
}

/**
 * Creates a brand new Hook & Chain Database spreadsheet in the user's Google Drive
 */
export async function createDatabaseSpreadsheet(token: string): Promise<{ id: string; url: string }> {
  const title = `Hook & Chain Atelier - Store & Atelier Database (${new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })})`;
  
  const sheets = Object.entries(SHEET_CONFIG).map(([name, headers]) => ({
    properties: {
      title: name,
      gridProperties: {
        frozenRowCount: 1,
        columnCount: Math.max(headers.length + 5, 20),
        rowCount: 100
      }
    },
    data: [
      {
        startRow: 0,
        startColumn: 0,
        rowData: [
          {
            values: headers.map(h => ({
              userEnteredValue: { stringValue: h },
              userEnteredFormat: {
                backgroundColor: { red: 0.95, green: 0.95, blue: 0.95 },
                textFormat: { bold: true, fontSize: 10 }
              }
            }))
          }
        ]
      }
    ]
  }));

  const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      properties: { title },
      sheets
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to create Google Spreadsheet');
  }

  const data = await res.json();
  return {
    id: data.spreadsheetId,
    url: data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`
  };
}

/**
 * Ensure all sheets and headers exist in an existing Google Spreadsheet
 */
export async function ensureSpreadsheetStructure(token: string, spreadsheetId: string): Promise<void> {
  const getRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}`, {
    headers: { 'Authorization': `Bearer ${token}` }
  });

  if (!getRes.ok) {
    const err = await getRes.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Could not access spreadsheet');
  }

  const sheetData = await getRes.json();
  const existingSheetNames = new Set((sheetData.sheets || []).map((s: any) => s.properties.title));
  
  const requests: any[] = [];
  for (const [sheetName] of Object.entries(SHEET_CONFIG)) {
    if (!existingSheetNames.has(sheetName)) {
      requests.push({
        addSheet: {
          properties: {
            title: sheetName,
            gridProperties: { frozenRowCount: 1 }
          }
        }
      });
    }
  }

  if (requests.length > 0) {
    await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ requests })
    });
  }

  // Update/Ensure header rows for all sheets
  const headerUpdates = Object.entries(SHEET_CONFIG).map(([name, headers]) => ({
    range: `${name}!1:1`,
    values: [headers]
  }));

  await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: headerUpdates
    })
  });
}

/**
 * Upsert a single row in a specific sheet by ID
 */
export async function upsertRowInSheet(
  token: string,
  spreadsheetId: string,
  sheetName: keyof typeof SHEET_CONFIG,
  id: string,
  rowValues: any[]
): Promise<void> {
  try {
    // 1. Get existing rows to find row index by ID
    const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${sheetName}!A:A`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    let rowIndex = -1;
    if (res.ok) {
      const data = await res.json();
      const rows = data.values || [];
      for (let i = 1; i < rows.length; i++) {
        if (rows[i] && String(rows[i][0]) === String(id)) {
          rowIndex = i + 1; // 1-indexed for Sheets API
          break;
        }
      }
    }

    if (rowIndex > 0) {
      // Update existing row
      await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${sheetName}!A${rowIndex}?valueInputOption=USER_ENTERED`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          range: `${sheetName}!A${rowIndex}`,
          values: [rowValues]
        })
      });
    } else {
      // Append new row
      await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${sheetName}!A:A:append?valueInputOption=USER_ENTERED`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          range: `${sheetName}!A:A`,
          values: [rowValues]
        })
      });
    }
  } catch (err) {
    console.error(`Error upserting row in ${sheetName}:`, err);
  }
}

/**
 * Convert a Mailing List Subscriber to Spreadsheet row
 */
export function formatMailingListSubscriberRow(sub: VipSubscriber): any[] {
  return [
    sub.id,
    sub.name || '',
    sub.email || '',
    (sub.interests || []).join(', '),
    sub.dateSubscribed || new Date().toISOString().split('T')[0],
    sub.notes || ''
  ];
}

/**
 * Convert an Order to Spreadsheet row
 */
export function formatOrderRow(order: Order): any[] {
  const mats = typeof order.actualMaterials === 'string' ? order.actualMaterials : JSON.stringify(order.actualMaterials || []);
  return [
    order.id,
    order.recipeId || '',
    order.status || 'Placed',
    order.date || new Date().toISOString().split('T')[0],
    order.customerName || '',
    order.customerContact || '',
    order.yarnColorName || '',
    mats,
    order.notes || '',
    order.source || 'online',
    order.yarnType || '',
    order.customPrice || 0,
    order.appliedPremium || 0,
    order.deliveryMethod || 'shipping',
    order.shippingFee || 0
  ];
}

/**
 * Convert a Material to Spreadsheet row
 */
export function formatMaterialRow(m: Material): any[] {
  return [
    m.id,
    m.name || '',
    m.category || 'Other',
    m.brand || '',
    m.unitCost || 0,
    m.stock || 0,
    m.unit || 'units',
    m.lowStockThreshold || 5,
    m.yarnType || '',
    m.premiumSurcharge || 0,
    m.retailSurcharge || 0,
    m.purchasePackageType || 'single',
    m.packageQuantity || 1,
    m.packagePrice || 0,
    m.link || '',
    m.imageUrl || '',
    m.gramsPerUnit || '',
    m.description || '',
    m.lengthMeters || ''
  ];
}

/**
 * Convert a Recipe to Spreadsheet row
 */
export function formatRecipeRow(r: Recipe): any[] {
  const matsStr = typeof r.materials === 'string' ? r.materials : JSON.stringify(r.materials || []);
  const colorwaysStr = r.colorwayImages ? JSON.stringify(r.colorwayImages) : '';
  const galleryStr = r.galleryImages ? JSON.stringify(r.galleryImages) : '';
  const variantsStr = r.yarnVariants ? JSON.stringify(r.yarnVariants) : '';

  return [
    r.id,
    r.name || '',
    r.retailPrice || 0,
    matsStr,
    r.notes || '',
    Boolean(r.isHidden),
    Boolean(r.isLocked),
    r.imageUrl || '',
    colorwaysStr,
    galleryStr,
    variantsStr
  ];
}

/**
 * Convert a Social Feed Post to Spreadsheet row
 */
export function formatSocialPostRow(p: SocialFeedPost): any[] {
  return [
    p.id,
    p.platform || 'instagram',
    p.caption || '',
    p.handle || '',
    p.imageUrl || '',
    p.videoUrl || '',
    p.postUrl || '',
    p.likesCount || 0,
    p.recipeId || '',
    p.bagName || '',
    p.yarnColor || '',
    (p.tags || []).join(' ')
  ];
}

/**
 * Push all database tables to Google Sheets in a single coordinated sync
 */
export async function pushFullDatabaseToSpreadsheet(
  token: string,
  spreadsheetId: string,
  data: {
    materials: Material[];
    recipes: Recipe[];
    orders: Order[];
    vipSubscribers: VipSubscriber[];
    socialPosts: SocialFeedPost[];
  }
): Promise<{ success: boolean; message: string }> {
  await ensureSpreadsheetStructure(token, spreadsheetId);

  const materialsRows = [SHEET_CONFIG.Materials, ...data.materials.map(formatMaterialRow)];
  const recipesRows = [SHEET_CONFIG.Recipes, ...data.recipes.map(formatRecipeRow)];
  const ordersRows = [SHEET_CONFIG.Orders, ...data.orders.map(formatOrderRow)];
  const mailingListRows = [SHEET_CONFIG.MailingList, ...data.vipSubscribers.map(formatMailingListSubscriberRow)];
  const socialFeedRows = [SHEET_CONFIG.SocialFeed, ...data.socialPosts.map(formatSocialPostRow)];

  const batchData = [
    { range: 'Materials!A1', values: materialsRows },
    { range: 'Recipes!A1', values: recipesRows },
    { range: 'Orders!A1', values: ordersRows },
    { range: 'MailingList!A1', values: mailingListRows },
    { range: 'SocialFeed!A1', values: socialFeedRows }
  ];

  // Clear existing sheet data below headers to ensure exact mirror
  const clearRequests = ['Materials', 'Recipes', 'Orders', 'MailingList', 'SocialFeed'].map(sheetName => ({
    range: `${sheetName}!A2:Z1000`
  }));

  for (const req of clearRequests) {
    try {
      await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(req.range)}:clear`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
    } catch {}
  }

  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: batchData
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to update Google Sheets');
  }

  return {
    success: true,
    message: `Database Synced: ${data.materials.length} Materials, ${data.recipes.length} Recipes, ${data.orders.length} Orders, ${data.vipSubscribers.length} Mailing List Subscribers, ${data.socialPosts.length} Social Posts.`
  };
}

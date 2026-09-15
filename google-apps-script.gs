// Hook & Chain - Google Sheets Auto-Build & Backend Logic (Donations)

// 2. Google Sheets Auto-Build
function ensureBookkeepingTab(spreadsheet) {
  let sheet = spreadsheet.getSheetByName("Bookkeeping");
  
  if (!sheet) {
    sheet = spreadsheet.insertSheet("Bookkeeping");
    
    // Column Layout Initialization
    const headers = ["Date", "Event/Market Name", "Item Donated", "Quantity", "Retail Value", "Receipt Status"];
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    
    // Styling
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
    
    // Auto-resize columns for clean admin readability
    sheet.autoResizeColumns(1, headers.length);
  }
  
  return sheet;
}

// 3. Backend Logic (Apps Script doPost)
function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const action = payload.action;
    
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    
    // Other case handling...
    
    if (action === "donate_ready_made") {
      const { itemId, itemName, eventName, quantity, retailValue } = payload;
      
      // A) Finished Inventory Decrement
      const inventorySheet = ss.getSheetByName("Ready-Made Inventory") || ss.getSheetByName("Inventory"); // Adjust if your sheet name differs
      if (inventorySheet) {
        const data = inventorySheet.getDataRange().getValues();
        const header = data[0];
        const idColIndex = header.indexOf("Item ID"); // Assuming a column named "Item ID"
        const stockColIndex = header.indexOf("Stock Qty"); // Assuming a column named "Stock Qty"
        
        if (idColIndex !== -1 && stockColIndex !== -1) {
          for (let i = 1; i < data.length; i++) {
            if (data[i][idColIndex] == itemId) {
              const currentStock = Number(data[i][stockColIndex]);
              // Decrement only finished goods. BYPASSING raw material deductions.
              const newStock = Math.max(0, currentStock - quantity); 
              inventorySheet.getRange(i + 1, stockColIndex + 1).setValue(newStock);
              break;
            }
          }
        }
      }
      
      // B) Bookkeeping Logging
      const bookkeepingSheet = ensureBookkeepingTab(ss);
      const totalValue = Number(retailValue) * Number(quantity);
      
      // Log event payload
      bookkeepingSheet.appendRow([
        new Date(),       // Date
        eventName,        // Event/Market Name
        itemName,         // Item Donated
        quantity,         // Quantity
        totalValue,       // Retail Value (Write-off)
        "Pending"         // Receipt Status
      ]);
      
      return ContentService.createTextOutput(JSON.stringify({ 
        success: true, 
        message: "Donation logged and inventory decremented." 
      })).setMimeType(ContentService.MimeType.JSON);
    }
    
    // Fallback response
    return ContentService.createTextOutput(JSON.stringify({ success: false, message: "Unknown action" })).setMimeType(ContentService.MimeType.JSON);
    
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: error.toString() })).setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * GOOGLE APPS SCRIPT HANDLER (doPost)
 * Deploy this as a Web App to handle syncing.
 * It prevents the Recipe_Mapping duplication bug by checking for existing IDs 
 * and overwriting them instead of constantly appending rows.
 */

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const action = data.action;
    const payload = data.payload;

    if (action === 'addRecipe' || action === 'updateRecipe') {
      return handleRecipeSync(payload);
    }

    return ContentService.createTextOutput(JSON.stringify({ success: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function handleRecipeSync(payload) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Recipe_Mapping");
  if (!sheet) return ContentService.createTextOutput(JSON.stringify({ success: false, error: "Sheet not found" }));

  const data = sheet.getDataRange().getValues();
  const productId = payload.id;
  let rowIndex = -1;

  // 1. Audit and find existing row to PREVENT compounding duplication
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === productId) {
      rowIndex = i + 1; // Apps script is 1-indexed
      break;
    }
  }

  // Flatten materials to store in the mapping sheet
  const materialsString = JSON.stringify(payload.materials || []);

  const rowData = [
    payload.id,
    payload.name,
    payload.retailPrice,
    materialsString,
    payload.notes || "",
    payload.isHidden ? true : false
  ];

  if (rowIndex > -1) {
    // 2. Overwrite existing row (Clears out prior quantities)
    sheet.getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);
  } else {
    // 3. Append only if it's genuinely new
    sheet.appendRow(rowData);
  }

  return ContentService.createTextOutput(JSON.stringify({ success: true }))
    .setMimeType(ContentService.MimeType.JSON);
}

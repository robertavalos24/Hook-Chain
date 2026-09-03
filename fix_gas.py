import re

with open("src/gas-backend.js", "r") as f:
    content = f.read()

upsert_logic = """  if (rowIndex > 0) {
    sheet.getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }"""

new_upsert_logic = """  // Ensure headers are always up to date
  var currentHeaders = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn() || 1, defaultHeaders.length)).getValues()[0];
  var headersChanged = false;
  for (var i = 0; i < defaultHeaders.length; i++) {
    if (String(currentHeaders[i]).trim() !== String(defaultHeaders[i]).trim()) {
      currentHeaders[i] = defaultHeaders[i];
      headersChanged = true;
    }
  }
  if (headersChanged) {
    sheet.getRange(1, 1, 1, currentHeaders.length).setValues([currentHeaders]);
  }

  if (rowIndex > 0) {
    sheet.getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }"""

content = content.replace(upsert_logic, new_upsert_logic)

with open("src/gas-backend.js", "w") as f:
    f.write(content)

import re

with open("src/components/Settings.tsx", "r") as f:
    content = f.read()

upsert_logic = """  if (foundIndex > 0) {
    sheet.getRange(foundIndex, 1, 1, rowData.length).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }"""

new_upsert_logic = """  // Ensure headers are always up to date
  var currentHeaders = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn() || 1, headers.length)).getValues()[0];
  var headersChanged = false;
  for (var i = 0; i < headers.length; i++) {
    if (String(currentHeaders[i]).trim() !== String(headers[i]).trim()) {
      currentHeaders[i] = headers[i];
      headersChanged = true;
    }
  }
  if (headersChanged) {
    sheet.getRange(1, 1, 1, currentHeaders.length).setValues([currentHeaders]);
  }

  if (foundIndex > 0) {
    sheet.getRange(foundIndex, 1, 1, rowData.length).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }"""

content = content.replace(upsert_logic, new_upsert_logic)

with open("src/components/Settings.tsx", "w") as f:
    f.write(content)

import re

with open("src/store.tsx", "r") as f:
    content = f.read()

# 1. line 912: `gasUrl,` in state backup
content = re.sub(r'^\s*gasUrl,\n', '', content, flags=re.MULTILINE)

# 2. line 993: `if (s.gasUrl) setGasUrl(s.gasUrl);`
content = re.sub(r'^\s*if \(s\.gasUrl\) setGasUrl\(s\.gasUrl\);\n', '', content, flags=re.MULTILINE)

# 3. line 1365: `if (gasUrl) { const gasResult = await pushAllToCloud(); ... }` in syncEverythingToGoogleSheets
# Let's replace the whole block in syncEverythingToGoogleSheets
sync_everything_block_regex = r"if \(!token \|\| !googleSpreadsheetId\) \{[\s\S]*?return \{ success: false, message: 'No Google Spreadsheet linked\. Please create or link a sheet\.' \};\n\s*\}"
new_sync_everything_block = """if (!token || !googleSpreadsheetId) {
      return { success: false, message: 'No Google Spreadsheet linked. Please create or link a sheet.' };
    }"""
content = re.sub(sync_everything_block_regex, new_sync_everything_block, content)

# 4. Remove `forceSync` function as it's purely for gasUrl
force_sync_regex = r"^\s*const forceSync = async.*?^\s*\};\n"
content = re.sub(force_sync_regex, '', content, flags=re.MULTILINE|re.DOTALL)

# 5. Remove `forceSync` from context
content = re.sub(r'forceSync: \(\) => Promise<\{success: boolean, message: string\} \| void>;\n', '', content)
content = re.sub(r'forceSync,\s*', '', content)

# 6. Remove the interval sync effect for gasUrl
interval_sync_regex = r"^\s*useEffect\(\(\) => \{\n\s*if \(!gasUrl\) return;[\s\S]*?\}, \[gasUrl\]\);\n"
content = re.sub(interval_sync_regex, '', content, flags=re.MULTILINE)

with open("src/store.tsx", "w") as f:
    f.write(content)

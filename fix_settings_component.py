import re

with open("src/components/Settings.tsx", "r") as f:
    content = f.read()

# 1. Remove APPS_SCRIPT_TEMPLATE
template_regex = r"const APPS_SCRIPT_TEMPLATE = `.*?`;\n"
content = re.sub(template_regex, '', content, flags=re.MULTILINE|re.DOTALL)

# 2. Remove gasUrl and forceSync from destructuring
content = re.sub(r'gasUrl,\s*', '', content)
content = re.sub(r'forceSync,\s*', '', content)

# 3. Remove tempUrl state
content = re.sub(r'const \[tempUrl, setTempUrl\] = useState\(gasUrl\);\n\s*', '', content)
content = re.sub(r'const \[tempUrl, setTempUrl\] = useState\([^)]*\);\n\s*', '', content)

# 4. Remove section 9 completely
# Let's find the index of "{/* 9. Legacy Google Sheets Webhook"
start_idx = content.find("{/* 9. Legacy Google Sheets Webhook")
if start_idx != -1:
    # Find the end of the file or the end of the wrapper div
    end_idx = content.find("    </div>\n  );\n}", start_idx)
    if end_idx != -1:
        content = content[:start_idx] + content[end_idx:]
    else:
        print("Could not find end of block")

with open("src/components/Settings.tsx", "w") as f:
    f.write(content)

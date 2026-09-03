import re
with open("src/store.tsx", "r") as f:
    content = f.read()
    
content = re.sub(r"  const deduplicateCustomersUI = .*?return Array\.from\(map\.values\(\)\);\n  };\n", "", content, flags=re.DOTALL)

with open("src/store.tsx", "w") as f:
    f.write(content)

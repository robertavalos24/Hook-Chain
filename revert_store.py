import re

with open("src/store.tsx", "r") as f:
    content = f.read()

dedupe_regex = r"// Deduplicate by name and email before returning[\s\S]*?return Array\.from\(deduplicatedMap\.values\(\)\);"
content = re.sub(dedupe_regex, "return [...merged, ...newFromRemote];", content)

with open("src/store.tsx", "w") as f:
    f.write(content)

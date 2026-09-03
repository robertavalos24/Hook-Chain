import re
import sys

def remove_gasUrl_block(content):
    # This finds `{gasUrl && (` and removes it along with the block inside.
    # It assumes the block is relatively simple and ends with `)}`
    # A robust way is to just do it with a loop counting braces
    idx = content.find('{gasUrl && (')
    while idx != -1:
        # find the matching ')}'
        open_braces = 0
        end_idx = -1
        for i in range(idx + 12, len(content)):
            if content[i:i+2] == ')}':
                if open_braces == 0:
                    end_idx = i + 2
                    break
            if content[i] == '(': open_braces += 1
            if content[i] == ')': open_braces -= 1
        
        if end_idx != -1:
            content = content[:idx] + content[end_idx:]
        else:
            break
        idx = content.find('{gasUrl && (')
        
    return content

# 1. Dashboard.tsx
with open("src/components/Dashboard.tsx", "r") as f:
    content = f.read()

content = re.sub(r'pushAllToCloud,\s*', '', content)
content = re.sub(r'gasUrl,\s*', '', content)
content = re.sub(r'forceSync,\s*', '', content)
content = remove_gasUrl_block(content)

with open("src/components/Dashboard.tsx", "w") as f:
    f.write(content)

# 2. Materials.tsx
with open("src/components/Materials.tsx", "r") as f:
    content = f.read()

content = re.sub(r'gasUrl,\s*', '', content)
content = re.sub(r'forceSync,\s*', '', content)
content = remove_gasUrl_block(content)

with open("src/components/Materials.tsx", "w") as f:
    f.write(content)

# 3. RestoreModal.tsx
with open("src/components/RestoreModal.tsx", "r") as f:
    content = f.read()

content = re.sub(r'gasUrl,\s*', '', content)
content = re.sub(r'forceSync,\s*', '', content)
# We also have: `if (gasUrl) forceSync();`
content = re.sub(r'if \(gasUrl\) forceSync\(\);\n?\s*', '', content)
# `await forceSync();`
content = re.sub(r'await forceSync\(\);\n?\s*', '', content)

content = remove_gasUrl_block(content)

with open("src/components/RestoreModal.tsx", "w") as f:
    f.write(content)

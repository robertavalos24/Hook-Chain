import re

with open("src/store.tsx", "r") as f:
    content = f.read()

# 1. Remove gasUrl and setGasUrl and pushAllToCloud from AppContextType
content = re.sub(r'^\s*gasUrl: string;\n', '', content, flags=re.MULTILINE)
content = re.sub(r'^\s*setGasUrl: \(url: string\) => void;\n', '', content, flags=re.MULTILINE)
content = re.sub(r'^\s*pushAllToCloud: \(\) => Promise<\{success: boolean, message: string\} \| void>;\n', '', content, flags=re.MULTILINE)

# 2. Remove gasUrl and setGasUrl and pushAllToCloud from Provider context value
content = re.sub(r'gasUrl,\s*setGasUrl,\s*', '', content)
content = re.sub(r'pushAllToCloud,\s*', '', content)

# 3. Remove state definition for gasUrl
gas_state_regex = r"^\s*const \[gasUrl, setGasUrl\] = useState<string>\(\(\) => \{.*?\n\s*\}\);\n"
content = re.sub(gas_state_regex, '', content, flags=re.MULTILINE|re.DOTALL)

# 4. Remove syncToGas calls
content = re.sub(r'^\s*syncToGas\([^)]*\);\n', '', content, flags=re.MULTILINE)
content = re.sub(r'^\s*await syncToGas\([^)]*\);\n', '', content, flags=re.MULTILINE)

# 5. Remove syncToGas definition
sync_def_regex = r"^\s*const syncToGas = async.*?^\s*\};\n"
content = re.sub(sync_def_regex, '', content, flags=re.MULTILINE|re.DOTALL)

# 6. Remove pushAllToCloud definition
push_def_regex = r"^\s*const pushAllToCloud = async.*?^\s*\};\n"
content = re.sub(push_def_regex, '', content, flags=re.MULTILINE|re.DOTALL)

# 7. Remove any useEffects that depend ONLY on gasUrl
# There is a useEffect for saving gasUrl to localStorage
use_effect_gas = r"^\s*useEffect\(\(\) => \{\n\s*localStorage.setItem\('hc_gas_url', gasUrl\);\n\s*\}, \[gasUrl\]\);\n"
content = re.sub(use_effect_gas, '', content, flags=re.MULTILINE)

# Let's review what we've changed. We'll write to a temp file and diff it.
with open("src/store.tsx.tmp", "w") as f:
    f.write(content)

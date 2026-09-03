import re

with open("src/components/Settings.tsx", "r") as f:
    content = f.read()

content = re.sub(r'const \[copiedScript, setCopiedScript\] = useState\(false\);\n?\s*', '', content)
content = re.sub(r'const \[showScript, setShowScript\] = useState\(false\);\n?\s*', '', content)

handle_copy_regex = r"^\s*const handleCopyScript = \(\) => \{\n\s*navigator\.clipboard\.writeText\(APPS_SCRIPT_TEMPLATE\);\n\s*setCopiedScript\(true\);\n\s*setTimeout\(\(\) => setCopiedScript\(false\), 3000\);\n\s*\};\n"
content = re.sub(handle_copy_regex, '', content, flags=re.MULTILINE)

with open("src/components/Settings.tsx", "w") as f:
    f.write(content)

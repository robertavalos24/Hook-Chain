import re

with open("src/utils/bagPhotoRegistry.ts", "r") as f:
    content = f.read()

# Replace https://wsrv.nl/?url=...&default=1 with https://wsrv.nl/?url=...&default=1&w=800&output=webp&q=80
content = content.replace('&default=1', '&default=1&w=800&q=80')

# For existing ones that might not have default=1, let's just make a pass.
# It seems there are a few places.
with open("src/utils/bagPhotoRegistry.ts", "w") as f:
    f.write(content)

import re

with open("src/services/firebaseSync.ts", "r") as f:
    content = f.read()

# Make sure batch.set sanitizes the data
content = content.replace(
    "batch.set(item.ref, item.data, { merge: true });",
    "batch.set(item.ref, sanitizeForFirebase(item.data), { merge: true });"
)

with open("src/services/firebaseSync.ts", "w") as f:
    f.write(content)

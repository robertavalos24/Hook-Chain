import re

with open("src/services/firebaseSync.ts", "r") as f:
    content = f.read()

sanitize_fn = """
/**
 * Strip undefined values to prevent Firebase WriteBatch errors.
 */
function sanitizeForFirebase(obj: any): any {
  if (obj === undefined) return null;
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeForFirebase);
  const result: any = {};
  for (const key in obj) {
    if (obj[key] !== undefined) {
      result[key] = sanitizeForFirebase(obj[key]);
    }
  }
  return result;
}

"""

# Insert sanitize_fn before pushToFirebase
content = re.sub(r'export async function pushToFirebase', sanitize_fn + 'export async function pushToFirebase', content)

# Modify pushToFirebase to sanitize items
replace_push = """    ...materials.map(m => ({ ref: doc(collections.materials, String(m.id)), data: sanitizeForFirebase(m) })),
    ...recipes.map(r => ({ ref: doc(collections.recipes, String(r.id)), data: sanitizeForFirebase(r) })),
    ...orders.map(o => ({ ref: doc(collections.orders, String(o.id)), data: sanitizeForFirebase(o) })),
    ...(customers || []).map(c => ({ ref: doc(collections.customers, String(c.id)), data: sanitizeForFirebase(c) })),
    ...vipSubscribers.map(v => ({ ref: doc(collections.vipSubscribers, String(v.id)), data: sanitizeForFirebase(v) })),
    ...socialPosts.map(s => ({ ref: doc(collections.socialPosts, String(s.id)), data: sanitizeForFirebase(s) }))"""

content = re.sub(r'\.\.\.materials\.map\(.*?\)\)\),[\s\S]*?\.\.\.socialPosts\.map\(.*?\)\)\)', replace_push, content)

# Modify extraSettings to sanitize
content = re.sub(r'data: \{ \.\.\.extraSettings, lastUpdated: new Date\(\)\.toISOString\(\) \}', r'data: sanitizeForFirebase({ ...extraSettings, lastUpdated: new Date().toISOString() })', content)

# Modify saveDocument
content = re.sub(r'await setDoc\(doc\(db, collectionName, id\), data, \{ merge: true \}\);', r'await setDoc(doc(db, collectionName, id), sanitizeForFirebase(data), { merge: true });', content)

with open("src/services/firebaseSync.ts", "w") as f:
    f.write(content)

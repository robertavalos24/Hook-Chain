import re

with open("src/store.tsx", "r") as f:
    content = f.read()

# Let's add a deduplication step when customers are set from Firebase
# We will deduplicate by lowercase name. We keep the one that has more info or just the first one.
dedupe_code = """
            // Deduplicate by name and email before returning
            const finalCustomers = [...merged, ...newFromRemote];
            const deduplicatedMap = new Map<string, Customer>();
            
            finalCustomers.forEach(c => {
              const key = c.email ? c.email.toLowerCase() : c.name.toLowerCase();
              if (deduplicatedMap.has(key)) {
                // Merge fields
                const existing = deduplicatedMap.get(key)!;
                if (!existing.email && c.email) existing.email = c.email;
                if (!existing.phone && c.phone) existing.phone = c.phone;
                if (!existing.instagram && c.instagram) existing.instagram = c.instagram;
                if (!existing.shippingAddress && c.shippingAddress) existing.shippingAddress = c.shippingAddress;
                // Delete the duplicate from Firebase to clean up the DB
                deleteFirebaseDoc('customers', c.id).catch(() => {});
              } else {
                deduplicatedMap.set(key, c);
              }
            });
            
            return Array.from(deduplicatedMap.values());
"""

content = content.replace("return [...merged, ...newFromRemote];", dedupe_code)

with open("src/store.tsx", "w") as f:
    f.write(content)

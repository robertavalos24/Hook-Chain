import re

with open("src/store.tsx", "r") as f:
    content = f.read()

clean_function = """
  const deduplicateCustomersUI = (custs: Customer[]) => {
    const map = new Map<string, Customer>();
    custs.forEach(c => {
      const key = (c.email || c.name).toLowerCase().trim();
      if (map.has(key)) {
        const existing = map.get(key)!;
        // merge contact info
        if (!existing.email && c.email) existing.email = c.email;
        if (!existing.phone && c.phone) existing.phone = c.phone;
        if (!existing.instagram && c.instagram) existing.instagram = c.instagram;
        if (!existing.shippingAddress && c.shippingAddress) existing.shippingAddress = c.shippingAddress;
        if (!existing.notes && c.notes) existing.notes = c.notes;
        if (c.tags) {
          existing.tags = Array.from(new Set([...(existing.tags || []), ...c.tags]));
        }
      } else {
        map.set(key, { ...c });
      }
    });
    return Array.from(map.values());
  };
"""

content = content.replace("export function AppProvider({ children }: { children: React.ReactNode }) {", "export function AppProvider({ children }: { children: React.ReactNode }) {\n" + clean_function)

# Use it in `syncCustomersFromOrders` or maybe we don't need it in store.tsx if we just do it in CustomerManager.tsx.

const fs = require('fs');

let content = fs.readFileSync('src/store.tsx', 'utf-8');

const search = `  const addCustomer = (customerData: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>): Customer => {
    const id = \`c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}\`;
    const now = new Date().toISOString();
    const newCustomer: Customer = {
      ...customerData,
      id,
      name: (customerData.name || 'New Client').trim(),
      shippingAddress: (customerData.shippingAddress || '').trim(),
      createdAt: now,
      updatedAt: now
    };

    setCustomers(prev => {
      const next = [newCustomer, ...prev];
      try {
        localStorage.setItem('hc_customers', JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    saveFirebaseDoc('customers', id, newCustomer);
    return newCustomer;
  };`;

const replace = `  const addCustomer = (customerData: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>): Customer => {
    const newName = (customerData.name || 'New Client').trim();
    const newEmail = (customerData.email || '').trim().toLowerCase();
    const newPhone = (customerData.phone || '').trim().toLowerCase();

    // Check for duplicates
    const existingMatches = customers.filter(c => c.name.trim().toLowerCase() === newName.toLowerCase());
    
    let targetExisting: Customer | undefined = undefined;
    for (const ex of existingMatches) {
      const exEmail = (ex.email || '').trim().toLowerCase();
      const exPhone = (ex.phone || '').trim().toLowerCase();
      
      let isDifferent = false;
      if (newEmail && exEmail && newEmail !== exEmail) isDifferent = true;
      if (newPhone && exPhone && newPhone !== exPhone) isDifferent = true;
      
      if (!isDifferent) {
        targetExisting = ex;
        break;
      }
    }

    if (targetExisting) {
      // Merge and update
      const updated: Customer = {
        ...targetExisting,
        email: targetExisting.email || customerData.email,
        phone: targetExisting.phone || customerData.phone,
        instagram: targetExisting.instagram || customerData.instagram,
        shippingAddress: targetExisting.shippingAddress || customerData.shippingAddress,
        notes: targetExisting.notes || customerData.notes,
        tags: Array.from(new Set([...(targetExisting.tags || []), ...(customerData.tags || [])])),
        updatedAt: new Date().toISOString()
      };
      updateCustomer(targetExisting.id, updated);
      return updated;
    }

    // Otherwise create new
    const id = \`c_\${Date.now()}_\${Math.random().toString(36).slice(2, 7)}\`;
    const now = new Date().toISOString();
    const newCustomer: Customer = {
      ...customerData,
      id,
      name: newName,
      shippingAddress: (customerData.shippingAddress || '').trim(),
      createdAt: now,
      updatedAt: now
    };

    setCustomers(prev => {
      const next = [newCustomer, ...prev];
      try {
        localStorage.setItem('hc_customers', JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    saveFirebaseDoc('customers', id, newCustomer);
    return newCustomer;
  };`;

if(content.includes("const addCustomer = (customerData: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>): Customer => {")) {
    // let's do a regex replace to be safe
    const regex = /  const addCustomer = \(customerData: Omit<Customer, 'id' \| 'createdAt' \| 'updatedAt'>\): Customer => \{[\s\S]*?saveFirebaseDoc\('customers', id, newCustomer\);\n    return newCustomer;\n  \};/;
    content = content.replace(regex, replace);
    fs.writeFileSync('src/store.tsx', content);
    console.log("Patched addCustomer");
} else {
    console.log("Could not find addCustomer block");
}

const fs = require('fs');

let content = fs.readFileSync('src/store.tsx', 'utf-8');

const effect = `
  useEffect(() => {
    // ONE-TIME CLEANUP of duplicate customers in Firebase
    if (customers.length > 0) {
      let hasDeletes = false;
      const seen = [];
      const toDelete = [];
      
      // Sort oldest first so we keep the oldest record
      const sorted = [...customers].sort((a,b) => new Date(a.createdAt||0).getTime() - new Date(b.createdAt||0).getTime());
      
      for (const c of sorted) {
        const name = c.name.toLowerCase().trim();
        const email = (c.email || '').toLowerCase().trim();
        const phone = (c.phone || '').toLowerCase().trim();
        
        let foundExisting = false;
        for (const ex of seen) {
          if (ex.name.toLowerCase().trim() === name) {
            let isDifferent = false;
            const exEmail = (ex.email || '').toLowerCase().trim();
            const exPhone = (ex.phone || '').toLowerCase().trim();
            if (email && exEmail && email !== exEmail) isDifferent = true;
            if (phone && exPhone && phone !== exPhone) isDifferent = true;
            
            if (!isDifferent) {
              foundExisting = true;
              break;
            }
          }
        }
        
        if (foundExisting) {
          toDelete.push(c.id);
        } else {
          seen.push(c);
        }
      }
      
      if (toDelete.length > 0) {
        console.log("Found duplicate customers to delete:", toDelete);
        toDelete.forEach(id => {
          deleteFirebaseDoc('customers', id).catch(e => console.error("Error deleting", e));
        });
        
        setCustomers(prev => prev.filter(c => !toDelete.includes(c.id)));
      }
    }
  }, [customers.length]);
`;

const replaceTarget = "  const [customers, setCustomers] = useState<Customer[]>(";
if(content.includes(replaceTarget)) {
    // Insert before
    content = content.replace(replaceTarget, effect + "\n" + replaceTarget);
    fs.writeFileSync('src/store.tsx', content);
    console.log("Added cleanup effect");
}

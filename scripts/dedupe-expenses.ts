import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDocs, collection, deleteDoc } from 'firebase/firestore';
import * as fs from 'fs';
import * as path from 'path';

async function runDeduplication() {
  console.log('================================================================');
  console.log('🧵 Hook & Chain Atelier: Ledger Expense Deduplication Migration');
  console.log('================================================================');

  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    console.error('❌ Error: firebase-applet-config.json not found');
    process.exit(1);
  }

  const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  console.log(`[Config] Project: ${firebaseConfig.projectId}, Database: ${databaseId}`);

  const app = initializeApp(firebaseConfig, `dedupe-${Date.now()}`);
  const db = getFirestore(app, databaseId);

  // 1. Audit and deduplicate "expenses" collection
  console.log('\n--- Auditing "expenses" collection ---');
  const expensesSnap = await getDocs(collection(db, 'expenses'));
  console.log(`Found ${expensesSnap.size} total documents in 'expenses'.`);

  const expenseGroups = new Map<string, Array<{ id: string; data: any }>>();

  expensesSnap.forEach((docSnap) => {
    const data = docSnap.data();
    const date = (data.date || '').trim();
    const amount = Number(data.amount || 0).toFixed(2);
    const vendor = (data.vendor || '').trim().toLowerCase();
    const description = (data.description || '').trim().toLowerCase();
    
    // Create receipt fingerprint
    const key = `${date}|${amount}|${vendor}|${description}`;

    if (!expenseGroups.has(key)) {
      expenseGroups.set(key, []);
    }
    expenseGroups.get(key)!.push({ id: docSnap.id, data });
  });

  console.log(`Unique expense fingerprints: ${expenseGroups.size}`);

  let totalExpenseDuplicatesRemoved = 0;
  for (const [key, records] of expenseGroups.entries()) {
    if (records.length > 1) {
      console.log(`Duplicate found (${records.length}x): ${key}`);
      // Sort to keep the earliest or cleanest record
      records.sort((a, b) => {
        const tA = a.data.createdAt || a.id;
        const tB = b.data.createdAt || b.id;
        return tA < tB ? -1 : 1;
      });

      const [canonical, ...dupes] = records;
      console.log(`  -> Keeping canonical: ${canonical.id}`);

      for (const dupe of dupes) {
        console.log(`  -> Deleting duplicate: ${dupe.id}`);
        await deleteDoc(doc(db, 'expenses', dupe.id));
        totalExpenseDuplicatesRemoved++;
      }
    }
  }

  console.log(`✅ Removed ${totalExpenseDuplicatesRemoved} duplicate documents from 'expenses'.`);

  // 2. Audit and deduplicate "bookkeeping" collection
  console.log('\n--- Auditing "bookkeeping" collection ---');
  const bookkeepingSnap = await getDocs(collection(db, 'bookkeeping'));
  console.log(`Found ${bookkeepingSnap.size} total documents in 'bookkeeping'.`);

  const bookGroups = new Map<string, Array<{ id: string; data: any }>>();

  bookkeepingSnap.forEach((docSnap) => {
    const data = docSnap.data();
    const date = (data.date || '').trim();
    const amount = Number(data.amount || data.retailValue || data.totalBill || 0).toFixed(2);
    const vendor = (data.vendor || data.customerName || '').trim().toLowerCase();
    const description = (data.description || data.itemName || '').trim().toLowerCase();
    
    const key = `${date}|${amount}|${vendor}|${description}`;

    if (!bookGroups.has(key)) {
      bookGroups.set(key, []);
    }
    bookGroups.get(key)!.push({ id: docSnap.id, data });
  });

  let totalBookDuplicatesRemoved = 0;
  for (const [key, records] of bookGroups.entries()) {
    if (records.length > 1) {
      console.log(`Duplicate found in bookkeeping (${records.length}x): ${key}`);
      records.sort((a, b) => {
        const tA = a.data.createdAt || a.id;
        const tB = b.data.createdAt || b.id;
        return tA < tB ? -1 : 1;
      });

      const [canonical, ...dupes] = records;
      console.log(`  -> Keeping canonical: ${canonical.id}`);

      for (const dupe of dupes) {
        console.log(`  -> Deleting duplicate: ${dupe.id}`);
        await deleteDoc(doc(db, 'bookkeeping', dupe.id));
        totalBookDuplicatesRemoved++;
      }
    }
  }

  console.log(`✅ Removed ${totalBookDuplicatesRemoved} duplicate documents from 'bookkeeping'.`);

  // Summary
  console.log('\n================================================================');
  console.log(`Migration Complete:`);
  console.log(`- Total 'expenses' duplicates purged: ${totalExpenseDuplicatesRemoved}`);
  console.log(`- Total 'bookkeeping' duplicates purged: ${totalBookDuplicatesRemoved}`);
  console.log('================================================================\n');

  process.exit(0);
}

runDeduplication().catch((err) => {
  console.error('Fatal deduplication error:', err);
  process.exit(1);
});

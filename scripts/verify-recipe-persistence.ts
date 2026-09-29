import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc, collection, getDocs } from 'firebase/firestore';
import * as fs from 'fs';
import * as path from 'path';

interface RecipeDoc {
  id: string;
  name: string;
  isMasterRecipe?: boolean;
  retailPrice?: number;
  [key: string]: any;
}

async function runRecipePersistenceTest() {
  console.log('================================================================');
  console.log('🪡 Hook & Chain Atelier: Master Recipe Firestore Persistence Test');
  console.log('================================================================');

  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    console.error('❌ Error: firebase-applet-config.json not found at:', configPath);
    process.exit(1);
  }

  const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  console.log(`[Config] Firebase Project: ${firebaseConfig.projectId}`);
  console.log(`[Config] Firestore Database: ${databaseId}`);

  let app;
  let db: any;
  try {
    app = initializeApp(firebaseConfig, `test-runner-${Date.now()}`);
    db = getFirestore(app, databaseId);
    console.log('✅ Connected to Firestore instance successfully.');
  } catch (initErr: any) {
    console.error('❌ Failed to initialize Firestore connection:');
    console.error(initErr?.message || initErr);
    process.exit(1);
  }

  // 1. Identify or select a Master Recipe
  const targetId = 'rec-sam-clutch-master';
  const targetDocRef = doc(db, 'recipes', targetId);

  console.log(`\n--- Step 1: Initializing Target Master Recipe (${targetId}) ---`);
  let originalName = 'The Sam Clutch';
  let initialSnap: any;

  try {
    initialSnap = await getDoc(targetDocRef);
    if (initialSnap.exists()) {
      const data = initialSnap.data() as RecipeDoc;
      originalName = data.name || originalName;
      console.log(`Found existing Firestore record: "${originalName}" (ID: ${targetId})`);
    } else {
      console.log(`Document not yet in Firestore. Seeding initial baseline record for ${targetId}...`);
      const initialPayload: RecipeDoc = {
        id: targetId,
        name: originalName,
        isMasterRecipe: true,
        retailPrice: 95,
        modelType: 'Envelope Clutch',
        createdAt: new Date().toISOString()
      };
      await setDoc(targetDocRef, initialPayload, { merge: true });
      console.log(`✅ Seeded baseline Master Recipe document "${originalName}".`);
    }
  } catch (readErr: any) {
    console.error(`❌ Console Error while fetching initial recipe state from Firestore:`);
    console.error(readErr);
    process.exit(1);
  }

  // 2. Programmatically attempt update with an audit test name
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const testName = `The Sam Clutch (Atelier Audit ${timestamp})`;

  console.log(`\n--- Step 2: Programmatically Updating Recipe Name ---`);
  console.log(`Target Document: recipes/${targetId}`);
  console.log(`Previous Name:   "${originalName}"`);
  console.log(`New Test Name:   "${testName}"`);

  const startTime = Date.now();
  try {
    // Write mutation to Firestore
    await setDoc(targetDocRef, {
      name: testName,
      lastAuditUpdate: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }, { merge: true });

    const writeElapsed = Date.now() - startTime;
    console.log(`✅ Database Write Confirmation received! (Latency: ${writeElapsed}ms)`);
  } catch (writeErr: any) {
    console.error(`❌ Console Error: Firestore update write failed:`);
    console.error(`Code:    ${writeErr?.code || 'UNKNOWN'}`);
    console.error(`Message: ${writeErr?.message || writeErr}`);
    if (writeErr?.stack) console.error(writeErr.stack);
    process.exit(1);
  }

  // 3. Re-fetch the data directly from Firestore (bypassing any local caches)
  console.log(`\n--- Step 3: Re-fetching Document to Confirm State Persistence ---`);
  let verificationSnap: any;
  try {
    const fetchStart = Date.now();
    verificationSnap = await getDoc(targetDocRef);
    const fetchElapsed = Date.now() - fetchStart;

    if (!verificationSnap.exists()) {
      console.error(`❌ Error: Document recipes/${targetId} does not exist upon re-fetch.`);
      process.exit(1);
    }

    const fetchedData = verificationSnap.data() as RecipeDoc;
    console.log(`Re-fetched Record from Firestore in ${fetchElapsed}ms:`);
    console.log(`  ID:          ${verificationSnap.id}`);
    console.log(`  Persisted:   "${fetchedData.name}"`);
    console.log(`  Last Audit:  ${fetchedData.lastAuditUpdate}`);

    // Strict assertion
    if (fetchedData.name === testName) {
      console.log(`✅ Assertion PASSED: Document name in Firestore strictly matches the updated string!`);
    } else {
      console.error(`❌ Assertion FAILED: Expected "${testName}", but Firestore returned "${fetchedData.name}".`);
      process.exit(1);
    }
  } catch (reFetchErr: any) {
    console.error(`❌ Console Error while re-fetching document from Firestore:`);
    console.error(reFetchErr);
    process.exit(1);
  }

  // 4. Test API endpoint synchronization if local server is listening
  console.log(`\n--- Step 4: Verifying Server API Endpoint Sync (/api/recipes) ---`);
  try {
    const fetchModule: any = await import('node-fetch').catch(() => null);
    const nodeFetch = fetchModule ? fetchModule.default : (globalThis as any).fetch;
    if (nodeFetch) {
      const apiRes = await nodeFetch('http://localhost:3000/api/recipes');
      if (apiRes.ok) {
        const json: any = await apiRes.json();
        const apiRecipe = (json.data || []).find((r: any) => r.id === targetId);
        if (apiRecipe) {
          console.log(`✅ API /api/recipes returned synchronized name: "${apiRecipe.name}"`);
        } else {
          console.log(`ℹ️ Recipe ${targetId} not returned by /api/recipes filter (non-blocking).`);
        }
      }
    }
  } catch (apiErr: any) {
    console.log(`ℹ️ Server API check notice: ${apiErr?.message || apiErr}`);
  }

  // 5. Clean Rollback / Restore Original State
  console.log(`\n--- Step 5: Rolling Back to Original Master Recipe Name ---`);
  try {
    await setDoc(targetDocRef, {
      name: originalName,
      restoredAt: new Date().toISOString()
    }, { merge: true });
    console.log(`✅ Rollback write executed.`);

    // Verify restoration
    const rollbackSnap = await getDoc(targetDocRef);
    const restoredData = rollbackSnap.data() as RecipeDoc;
    if (restoredData.name === originalName) {
      console.log(`✅ Restoration Confirmed: Master Recipe name successfully returned to "${originalName}".`);
    } else {
      console.warn(`⚠️ Warning: Restoration check returned "${restoredData.name}".`);
    }
  } catch (rollbackErr: any) {
    console.error(`❌ Console Error during state rollback:`);
    console.error(rollbackErr);
    process.exit(1);
  }

  console.log('\n================================================================');
  console.log('🎉 ALL RECIPE FIRESTORE PERSISTENCE TESTS PASSED CLEANLY');
  console.log('================================================================\n');

  process.exit(0);
}

runRecipePersistenceTest().catch((fatalErr) => {
  console.error('❌ Unhandled Fatal Exception in test script:');
  console.error(fatalErr);
  process.exit(1);
});

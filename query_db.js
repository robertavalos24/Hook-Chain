import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import fs from 'fs';

const serviceAccountPath = './firebase-applet-config.json';
const config = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

initializeApp({
  projectId: config.projectId,
});

const db = getFirestore(config.firestoreDatabaseId || '(default)');
async function run() {
  const recipes = await db.collection('recipes').get();
  recipes.forEach(doc => console.log('Recipe:', doc.id, JSON.stringify(doc.data(), null, 2)));
  const materials = await db.collection('materials').get();
  console.log("Materials count:", materials.size);
  materials.docs.slice(0, 3).forEach(doc => console.log('Material:', doc.id, JSON.stringify(doc.data(), null, 2)));
}
run().catch(console.error);

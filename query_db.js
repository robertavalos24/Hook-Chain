import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore/lite';
import fs from 'fs';

const firebaseConfig = JSON.parse(fs.readFileSync('firebase-applet-config.json', 'utf8'));
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function check() {
  const snapshot = await getDocs(collection(db, 'materials'));
  const docs = snapshot.docs.map(d => ({id: d.id, ...d.data()}));
  
  const ready = docs.filter(d => 
    d.category === 'Ready-Made Items' || 
    d.category === 'Ready-Made Bags' ||
    d.unit === 'bags' ||
    (d.retailType && ['bag', 'strap', 'handle'].includes(d.retailType)) ||
    (d.name && d.name.toLowerCase().includes('ready-made'))
  );
  
  console.log(JSON.stringify(ready, null, 2));
}
check().catch(console.error);

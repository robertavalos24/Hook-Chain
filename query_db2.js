import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import fs from 'fs';

const app = initializeApp({ projectId: 'ai-studio-hookandchain-6365ff2c-ba3b-4dcb-9bea-7a2afcd350e4' });
const db = getFirestore(app);

async function check() {
  const snapshot = await db.collection('materials').get();
  const docs = snapshot.docs.map(d => ({id: d.id, ...d.data()}));
  
  const ready = docs.filter(d => 
    d.category === 'Ready-Made Items' || 
    d.category === 'Ready-Made Bags' ||
    d.unit === 'bags' ||
    (d.retailType && ['bag', 'strap', 'handle'].includes(d.retailType)) ||
    (d.name && d.name.toLowerCase().includes('ready-made')) ||
    (d.name && d.name.toLowerCase().includes('burg'))
  );
  
  console.log(JSON.stringify(ready, null, 2));
}
check().catch(console.error);

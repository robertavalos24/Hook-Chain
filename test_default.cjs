const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
initializeApp({
  credential: applicationDefault(),
  projectId: "gen-lang-client-0912438138"
});
const firestore = getFirestore(); // default
async function test() {
  await firestore.collection('test').doc('test').set({ hello: 'world' });
  console.log("Success with default!");
}
test().catch(console.error);

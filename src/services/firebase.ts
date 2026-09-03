import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, collection, doc, setDoc, getDocs, getDoc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || "ai-studio-hookandchain-6365ff2c-ba3b-4dcb-9bea-7a2afcd350e4");

// Generic collections for the app
export const collections = {
  materials: collection(db, 'materials'),
  recipes: collection(db, 'recipes'),
  orders: collection(db, 'orders'),
  customers: collection(db, 'customers'),
  vipSubscribers: collection(db, 'vipSubscribers'),
  socialPosts: collection(db, 'socialPosts'),
  appSettings: collection(db, 'appSettings')
};

export { collection, doc, setDoc, getDocs, getDoc, updateDoc, deleteDoc, writeBatch };

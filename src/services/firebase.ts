import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, setDoc, getDocs, getDoc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyCh738YLFvp8EW2Nd1JGwOZIXoPuVHW-7I",
  authDomain: "gen-lang-client-0912438138.firebaseapp.com",
  projectId: "gen-lang-client-0912438138",
  storageBucket: "gen-lang-client-0912438138.firebasestorage.app",
  messagingSenderId: "1015432370815",
  appId: "1:1015432370815:web:f1e561169aabc3f26dbd4a"
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, "ai-studio-hookandchain-6365ff2c-ba3b-4dcb-9bea-7a2afcd350e4");

// Generic collections for the app
export const collections = {
  materials: collection(db, 'materials'),
  recipes: collection(db, 'recipes'),
  orders: collection(db, 'orders'),
  vipSubscribers: collection(db, 'vipSubscribers'),
  socialPosts: collection(db, 'socialPosts'),
  appSettings: collection(db, 'appSettings')
};

export { collection, doc, setDoc, getDocs, getDoc, updateDoc, deleteDoc, writeBatch };

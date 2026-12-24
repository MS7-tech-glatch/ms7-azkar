import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithCredential, onAuthStateChanged, signOut } from 'firebase/auth';
import { getFirestore, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { firebaseConfig } from './firebase-config.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
let unsub = null, timer = null;

const cloud = {
  user: null,
  async login() {
    try {
      if (Capacitor.isNativePlatform()) {
        const r = await FirebaseAuthentication.signInWithGoogle();
        await signInWithCredential(auth, GoogleAuthProvider.credential(r.credential?.idToken));
      } else {
        await signInWithPopup(auth, new GoogleAuthProvider());
      }
    } catch (e) { console.error(e); alert('تعذر تسجيل الدخول: ' + (e.message || e)); }
  },
  async logout() {
    try { if (Capacitor.isNativePlatform()) await FirebaseAuthentication.signOut(); } catch (e) {}
    await signOut(auth);
  },
  push(D) {
    if (!cloud.user) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      setDoc(doc(db, 'users', cloud.user.uid), { days: D, updated: Date.now() }).catch(console.error);
    }, 600);
  }
};
window.cloud = cloud;

onAuthStateChanged(auth, (u) => {
  cloud.user = u;
  if (unsub) { unsub(); unsub = null; }
  if (u) {
    unsub = onSnapshot(doc(db, 'users', u.uid), (snap) => {
      const remote = snap.exists() ? (snap.data().days || {}) : {};
      const needPush = window.mergeRemote ? window.mergeRemote(remote) : false;
      if (needPush || !snap.exists()) {
        try { cloud.push(JSON.parse(localStorage.getItem('adhkar') || '{}')); } catch (e) {}
      }
    });
  }
  if (window.onAuth) window.onAuth();
});

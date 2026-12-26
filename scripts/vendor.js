// Rebuild: npm i --no-save firebase@13.5.1 esbuild && npx esbuild scripts/vendor.js --bundle --minify --format=esm --target=es2021 --legal-comments=eof --outfile=site/vendor/firebase.js
export { initializeApp } from 'firebase/app';
export { getAuth, onAuthStateChanged, signInWithPopup, signInWithCredential, signOut, deleteUser, GoogleAuthProvider, connectAuthEmulator } from 'firebase/auth';
export { getFirestore, doc, setDoc, deleteDoc, runTransaction, connectFirestoreEmulator } from 'firebase/firestore/lite';

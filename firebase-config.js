/**
 * =======================================================================
 *  Patel-Home — Crafted by Jay Patel
 *  FIREBASE CONFIGURATION FILE (SIRF IS EK FILE ME APNA CONFIG PASTE KAREIN)
 * =======================================================================
 *
 *  Step 1: Firebase Console (https://console.firebase.google.com) kholein
 *  Step 2: Apna Project select karein -> Project Settings (Gear Icon)
 *  Step 3: "Your apps" -> Web App (</>) register karein
 *  Step 4: Niche wale placeholders ki jagah apna real firebaseConfig paste karein!
 *
 *  Note: Jab tak aap apna real config paste nahi karte, app automatically
 *  "Demo Mode" me chalti hai taaki aap design & features turant dekh sakein.
 *  Real config paste karte hi app 100% LIVE Firebase Cloud par sync ho jayegi!
 */

export const firebaseConfig = {
  apiKey: "AIzaSyAl5MBbEJ3tbyCizNEFtEMmgTgI30XXfFo",
  authDomain: "home-9be5b.firebaseapp.com",
  projectId: "home-9be5b",
  storageBucket: "home-9be5b.firebasestorage.app",
  messagingSenderId: "376939986572",
  appId: "1:376939986572:web:2b2c88939c161dc759c5a9"
};

export function isFirebaseConfigured() {
  return (
    typeof firebaseConfig.apiKey === 'string' &&
    firebaseConfig.apiKey.length > 10 &&
    !firebaseConfig.apiKey.includes('AIzaSyAl5MBbEJ3tbyCizNEFtEMmgTgI30XXfFo') &&
    !firebaseConfig.projectId.includes('home-9be5b')
  );
}

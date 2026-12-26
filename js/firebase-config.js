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
  apiKey: "PASTE_YOUR_API_KEY_HERE",
  authDomain: "PASTE_YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "PASTE_YOUR_PROJECT_ID",
  storageBucket: "PASTE_YOUR_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "PASTE_YOUR_MESSAGING_SENDER_ID",
  appId: "PASTE_YOUR_APP_ID",
};

export function isFirebaseConfigured() {
  return (
    typeof firebaseConfig.apiKey === 'string' &&
    firebaseConfig.apiKey.length > 10 &&
    !firebaseConfig.apiKey.includes('PASTE_YOUR') &&
    !firebaseConfig.projectId.includes('PASTE_YOUR')
  );
}

# Patel-Home by Jay Patel

Smart cloud **hisab-kitab**, **udhaar loan repayment tracker** (with partial installments & due highlights), **GST invoice bill maker**, **tasks & dues**, and **money health survey** — crafted in a clean **Light Purple & White** aesthetic with full **mobile + desktop** support.

## Live Website
- **GitHub Pages:** `https://jay11usa08.github.io/patel-home/`

## Security Highlights
- Strict **Content Security Policy (CSP)** with zero inline JavaScript (`script-src 'self' https://www.gstatic.com https://apis.google.com`)
- **Hardened Firestore Security Rules** (`firestore.rules`): strict per-user UID isolation, username regex validation, allowed-fields whitelist, and default deny
- **XSS protection** via HTML escaping on all dynamic renders
- **CSV Formula Injection protection** on ledger exports
- **Prototype-pollution safe** data sanitization & friendly Firebase error handling
- **HTTP Security Headers** (`firebase.json`) for Firebase Hosting deploys (`HSTS`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`)
- **Mobile PWA Ready** (`manifest.webmanifest`, `viewport-fit=cover`, safe-area insets, iOS zoom prevention)

## Connect Your Own Firebase Cloud (Optional — 2 Minutes)
1. Open [Firebase Console](https://console.firebase.google.com) → Enable **Authentication** (Email/Password & Google) and **Firestore Database** (`asia-south1`).
2. Copy the code from `firestore.rules` into **Firestore → Rules** and click **Publish**.
3. Open **Project settings → General → Your apps → Web (`</>`)**, copy your `firebaseConfig` (6 lines), and paste them into `js/firebase-config.js`.
4. Add `jay11usa08.github.io` in **Authentication → Settings → Authorized domains**.
5. Commit the updated `js/firebase-config.js` — GitHub Pages updates automatically in ~1 minute!

See `JAY_PATEL_FIREBASE_GUIDE.md` for full Hinglish step-by-step instructions.

---
Crafted with pride by **Jay Patel**.

/**
 * Patel-Home — Unified Cloud Store (Firebase Auth + Cloud Firestore Real-Time Sync)
 * Crafted by Jay Patel
 *
 * - Jab `firebase-config.js` me real keys hoti hain:
 *   -> Google Sign-In, Email/Password, User ID + Password login LIVE Firebase Auth se chalta hai.
 *   -> Har user ka data `users/{uid}/...` me real-time Firestore `onSnapshot` se sync hota hai.
 *   -> Kisi bhi phone/laptop se login karne par EXACT last-saved data turant dikhta hai!
 *   -> Offline Persistence enabled (internet jaye to bhi entry safe, aate hi auto-sync).
 *
 * - Jab keys placeholder hoti hain:
 *   -> Clean local demo sandbox fallback taaki website bina error preview ho sake.
 */

import { firebaseConfig, isFirebaseConfigured } from './firebase-config.js';

const DEMO_STORAGE_KEY = 'patel_home_jp_demo_v2';
const FIREBASE_VER = '11.1.0';

function makeId(prefix = 'id') {
  const rand = (typeof crypto !== 'undefined' && crypto.getRandomValues)
    ? Array.from(crypto.getRandomValues(new Uint8Array(6))).map((b) => b.toString(16).padStart(2, '0')).join('')
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;

function sanitizeValue(val, depth = 0) {
  if (depth > 5) return null;
  if (val === null || val === undefined) return val;
  if (typeof val === 'string') return val.slice(0, 2000);
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'boolean') return val;
  if (Array.isArray(val)) return val.slice(0, 200).map((item) => sanitizeValue(item, depth + 1));
  if (typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      out[k] = sanitizeValue(v, depth + 1);
    }
    return out;
  }
  return null;
}

function friendlyError(err) {
  const code = err?.code || '';
  const map = {
    'auth/invalid-credential': 'Email/User ID ya password galat hai.',
    'auth/wrong-password': 'Password galat hai.',
    'auth/user-not-found': 'Ye account nahi mila. Pehle Create Account karein.',
    'auth/email-already-in-use': 'Ye email pehle se registered hai. Log In try karein.',
    'auth/weak-password': 'Password kam se kam 6 characters ka hona chahiye.',
    'auth/invalid-email': 'Sahi Gmail / Email address dalein.',
    'auth/unauthorized-domain': 'Is domain ko Firebase Console → Authentication → Settings → Authorized domains me add karein.',
    'auth/popup-blocked': 'Browser ne Google popup block kar diya. Popup allow karein.',
    'auth/popup-closed-by-user': 'Login popup band ho gaya. Dobara try karein.',
    'auth/too-many-requests': 'Bahut zyada tries ho gayi. Thodi der baad try karein.',
    'auth/network-request-failed': 'Internet connection check karein.',
    'permission-denied': 'Permission denied! Apna Firebase Rules (firestore.rules) check karein.',
  };
  return map[code] || err?.message || 'Kuch problem aayi. Dobara try karein.';
}

function dateOffset(days = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function monthOffset(monthsBack = 0, day = 14) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - monthsBack);
  const maxD = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, maxD));
  return d.toISOString().slice(0, 10);
}

export function buildSampleSeed() {
  return {
    transactions: [
      { id: 'tx_1', type: 'income', title: 'Monthly Business Revenue', amount: 105000, category: 'Business', paymentMode: 'Bank Transfer', partyName: 'Primary Clients', txDate: dateOffset(-2), notes: 'Monthly settlement' },
      { id: 'tx_2', type: 'expense', title: 'Home & Office Rent', amount: 18000, category: 'Rent', paymentMode: 'Bank Transfer', partyName: 'Landlord', txDate: dateOffset(-3), notes: 'Monthly rent' },
      { id: 'tx_3', type: 'expense', title: 'Ramesh Patel Repayment', amount: 15000, category: 'Udhaar Repayment', paymentMode: 'Cash', partyName: 'Ramesh Patel', txDate: dateOffset(-12), notes: '2nd installment cash' },
      { id: 'tx_4', type: 'expense', title: 'Electricity & Wi-Fi Bill', amount: 4850, category: 'Bills & Utilities', paymentMode: 'UPI', partyName: 'Utility Provider', txDate: dateOffset(-6), notes: 'Paid online' },
      { id: 'tx_5', type: 'expense', title: 'Groceries & Ration', amount: 6400, category: 'Food & Groceries', paymentMode: 'UPI', partyName: 'Local Mart', txDate: dateOffset(-8), notes: 'Monthly kitchen stock' },
      { id: 'tx_6', type: 'income', title: 'Invoice INV-2026-001 Paid', amount: 28320, category: 'Business', paymentMode: 'UPI', partyName: 'Kiran Logistics Pvt Ltd', txDate: dateOffset(-5), notes: 'Full invoice received' },
      { id: 'tx_7', type: 'expense', title: 'Fuel & Local Travel', amount: 3200, category: 'Travel', paymentMode: 'Card', partyName: 'Petrol Pump', txDate: dateOffset(-9), notes: '' },
      { id: 'tx_8', type: 'income', title: 'Amit Verma Repayment', amount: 10000, category: 'Loan Received', paymentMode: 'UPI', partyName: 'Amit Verma', txDate: dateOffset(-14), notes: 'Part received back' },
      // Previous months for rich 6-month charts
      { id: 'tx_9', type: 'income', title: 'Business Revenue', amount: 94000, category: 'Business', paymentMode: 'Bank Transfer', partyName: 'Wholesale', txDate: monthOffset(1, 16), notes: '' },
      { id: 'tx_10', type: 'expense', title: 'Rent & Utilities', amount: 20500, category: 'Rent', paymentMode: 'Bank Transfer', partyName: '', txDate: monthOffset(1, 5), notes: '' },
      { id: 'tx_11', type: 'expense', title: 'Ramesh Patel Repayment', amount: 20000, category: 'Udhaar Repayment', paymentMode: 'UPI', partyName: 'Ramesh Patel', txDate: monthOffset(1, 14), notes: '1st installment' },
      { id: 'tx_12', type: 'expense', title: 'Priya Sharma Repayment', amount: 10000, category: 'Udhaar Repayment', paymentMode: 'Bank Transfer', partyName: 'Priya Sharma', txDate: monthOffset(1, 18), notes: 'Part NEFT' },
      { id: 'tx_13', type: 'income', title: 'Business Revenue', amount: 81000, category: 'Business', paymentMode: 'Bank Transfer', partyName: '', txDate: monthOffset(2, 17), notes: '' },
      { id: 'tx_14', type: 'expense', title: 'Stock Purchase', amount: 28000, category: 'Business', paymentMode: 'Bank Transfer', partyName: 'Distributor', txDate: monthOffset(2, 11), notes: '' },
      { id: 'tx_15', type: 'expense', title: 'Shop Rent & Food', amount: 22400, category: 'Food & Groceries', paymentMode: 'UPI', partyName: '', txDate: monthOffset(2, 7), notes: '' },
      { id: 'tx_16', type: 'income', title: 'Business Revenue', amount: 91000, category: 'Business', paymentMode: 'Bank Transfer', partyName: '', txDate: monthOffset(3, 15), notes: '' },
      { id: 'tx_17', type: 'expense', title: 'Rent & Bills', amount: 29500, category: 'Bills & Utilities', paymentMode: 'UPI', partyName: '', txDate: monthOffset(3, 10), notes: '' },
      { id: 'tx_18', type: 'income', title: 'Business Revenue', amount: 72000, category: 'Business', paymentMode: 'Bank Transfer', partyName: '', txDate: monthOffset(4, 15), notes: '' },
      { id: 'tx_19', type: 'expense', title: 'Inventory & Rent', amount: 38200, category: 'Business', paymentMode: 'UPI', partyName: '', txDate: monthOffset(4, 9), notes: '' },
      { id: 'tx_20', type: 'income', title: 'Business Revenue', amount: 79000, category: 'Business', paymentMode: 'Bank Transfer', partyName: '', txDate: monthOffset(5, 16), notes: '' },
      { id: 'tx_21', type: 'expense', title: 'Rent & Household', amount: 33100, category: 'Food & Groceries', paymentMode: 'Cash', partyName: '', txDate: monthOffset(5, 12), notes: '' },
    ],
    loans: [
      {
        id: 'ln_1', direction: 'borrowed', personName: 'Ramesh Patel', phone: '+91 98260 11223',
        principalAmount: 100000, interestRate: 0, startDate: dateOffset(-48), dueDate: dateOffset(10),
        notes: 'Shop renovation ke liye liya tha — thoda thoda karke wapas dena hai',
        payments: [
          { id: 'p_1', amount: 20000, paymentDate: dateOffset(-30), paymentMode: 'UPI', notes: '1st installment (PhonePe)' },
          { id: 'p_2', amount: 15000, paymentDate: dateOffset(-12), paymentMode: 'Cash', notes: '2nd installment cash diya' },
        ],
      },
      {
        id: 'ln_2', direction: 'borrowed', personName: 'Priya Sharma', phone: '+91 99810 44556',
        principalAmount: 40000, interestRate: 12, startDate: dateOffset(-60), dueDate: dateOffset(-2),
        notes: 'Emergency help — priority repayment',
        payments: [
          { id: 'p_3', amount: 10000, paymentDate: dateOffset(-25), paymentMode: 'Bank Transfer', notes: 'Part payment NEFT' },
        ],
      },
      {
        id: 'ln_3', direction: 'lent', personName: 'Amit Verma', phone: '+91 97550 77889',
        principalAmount: 25000, interestRate: 0, startDate: dateOffset(-35), dueDate: dateOffset(7),
        notes: 'Dost ko diya tha travel ke liye',
        payments: [
          { id: 'p_4', amount: 10000, paymentDate: dateOffset(-14), paymentMode: 'UPI', notes: 'Part received via GPay' },
        ],
      },
      {
        id: 'ln_4', direction: 'borrowed', personName: 'Suresh Kumar', phone: '+91 94250 33445',
        principalAmount: 12000, interestRate: 0, startDate: dateOffset(-75), dueDate: dateOffset(-20),
        notes: 'Old advance — fully settled',
        payments: [
          { id: 'p_5', amount: 12000, paymentDate: dateOffset(-22), paymentMode: 'UPI', notes: 'Full settlement done' },
        ],
      },
    ],
    tasks: [
      { id: 'tk_1', title: 'Pay Priya Sharma remaining ₹30,000', description: 'Send via NEFT/UPI to avoid overdue interest', dueDate: dateOffset(-2), priority: 'high', category: 'Payment', linkedAmount: 30000, completed: false },
      { id: 'tk_2', title: 'Plan next ₹15,000 installment for Ramesh Patel', description: 'Keep aside from this week sales', dueDate: dateOffset(10), priority: 'high', category: 'Payment', linkedAmount: 15000, completed: false },
      { id: 'tk_3', title: 'Follow up with Amit Verma for ₹15,000', description: 'Send polite WhatsApp reminder', dueDate: dateOffset(3), priority: 'medium', category: 'Follow-up', linkedAmount: 15000, completed: false },
      { id: 'tk_4', title: 'File monthly GST return (GSTR-3B)', description: 'Export ledger CSV and share with CA', dueDate: dateOffset(5), priority: 'medium', category: 'Business', linkedAmount: 0, completed: false },
      { id: 'tk_5', title: 'Collect electricity receipt', description: 'Paid online via UPI', dueDate: dateOffset(-6), priority: 'low', category: 'Personal', linkedAmount: 4850, completed: true },
    ],
    bills: [
      {
        id: 'bl_1', invoiceNumber: 'INV-2026-001', customerName: 'Kiran Logistics Pvt Ltd', customerPhone: '+91 98260 55443',
        customerAddress: 'Plot 12, Vijay Nagar, Indore', customerGstin: '23AABCK1234L1Z9',
        billDate: dateOffset(-15), dueDate: dateOffset(-5),
        items: [{ description: 'Monthly Digital Retainer', qty: 1, rate: 20000 }, { description: 'Catalog & Banner Design', qty: 2, rate: 2000 }],
        discountValue: 0, taxPercent: 18, subtotal: 24000, discountAmount: 0, taxAmount: 4320, totalAmount: 28320, paidAmount: 28320,
        status: 'paid', notes: 'Paid via UPI. Thank you for your business!',
      },
      {
        id: 'bl_2', invoiceNumber: 'INV-2026-002', customerName: 'Narmada Retail Mart', customerPhone: '+91 97520 88991',
        customerAddress: 'Ring Road, Bhopal, MP', customerGstin: '',
        billDate: dateOffset(-6), dueDate: dateOffset(4),
        items: [{ description: 'Wholesale Product Supply (Batch #14)', qty: 5, rate: 3200 }, { description: 'Packaging & Express Delivery', qty: 1, rate: 1500 }],
        discountValue: 500, taxPercent: 12, subtotal: 17500, discountAmount: 500, taxAmount: 2040, totalAmount: 19040, paidAmount: 5000,
        status: 'partial', notes: 'Please clear remaining balance before due date.',
      },
    ],
    surveys: [
      {
        id: 'sv_1',
        answers: { savingsHabit: 3, emergencyFund: 2, debtComfort: 2, billDiscipline: 3, trackingConsistency: 4, incomeStability: 3 },
        score: 70, grade: 'Healthy',
        recommendations: [
          { title: 'Build a 3-Month Emergency Reserve', detail: 'Keep at least 3 months of essential expenses in a separate liquid savings account.', priority: 'high' },
          { title: 'Prioritize Pending Udhaar (₹95,000)', detail: 'Use weekly or monthly partial installments to clear high-priority borrowed amounts smoothly.', priority: 'high' },
          { title: 'Keep Your Weekly Tracking Streak', detail: 'Regular ledger updates prevent hidden leaks and boost savings.', priority: 'low' },
        ],
        createdAt: new Date().toISOString(),
      },
    ],
  };
}

function buildDefaultDemoProfile() {
  return {
    uid: 'demo_jay_patel',
    userId: 'jaypatel',
    email: 'jaypatel@gmail.com',
    fullName: 'Jay Patel',
    businessName: 'Patel-Home',
    phone: '+91 98260 00000',
    address: 'Indore, Madhya Pradesh',
    gstin: '',
    upiId: 'jaypatel@upi',
    monthlyBudget: 45000,
    authProvider: 'demo',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export class CloudStore {
  constructor() {
    this.mode = isFirebaseConfigured() ? 'firebase' : 'demo';
    this.fb = null;
    this.auth = null;
    this.db = null;
    this.user = null;
    this.unsubs = [];
    this.onAuthCb = () => {};
    this.onDataCb = () => {};
    this.demoData = null;
    this.liveCache = {
      profile: null,
      transactions: [],
      loans: [],
      tasks: [],
      bills: [],
      surveys: [],
    };
  }

  async init(onAuthCb, onDataCb) {
    this.onAuthCb = onAuthCb || (() => {});
    this.onDataCb = onDataCb || (() => {});

    if (this.mode === 'demo') {
      this._initDemo();
      return;
    }

    try {
      await this._initFirebase();
    } catch (err) {
      console.error('Firebase init failed, switching to demo preview mode:', err);
      this.mode = 'demo';
      this._initDemo();
    }
  }

  _initDemo() {
    try {
      const raw = localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && parsed.profile) {
          this.demoData = sanitizeValue(parsed);
        }
      }
    } catch {
      this.demoData = null;
    }

    if (!this.demoData) {
      this.demoData = {
        loggedIn: false,
        profile: buildDefaultDemoProfile(),
        ...buildSampleSeed(),
      };
      this._saveDemo();
    }

    if (this.demoData.loggedIn) {
      this.user = this.demoData.profile;
      this.onAuthCb(this.user);
      this._emitDemo();
    } else {
      this.user = null;
      this.onAuthCb(null);
    }
  }

  _saveDemo() {
    try { localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(this.demoData)); } catch {}
  }

  _emitDemo() {
    this.onDataCb({
      profile: this.demoData.profile,
      transactions: [...(this.demoData.transactions || [])].sort((a, b) => (b.txDate || '').localeCompare(a.txDate || '')),
      loans: [...(this.demoData.loans || [])],
      tasks: [...(this.demoData.tasks || [])],
      bills: [...(this.demoData.bills || [])],
      surveys: [...(this.demoData.surveys || [])],
      syncedAt: new Date().toISOString(),
    });
  }

  _clearSubs() {
    this.unsubs.forEach((u) => { try { u(); } catch {} });
    this.unsubs = [];
  }

  async _initFirebase() {
    const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VER}`;
    const [appMod, authMod, fsMod] = await Promise.all([
      import(`${base}/firebase-app.js`),
      import(`${base}/firebase-auth.js`),
      import(`${base}/firebase-firestore.js`),
    ]);

    const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(firebaseConfig);
    const auth = authMod.getAuth(app);

    let db;
    try {
      db = fsMod.initializeFirestore(app, {
        localCache: fsMod.persistentLocalCache({
          tabManager: fsMod.persistentMultipleTabManager(),
        }),
      });
    } catch {
      db = fsMod.getFirestore(app);
    }

    this.fb = { appMod, authMod, fsMod };
    this.auth = auth;
    this.db = db;

    authMod.onAuthStateChanged(auth, async (fbUser) => {
      this._clearSubs();
      if (!fbUser) {
        this.user = null;
        this.onAuthCb(null);
        return;
      }

      const profile = await this._ensureUserProfile(fbUser);
      this.user = profile;
      this.liveCache.profile = profile;
      this.onAuthCb(profile);
      this._subscribeUserData(fbUser.uid);
    });
  }

  async _ensureUserProfile(fbUser) {
    const { fsMod } = this.fb;
    const ref = fsMod.doc(this.db, 'users', fbUser.uid);
    const snap = await fsMod.getDoc(ref);
    if (snap.exists()) {
      return { uid: fbUser.uid, ...snap.data() };
    }

    const email = (fbUser.email || '').toLowerCase();
    const baseUid = (email.split('@')[0] || 'user').toLowerCase().replace(/[^a-z0-9._-]/g, '') || 'user';
    const uniqueUid = `${baseUid}${Math.floor(100 + Math.random() * 900)}`;

    const profile = {
      uid: fbUser.uid,
      userId: uniqueUid,
      email,
      fullName: fbUser.displayName || baseUid,
      businessName: 'Patel-Home',
      phone: fbUser.phoneNumber || '',
      address: '',
      gstin: '',
      upiId: '',
      monthlyBudget: 0,
      authProvider: fbUser.providerData?.[0]?.providerId || 'google.com',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await fsMod.setDoc(ref, profile, { merge: true });
    if (email) {
      await fsMod.setDoc(fsMod.doc(this.db, 'usernames', uniqueUid), { email, uid: fbUser.uid }).catch(() => {});
    }
    return profile;
  }

  _emitLive() {
    this.onDataCb({
      profile: this.liveCache.profile || this.user,
      transactions: [...(this.liveCache.transactions || [])].sort((a, b) => (b.txDate || '').localeCompare(a.txDate || '')),
      loans: [...(this.liveCache.loans || [])],
      tasks: [...(this.liveCache.tasks || [])],
      bills: [...(this.liveCache.bills || [])],
      surveys: [...(this.liveCache.surveys || [])].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
      syncedAt: new Date().toISOString(),
    });
  }

  _subscribeUserData(uid) {
    const { fsMod } = this.fb;

    const uUnsub = fsMod.onSnapshot(fsMod.doc(this.db, 'users', uid), (snap) => {
      if (snap.exists()) {
        const p = { uid, ...snap.data() };
        this.user = p;
        this.liveCache.profile = p;
        this._emitLive();
      }
    });
    this.unsubs.push(uUnsub);

    for (const colName of ['transactions', 'loans', 'tasks', 'bills', 'surveys']) {
      const colRef = fsMod.collection(this.db, 'users', uid, colName);
      const unsub = fsMod.onSnapshot(colRef, (snap) => {
        this.liveCache[colName] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        this._emitLive();
      }, (err) => {
        console.warn(`Firestore listener warning (${colName}):`, err);
      });
      this.unsubs.push(unsub);
    }
  }

  async loginWithIdentifier(identifier, password) {
    const clean = String(identifier || '').trim().toLowerCase();
    if (!clean) throw new Error('Apna Gmail ID ya User ID dalein.');
    if (!password) throw new Error('Password dalein.');

    if (this.mode === 'demo') {
      this.demoData.loggedIn = true;
      this._saveDemo();
      this.user = this.demoData.profile;
      this.onAuthCb(this.user);
      this._emitDemo();
      return this.user;
    }

    const { authMod, fsMod } = this.fb;
    let email = clean;
    if (!clean.includes('@')) {
      const uSnap = await fsMod.getDoc(fsMod.doc(this.db, 'usernames', clean));
      if (!uSnap.exists() || !uSnap.data().email) {
        throw new Error('Ye User ID nahi mila. Kripya apna Gmail ID try karein ya naya account banayein.');
      }
      email = uSnap.data().email;
    }
    try {
      const cred = await authMod.signInWithEmailAndPassword(this.auth, email, password);
      return cred.user;
    } catch (err) {
      throw new Error(friendlyError(err));
    }
  }

  async loginWithGoogle() {
    if (this.mode === 'demo') {
      this.demoData.loggedIn = true;
      this._saveDemo();
      this.user = this.demoData.profile;
      this.onAuthCb(this.user);
      this._emitDemo();
      return { demo: true, user: this.user };
    }

    const { authMod } = this.fb;
    const provider = new authMod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const cred = await authMod.signInWithPopup(this.auth, provider);
      return { demo: false, user: cred.user };
    } catch (err) {
      throw new Error(friendlyError(err));
    }
  }

  async register({ fullName, email, userId, password }) {
    const cleanName = String(fullName || '').trim().slice(0, 80);
    const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 120);
    const cleanUid = String(userId || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 32);
    if (cleanName.length < 2) throw new Error('Apna poora naam dalein.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Valid Gmail / Email ID dalein.');
    if (!USERNAME_RE.test(cleanUid)) throw new Error('User ID 3–32 characters (a-z, 0-9, ., _, -) ka hona chahiye.');
    if (String(password || '').length < 6) throw new Error('Password kam se kam 6 characters ka hona chahiye.');

    if (this.mode === 'demo') {
      this.demoData.profile = { ...this.demoData.profile, fullName: cleanName, email: cleanEmail, userId: cleanUid };
      this.demoData.loggedIn = true;
      this._saveDemo();
      this.user = this.demoData.profile;
      this.onAuthCb(this.user);
      this._emitDemo();
      return this.user;
    }

    try {
      const { authMod, fsMod } = this.fb;
      const existing = await fsMod.getDoc(fsMod.doc(this.db, 'usernames', cleanUid));
      if (existing.exists()) throw new Error('Ye User ID pehle se liya ja chuka hai. Koi doosra try karein.');

      const cred = await authMod.createUserWithEmailAndPassword(this.auth, cleanEmail, password);
      await authMod.updateProfile(cred.user, { displayName: cleanName });

      const profile = {
        uid: cred.user.uid,
        userId: cleanUid,
        email: cleanEmail,
        fullName: cleanName,
        businessName: 'Patel-Home',
        phone: '',
        address: '',
        gstin: '',
        upiId: '',
        monthlyBudget: 0,
        authProvider: 'password',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await fsMod.setDoc(fsMod.doc(this.db, 'users', cred.user.uid), profile);
      await fsMod.setDoc(fsMod.doc(this.db, 'usernames', cleanUid), { email: cleanEmail, uid: cred.user.uid });
      return cred.user;
    } catch (err) {
      throw new Error(friendlyError(err));
    }
  }

  async resetPassword(identifier) {
    const clean = String(identifier || '').trim().toLowerCase();
    if (!clean) throw new Error('Apna Gmail ya User ID dalein.');

    if (this.mode === 'demo') {
      return 'Demo Mode: Real Firebase connect karne par password reset link email par jayega.';
    }

    try {
      const { authMod, fsMod } = this.fb;
      let email = clean;
      if (!clean.includes('@')) {
        const uSnap = await fsMod.getDoc(fsMod.doc(this.db, 'usernames', clean));
        if (!uSnap.exists() || !uSnap.data().email) {
          throw new Error('Ye User ID nahi mila. Apna Gmail address dalein.');
        }
        email = uSnap.data().email;
      }
      await authMod.sendPasswordResetEmail(this.auth, email);
      return `Password reset link ${email} par bhej diya gaya hai!`;
    } catch (err) {
      throw new Error(friendlyError(err));
    }
  }

  async logout() {
    this._clearSubs();
    if (this.mode === 'demo') {
      this.demoData.loggedIn = false;
      this._saveDemo();
      this.user = null;
      this.onAuthCb(null);
      return;
    }
    const { authMod } = this.fb;
    await authMod.signOut(this.auth);
  }

  async _saveDoc(colName, data, forcedId = null) {
    const safeData = sanitizeValue(data) || {};
    const id = String(forcedId || safeData.id || makeId(colName.slice(0, 2))).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const payload = { ...safeData, id, updatedAt: new Date().toISOString() };
    if (!payload.createdAt) payload.createdAt = new Date().toISOString();

    if (this.mode === 'demo') {
      const list = this.demoData[colName] || [];
      const idx = list.findIndex((item) => item.id === id);
      if (idx >= 0) list[idx] = payload;
      else list.unshift(payload);
      this.demoData[colName] = list;
      this._saveDemo();
      this._emitDemo();
      return payload;
    }

    try {
      const { fsMod } = this.fb;
      await fsMod.setDoc(fsMod.doc(this.db, 'users', this.user.uid, colName, id), payload, { merge: true });
      return payload;
    } catch (err) {
      throw new Error(friendlyError(err));
    }
  }

  async _deleteDoc(colName, id) {
    if (this.mode === 'demo') {
      this.demoData[colName] = (this.demoData[colName] || []).filter((item) => item.id !== id);
      this._saveDemo();
      this._emitDemo();
      return;
    }
    const { fsMod } = this.fb;
    await fsMod.deleteDoc(fsMod.doc(this.db, 'users', this.user.uid, colName, id));
  }

  saveTransaction(tx) { return this._saveDoc('transactions', tx, tx.id || null); }
  deleteTransaction(id) { return this._deleteDoc('transactions', id); }

  saveLoan(loan) {
    return this._saveDoc('loans', { payments: [], ...loan }, loan.id || null);
  }
  deleteLoan(id) { return this._deleteDoc('loans', id); }

  async addLoanPayment(loan, payment, syncToLedger = true) {
    const payId = makeId('pay');
    let linkedTxId = null;
    if (syncToLedger) {
      const tx = await this.saveTransaction({
        type: loan.direction === 'borrowed' ? 'expense' : 'income',
        title: loan.direction === 'borrowed' ? `Repaid to ${loan.personName}` : `Received from ${loan.personName}`,
        amount: payment.amount,
        category: loan.direction === 'borrowed' ? 'Udhaar Repayment' : 'Loan Received',
        paymentMode: payment.paymentMode || 'UPI',
        partyName: loan.personName,
        txDate: payment.paymentDate,
        notes: payment.notes || `Partial payment against ₹${loan.principalAmount}`,
        linkedLoanId: loan.id,
      });
      linkedTxId = tx.id;
    }
    const payments = [...(loan.payments || []), { id: payId, ...payment, linkedTxId }];
    return this._saveDoc('loans', { ...loan, payments }, loan.id);
  }

  async removeLoanPayment(loan, payId) {
    const target = (loan.payments || []).find((p) => p.id === payId);
    if (target?.linkedTxId) {
      await this.deleteTransaction(target.linkedTxId).catch(() => {});
    }
    const payments = (loan.payments || []).filter((p) => p.id !== payId);
    return this._saveDoc('loans', { ...loan, payments }, loan.id);
  }

  saveTask(task) { return this._saveDoc('tasks', task, task.id || null); }
  deleteTask(id) { return this._deleteDoc('tasks', id); }

  saveBill(bill) { return this._saveDoc('bills', bill, bill.id || null); }
  deleteBill(id) { return this._deleteDoc('bills', id); }

  saveSurvey(survey) { return this._saveDoc('surveys', { ...survey, createdAt: new Date().toISOString() }); }

  async updateProfile(patch) {
    const updated = { ...this.user, ...patch, updatedAt: new Date().toISOString() };
    if (this.mode === 'demo') {
      this.demoData.profile = updated;
      this.user = updated;
      this._saveDemo();
      this._emitDemo();
      return updated;
    }
    const { fsMod } = this.fb;
    await fsMod.setDoc(fsMod.doc(this.db, 'users', this.user.uid), updated, { merge: true });
    this.user = updated;
    return updated;
  }

  async loadSampleDataIntoCloud() {
    const seed = buildSampleSeed();
    if (this.mode === 'demo') {
      Object.assign(this.demoData, seed);
      this._saveDemo();
      this._emitDemo();
      return;
    }
    const tasks = [];
    for (const col of ['transactions', 'loans', 'tasks', 'bills', 'surveys']) {
      for (const item of seed[col]) {
        tasks.push(this._saveDoc(col, item, item.id));
      }
    }
    await Promise.all(tasks);
  }
}

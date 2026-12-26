import { CloudStore } from './cloud-store.js';

/* ==================== STATE & STORE ==================== */
const store = new CloudStore();

const state = {
  user: null,
  ready: false,
  view: 'dashboard',
  authMode: 'login', // login | register | forgot
  authError: '',
  authSuccess: '',
  transactions: [],
  loans: [],
  tasks: [],
  bills: [],
  surveys: [],
  syncedAt: null,
  loanFilter: 'all',
  loanSearch: '',
  loanExpanded: new Set(),
  txFilters: { q: '', type: 'all', category: 'all', month: 'all' },
  taskFilter: 'pending',
  surveyDraft: { savingsHabit: 3, emergencyFund: 2, debtComfort: 2, billDiscipline: 3, trackingConsistency: 4, incomeStability: 3 },
  dark: localStorage.getItem('ph_theme') === 'dark',
};

if (state.dark) document.body.classList.add('theme-dark');

const CATEGORIES = [
  'Business', 'Salary', 'Food & Groceries', 'Rent', 'Bills & Utilities',
  'Travel', 'Shopping', 'Medical', 'Udhaar Repayment', 'Loan Received', 'Udhaar Given', 'Other',
];
const PAYMENT_MODES = ['UPI', 'Cash', 'Bank Transfer', 'Card', 'Cheque'];
const CHART_COLORS = ['#7c3aed', '#a855f7', '#ec4899', '#0d9488', '#6366f1', '#c084fc', '#f43f5e', '#94a3b8'];

/* ==================== HELPERS ==================== */
function esc(v) {
  return String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function fmtINR(n, dec = false) {
  const num = Number(n) || 0;
  return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: dec ? 2 : (Math.abs(num % 1) > 0.009 ? 2 : 0) });
}
function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
  if (isNaN(d.getTime())) return esc(iso);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
function todayISO() { return new Date().toISOString().slice(0, 10); }
function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
function initials(name) {
  const p = String(name || 'JP').trim().split(/\s+/);
  return ((p[0]?.[0] || '') + (p[1]?.[0] || '')).toUpperCase() || 'JP';
}
function relTime(iso) {
  if (!iso) return 'Live';
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 12) return 'Just now';
  if (s < 60) return `${s}s ago`;
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}
function toast(msg, type = 'default') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.getElementById('toastRoot').appendChild(el);
  setTimeout(() => el.remove(), 3300);
}
function csvCell(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
async function safeRun(fn) {
  try {
    return await fn();
  } catch (err) {
    toast(err?.message || 'Action failed. Please try again.', 'error');
  }
}

function icon(name, size = 18) {
  const p = {
    home: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5z"/>',
    rupee: '<path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3a4.5 4.5 0 0 0 0-9"/>',
    ledger: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M9 8h6M9 12h6"/>',
    bill: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    task: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    chart: '<path d="M18 20V10M12 20V4M6 20v-6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    cloud: '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    print: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    sun: '<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    spark: '<path d="M12 2l2.4 7.4L22 12l-7.6 2.6L12 22l-2.4-7.4L2 12l7.6-2.6z"/>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p[name] || ''}</svg>`;
}

function enrichLoan(l) {
  const principal = round2(l.principalAmount);
  const rawPays = [...(l.payments || [])].sort((a, b) => (a.paymentDate || '').localeCompare(b.paymentDate || ''));
  let running = principal;
  const timeline = rawPays.map((p) => {
    running = Math.max(0, round2(running - (Number(p.amount) || 0)));
    return { ...p, amount: round2(p.amount), balanceAfter: running };
  });
  const paidAmount = round2(rawPays.reduce((s, p) => s + (Number(p.amount) || 0), 0));
  const pendingAmount = Math.max(0, round2(principal - paidAmount));
  const progressPct = principal > 0 ? Math.min(100, Math.round((paidAmount / principal) * 100)) : 0;
  const isSettled = pendingAmount <= 0.01;
  const isOverdue = !isSettled && Boolean(l.dueDate && l.dueDate < todayISO());
  return { ...l, principalAmount: principal, paidAmount, pendingAmount, progressPct, isSettled, isOverdue, timeline: timeline.reverse() };
}

function dueBadge(dueDate, isSettled, isOverdue) {
  if (isSettled) return '<span class="badge badge-income">Settled ✓</span>';
  if (!dueDate) return '<span class="badge badge-neutral">No due date</span>';
  const diff = Math.round((new Date(dueDate + 'T00:00:00') - new Date(todayISO() + 'T00:00:00')) / 86400000);
  if (isOverdue || diff < 0) return `<span class="badge badge-overdue">Overdue ${Math.abs(diff)}d</span>`;
  if (diff === 0) return '<span class="badge badge-warning">Due Today</span>';
  if (diff <= 7) return `<span class="badge badge-warning">Due in ${diff}d</span>`;
  return `<span class="badge badge-info">Due ${fmtDate(dueDate)}</span>`;
}

function computeStats() {
  const loans = state.loans.map(enrichLoan);
  const bills = state.bills.map((b) => {
    const pendingAmount = Math.max(0, round2((Number(b.totalAmount) || 0) - (Number(b.paidAmount) || 0)));
    const status = pendingAmount <= 0.01 ? 'paid' : (Number(b.paidAmount) > 0 ? 'partial' : 'pending');
    const isOverdue = pendingAmount > 0.01 && Boolean(b.dueDate && b.dueDate < todayISO());
    return { ...b, pendingAmount, status, isOverdue };
  });
  const tasks = state.tasks.map((t) => ({ ...t, isOverdue: !t.completed && Boolean(t.dueDate && t.dueDate < todayISO()) }));

  const totalIncome = round2(state.transactions.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0));
  const totalExpense = round2(state.transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0));
  const netBalance = round2(totalIncome - totalExpense);
  const curMonth = todayISO().slice(0, 7);
  const monthIncome = round2(state.transactions.filter((t) => t.type === 'income' && (t.txDate || '').startsWith(curMonth)).reduce((s, t) => s + Number(t.amount), 0));
  const monthExpense = round2(state.transactions.filter((t) => t.type === 'expense' && (t.txDate || '').startsWith(curMonth)).reduce((s, t) => s + Number(t.amount), 0));
  const savingsRate = monthIncome > 0 ? Math.round(((monthIncome - monthExpense) / monthIncome) * 100) : 0;

  const borrowed = loans.filter((l) => l.direction === 'borrowed');
  const lent = loans.filter((l) => l.direction === 'lent');
  const pendingToPay = round2(borrowed.reduce((s, l) => s + l.pendingAmount, 0));
  const totalBorrowed = round2(borrowed.reduce((s, l) => s + l.principalAmount, 0));
  const totalRepaid = round2(borrowed.reduce((s, l) => s + l.paidAmount, 0));
  const pendingToReceive = round2(lent.reduce((s, l) => s + l.pendingAmount, 0));
  const unpaidBillsTotal = round2(bills.reduce((s, b) => s + b.pendingAmount, 0));

  const monthlySeries = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
    const key = d.toISOString().slice(0, 7);
    const label = d.toLocaleString('en-IN', { month: 'short' });
    monthlySeries.push({
      label,
      income: round2(state.transactions.filter((t) => t.type === 'income' && (t.txDate || '').startsWith(key)).reduce((s, t) => s + Number(t.amount), 0)),
      expense: round2(state.transactions.filter((t) => t.type === 'expense' && (t.txDate || '').startsWith(key)).reduce((s, t) => s + Number(t.amount), 0)),
    });
  }

  const catTotals = {};
  state.transactions.filter((t) => t.type === 'expense').forEach((t) => {
    catTotals[t.category] = round2((catTotals[t.category] || 0) + Number(t.amount));
  });
  const categoryBreakdown = Object.entries(catTotals)
    .map(([category, amount]) => ({ category, amount, percent: totalExpense > 0 ? Math.round((amount / totalExpense) * 1000) / 10 : 0 }))
    .sort((a, b) => b.amount - a.amount);

  const overdueCount = loans.filter((l) => l.isOverdue).length + bills.filter((b) => b.isOverdue).length + tasks.filter((t) => t.isOverdue).length;
  return { loans, bills, tasks, totalIncome, totalExpense, netBalance, monthIncome, monthExpense, savingsRate, pendingToPay, totalBorrowed, totalRepaid, pendingToReceive, unpaidBillsTotal, monthlySeries, categoryBreakdown, overdueCount };
}

/* ==================== SVG GRAPHICS & CHARTS ==================== */
function ringGaugeSvg(pct, color = '#7c3aed', size = 56) {
  const r = 22, c = 2 * Math.PI * r;
  const val = Math.max(0, Math.min(100, Number(pct) || 0));
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 56 56" style="flex-shrink:0;">
      <circle cx="28" cy="28" r="${r}" fill="none" stroke="var(--border)" stroke-width="5.5" />
      <circle cx="28" cy="28" r="${r}" fill="none" stroke="${color}" stroke-width="5.5" stroke-linecap="round"
        stroke-dasharray="${(val / 100) * c} ${c}" transform="rotate(-90 28 28)" />
      <text x="28" y="32" text-anchor="middle" fill="var(--ink)" font-size="11.5" font-weight="800" font-family="JetBrains Mono,monospace">${val}%</text>
    </svg>
  `;
}

function renderCashflowChart(series) {
  const maxVal = Math.max(1000, ...series.flatMap((s) => [s.income, s.expense]));
  const w = 540, h = 215, padL = 54, padB = 30, padT = 18, padR = 14;
  const innerW = w - padL - padR, innerH = h - padT - padB;
  const gW = innerW / series.length, bW = Math.min(20, gW * 0.28);

  let grid = '';
  for (let i = 0; i <= 4; i++) {
    const y = padT + (innerH * i) / 4;
    const val = Math.round(maxVal * (1 - i / 4));
    const lbl = val >= 100000 ? `${(val / 100000).toFixed(1)}L` : `${Math.round(val / 1000)}k`;
    grid += `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="var(--border)" stroke-dasharray="3,3" />`;
    grid += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="var(--ink-muted)" font-size="10.5" font-family="JetBrains Mono,monospace">₹${lbl}</text>`;
  }

  let bars = '', linePts = [];
  series.forEach((s, i) => {
    const cx = padL + i * gW + gW / 2;
    const ih = Math.max(3, (s.income / maxVal) * innerH);
    const eh = Math.max(3, (s.expense / maxVal) * innerH);
    bars += `
      <rect x="${cx - bW - 2}" y="${padT + innerH - ih}" width="${bW}" height="${ih}" rx="5" fill="url(#incGrad)"><title>${s.label} Income: ${fmtINR(s.income)}</title></rect>
      <rect x="${cx + 2}" y="${padT + innerH - eh}" width="${bW}" height="${eh}" rx="5" fill="url(#expGrad)"><title>${s.label} Expense: ${fmtINR(s.expense)}</title></rect>
      <text x="${cx}" y="${h - 9}" text-anchor="middle" fill="var(--ink-secondary)" font-size="11.5" font-weight="700">${esc(s.label)}</text>
    `;
    const net = Math.max(0, s.income - s.expense);
    linePts.push(`${cx},${padT + innerH - (net / maxVal) * innerH}`);
  });

  return `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">
      <defs>
        <linearGradient id="incGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#a855f7"/><stop offset="100%" stop-color="#6d28d9"/></linearGradient>
        <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fb7185"/><stop offset="100%" stop-color="#e11d48"/></linearGradient>
      </defs>
      ${grid}
      ${bars}
      <polyline points="${linePts.join(' ')}" fill="none" stroke="#0d9488" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      ${linePts.map((pt) => { const [x, y] = pt.split(','); return `<circle cx="${x}" cy="${y}" r="3.5" fill="#5eead4" stroke="#0f766e" stroke-width="1.5" />`; }).join('')}
    </svg>
    <div style="display:flex;gap:18px;justify-content:center;font-size:12px;color:var(--ink-secondary);margin-top:8px;font-weight:600;">
      <span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:10px;height:10px;border-radius:3px;background:#7c3aed;"></span>Income</span>
      <span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:10px;height:10px;border-radius:3px;background:#e11d48;"></span>Expense</span>
      <span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:10px;height:3px;border-radius:2px;background:#0d9488;"></span>Net Savings</span>
    </div>
  `;
}

function renderDonutChart(breakdown) {
  if (!breakdown.length) return '<div class="empty-state"><p>Add expenses to see your visual breakdown.</p></div>';
  const top = breakdown.slice(0, 6);
  const total = top.reduce((s, c) => s + c.amount, 0) || 1;
  const r = 62, cx = 80, cy = 80, circ = 2 * Math.PI * r;
  let off = 0, slices = '';
  top.forEach((it, i) => {
    const len = (it.amount / total) * circ;
    slices += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${CHART_COLORS[i % CHART_COLORS.length]}" stroke-width="20" stroke-dasharray="${len} ${circ - len}" stroke-dashoffset="${-off}" transform="rotate(-90 ${cx} ${cy})"><title>${esc(it.category)}: ${fmtINR(it.amount)}</title></circle>`;
    off += len;
  });
  return `
    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:18px;">
      <svg viewBox="0 0 160 160" style="width:158px;height:158px;flex-shrink:0;">
        ${slices}
        <text x="${cx}" y="${cy - 4}" text-anchor="middle" fill="var(--ink-muted)" font-size="11" font-weight="600">Total Out</text>
        <text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="var(--ink)" font-size="13.5" font-weight="800" font-family="JetBrains Mono,monospace">${fmtINR(total)}</text>
      </svg>
      <div style="flex:1;min-width:180px;display:flex;flex-direction:column;gap:8px;">
        ${top.map((it, i) => `
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;gap:10px;">
            <span style="display:flex;align-items:center;gap:7px;min-width:0;flex:1;"><span style="width:9px;height:9px;border-radius:3px;background:${CHART_COLORS[i % CHART_COLORS.length]};flex-shrink:0;"></span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(it.category)}</span></span>
            <strong class="mono" style="white-space:nowrap;flex-shrink:0;">${fmtINR(it.amount)} <span class="text-muted">(${it.percent}%)</span></strong>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

/* ==================== MODAL SYSTEM ==================== */
function closeModal() { document.getElementById('modalRoot').innerHTML = ''; }

function openModal({ title, bodyHtml, footerHtml = '', wide = false, onMount = null }) {
  const root = document.getElementById('modalRoot');
  root.innerHTML = `
    <div class="modal-backdrop" id="mb">
      <div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3>${esc(title)}</h3>
          <button type="button" class="icon-btn" id="mc" aria-label="Close">${icon('x', 18)}</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
      </div>
    </div>
  `;
  document.getElementById('mc').onclick = closeModal;
  document.getElementById('mb').onclick = (e) => { if (e.target.id === 'mb') closeModal(); };
  root.querySelectorAll('[data-close-modal]').forEach((btn) => btn.addEventListener('click', closeModal));
  if (onMount) onMount();
}

function openFirebaseGuideModal() {
  openModal({
    title: 'Connect Your Google Firebase Cloud',
    wide: true,
    bodyHtml: `
      <div style="display:flex;gap:14px;align-items:center;margin-bottom:16px;padding:12px 14px;border-radius:14px;background:var(--purple-soft);border:1px solid var(--border-strong);">
        <div class="vault-orb" style="width:52px;height:52px;border-radius:13px;">${icon('cloud', 24)}</div>
        <div style="font-size:12.5px;color:var(--ink);">
          <strong>Current Mode:</strong> ${store.mode === 'firebase' ? '<span class="text-income">LIVE Google Firebase Connected ✓</span>' : '<span class="text-accent">Demo Preview Mode (Local)</span>'}<br/>
          Apna Firebase project connect karte hi har device (phone, laptop, tablet) par <strong>real-time Cloud Firestore</strong> sync chalu ho jayega!
        </div>
      </div>
      <ol style="font-size:13px;line-height:1.75;padding-left:20px;margin:0;">
        <li><strong>Firebase Console</strong> (<code>console.firebase.google.com</code>) me apna project kholein.</li>
        <li><strong>Authentication → Sign-in method</strong> me <strong>Google</strong> aur <strong>Email/Password</strong> enable karein.</li>
        <li><strong>Firestore Database → Create Database</strong> (Production mode, region <code>asia-south1 (Mumbai)</code>).</li>
        <li>Project ke <code>firestore.rules</code> file ka code <strong>Firestore → Rules</strong> me paste karke <strong>Publish</strong> karein.</li>
        <li><strong>Project Settings → Your apps → Web App (&lt;/&gt;)</strong> ka <code>firebaseConfig</code> copy karke <code>public/js/firebase-config.js</code> me paste karein.</li>
        <li>Terminal me <code>firebase login</code> &amp; <code>firebase deploy</code> chalayein — aapki website <strong>live</strong> ho jayegi!</li>
      </ol>
      <p style="font-size:12px;color:var(--ink-muted);margin-top:12px;">Full Hinglish step-by-step guide <code>JAY_PATEL_FIREBASE_GUIDE.md</code> file me saved hai.</p>
    `,
    footerHtml: `<button class="btn btn-primary" data-close-modal>Got It!</button>`,
  });
}

/* ==================== AUTH VIEW ==================== */
function renderAuth() {
  const isLogin = state.authMode === 'login';
  const isReg = state.authMode === 'register';
  const isForgot = state.authMode === 'forgot';
  const isLive = store.mode === 'firebase';

  document.getElementById('appRoot').innerHTML = `
    <div class="auth-screen">
      <div class="auth-hero">
        <div class="auth-hero-bg"></div>
        <div class="auth-hero-scrim"></div>

        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
          <div class="brand-row">
            <div class="jp-crest">JP</div>
            <div>
              <div class="brand-name">Patel-Home</div>
              <div class="brand-tag">Smart Cloud Hisab-Kitab Suite</div>
            </div>
          </div>
          <span class="maker-pill light">${icon('spark', 12)} Made by Jay Patel</span>
        </div>

        <div class="auth-hero-copy">
          <h1>Har rupee ka hisab, <span>har device par live.</span></h1>
          <p>Apna daily hisab-kitab, udhaar len-den (partial repayments ke sath), GST bill maker, due reminders, aur money health survey — sab ek clean light-purple cloud platform par powered by Google Firebase.</p>

          <div class="hero-glass-widget">
            <div class="hgw-top">
              <span>● WAPAS DENA HAI · HIGHLIGHTED</span>
              <span>Due in 10 days</span>
            </div>
            <div class="hgw-amt mono">₹65,000 Pending</div>
            <div class="hgw-bar"><span></span></div>
            <div class="hgw-meta">
              <span>Ramesh Patel · Liya ₹1,00,000</span>
              <span class="mono" style="color:var(--purple);font-weight:700;">Paid ₹35,000 (35%)</span>
            </div>
          </div>
        </div>

        <div class="auth-features">
          <span>${icon('cloud', 15)} Real-Time Firebase Sync</span>
          <span>${icon('bill', 15)} GST Bill &amp; PDF</span>
          <span>${icon('chart', 15)} Health Survey</span>
          <span style="margin-left:auto;color:var(--purple);font-weight:700;">Creator: Jay Patel</span>
        </div>
      </div>

      <div class="auth-panel">
        <div class="auth-card">
          <div class="auth-mode-badge ${isLive ? 'live' : ''}">
            <span>${isLive ? '● LIVE Firebase Cloud Active' : '● Demo Preview (Firebase Ready)'}</span>
            <button type="button" class="btn-ghost" id="setupGuideBtn" style="font-size:11.5px;padding:2px 6px;color:inherit;">Setup Guide</button>
          </div>

          ${!isForgot ? `
            <div class="auth-tabs">
              <button class="auth-tab ${isLogin ? 'active' : ''}" id="tabLogin">Log In</button>
              <button class="auth-tab ${isReg ? 'active' : ''}" id="tabReg">Create Account</button>
            </div>
          ` : `<h3 style="margin:0 0 12px;font-size:19px;font-weight:800;">Reset Password</h3>`}

          ${state.authError ? `<div class="auth-error">${esc(state.authError)}</div>` : ''}
          ${state.authSuccess ? `<div class="auth-success">${esc(state.authSuccess)}</div>` : ''}

          ${isLogin ? `
            <form id="loginForm">
              <div class="field"><label>Gmail / Email ya User ID</label><input id="lId" type="text" placeholder="e.g. jaypatel@gmail.com or jaypatel" required /></div>
              <div class="field">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <label>Password</label>
                  <button type="button" class="btn-ghost" id="btnForgot" style="font-size:12px;padding:0;color:var(--purple);">Forgot?</button>
                </div>
                <input id="lPass" type="password" placeholder="Enter password" required />
              </div>
              <button type="submit" class="btn btn-primary btn-block">Log In to Cloud</button>
            </form>
            <div class="auth-divider">ya phir</div>
            <button type="button" class="google-btn" id="googleBtn">
              <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"/><path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"/><path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
              Continue with Google / Gmail
            </button>
            ${!isLive ? `<button type="button" class="btn btn-accent btn-block" id="demoQuickBtn" style="margin-top:12px;">${icon('spark', 14)} Instant Preview Login (Jay Patel Demo)</button>` : ''}
          ` : ''}

          ${isReg ? `
            <form id="regForm">
              <div class="field"><label>Full Name</label><input id="rName" placeholder="e.g. Jay Patel" required /></div>
              <div class="field"><label>Gmail / Email ID</label><input id="rEmail" type="email" placeholder="yourname@gmail.com" required /></div>
              <div class="field"><label>Unique User ID</label><input id="rUid" placeholder="e.g. jaypatel" required /></div>
              <div class="field"><label>Password (min 6 chars)</label><input id="rPass" type="password" minlength="6" required /></div>
              <button type="submit" class="btn btn-primary btn-block">Create Free Cloud Account</button>
            </form>
          ` : ''}

          ${isForgot ? `
            <form id="forgotForm">
              <div class="field"><label>Gmail ya User ID</label><input id="fId" required /></div>
              <button type="submit" class="btn btn-primary btn-block">Send Reset Link</button>
              <button type="button" class="btn btn-ghost btn-block" id="backLogin" style="margin-top:8px;">← Back to Login</button>
            </form>
          ` : ''}

          <div style="text-align:center;margin-top:18px;font-size:11.5px;color:var(--ink-muted);">
            Patel-Home · Designed &amp; Owned by <strong style="color:var(--purple);">Jay Patel</strong>
          </div>
        </div>
      </div>
    </div>
  `;

  document.getElementById('setupGuideBtn').onclick = openFirebaseGuideModal;
  document.getElementById('tabLogin')?.addEventListener('click', () => { state.authMode = 'login'; state.authError = ''; state.authSuccess = ''; renderAuth(); });
  document.getElementById('tabReg')?.addEventListener('click', () => { state.authMode = 'register'; state.authError = ''; state.authSuccess = ''; renderAuth(); });
  document.getElementById('btnForgot')?.addEventListener('click', () => { state.authMode = 'forgot'; state.authError = ''; state.authSuccess = ''; renderAuth(); });
  document.getElementById('backLogin')?.addEventListener('click', () => { state.authMode = 'login'; state.authError = ''; renderAuth(); });

  document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await store.loginWithIdentifier(document.getElementById('lId').value, document.getElementById('lPass').value);
      toast('Cloud account logged in!', 'success');
    } catch (err) { state.authError = err.message; renderAuth(); }
  });
  document.getElementById('demoQuickBtn')?.addEventListener('click', async () => {
    await store.loginWithIdentifier('jaypatel@gmail.com', 'demo1234');
    toast('Welcome to Patel-Home, Jay Patel!', 'success');
  });
  document.getElementById('googleBtn')?.addEventListener('click', async () => {
    try {
      const res = await store.loginWithGoogle();
      toast(res.demo ? 'Demo Preview Logged In!' : 'Signed in with Google!', 'success');
    } catch (err) { state.authError = err.message; renderAuth(); }
  });
  document.getElementById('regForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await store.register({
        fullName: document.getElementById('rName').value,
        email: document.getElementById('rEmail').value,
        userId: document.getElementById('rUid').value,
        password: document.getElementById('rPass').value,
      });
      toast('Cloud account created! Data syncs across all devices.', 'success');
    } catch (err) { state.authError = err.message; renderAuth(); }
  });
  document.getElementById('forgotForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      state.authSuccess = await store.resetPassword(document.getElementById('fId').value);
      renderAuth();
    } catch (err) { state.authError = err.message; renderAuth(); }
  });
}

/* ==================== MAIN VIEWS ==================== */
function renderDashboard(st) {
  const topLoan = st.loans.filter((l) => l.direction === 'borrowed' && !l.isSettled).sort((a, b) => (b.isOverdue - a.isOverdue) || (b.pendingAmount - a.pendingAmount))[0];

  const recentRows = state.transactions.slice(0, 7).map((t) => `
    <tr>
      <td><div class="fw-700">${esc(t.title)}</div><div style="font-size:11.5px;color:var(--ink-muted);">${esc(t.category)} · ${esc(t.paymentMode || 'UPI')}</div></td>
      <td class="text-muted" style="white-space:nowrap;font-size:12px;">${fmtDate(t.txDate)}</td>
      <td class="mono fw-700 ${t.type === 'income' ? 'text-income' : 'text-danger'}" style="text-align:right;white-space:nowrap;">${t.type === 'income' ? '+' : '−'}${fmtINR(t.amount)}</td>
    </tr>
  `).join('');

  const dueItems = [
    ...st.loans.filter((l) => !l.isSettled).map((l) => ({ title: `${l.direction === 'borrowed' ? 'Pay' : 'Collect'} ${l.personName}`, sub: `${l.progressPct}% done · Original ${fmtINR(l.principalAmount)}`, amt: l.pendingAmount, due: l.dueDate, overdue: l.isOverdue, dir: l.direction })),
    ...st.bills.filter((b) => b.pendingAmount > 0.01).map((b) => ({ title: `${b.invoiceNumber} — ${b.customerName}`, sub: 'Unpaid customer invoice', amt: b.pendingAmount, due: b.dueDate, overdue: b.isOverdue, dir: 'lent' })),
    ...st.tasks.filter((t) => !t.completed).map((t) => ({ title: t.title, sub: t.category, amt: t.linkedAmount || 0, due: t.dueDate, overdue: t.isOverdue, dir: 'task' })),
  ].sort((a, b) => (b.overdue - a.overdue) || ((a.due || '9999').localeCompare(b.due || '9999'))).slice(0, 6);

  return `
    <div class="hero-grid">
      <div class="metal-card">
        <div class="metal-card-bg"></div>
        <div class="metal-card-scrim"></div>
        <div class="metal-top">
          <div>
            <div class="metal-label">Net Cloud Balance · ${esc(state.user.userId)}</div>
            <div class="metal-balance mono">${fmtINR(st.netBalance)}</div>
          </div>
          <span class="maker-pill">${icon('cloud', 12)} ${store.mode === 'firebase' ? 'Live Firestore' : 'Demo Ready'}</span>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;">
          <div class="metal-stats">
            <div class="metal-stat"><span>Total Income</span><strong class="mono" style="color:#ccfbf1;">+${fmtINR(st.totalIncome)}</strong></div>
            <div class="metal-stat"><span>Total Expense</span><strong class="mono" style="color:#ffe4e6;">−${fmtINR(st.totalExpense)}</strong></div>
            <div class="metal-stat"><span>Savings Rate</span><strong class="mono" style="color:#fef08a;">${st.savingsRate}%</strong></div>
          </div>
          <div style="font-size:11px;color:rgba(255,255,255,0.86);font-weight:700;letter-spacing:0.05em;">PATEL-HOME · JAY PATEL</div>
        </div>
      </div>

      ${topLoan ? `
        <div class="highlight-card">
          <div>
            <div class="highlight-tag">${icon('alert', 12)} ${topLoan.isOverdue ? 'OVERDUE · WAPAS DENA HAI' : 'WAPAS DENA HAI · PRIORITY'}</div>
            <h3 class="highlight-title">${esc(topLoan.personName)} ko ${fmtINR(topLoan.pendingAmount)} baki</h3>
            <div class="highlight-sub">Original liya <strong>${fmtINR(topLoan.principalAmount)}</strong> · Diya <strong>${fmtINR(topLoan.paidAmount)}</strong> (${topLoan.progressPct}%) · Due: ${fmtDate(topLoan.dueDate)}</div>
          </div>
          <div class="progress-track"><div class="progress-fill danger" style="width:${topLoan.progressPct}%"></div></div>
          <div class="highlight-bottom">
            <div>
              <div style="font-size:11px;font-weight:700;color:var(--danger);text-transform:uppercase;">Pending Balance</div>
              <div class="highlight-amt mono">${fmtINR(topLoan.pendingAmount)}</div>
            </div>
            <button class="btn btn-danger" data-pay-loan="${topLoan.id}">${icon('plus', 15)} Pay Part</button>
          </div>
        </div>
      ` : `
        <div class="card" style="display:flex;align-items:center;gap:16px;">
          <div class="vault-orb">${icon('shield', 32)}</div>
          <div>
            <span class="badge badge-income">Debt Free ✓</span>
            <h3 style="margin:6px 0 4px;">Koi Pending Udhaar Nahi!</h3>
            <p class="card-sub" style="margin:0 0 10px;">Add a loan/udhaar record anytime to track partial repayments automatically.</p>
            <button class="btn btn-primary btn-sm" id="dashAddLoanBtn">${icon('plus', 13)} Add Udhaar</button>
          </div>
        </div>
      `}
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label"><span>Wapas Dena Hai</span><span class="kpi-icon red">${icon('alert', 16)}</span></div>
        <div class="kpi-value mono text-danger">${fmtINR(st.pendingToPay)}</div>
        <div class="kpi-foot">Paid ${fmtINR(st.totalRepaid)} / ${fmtINR(st.totalBorrowed)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>Lena Hai (Loans + Bills)</span><span class="kpi-icon green">${icon('rupee', 16)}</span></div>
        <div class="kpi-value mono text-income">${fmtINR(st.pendingToReceive + st.unpaidBillsTotal)}</div>
        <div class="kpi-foot">Bills pending: ${fmtINR(st.unpaidBillsTotal)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>This Month Savings</span><span class="kpi-icon purple">${icon('spark', 16)}</span></div>
        <div class="kpi-value mono">${fmtINR(st.monthIncome - st.monthExpense)}</div>
        <div class="kpi-foot">Rate: <strong>${st.savingsRate}%</strong></div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>Overdue Alerts</span><span class="kpi-icon teal">${icon('task', 16)}</span></div>
        <div class="kpi-value mono ${st.overdueCount > 0 ? 'text-danger' : 'text-income'}">${st.overdueCount}</div>
        <div class="kpi-foot">${st.tasks.filter((t) => !t.completed).length} pending task(s)</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div><h3 class="card-title">6-Month Cashflow &amp; Savings Trend</h3><div class="card-sub">Teal line shows monthly net savings</div></div>
          <button class="btn btn-outline btn-sm" data-nav="analytics">Money Survey →</button>
        </div>
        ${renderCashflowChart(st.monthlySeries)}
      </div>
      <div class="card">
        <div class="card-header">
          <div><h3 class="card-title">Due Soon &amp; Alerts</h3><div class="card-sub">Loans, unpaid bills &amp; tasks</div></div>
          <button class="btn btn-outline btn-sm" data-nav="tasks">View All</button>
        </div>
        <div class="due-list">
          ${dueItems.map((d) => `
            <div class="due-item ${d.overdue ? 'overdue' : ''}">
              <div style="min-width:0;flex:1;">
                <div class="fw-700" style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(d.title)}</div>
                <div style="font-size:11.5px;color:var(--ink-muted);">${esc(d.sub)}</div>
              </div>
              <div style="text-align:right;flex-shrink:0;">
                ${d.amt > 0 ? `<div class="mono fw-700" style="font-size:12.5px;margin-bottom:2px;">${fmtINR(d.amt)}</div>` : ''}
                ${dueBadge(d.due, false, d.overdue)}
              </div>
            </div>
          `).join('') || '<div class="empty-state"><p>Sab clear hai! Koi pending due nahi. 🎉</p></div>'}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div><h3 class="card-title">Recent Hisab-Kitab</h3><div class="card-sub">Synced live across your devices</div></div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-primary btn-sm" id="dashAddTxBtn">${icon('plus', 14)} Add Entry</button>
          <button class="btn btn-outline btn-sm" data-nav="ledger">Full Ledger</button>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Description</th><th>Date</th><th style="text-align:right;">Amount</th></tr></thead>
          <tbody>${recentRows || '<tr><td colspan="3" class="empty-state">No entries yet. Click "+ Add Entry" to start!</td></tr>'}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderLoans(st) {
  let list = st.loans.slice();
  if (state.loanFilter === 'borrowed') list = list.filter((l) => l.direction === 'borrowed' && !l.isSettled);
  else if (state.loanFilter === 'lent') list = list.filter((l) => l.direction === 'lent' && !l.isSettled);
  else if (state.loanFilter === 'settled') list = list.filter((l) => l.isSettled);
  if (state.loanSearch.trim()) {
    const q = state.loanSearch.toLowerCase();
    list = list.filter((l) => l.personName.toLowerCase().includes(q) || (l.notes || '').toLowerCase().includes(q));
  }

  return `
    <div class="kpi-grid">
      <div class="kpi-card"><div class="kpi-label"><span>Total Liya (Borrowed)</span></div><div class="kpi-value mono">${fmtINR(st.totalBorrowed)}</div></div>
      <div class="kpi-card"><div class="kpi-label"><span>Total Diya (Repaid)</span></div><div class="kpi-value mono text-income">${fmtINR(st.totalRepaid)}</div></div>
      <div class="kpi-card"><div class="kpi-label"><span>Pending Wapas Dena</span></div><div class="kpi-value mono text-danger">${fmtINR(st.pendingToPay)}</div></div>
      <div class="kpi-card"><div class="kpi-label"><span>Lena Hai (Receivable)</span></div><div class="kpi-value mono text-income">${fmtINR(st.pendingToReceive)}</div></div>
    </div>

    <div class="filter-bar">
      <div class="pill-tabs">
        ${[['all','All'],['borrowed','Dena Hai'],['lent','Lena Hai'],['settled','Settled']].map(([id,lbl]) => `<button class="pill-tab ${state.loanFilter===id?'active':''}" data-lf="${id}">${lbl}</button>`).join('')}
      </div>
      <input type="search" id="loanSearch" placeholder="Search person name…" value="${esc(state.loanSearch)}" />
      <button class="btn btn-primary" id="addLoanBtn">${icon('plus', 15)} Add Udhaar / Loan</button>
    </div>

    <div class="loan-grid">
      ${list.map((l) => {
        const exp = state.loanExpanded.has(l.id);
        const gaugeColor = l.isSettled ? '#0d9488' : (l.direction === 'borrowed' ? '#e11d48' : '#7c3aed');
        return `
          <div class="loan-card ${l.direction} ${l.isSettled ? 'settled' : ''} ${l.isOverdue ? 'overdue' : ''}">
            <div class="loan-top">
              <div style="display:flex;gap:12px;align-items:flex-start;min-width:0;">
                ${ringGaugeSvg(l.progressPct, gaugeColor, 58)}
                <div style="min-width:0;">
                  <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:5px;">
                    <span class="badge ${l.isSettled ? 'badge-income' : (l.direction === 'borrowed' ? 'badge-expense' : 'badge-accent')}">${l.isSettled ? 'SETTLED ✓' : (l.direction === 'borrowed' ? 'WAPAS DENA HAI' : 'LENA HAI')}</span>
                    ${dueBadge(l.dueDate, l.isSettled, l.isOverdue)}
                  </div>
                  <h3 class="loan-person">${esc(l.personName)}</h3>
                  <div class="loan-sub">${esc(l.phone || '')}${l.notes ? ` · ${esc(l.notes)}` : ''}</div>
                </div>
              </div>
              <div style="display:flex;gap:2px;">
                <button class="icon-btn" data-copy-loan="${l.id}" title="Copy WhatsApp reminder">${icon('copy', 14)}</button>
                <button class="icon-btn" data-edit-loan="${l.id}">${icon('edit', 14)}</button>
                <button class="icon-btn danger" data-del-loan="${l.id}">${icon('trash', 14)}</button>
              </div>
            </div>

            <div class="loan-amounts">
              <div class="loan-amt-cell"><label>${l.direction === 'borrowed' ? 'Liya Tha' : 'Diya Tha'}</label><span class="mono">${fmtINR(l.principalAmount)}</span></div>
              <div class="loan-amt-cell"><label>Paid</label><span class="mono text-income">${fmtINR(l.paidAmount)}</span></div>
              <div class="loan-amt-cell"><label>Pending Baki</label><span class="mono ${l.isSettled ? 'text-income' : 'text-danger'}">${l.isSettled ? '₹0 ✓' : fmtINR(l.pendingAmount)}</span></div>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              ${!l.isSettled ? `<button class="btn ${l.direction==='borrowed'?'btn-danger':'btn-primary'} btn-sm" data-pay-loan="${l.id}">${icon('plus', 13)} ${l.direction==='borrowed'?'Pay Part / Installment':'Record Received'}</button>` : ''}
              <button class="btn btn-outline btn-sm" data-tog-loan="${l.id}">${exp ? 'Hide' : 'History'} (${l.timeline.length})</button>
            </div>

            ${exp ? `
              <div class="timeline">
                ${l.timeline.map((p) => `
                  <div class="timeline-row">
                    <div><strong class="mono text-income">+${fmtINR(p.amount)}</strong> <span class="text-muted">· ${fmtDate(p.paymentDate)} · ${esc(p.paymentMode)}</span>${p.notes ? `<div style="font-size:11px;color:var(--ink-muted);">${esc(p.notes)}</div>` : ''}</div>
                    <div style="display:flex;align-items:center;gap:6px;"><span class="badge badge-neutral mono">Baki: ${fmtINR(p.balanceAfter)}</span><button class="icon-btn danger" data-del-lp="${l.id}:${p.id}">${icon('trash', 13)}</button></div>
                  </div>
                `).join('') || '<div class="text-muted" style="font-size:12px;">No partial payments recorded yet.</div>'}
              </div>
            ` : ''}
          </div>
        `;
      }).join('') || '<div class="card empty-state" style="grid-column:1/-1;"><h4>No udhaar records yet</h4><p>Add someone you borrowed from (e.g. ₹1,00,000) to track partial payments clearly.</p></div>'}
    </div>
  `;
}

function getFilteredTx() {
  return state.transactions.filter((t) => {
    if (state.txFilters.type !== 'all' && t.type !== state.txFilters.type) return false;
    if (state.txFilters.category !== 'all' && t.category !== state.txFilters.category) return false;
    if (state.txFilters.month !== 'all' && !(t.txDate || '').startsWith(state.txFilters.month)) return false;
    if (state.txFilters.q.trim() && !`${t.title} ${t.partyName} ${t.notes} ${t.category}`.toLowerCase().includes(state.txFilters.q.toLowerCase())) return false;
    return true;
  });
}

function renderLedger() {
  const rows = getFilteredTx();
  const months = [...new Set(state.transactions.map((t) => (t.txDate || '').slice(0, 7)).filter(Boolean))].sort().reverse();
  const tIn = rows.filter((r) => r.type === 'income').reduce((s, r) => s + Number(r.amount), 0);
  const tOut = rows.filter((r) => r.type === 'expense').reduce((s, r) => s + Number(r.amount), 0);

  return `
    <div class="filter-bar">
      <input type="search" id="txQ" placeholder="Search title, party, notes…" value="${esc(state.txFilters.q)}" />
      <select id="txType"><option value="all">All Types</option><option value="income" ${state.txFilters.type==='income'?'selected':''}>Income (Aaya)</option><option value="expense" ${state.txFilters.type==='expense'?'selected':''}>Expense (Gaya)</option></select>
      <select id="txCat"><option value="all">All Categories</option>${CATEGORIES.map((c) => `<option ${state.txFilters.category===c?'selected':''}>${esc(c)}</option>`).join('')}</select>
      <select id="txMon"><option value="all">All Months</option>${months.map((m) => `<option ${state.txFilters.month===m?'selected':''}>${esc(m)}</option>`).join('')}</select>
      <button class="btn btn-outline" id="csvBtn">${icon('download', 14)} CSV</button>
      <button class="btn btn-primary" id="addTxBtn">${icon('plus', 15)} Add Entry</button>
    </div>

    <div class="card" style="padding:13px 18px;margin-bottom:14px;display:flex;flex-wrap:wrap;gap:24px;">
      <div><span class="text-muted" style="font-size:11.5px;">Entries</span><div class="mono fw-800">${rows.length}</div></div>
      <div><span class="text-muted" style="font-size:11.5px;">Income</span><div class="mono fw-800 text-income">${fmtINR(tIn)}</div></div>
      <div><span class="text-muted" style="font-size:11.5px;">Expense</span><div class="mono fw-800 text-danger">${fmtINR(tOut)}</div></div>
      <div><span class="text-muted" style="font-size:11.5px;">Net Flow</span><div class="mono fw-800">${fmtINR(tIn - tOut)}</div></div>
    </div>

    <div class="card" style="padding:0;">
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Date</th><th>Title</th><th>Category</th><th>Party</th><th>Mode</th><th style="text-align:right;">Amount</th><th style="text-align:right;">Actions</th></tr></thead>
          <tbody>
            ${rows.map((r) => `
              <tr>
                <td class="text-muted" style="white-space:nowrap;font-size:12px;">${fmtDate(r.txDate)}</td>
                <td><div class="fw-600">${esc(r.title)}</div>${r.notes ? `<div style="font-size:11.5px;color:var(--ink-muted);">${esc(r.notes)}</div>` : ''}</td>
                <td><span class="badge badge-neutral">${esc(r.category)}</span></td>
                <td class="text-muted">${esc(r.partyName || '—')}</td>
                <td>${esc(r.paymentMode || 'UPI')}</td>
                <td class="mono fw-700 ${r.type==='income'?'text-income':'text-danger'}" style="text-align:right;white-space:nowrap;">${r.type==='income'?'+':'−'}${fmtINR(r.amount)}</td>
                <td style="text-align:right;white-space:nowrap;"><button class="icon-btn" data-edit-tx="${r.id}">${icon('edit', 14)}</button><button class="icon-btn danger" data-del-tx="${r.id}">${icon('trash', 14)}</button></td>
              </tr>
            `).join('') || '<tr><td colspan="7" class="empty-state">No entries found.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderBills(st) {
  const tot = st.bills.reduce((s, b) => s + Number(b.totalAmount || 0), 0);
  const col = st.bills.reduce((s, b) => s + Number(b.paidAmount || 0), 0);
  return `
    <div class="kpi-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));">
      <div class="kpi-card"><div class="kpi-label"><span>Total Billed</span></div><div class="kpi-value mono">${fmtINR(tot)}</div></div>
      <div class="kpi-card"><div class="kpi-label"><span>Collected</span></div><div class="kpi-value mono text-income">${fmtINR(col)}</div></div>
      <div class="kpi-card"><div class="kpi-label"><span>Pending Receivable</span></div><div class="kpi-value mono text-danger">${fmtINR(st.unpaidBillsTotal)}</div></div>
    </div>
    <div class="card">
      <div class="card-header">
        <div><h3 class="card-title">GST Bills &amp; Invoices</h3><div class="card-sub">Print / Save PDF stamped with your brand</div></div>
        <button class="btn btn-primary" id="newBillBtn">${icon('plus', 15)} Create Bill</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Invoice #</th><th>Customer</th><th>Dates</th><th style="text-align:right;">Total</th><th style="text-align:right;">Pending</th><th>Status</th><th style="text-align:right;">Actions</th></tr></thead>
          <tbody>
            ${st.bills.map((b) => `
              <tr>
                <td class="mono fw-700">${esc(b.invoiceNumber)}</td>
                <td><div class="fw-600">${esc(b.customerName)}</div><div style="font-size:11.5px;color:var(--ink-muted);">${esc(b.customerPhone || '')}</div></td>
                <td class="text-muted" style="font-size:12px;">${fmtDate(b.billDate)}<br/>Due: ${fmtDate(b.dueDate)}</td>
                <td class="mono fw-700" style="text-align:right;">${fmtINR(b.totalAmount)}</td>
                <td class="mono ${b.pendingAmount>0?'text-danger fw-700':'text-income'}" style="text-align:right;">${fmtINR(b.pendingAmount)}</td>
                <td><span class="badge ${b.status==='paid'?'badge-income':(b.isOverdue?'badge-overdue':'badge-warning')}">${b.status.toUpperCase()}</span></td>
                <td style="text-align:right;white-space:nowrap;">
                  <button class="btn btn-outline btn-sm" data-view-bill="${b.id}">${icon('eye', 13)} Preview</button>
                  ${b.pendingAmount > 0.01 ? `<button class="btn btn-primary btn-sm" data-pay-bill="${b.id}">Mark Paid</button>` : ''}
                  <button class="icon-btn danger" data-del-bill="${b.id}">${icon('trash', 14)}</button>
                </td>
              </tr>
            `).join('') || '<tr><td colspan="7" class="empty-state">No invoices yet.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderTasks(st) {
  let list = st.tasks.slice();
  if (state.taskFilter === 'pending') list = list.filter((t) => !t.completed);
  else if (state.taskFilter === 'overdue') list = list.filter((t) => t.isOverdue);
  else if (state.taskFilter === 'done') list = list.filter((t) => t.completed);

  return `
    <div class="grid-2">
      <div>
        <div class="filter-bar">
          <div class="pill-tabs">
            ${[['pending','Pending'],['overdue','Overdue'],['done','Completed'],['all','All']].map(([k,l])=>`<button class="pill-tab ${state.taskFilter===k?'active':''}" data-tf="${k}">${l}</button>`).join('')}
          </div>
          <button class="btn btn-primary" id="addTaskBtn" style="margin-left:auto;">${icon('plus', 14)} Add Task</button>
        </div>
        ${list.map((t) => `
          <div class="task-item ${t.completed?'done':''} ${t.isOverdue?'overdue':''}">
            <button class="task-check ${t.completed?'checked':''}" data-tog-task="${t.id}">${t.completed ? icon('check', 14) : ''}</button>
            <div style="flex:1;min-width:0;">
              <div class="fw-700" style="${t.completed?'text-decoration:line-through;color:var(--ink-muted);':''}">${esc(t.title)}</div>
              ${t.description ? `<div style="font-size:12px;color:var(--ink-muted);">${esc(t.description)}</div>` : ''}
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
                <span class="badge ${t.priority==='high'?'badge-expense':(t.priority==='medium'?'badge-warning':'badge-neutral')}">${esc(t.priority.toUpperCase())}</span>
                ${dueBadge(t.dueDate, t.completed, t.isOverdue)}
                ${t.linkedAmount > 0 ? `<span class="badge badge-info mono">${fmtINR(t.linkedAmount)}</span>` : ''}
              </div>
            </div>
            <button class="icon-btn danger" data-del-task="${t.id}">${icon('trash', 14)}</button>
          </div>
        `).join('') || '<div class="card empty-state"><p>No tasks here.</p></div>'}
      </div>

      <div class="card" style="align-self:start;">
        <div class="card-header"><div><h3 class="card-title">Auto-Detected Dues</h3><div class="card-sub">Synced from Udhaar &amp; Bills</div></div></div>
        <div class="due-list">
          ${st.loans.filter((l) => !l.isSettled && l.direction === 'borrowed').map((l) => `
            <div class="due-item ${l.isOverdue?'overdue':''}">
              <div><div class="fw-700">Repay ${esc(l.personName)}</div><div style="font-size:11.5px;color:var(--ink-muted);">${l.progressPct}% paid</div></div>
              <div style="text-align:right;"><div class="mono fw-700 text-danger">${fmtINR(l.pendingAmount)}</div>${dueBadge(l.dueDate, false, l.isOverdue)}</div>
            </div>
          `).join('')}
          ${st.bills.filter((b) => b.pendingAmount > 0.01).map((b) => `
            <div class="due-item ${b.isOverdue?'overdue':''}">
              <div><div class="fw-700">Collect ${esc(b.invoiceNumber)}</div><div style="font-size:11.5px;color:var(--ink-muted);">${esc(b.customerName)}</div></div>
              <div style="text-align:right;"><div class="mono fw-700">${fmtINR(b.pendingAmount)}</div>${dueBadge(b.dueDate, false, b.isOverdue)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderAnalytics(st) {
  const latest = state.surveys[0];
  const qs = [
    ['savingsHabit', '1. Monthly income ka kitna % save karte hain?', ['< 5%', '5% – 15%', '15% – 25%', '25%+']],
    ['emergencyFund', '2. Emergency fund kitne mahine ka ready hai?', ['None yet', '1 month', '2–3 months', '6+ months']],
    ['debtComfort', '3. Udhaar / loan repayment kitna manageable hai?', ['Very stressful', 'Tight', 'On track', 'Zero / low debt']],
    ['billDiscipline', '4. Bills & dues time par clear hote hain?', ['Often late', 'Sometimes late', 'Mostly on time', 'Always on time']],
    ['trackingConsistency', '5. Hisab-kitab kitni regularly likhte hain?', ['Rarely', 'Monthly', 'Weekly', 'Daily']],
    ['incomeStability', '6. Monthly income kitni stable hai?', ['Unpredictable', 'Fluctuates', 'Mostly stable', 'Very stable']],
  ];

  const score = latest?.score ?? 0;
  const r = 34, c = 2 * Math.PI * r;

  return `
    <div class="grid-equal">
      <div class="card"><div class="card-header"><div><h3 class="card-title">6-Month Income vs Expense</h3><div class="card-sub">Teal line = net savings</div></div></div>${renderCashflowChart(st.monthlySeries)}</div>
      <div class="card"><div class="card-header"><div><h3 class="card-title">Expense Category Breakdown</h3><div class="card-sub">Where your money flows</div></div></div>${renderDonutChart(st.categoryBreakdown)}</div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header"><div><h3 class="card-title">Money Health Checkup Survey</h3><div class="card-sub">6 questions → saved directly in Firebase Cloud</div></div></div>
        ${qs.map(([k, q, opts]) => `
          <div class="survey-q">
            <div class="survey-q-title">${esc(q)}</div>
            <div class="survey-options">
              ${opts.map((o, i) => `<button type="button" class="survey-opt ${Number(state.surveyDraft[k])===i+1?'selected':''}" data-sq="${k}:${i+1}">${esc(o)}</button>`).join('')}
            </div>
          </div>
        `).join('')}
        <button class="btn btn-primary btn-block" id="saveSurveyBtn">Analyze &amp; Save Score to Cloud</button>
      </div>

      <div class="card" style="align-self:start;">
        <div class="survey-hero-banner">
          <div class="vault-orb on-dark">${icon('shield', 30)}</div>
          <div style="flex:1;">
            <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;color:#f3e8ff;text-transform:uppercase;">Financial Health Score</div>
            <div style="font-size:24px;font-weight:800;">${latest ? esc(latest.grade) : 'Not Rated Yet'}</div>
            <div style="font-size:12px;color:rgba(243,232,255,0.85);">${latest ? `Updated ${fmtDate(latest.createdAt)}` : 'Submit survey to calculate'}</div>
          </div>
          ${latest ? `
            <svg width="82" height="82" viewBox="0 0 82 82" style="flex-shrink:0;">
              <circle cx="41" cy="41" r="${r}" fill="none" stroke="rgba(255,255,255,0.24)" stroke-width="8"/>
              <circle cx="41" cy="41" r="${r}" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(score/100)*c} ${c}" transform="rotate(-90 41 41)"/>
              <text x="41" y="42" text-anchor="middle" fill="#fff" font-size="18" font-weight="800" font-family="JetBrains Mono,monospace">${score}</text>
              <text x="41" y="55" text-anchor="middle" fill="rgba(255,255,255,0.82)" font-size="9">/ 100</text>
            </svg>
          ` : ''}
        </div>
        ${(latest?.recommendations || []).map((rec) => `
          <div class="rec-card ${esc(rec.priority)}">
            <div class="fw-700" style="font-size:13px;">${esc(rec.title)}</div>
            <div style="font-size:12px;color:var(--ink-secondary);margin-top:2px;">${esc(rec.detail)}</div>
          </div>
        `).join('') || '<p class="text-muted" style="font-size:13px;">Complete the survey to unlock personalized tips.</p>'}
      </div>
    </div>
  `;
}

function renderSettings() {
  const u = state.user;
  return `
    <div class="grid-2">
      <div class="card">
        <div class="card-header"><div><h3 class="card-title">Profile &amp; Business Details</h3><div class="card-sub">Printed automatically on your GST bills</div></div></div>
        <form id="profForm">
          <div class="form-grid">
            <div class="field"><label>Full Name</label><input id="pfName" value="${esc(u.fullName)}" required /></div>
            <div class="field"><label>Business Name</label><input id="pfBiz" value="${esc(u.businessName || '')}" /></div>
            <div class="field"><label>Gmail Login ID</label><input value="${esc(u.email)}" disabled /></div>
            <div class="field"><label>Unique User ID</label><input value="${esc(u.userId)}" disabled /></div>
            <div class="field"><label>Phone</label><input id="pfPhone" value="${esc(u.phone || '')}" /></div>
            <div class="field"><label>UPI ID (for Bills)</label><input id="pfUpi" value="${esc(u.upiId || '')}" /></div>
            <div class="field"><label>GSTIN (Optional)</label><input id="pfGst" value="${esc(u.gstin || '')}" /></div>
            <div class="field"><label>Monthly Budget (₹)</label><input id="pfBud" type="number" value="${Number(u.monthlyBudget || 0)}" /></div>
            <div class="field full"><label>Business Address</label><textarea id="pfAddr">${esc(u.address || '')}</textarea></div>
          </div>
          <button type="submit" class="btn btn-primary">Save to Cloud</button>
        </form>
      </div>

      <div style="display:flex;flex-direction:column;gap:16px;">
        <div class="card" style="display:flex;gap:14px;align-items:center;">
          <div class="vault-orb" style="width:64px;height:64px;">${icon('cloud', 28)}</div>
          <div style="flex:1;min-width:0;">
            <span class="badge ${store.mode === 'firebase' ? 'badge-income' : 'badge-accent'}">${store.mode === 'firebase' ? '● Live Firebase Sync' : '● Demo Preview Mode'}</span>
            <h4 style="margin:6px 0 2px;">Multi-Device Cloud Sync</h4>
            <p class="card-sub" style="margin:0;">Last synced: ${relTime(state.syncedAt)} · ${state.transactions.length + state.loans.length + state.bills.length + state.tasks.length} cloud records</p>
          </div>
        </div>

        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Cloud Tools</h3>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <button class="btn btn-accent btn-block" id="openGuideBtn2">${icon('cloud', 14)} Firebase Setup Guide (Jay Patel)</button>
            <button class="btn btn-soft btn-block" id="loadSeedBtn">${icon('spark', 14)} Load Sample ₹1,00,000 Demo Data</button>
            <button class="btn btn-outline btn-block" id="backupBtn">${icon('download', 14)} Download Full Backup (JSON)</button>
            <button class="btn btn-danger btn-block" id="logoutBtn2">${icon('logout', 14)} Sign Out</button>
          </div>
        </div>

        <div class="card" style="text-align:center;">
          <div class="jp-crest" style="margin:0 auto 8px;">JP</div>
          <div class="fw-800" style="font-size:15px;">Made by Jay Patel</div>
          <div class="text-muted" style="font-size:12px;">Patel-Home · Cloud Hisab-Kitab &amp; Money Suite</div>
        </div>
      </div>
    </div>
  `;
}

/* ==================== MODALS ==================== */
function openTxModal(existing = null) {
  openModal({
    title: existing ? 'Edit Entry' : 'Add Hisab-Kitab Entry',
    bodyHtml: `
      <div class="form-grid">
        <div class="field"><label>Type</label><select id="tType"><option value="expense" ${(!existing||existing.type==='expense')?'selected':''}>Expense (Gaya −)</option><option value="income" ${existing?.type==='income'?'selected':''}>Income (Aaya +)</option></select></div>
        <div class="field"><label>Amount (₹)</label><input id="tAmt" type="number" step="0.01" value="${existing?.amount || ''}" required /></div>
        <div class="field full"><label>Title</label><input id="tTitle" value="${esc(existing?.title || '')}" placeholder="e.g. Shop rent, Client payment" required /></div>
        <div class="field"><label>Category</label><select id="tCat">${CATEGORIES.map((c)=>`<option ${(existing?.category||'Business')===c?'selected':''}>${esc(c)}</option>`).join('')}</select></div>
        <div class="field"><label>Payment Mode</label><select id="tMode">${PAYMENT_MODES.map((m)=>`<option ${(existing?.paymentMode||'UPI')===m?'selected':''}>${esc(m)}</option>`).join('')}</select></div>
        <div class="field"><label>Party</label><input id="tParty" value="${esc(existing?.partyName || '')}" /></div>
        <div class="field"><label>Date</label><input id="tDate" type="date" value="${esc(existing?.txDate || todayISO())}" /></div>
        <div class="field full"><label>Notes</label><textarea id="tNotes">${esc(existing?.notes || '')}</textarea></div>
      </div>
    `,
    footerHtml: `<button class="btn btn-outline" data-close-modal>Cancel</button><button class="btn btn-primary" id="saveTxM">Save to Cloud</button>`,
    onMount: () => {
      document.getElementById('saveTxM').onclick = async () => {
        const title = document.getElementById('tTitle').value.trim();
        const amount = round2(document.getElementById('tAmt').value);
        if (!title || amount <= 0) return toast('Enter valid title and amount', 'error');
        await store.saveTransaction({
          ...(existing ? { id: existing.id } : {}),
          type: document.getElementById('tType').value,
          title, amount,
          category: document.getElementById('tCat').value,
          paymentMode: document.getElementById('tMode').value,
          partyName: document.getElementById('tParty').value.trim(),
          txDate: document.getElementById('tDate').value,
          notes: document.getElementById('tNotes').value.trim(),
        });
        closeModal(); toast('Saved to Cloud! ✓', 'success');
      };
    },
  });
}

function openLoanModal(existing = null) {
  openModal({
    title: existing ? 'Edit Udhaar Record' : 'Add New Udhaar / Loan',
    bodyHtml: `
      <div class="form-grid">
        <div class="field full"><label>Type</label><select id="lnDir"><option value="borrowed" ${(!existing||existing.direction==='borrowed')?'selected':''}>Liya Hai — I Borrowed (Wapas Dena Hai)</option><option value="lent" ${existing?.direction==='lent'?'selected':''}>Diya Hai — I Lent (Wapas Lena Hai)</option></select></div>
        <div class="field"><label>Person Name</label><input id="lnName" value="${esc(existing?.personName || '')}" placeholder="e.g. Ramesh Patel" required /></div>
        <div class="field"><label>Phone</label><input id="lnPh" value="${esc(existing?.phone || '')}" /></div>
        <div class="field"><label>Amount (₹)</label><input id="lnAmt" type="number" value="${existing?.principalAmount || ''}" placeholder="100000" required /></div>
        <div class="field"><label>Due Date</label><input id="lnDue" type="date" value="${esc(existing?.dueDate || '')}" /></div>
        <div class="field full"><label>Notes / Reason</label><textarea id="lnNote">${esc(existing?.notes || '')}</textarea></div>
      </div>
    `,
    footerHtml: `<button class="btn btn-outline" data-close-modal>Cancel</button><button class="btn btn-primary" id="saveLnM">Save Udhaar</button>`,
    onMount: () => {
      document.getElementById('saveLnM').onclick = async () => {
        const personName = document.getElementById('lnName').value.trim();
        const principalAmount = round2(document.getElementById('lnAmt').value);
        if (!personName || principalAmount <= 0) return toast('Enter person & amount', 'error');
        await store.saveLoan({
          ...(existing || { payments: [], startDate: todayISO(), interestRate: 0 }),
          direction: document.getElementById('lnDir').value,
          personName, principalAmount,
          phone: document.getElementById('lnPh').value.trim(),
          dueDate: document.getElementById('lnDue').value,
          notes: document.getElementById('lnNote').value.trim(),
        });
        closeModal(); toast('Udhaar saved to Cloud! ✓', 'success');
      };
    },
  });
}

function openLoanPayModal(rawLoan) {
  const loan = enrichLoan(rawLoan);
  openModal({
    title: `${loan.direction === 'borrowed' ? 'Pay Part to' : 'Receive from'} ${loan.personName}`,
    bodyHtml: `
      <div style="padding:12px;border-radius:10px;background:var(--surface-alt);border:1px solid var(--border);margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;">
        <div><div class="text-muted" style="font-size:12px;">Original: ${fmtINR(loan.principalAmount)} · Paid: ${fmtINR(loan.paidAmount)}</div><div class="fw-800">Pending: <span class="mono text-danger">${fmtINR(loan.pendingAmount)}</span></div></div>
        <button type="button" class="btn btn-soft btn-sm" id="fillAllBtn">Pay Full</button>
      </div>
      <div class="form-grid">
        <div class="field"><label>Amount (₹)</label><input id="lpAmt" type="number" step="0.01" max="${loan.pendingAmount}" placeholder="15000" /></div>
        <div class="field"><label>Date</label><input id="lpDate" type="date" value="${todayISO()}" /></div>
        <div class="field full"><label>Mode</label><select id="lpMode">${PAYMENT_MODES.map((m)=>`<option>${m}</option>`).join('')}</select></div>
        <div class="field full"><label>Note</label><input id="lpNote" placeholder="Installment note" /></div>
      </div>
      <label class="checkbox-row"><input id="lpSync" type="checkbox" checked /> Also add to Hisab-Kitab Ledger automatically</label>
      <div id="lpPrev" style="font-size:13px;font-weight:700;color:var(--purple);"></div>
    `,
    footerHtml: `<button class="btn btn-outline" data-close-modal>Cancel</button><button class="btn btn-danger" id="saveLpM">Save Payment</button>`,
    onMount: () => {
      const inp = document.getElementById('lpAmt');
      const prev = document.getElementById('lpPrev');
      const upd = () => {
        const v = Number(inp.value) || 0;
        const left = Math.max(0, loan.pendingAmount - v);
        prev.textContent = v > 0 ? (left <= 0.01 ? 'FULLY SETTLED! 🎉' : `Ab baki rahega: ${fmtINR(left)}`) : '';
      };
      inp.oninput = upd;
      document.getElementById('fillAllBtn').onclick = () => { inp.value = loan.pendingAmount; upd(); };
      document.getElementById('saveLpM').onclick = async () => {
        const amt = round2(inp.value);
        if (amt <= 0 || amt > loan.pendingAmount + 0.01) return toast('Enter valid amount up to ' + fmtINR(loan.pendingAmount), 'error');
        await store.addLoanPayment(rawLoan, { amount: amt, paymentDate: document.getElementById('lpDate').value, paymentMode: document.getElementById('lpMode').value, notes: document.getElementById('lpNote').value.trim() }, document.getElementById('lpSync').checked);
        state.loanExpanded.add(rawLoan.id);
        closeModal(); toast('Payment saved to Cloud! ✓', 'success');
      };
    },
  });
}

function openBillModal() {
  let items = [{ description: '', qty: 1, rate: 0 }];
  openModal({
    title: 'Create GST Bill / Invoice', wide: true,
    bodyHtml: `
      <div class="form-grid">
        <div class="field"><label>Customer Name</label><input id="bCust" placeholder="Sharma Traders" required /></div>
        <div class="field"><label>Phone</label><input id="bPh" /></div>
        <div class="field"><label>Address</label><input id="bAddr" /></div>
        <div class="field"><label>Due Date</label><input id="bDue" type="date" value="${todayISO()}" /></div>
      </div>
      <div style="margin:10px 0;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong>Items</strong><button type="button" class="btn btn-soft btn-sm" id="addRowBtn">+ Add Row</button></div>
        <div id="liWrap"></div>
      </div>
      <div class="form-grid">
        <div class="field"><label>Discount (₹)</label><input id="bDisc" type="number" value="0" /></div>
        <div class="field"><label>GST %</label><select id="bTax"><option value="0">0%</option><option value="5">5%</option><option value="12">12%</option><option value="18" selected>18%</option><option value="28">28%</option></select></div>
        <div class="field"><label>Paid Advance (₹)</label><input id="bPaid" type="number" value="0" /></div>
        <div class="field"><label>Notes</label><input id="bNote" value="${esc(state.user.upiId ? 'UPI: ' + state.user.upiId : 'Thank you!')}" /></div>
      </div>
      <div id="bLive" style="padding:10px 14px;border-radius:10px;background:var(--surface-alt);border:1px solid var(--border);font-size:13px;"></div>
    `,
    footerHtml: `<button class="btn btn-outline" data-close-modal>Cancel</button><button class="btn btn-primary" id="saveBillM">Generate Invoice</button>`,
    onMount: () => {
      const wrap = document.getElementById('liWrap');
      const live = document.getElementById('bLive');
      const upd = () => {
        const sub = items.reduce((s, it) => s + (Number(it.qty)||0)*(Number(it.rate)||0), 0);
        const disc = Math.min(sub, Math.max(0, Number(document.getElementById('bDisc').value)||0));
        const pct = Number(document.getElementById('bTax').value)||0;
        const tax = round2((sub - disc) * pct / 100);
        live.innerHTML = `Subtotal <strong class="mono">${fmtINR(sub)}</strong> · GST (${pct}%) <strong class="mono">${fmtINR(tax)}</strong> · Grand Total <strong class="mono text-accent">${fmtINR(sub - disc + tax)}</strong>`;
      };
      const draw = () => {
        wrap.innerHTML = items.map((it, i) => `
          <div class="line-item-row">
            <input placeholder="Description" value="${esc(it.description)}" data-li="d:${i}" />
            <input type="number" min="1" value="${it.qty}" data-li="q:${i}" />
            <input type="number" min="0" placeholder="Rate ₹" value="${it.rate||''}" data-li="r:${i}" />
            <div class="mono fw-700" style="text-align:right;font-size:12.5px;">${fmtINR((it.qty||0)*(it.rate||0))}</div>
            <button type="button" class="icon-btn danger" data-lid="${i}">${icon('trash',13)}</button>
          </div>
        `).join('');
        wrap.querySelectorAll('[data-li]').forEach((el) => el.oninput = () => {
          const [f, idx] = el.dataset.li.split(':');
          if (f==='d') items[idx].description = el.value;
          if (f==='q') items[idx].qty = Number(el.value)||0;
          if (f==='r') items[idx].rate = Number(el.value)||0;
          upd();
        });
        wrap.querySelectorAll('[data-lid]').forEach((el) => el.onclick = () => { if (items.length > 1) { items.splice(Number(el.dataset.lid), 1); draw(); } });
        upd();
      };
      draw();
      document.getElementById('addRowBtn').onclick = () => { items.push({ description: '', qty: 1, rate: 0 }); draw(); };
      document.getElementById('bDisc').oninput = upd;
      document.getElementById('bTax').onchange = upd;
      document.getElementById('saveBillM').onclick = async () => {
        const cust = document.getElementById('bCust').value.trim();
        const valid = items.filter((it) => it.description.trim() && it.qty > 0);
        if (!cust || !valid.length) return toast('Enter customer and at least 1 item', 'error');
        const sub = round2(valid.reduce((s, it) => s + it.qty * it.rate, 0));
        const disc = Math.min(sub, Math.max(0, round2(document.getElementById('bDisc').value)));
        const taxPct = Number(document.getElementById('bTax').value) || 0;
        const tax = round2((sub - disc) * taxPct / 100);
        const tot = round2(sub - disc + tax);
        const paid = Math.min(tot, Math.max(0, round2(document.getElementById('bPaid').value)));
        const saved = await store.saveBill({
          invoiceNumber: `INV-${new Date().getFullYear()}-${String(state.bills.length + 1).padStart(3, '0')}`,
          customerName: cust, customerPhone: document.getElementById('bPh').value.trim(), customerAddress: document.getElementById('bAddr').value.trim(),
          billDate: todayISO(), dueDate: document.getElementById('bDue').value, items: valid,
          discountValue: disc, taxPercent: taxPct, subtotal: sub, discountAmount: disc, taxAmount: tax, totalAmount: tot, paidAmount: paid,
          status: paid >= tot - 0.01 ? 'paid' : (paid > 0 ? 'partial' : 'pending'), notes: document.getElementById('bNote').value.trim(),
        });
        if (paid > 0) await store.saveTransaction({ type: 'income', title: `Bill ${saved.invoiceNumber} — ${cust}`, amount: paid, category: 'Business', paymentMode: 'UPI', partyName: cust, txDate: todayISO(), notes: 'Invoice payment' });
        closeModal(); toast('Invoice created & synced! ✓', 'success');
        openBillPreview(saved);
      };
    },
  });
}

function openBillPreview(b) {
  const u = state.user;
  const pend = Math.max(0, round2((b.totalAmount || 0) - (b.paidAmount || 0)));
  openModal({
    title: `Invoice · ${b.invoiceNumber}`, wide: true,
    bodyHtml: `
      <div class="invoice-sheet" id="printInvoiceArea">
        <div class="invoice-head">
          <div>
            <div style="font-size:21px;font-weight:800;color:#7c3aed;">${esc(u.businessName || u.fullName)}</div>
            <div style="font-size:12.5px;color:#514273;">${esc(u.address || '')}${u.phone ? `<br/>${esc(u.phone)}` : ''}${u.gstin ? `<br/>GSTIN: <strong>${esc(u.gstin)}</strong>` : ''}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:11px;font-weight:800;letter-spacing:0.08em;color:#7c6f9c;">TAX INVOICE</div>
            <div class="mono" style="font-size:18px;font-weight:800;color:#22163d;">${esc(b.invoiceNumber)}</div>
            <div style="font-size:12px;color:#514273;">Date: ${fmtDate(b.billDate)}<br/>Due: ${fmtDate(b.dueDate)}</div>
          </div>
        </div>
        <div class="invoice-parties">
          <div><div style="font-size:11px;font-weight:700;color:#7c6f9c;text-transform:uppercase;">Bill To</div><div style="font-size:15px;font-weight:800;">${esc(b.customerName)}</div><div style="color:#514273;">${esc(b.customerAddress || '')}${b.customerPhone ? `<br/>${esc(b.customerPhone)}` : ''}</div></div>
          <div style="text-align:right;"><div style="font-size:11px;font-weight:700;color:#7c6f9c;text-transform:uppercase;">Status</div><div style="font-size:15px;font-weight:800;color:${pend<=0.01?'#0d9488':'#e11d48'};">${pend<=0.01?'PAID':'PENDING'}</div>${u.upiId?`<div style="font-size:12px;color:#514273;">UPI: <strong class="mono">${esc(u.upiId)}</strong></div>`:''}</div>
        </div>
        <table class="data-table">
          <thead><tr><th>Item</th><th style="text-align:right;">Qty</th><th style="text-align:right;">Rate</th><th style="text-align:right;">Total</th></tr></thead>
          <tbody>${(b.items||[]).map((it)=>`<tr><td>${esc(it.description)}</td><td class="mono" style="text-align:right;">${it.qty}</td><td class="mono" style="text-align:right;">${fmtINR(it.rate)}</td><td class="mono fw-700" style="text-align:right;">${fmtINR(it.qty*it.rate)}</td></tr>`).join('')}</tbody>
        </table>
        <div class="invoice-totals">
          <div class="invoice-total-row"><span>Subtotal</span><span class="mono">${fmtINR(b.subtotal, true)}</span></div>
          ${b.discountAmount > 0 ? `<div class="invoice-total-row"><span>Discount</span><span class="mono">−${fmtINR(b.discountAmount, true)}</span></div>` : ''}
          <div class="invoice-total-row"><span>GST (${b.taxPercent}%)</span><span class="mono">${fmtINR(b.taxAmount, true)}</span></div>
          <div class="invoice-total-row grand"><span>Grand Total</span><span class="mono">${fmtINR(b.totalAmount, true)}</span></div>
          <div class="invoice-total-row" style="color:#0d9488;"><span>Paid</span><span class="mono">${fmtINR(b.paidAmount, true)}</span></div>
          <div class="invoice-total-row" style="color:#e11d48;font-weight:700;"><span>Balance Due</span><span class="mono">${fmtINR(pend, true)}</span></div>
        </div>
        <div style="margin-top:22px;padding-top:10px;border-top:1px dashed #d4c6f2;display:flex;justify-content:space-between;font-size:11.5px;color:#7c6f9c;">
          <span>${esc(b.notes || '')}</span>
          <span>Powered by <strong style="color:#5b21b6;">Patel-Home</strong> · Crafted by <strong>Jay Patel</strong></span>
        </div>
      </div>
    `,
    footerHtml: `<button class="btn btn-outline no-print" data-close-modal>Close</button><button class="btn btn-primary no-print" id="prtBtn">${icon('print', 14)} Print / Save PDF</button>`,
    onMount: () => { document.getElementById('prtBtn').onclick = () => window.print(); },
  });
}

function openTaskModal() {
  openModal({
    title: 'Add Task / Due Reminder',
    bodyHtml: `
      <div class="form-grid">
        <div class="field full"><label>Task Title</label><input id="tkT" placeholder="e.g. Pay rent / Call supplier" required /></div>
        <div class="field"><label>Due Date</label><input id="tkD" type="date" value="${todayISO()}" /></div>
        <div class="field"><label>Priority</label><select id="tkP"><option value="high">High</option><option value="medium" selected>Medium</option><option value="low">Low</option></select></div>
        <div class="field"><label>Category</label><select id="tkC"><option>Payment</option><option>Follow-up</option><option>Business</option><option>Personal</option></select></div>
        <div class="field"><label>Amount ₹ (Optional)</label><input id="tkA" type="number" value="0" /></div>
        <div class="field full"><label>Details</label><textarea id="tkDesc"></textarea></div>
      </div>
    `,
    footerHtml: `<button class="btn btn-outline" data-close-modal>Cancel</button><button class="btn btn-primary" id="saveTkM">Save Task</button>`,
    onMount: () => {
      document.getElementById('saveTkM').onclick = async () => {
        const title = document.getElementById('tkT').value.trim();
        if (!title) return toast('Enter task title', 'error');
        await store.saveTask({ title, dueDate: document.getElementById('tkD').value, priority: document.getElementById('tkP').value, category: document.getElementById('tkC').value, linkedAmount: Number(document.getElementById('tkA').value)||0, description: document.getElementById('tkDesc').value.trim(), completed: false });
        closeModal(); toast('Task added to Cloud! ✓', 'success');
      };
    },
  });
}

/* ==================== MAIN SHELL ==================== */
function render() {
  if (!state.ready) return;
  if (!state.user) return renderAuth();

  const st = computeStats();
  const meta = {
    dashboard: { t: `Namaste, ${(state.user.fullName || 'Jay').split(' ')[0]} 👋`, s: 'Patel-Home cloud overview — synced live across your devices' },
    loans: { t: 'Udhaar / Loan Tracker', s: 'Wapas dena hai highlight, ring gauges & partial repayments' },
    ledger: { t: 'Hisab-Kitab Ledger', s: 'Income & expense cloud register with CSV export' },
    bills: { t: 'GST Bill & Invoice Maker', s: 'Generate branded invoices & save PDFs' },
    tasks: { t: 'Tasks & Unified Dues', s: 'Never miss a payment or follow-up' },
    analytics: { t: 'Money Health Survey', s: 'Charts, financial score & personalized recommendations' },
    settings: { t: 'Cloud Settings & Firebase', s: 'Profile, multi-device status, backups & branding' },
  }[state.view];

  const navItems = [
    { id: 'dashboard', label: 'Overview', icon: 'home' },
    { id: 'loans', label: 'Udhaar / Loans', icon: 'rupee', badge: st.loans.filter((l) => !l.isSettled && l.direction === 'borrowed').length },
    { id: 'ledger', label: 'Hisab-Kitab', icon: 'ledger' },
    { id: 'bills', label: 'Bill Maker', icon: 'bill' },
    { id: 'tasks', label: 'Tasks & Dues', icon: 'task', badge: st.overdueCount },
    { id: 'analytics', label: 'Money Survey', icon: 'chart' },
    { id: 'settings', label: 'Cloud Settings', icon: 'settings' },
  ];

  let bodyHtml = '';
  if (state.view === 'dashboard') bodyHtml = renderDashboard(st);
  else if (state.view === 'loans') bodyHtml = renderLoans(st);
  else if (state.view === 'ledger') bodyHtml = renderLedger();
  else if (state.view === 'bills') bodyHtml = renderBills(st);
  else if (state.view === 'tasks') bodyHtml = renderTasks(st);
  else if (state.view === 'analytics') bodyHtml = renderAnalytics(st);
  else if (state.view === 'settings') bodyHtml = renderSettings();

  document.getElementById('appRoot').innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="sidebar-brand">
          <div class="brand-row">
            <div class="jp-crest">JP</div>
            <div><div class="brand-name">Patel-Home</div><div class="brand-tag">by Jay Patel</div></div>
          </div>
        </div>
        <nav class="nav-list">
          ${navItems.map((n) => `<button class="nav-item ${state.view===n.id?'active':''}" data-nav="${n.id}">${icon(n.icon, 18)}<span>${n.label}</span>${n.badge>0?`<span class="nav-badge">${n.badge}</span>`:''}</button>`).join('')}
        </nav>
        <div class="sidebar-footer">
          <div class="cloud-pill ${store.mode === 'demo' ? 'demo' : ''}"><span class="pulse-dot"></span>${store.mode === 'firebase' ? 'Firebase Live Sync' : 'Demo · Connect Firebase'}</div>
          <div class="user-chip">
            <div class="avatar">${esc(initials(state.user.fullName))}</div>
            <div class="user-chip-info">
              <div class="user-chip-name">${esc(state.user.fullName)}</div>
              <div class="user-chip-sub">${esc(state.user.email)}</div>
            </div>
            <button class="icon-btn" id="sbLogout" title="Sign out" style="color:var(--sidebar-muted);">${icon('logout', 15)}</button>
          </div>
          <div class="maker-footer">Crafted with pride by <strong>Jay Patel</strong></div>
        </div>
      </aside>

      <div class="main-area">
        ${store.mode === 'demo' ? `
          <div class="setup-strip">
            <span><strong>Demo Preview Mode:</strong> Apna Google Firebase project connect karne ke liye <code>public/js/firebase-config.js</code> me config paste karein.</span>
            <button class="btn btn-primary btn-sm" id="stripGuideBtn">Setup Guide</button>
          </div>
        ` : ''}
        <header class="topbar">
          <div class="topbar-title"><h2>${esc(meta.t)}</h2><p>${esc(meta.s)}</p></div>
          <div class="topbar-actions">
            <button type="button" class="icon-btn mobile-only" data-nav="settings" title="Settings &amp; Account" aria-label="Settings">${icon('settings', 17)}</button>
            <button type="button" class="icon-btn" id="themeToggle" title="Toggle Light / Dark theme" aria-label="Toggle theme">${icon(state.dark ? 'sun' : 'moon', 17)}</button>
            <button type="button" class="btn btn-outline btn-sm" id="topLoanBtn">${icon('plus', 13)} Udhaar</button>
            <button type="button" class="btn btn-primary btn-sm" id="topTxBtn">${icon('plus', 13)} Entry</button>
          </div>
        </header>
        <main class="content">
          ${bodyHtml}
          <footer class="page-brand-footer">
            <span><strong>Patel-Home</strong> — Smart Hisab-Kitab &amp; Money Cloud · <span class="safe-inline">${icon('shield', 12)} Private UID-Locked Security</span></span>
            <span class="maker-pill light">${icon('spark', 11)} Maker &amp; Creator: Jay Patel</span>
          </footer>
        </main>
      </div>

      <nav class="mobile-nav" aria-label="Mobile Navigation">
        ${navItems.slice(0, 5).map((n) => `<button type="button" class="${state.view===n.id?'active':''}" data-nav="${n.id}">${icon(n.icon, 19)}<span>${esc(n.label.split(' ')[0])}</span></button>`).join('')}
        <button type="button" class="${state.view==='analytics'?'active':''}" data-nav="analytics">${icon('chart', 19)}<span>Survey</span></button>
      </nav>
    </div>
  `;

  bindEvents(st);
}

function bindEvents(st) {
  document.querySelectorAll('[data-nav]').forEach((b) => b.onclick = () => { state.view = b.dataset.nav; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  document.getElementById('themeToggle').onclick = () => { state.dark = !state.dark; try { localStorage.setItem('ph_theme', state.dark ? 'dark' : 'light'); } catch {} document.body.classList.toggle('theme-dark', state.dark); render(); };
  document.getElementById('stripGuideBtn')?.addEventListener('click', openFirebaseGuideModal);
  document.getElementById('openGuideBtn2')?.addEventListener('click', openFirebaseGuideModal);
  document.getElementById('topTxBtn').onclick = () => openTxModal();
  document.getElementById('topLoanBtn').onclick = () => openLoanModal();
  document.getElementById('dashAddTxBtn')?.addEventListener('click', () => openTxModal());
  document.getElementById('dashAddLoanBtn')?.addEventListener('click', () => openLoanModal());
  const doOut = () => safeRun(async () => { await store.logout(); toast('Signed out safely.'); });
  document.getElementById('sbLogout').onclick = doOut;
  document.getElementById('logoutBtn2')?.addEventListener('click', doOut);

  // Loans
  document.getElementById('addLoanBtn')?.addEventListener('click', () => openLoanModal());
  document.querySelectorAll('[data-lf]').forEach((b) => b.onclick = () => { state.loanFilter = b.dataset.lf; render(); });
  document.getElementById('loanSearch')?.addEventListener('input', (e) => {
    const pos = e.target.selectionStart ?? e.target.value.length;
    state.loanSearch = e.target.value;
    render();
    const el = document.getElementById('loanSearch');
    if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch {} }
  });
  document.querySelectorAll('[data-pay-loan]').forEach((b) => b.onclick = () => { const l = state.loans.find((x) => x.id === b.dataset.payLoan); if (l) openLoanPayModal(l); });
  document.querySelectorAll('[data-tog-loan]').forEach((b) => b.onclick = () => { const id = b.dataset.togLoan; if (state.loanExpanded.has(id)) state.loanExpanded.delete(id); else state.loanExpanded.add(id); render(); });
  document.querySelectorAll('[data-edit-loan]').forEach((b) => b.onclick = () => { const l = state.loans.find((x) => x.id === b.dataset.editLoan); if (l) openLoanModal(l); });
  document.querySelectorAll('[data-del-loan]').forEach((b) => b.onclick = () => safeRun(async () => { if (confirm('Delete this udhaar record?')) { await store.deleteLoan(b.dataset.delLoan); toast('Deleted.'); } }));
  document.querySelectorAll('[data-del-lp]').forEach((b) => b.onclick = () => safeRun(async () => {
    const [lid, pid] = b.dataset.delLp.split(':');
    const l = state.loans.find((x) => x.id === lid);
    if (l && confirm('Undo this partial payment?')) { await store.removeLoanPayment(l, pid); toast('Payment undone!'); }
  }));
  document.querySelectorAll('[data-copy-loan]').forEach((b) => b.onclick = async () => {
    const l = st.loans.find((x) => x.id === b.dataset.copyLoan);
    if (!l) return;
    const msg = `Patel-Home Update (by Jay Patel): ${l.personName} — Total ${fmtINR(l.principalAmount)}, Paid ${fmtINR(l.paidAmount)}, Pending Baki ${fmtINR(l.pendingAmount)}.`;
    try { await navigator.clipboard.writeText(msg); toast('WhatsApp reminder copied!', 'success'); } catch { toast(msg); }
  });

  // Ledger
  document.getElementById('addTxBtn')?.addEventListener('click', () => openTxModal());
  document.getElementById('txQ')?.addEventListener('input', (e) => {
    const pos = e.target.selectionStart ?? e.target.value.length;
    state.txFilters.q = e.target.value;
    render();
    const el = document.getElementById('txQ');
    if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch {} }
  });
  document.getElementById('txType')?.addEventListener('change', (e) => { state.txFilters.type = e.target.value; render(); });
  document.getElementById('txCat')?.addEventListener('change', (e) => { state.txFilters.category = e.target.value; render(); });
  document.getElementById('txMon')?.addEventListener('change', (e) => { state.txFilters.month = e.target.value; render(); });
  document.querySelectorAll('[data-edit-tx]').forEach((b) => b.onclick = () => { const tx = state.transactions.find((x) => x.id === b.dataset.editTx); if (tx) openTxModal(tx); });
  document.querySelectorAll('[data-del-tx]').forEach((b) => b.onclick = () => safeRun(async () => { if (confirm('Delete entry?')) { await store.deleteTransaction(b.dataset.delTx); toast('Entry deleted.'); } }));
  document.getElementById('csvBtn')?.addEventListener('click', () => {
    const rows = getFilteredTx();
    const csv = ['Date,Type,Title,Category,Party,Mode,Amount']
      .concat(rows.map((r) => [r.txDate, r.type, r.title, r.category, r.partyName || '', r.paymentMode || '', r.amount].map(csvCell).join(',')))
      .join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `Patel-Home-Ledger-${todayISO()}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('CSV exported safely!', 'success');
  });

  // Bills
  document.getElementById('newBillBtn')?.addEventListener('click', openBillModal);
  document.querySelectorAll('[data-view-bill]').forEach((b) => b.onclick = () => { const bl = st.bills.find((x) => x.id === b.dataset.viewBill); if (bl) openBillPreview(bl); });
  document.querySelectorAll('[data-pay-bill]').forEach((b) => b.onclick = () => safeRun(async () => {
    const bl = st.bills.find((x) => x.id === b.dataset.payBill); if (!bl) return;
    const rem = bl.pendingAmount;
    await store.saveBill({ ...bl, paidAmount: bl.totalAmount, status: 'paid' });
    await store.saveTransaction({ type: 'income', title: `Bill ${bl.invoiceNumber} — ${bl.customerName}`, amount: rem, category: 'Business', paymentMode: 'UPI', partyName: bl.customerName, txDate: todayISO(), notes: 'Full invoice payment' });
    toast('Bill marked paid & synced to ledger!', 'success');
  }));
  document.querySelectorAll('[data-del-bill]').forEach((b) => b.onclick = () => safeRun(async () => { if (confirm('Delete bill?')) { await store.deleteBill(b.dataset.delBill); toast('Bill deleted.'); } }));

  // Tasks
  document.getElementById('addTaskBtn')?.addEventListener('click', openTaskModal);
  document.querySelectorAll('[data-tf]').forEach((b) => b.onclick = () => { state.taskFilter = b.dataset.tf; render(); });
  document.querySelectorAll('[data-tog-task]').forEach((b) => b.onclick = () => safeRun(async () => { const t = state.tasks.find((x) => x.id === b.dataset.togTask); if (t) await store.saveTask({ ...t, completed: !t.completed }); }));
  document.querySelectorAll('[data-del-task]').forEach((b) => b.onclick = () => safeRun(async () => { if (confirm('Delete task?')) await store.deleteTask(b.dataset.delTask); }));

  // Survey
  document.querySelectorAll('[data-sq]').forEach((b) => b.onclick = () => { const [k, v] = b.dataset.sq.split(':'); state.surveyDraft[k] = Number(v); render(); });
  document.getElementById('saveSurveyBtn')?.addEventListener('click', () => safeRun(async () => {
    const vals = Object.values(state.surveyDraft).map(Number);
    let score = Math.round((vals.reduce((a, b) => a + b, 0) / (vals.length * 4)) * 100);
    score = Math.max(15, Math.min(100, score - st.overdueCount * 4 + (st.savingsRate >= 25 ? 4 : 0)));
    const grade = score >= 82 ? 'Excellent' : score >= 65 ? 'Healthy' : score >= 45 ? 'Needs Focus' : 'Critical';
    const recs = [];
    if (st.pendingToPay > 0) recs.push({ title: `Clear Pending Udhaar (${fmtINR(st.pendingToPay)})`, detail: 'Weekly ya monthly chhote installments set karein taaki pending jaldi zero ho.', priority: 'high' });
    if (state.surveyDraft.emergencyFund <= 2) recs.push({ title: 'Build a 3-Month Emergency Reserve', detail: '3 mahine ka essential expense ek alag savings account me rakhein.', priority: 'high' });
    if (state.surveyDraft.savingsHabit <= 2) recs.push({ title: 'Follow the 50/30/20 Rule', detail: 'Har income ka 20% aate hi alag save karein.', priority: 'medium' });
    if (!recs.length) recs.push({ title: 'Keep Your Great Financial Streak!', detail: 'Regular tracking se aap strong financial position maintain kar rahe hain.', priority: 'low' });
    await store.saveSurvey({ answers: { ...state.surveyDraft }, score, grade, recommendations: recs });
    toast(`Survey Score saved to Cloud: ${score}/100 (${grade})`, 'success');
  }));

  // Settings
  document.getElementById('profForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    safeRun(async () => {
      await store.updateProfile({
        fullName: document.getElementById('pfName').value.trim(),
        businessName: document.getElementById('pfBiz').value.trim(),
        phone: document.getElementById('pfPhone').value.trim(),
        upiId: document.getElementById('pfUpi').value.trim(),
        gstin: document.getElementById('pfGst').value.trim().toUpperCase(),
        monthlyBudget: Math.max(0, Number(document.getElementById('pfBud').value) || 0),
        address: document.getElementById('pfAddr').value.trim(),
      });
      toast('Profile synced to Cloud! ✓', 'success');
    });
  });
  document.getElementById('loadSeedBtn')?.addEventListener('click', () => safeRun(async () => {
    if (!confirm('Load sample ₹1,00,000 Udhaar, ledger, bills & tasks demo data into your account?')) return;
    await store.loadSampleDataIntoCloud();
    toast('Sample demo data loaded to Cloud! 🎉', 'success');
  }));
  document.getElementById('backupBtn')?.addEventListener('click', () => {
    const payload = { app: 'Patel-Home by Jay Patel', exportedAt: new Date().toISOString(), user: state.user, transactions: state.transactions, loans: state.loans, tasks: state.tasks, bills: state.bills, surveys: state.surveys };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `Patel-Home-Backup-${todayISO()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Backup JSON downloaded!', 'success');
  });
}

/* ==================== BOOT ==================== */
store.init(
  (user) => {
    state.user = user;
    state.ready = true;
    render();
  },
  (payload) => {
    if (payload.profile) state.user = payload.profile;
    state.transactions = payload.transactions || [];
    state.loans = payload.loans || [];
    state.tasks = payload.tasks || [];
    state.bills = payload.bills || [];
    state.surveys = payload.surveys || [];
    state.syncedAt = payload.syncedAt;
    if (state.surveys[0]?.answers) state.surveyDraft = { ...state.surveyDraft, ...state.surveys[0].answers };
    render();
  }
);

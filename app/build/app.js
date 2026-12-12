'use strict';
/* KAMiO – نظام المبيعات والمخزون (نسخة مُصحَّحة تعمل دون إنترنت) */

// ---------- helpers ----------
const N = window.Native || {};
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const sid = (s) => String(s ?? '').replace(/[^\w-]/g, '');
const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const formatMoney = (n) => round2(n || 0).toFixed(2);
const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pad = (n) => String(n).padStart(2, '0');
const localDay = (d = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
const ARABIC_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
function formatArabicDate(d = new Date()) { const x = new Date(d); return `${x.getDate()} ${ARABIC_MONTHS[x.getMonth()]} ${x.getFullYear()}`; }
function formatDateTime(d) { const x = new Date(d); return `${formatArabicDate(x)} ${pad(x.getHours())}:${pad(x.getMinutes())}`; }
const safeCreateIcons = () => { try { window.lucide && lucide.createIcons(); } catch (e) {} };

function showToast(message, type = 'success') {
  const host = $('toast-host'); if (!host) return;
  const el = document.createElement('div');
  const color = type === 'error' ? 'bg-brandRed' : type === 'warn' ? 'bg-brandOrange' : 'bg-brandGreen';
  el.className = `${color} text-white text-sm font-bold px-4 py-2.5 rounded-2xl shadow-xl max-w-sm text-center transition-all duration-300 opacity-0 -translate-y-2`;
  el.textContent = message;
  host.appendChild(el);
  requestAnimationFrame(() => { el.classList.remove('opacity-0', '-translate-y-2'); });
  setTimeout(() => { el.classList.add('opacity-0'); setTimeout(() => el.remove(), 300); }, 2600);
}
function confirmDialog(title, text, onOk, okLabel = 'تأكيد') {
  $('confirm-title').textContent = title; $('confirm-text').textContent = text;
  const ok = $('confirm-ok'); ok.textContent = okLabel;
  ok.onclick = () => { closeModal('modal-confirm'); onOk(); };
  openModal('modal-confirm');
}

// ---------- state ----------
const STORAGE_KEY = 'tajir_pos_app_v1';
function makeDefaultState() {
  return {
    user: { username: 'التاجر', pinHash: null, pinSalt: null, pinIsDefault: true, logo: null, biometricEnabled: false },
    settings: { darkMode: null, storeName: 'متجر البركة للمبيعات', paperSize: '80mm', storeFooter: 'شكراً لتسوقكم معنا!', printerAddress: '', printerName: '' },
    customers: [
      { id: 'c1', partyType: 'customer', name: 'أحمد بن علي', phone: '0550123456', address: 'حي النصر، وسط المدينة', allowDebt: true, debtLimit: 50000, debt: 1500 },
      { id: 'c2', partyType: 'customer', name: 'خالد محمود', phone: '0661987654', address: 'الحي الغربي', allowDebt: false, debtLimit: 0, debt: 0 },
      { id: 's1', partyType: 'supplier', name: 'شركة البركة للتوزيع', phone: '0770112233', address: 'المنطقة الصناعية', allowDebt: true, debtLimit: 0, debt: 4200 },
    ],
    products: [
      { id: 'p1', barcode: '2000000000017', category: 'مواد غذائية', name: 'سكر أبيض 1 كغ', buyPrice: 90, qty: 50, price1: 110, price2: 105, price3: 100 },
      { id: 'p2', barcode: '2000000000024', category: 'مواد غذائية', name: 'زيت نباتي 2 لتر', buyPrice: 240, qty: 30, price1: 280, price2: 270, price3: 260 },
      { id: 'p3', barcode: '2000000000031', category: 'مشروبات', name: 'قهوة مطحونة 250 غ', buyPrice: 300, qty: 25, price1: 360, price2: 345, price3: 330 },
      { id: 'p4', barcode: '2000000000048', category: 'ألبان', name: 'حليب مجفف 500 غ', buyPrice: 420, qty: 18, price1: 480, price2: 465, price3: 450 },
    ],
    invoices: [], transactions: [],
  };
}
function sanitizeState(raw) {
  const d = makeDefaultState();
  const s = raw && typeof raw === 'object' ? raw : {};
  const out = {
    user: { ...d.user, ...(s.user || {}) }, settings: { ...d.settings, ...(s.settings || {}) },
    customers: Array.isArray(s.customers) ? s.customers : d.customers, products: Array.isArray(s.products) ? s.products : d.products,
    invoices: Array.isArray(s.invoices) ? s.invoices : [], transactions: Array.isArray(s.transactions) ? s.transactions : [],
  };
  out.customers = out.customers.filter((c) => c && c.id).map((c) => ({ partyType: 'customer', phone: '', address: '', allowDebt: true, debtLimit: 0, debt: 0, ...c, id: sid(c.id), name: String(c.name || ''), debt: num(c.debt) }));
  out.products = out.products.filter((p) => p && p.id).map((p) => ({ barcode: '', category: '', buyPrice: 0, qty: 0, price1: 0, price2: 0, price3: 0, ...p, id: sid(p.id), name: String(p.name || ''), qty: num(p.qty) }));
  out.invoices = out.invoices.filter((i) => i && i.id).map((i) => ({ ...i, id: sid(i.id), customerId: i.customerId ? sid(i.customerId) : null, items: Array.isArray(i.items) ? i.items : [] }));
  out.transactions = out.transactions.filter((t) => t && t.id).map((t) => ({ ...t, id: sid(t.id), customerId: sid(t.customerId), invoiceId: t.invoiceId ? sid(t.invoiceId) : undefined }));
  if (out.settings.darkMode !== true && out.settings.darkMode !== false) out.settings.darkMode = null;
  return out;
}
let appState = null;
function readLocal() { try { const r = localStorage.getItem(STORAGE_KEY); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
let mirrorTimer = null;
function saveState() {
  try {
    const json = JSON.stringify(appState);
    localStorage.setItem(STORAGE_KEY, json);
    clearTimeout(mirrorTimer);
    mirrorTimer = setTimeout(() => { N.writeMirror && N.writeMirror(json).catch(() => {}); }, 400);
  } catch (e) { showToast('تعذر حفظ البيانات على الجهاز', 'error'); }
  updateDashboardStats();
}

// ---------- theme ----------
const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
const isDark = () => (appState.settings.darkMode === null ? !!(media && media.matches) : appState.settings.darkMode);
function applyTheme() {
  const dark = isDark();
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  const st = $('settings-theme-status'); if (st) st.textContent = dark ? 'الوضع الداكن مفعل' : 'الوضع الفاتح مفعل';
  ['header-sky-switch', 'settings-sky-switch'].forEach((id) => { const el = $(id); if (el) el.checked = !dark; });
  try { N.setStatusBar && N.setStatusBar(dark); } catch (e) {}
}
function handleThemeSwitchChange(isLight) { appState.settings.darkMode = !isLight; saveState(); applyTheme(); }
if (media && media.addEventListener) media.addEventListener('change', () => { if (appState && appState.settings.darkMode === null) applyTheme(); });

// ---------- ledger ----------
function txEffect(t) {
  if (t.type === 'invoice') return num(t.amount) - num(t.paid);
  if (t.type === 'payment') return -num(t.amount);
  return num(t.amount); // debt
}
/** يعيد حركات الطرف مع الرصيد قبل/بعد كل حركة (محسوبة من الرصيد الحالي للخلف). */
function ledgerFor(customerId) {
  const c = appState.customers.find((x) => x.id === customerId);
  const txs = appState.transactions.map((t, i) => ({ t, i })).filter((x) => x.t.customerId === customerId)
    .sort((a, b) => (new Date(a.t.date) - new Date(b.t.date)) || (b.i - a.i)).map((x) => x.t);
  const total = txs.reduce((s, t) => s + txEffect(t), 0);
  let bal = round2(num(c && c.debt) - total);
  const opening = bal;
  const rows = txs.map((t) => { const before = bal; bal = round2(bal + txEffect(t)); return { tx: t, before, after: bal }; });
  return { opening, rows };
}

// ---------- boot ----------
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstallPrompt = e; $('btn-install-pwa') && $('btn-install-pwa').classList.remove('hidden'); });
async function triggerInstallPWA() {
  if (!deferredInstallPrompt) return openModal('modal-apk-guide');
  deferredInstallPrompt.prompt(); try { await deferredInstallPrompt.userChoice; } catch (e) {}
  deferredInstallPrompt = null; $('btn-install-pwa').classList.add('hidden');
}

async function boot() {
  let raw = readLocal();
  if (!raw && N.readMirror) { try { const m = await N.readMirror(); if (m) { raw = JSON.parse(m); } } catch (e) {} }
  appState = sanitizeState(raw);
  await ensurePin();
  if (!raw || !readLocal()) saveState();
  applyTheme(); renderLogos(); initPinBoxes(); safeCreateIcons();
  $('current-date-display') && ($('current-date-display').textContent = formatArabicDate());
  if ($('login-username')) $('login-username').value = appState.user.username || '';
  updateLoginExtras();
  if (N.onBack) N.onBack(handleBack);
  if (N.dailyBackup) N.dailyBackup(JSON.stringify(appState)).catch(() => {});
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!t.closest('#pos-customer-search') && !t.closest('#pos-customer-dropdown')) $('pos-customer-dropdown') && $('pos-customer-dropdown').classList.add('hidden');
    if (!t.closest('#pos-product-search') && !t.closest('#pos-product-dropdown')) $('pos-product-dropdown') && $('pos-product-dropdown').classList.add('hidden');
    if (!t.closest('#pos-menu-wrapper')) closePosMenu();
    if (!t.closest('#inv-filter-menu') && !t.closest('#inv-filter-btn')) $('inv-filter-menu') && $('inv-filter-menu').classList.add('hidden');
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appState)); } catch (e) {} } });
}
window.addEventListener('load', boot);

async function ensurePin() {
  const u = appState.user;
  if (u.pinHash && u.pinSalt) { delete u.pin; return; }
  const plain = /^\d{6}$/.test(String(u.pin || '')) ? String(u.pin) : '123456';
  Object.assign(u, await N.makePinRecord(plain)); u.pinIsDefault = plain === '123456'; delete u.pin; saveState();
}
function updateLoginExtras() {
  $('default-pin-hint') && $('default-pin-hint').classList.toggle('hidden', !appState.user.pinIsDefault);
  const b = $('btn-biometric-login');
  if (b) { b.classList.add('hidden'); if (appState.user.biometricEnabled && N.biometricAvailable) N.biometricAvailable().then((ok) => { if (ok) b.classList.remove('hidden'); }); }
}

// ---------- logos ----------
        const DEFAULT_APP_LOGO_SVG = `
            <svg viewBox="0 0 240 240" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
                <!-- Outer Badge Frame -->
                <path d="M120 14 L214 68 L214 172 L120 226 L26 172 L26 68 Z" fill="#f8fafc" stroke="#15476a" stroke-width="6" stroke-linejoin="round"/>
                <path d="M120 24 L204 72 L204 168 L120 216 L36 168 L36 72 Z" fill="none" stroke="#f59223" stroke-width="4" stroke-linejoin="round"/>
                <path d="M44 115 A78 78 0 0 1 196 115" fill="none" stroke="#288d9c" stroke-width="4" stroke-linecap="round"/>

                <!-- Smartphone with Gear & Growth Chart -->
                <rect x="138" y="48" width="54" height="94" rx="9" fill="#ffffff" stroke="#15476a" stroke-width="4.5"/>
                <line x1="158" y1="55" x2="172" y2="55" stroke="#15476a" stroke-width="3" stroke-linecap="round"/>
                <!-- Gear & Chart inside phone -->
                <circle cx="165" cy="84" r="13" fill="none" stroke="#288d9c" stroke-width="5" stroke-dasharray="5 3"/>
                <circle cx="165" cy="84" r="7" fill="#ffffff"/>
                <rect x="156" y="83" width="4" height="8" fill="#f59223"/>
                <rect x="162" y="79" width="4" height="12" fill="#f59223"/>
                <rect x="168" y="75" width="4" height="16" fill="#288d9c"/>
                <path d="M153 89 L163 80 L168 83 L178 71" fill="none" stroke="#15476a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M173 71 L178 71 L178 76" fill="none" stroke="#15476a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
                <line x1="150" y1="108" x2="180" y2="108" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round"/>
                <line x1="150" y1="116" x2="172" y2="116" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round"/>

                <!-- Clothes Hanger -->
                <path d="M114 48 C114 40, 126 40, 126 48 C126 53, 120 55, 120 60" fill="none" stroke="#15476a" stroke-width="4" stroke-linecap="round"/>
                <path d="M120 60 L74 84 C69 87, 71 93, 77 91 L120 71 L163 91 C169 93, 171 87, 166 84 Z" fill="#f59223" stroke="#15476a" stroke-width="3.5" stroke-linejoin="round"/>

                <!-- Delivery Truck Cargo Box -->
                <rect x="30" y="96" width="96" height="68" rx="4" fill="#e2e8f0" stroke="#15476a" stroke-width="4.5"/>
                <rect x="36" y="102" width="84" height="56" fill="#3a929e"/>
                <!-- Rack & Hanging Clothes -->
                <line x1="40" y1="110" x2="94" y2="110" stroke="#15476a" stroke-width="3"/>
                <path d="M44 118 L58 118 L61 146 L41 146 Z" fill="#237685" stroke="#15476a" stroke-width="2"/>
                <path d="M57 118 L73 118 L76 148 L54 148 Z" fill="#ffffff" stroke="#15476a" stroke-width="2"/>
                <path d="M71 120 L89 120 L93 148 L67 148 Z" fill="#f59223" stroke="#15476a" stroke-width="2"/>
                <!-- Folded Stack & Boxes -->
                <rect x="69" y="149" width="23" height="4" rx="1" fill="#f59223" stroke="#15476a" stroke-width="1.5"/>
                <rect x="69" y="153" width="23" height="4" rx="1" fill="#288d9c" stroke="#15476a" stroke-width="1.5"/>
                <rect x="95" y="122" width="21" height="16" fill="#eab676" stroke="#15476a" stroke-width="2"/>
                <rect x="93" y="138" width="25" height="20" fill="#e0a458" stroke="#15476a" stroke-width="2"/>

                <!-- Location Pin Center -->
                <path d="M120 79 C109 79, 101 87, 101 98 C101 111, 120 128, 120 128 C120 128, 139 111, 139 98 C139 87, 131 79, 120 79 Z" fill="#f59223" stroke="#15476a" stroke-width="4" stroke-linejoin="round"/>
                <circle cx="120" cy="97" r="7" fill="#ffffff" stroke="#15476a" stroke-width="3"/>

                <!-- Delivery Truck Cab -->
                <path d="M126 114 L164 114 C172 114, 178 120, 182 132 L196 138 C201 140, 203 145, 203 152 L203 164 L126 164 Z" fill="#f59223" stroke="#15476a" stroke-width="4.5" stroke-linejoin="round"/>
                <!-- Cab Window -->
                <path d="M148 121 L165 121 C170 121, 174 126, 177 135 L148 135 Z" fill="#46829b" stroke="#15476a" stroke-width="3" stroke-linejoin="round"/>
                <!-- Bumper & Tank -->
                <rect x="96" y="164" width="26" height="11" rx="4" fill="#cbd5e1" stroke="#15476a" stroke-width="3"/>
                <rect x="155" y="158" width="51" height="8" rx="3" fill="#288d9c" stroke="#15476a" stroke-width="3"/>

                <!-- Truck Wheels -->
                <circle cx="64" cy="168" r="14" fill="#2b5d7c" stroke="#15476a" stroke-width="4"/>
                <circle cx="64" cy="168" r="5" fill="#cbd5e1" stroke="#15476a" stroke-width="2.5"/>
                <circle cx="158" cy="168" r="14" fill="#2b5d7c" stroke="#15476a" stroke-width="4"/>
                <circle cx="158" cy="168" r="5" fill="#cbd5e1" stroke="#15476a" stroke-width="2.5"/>

                <!-- Ground Line -->
                <line x1="34" y1="184" x2="206" y2="184" stroke="#15476a" stroke-width="4" stroke-linecap="round"/>
            </svg>
        `;
function renderLogos() {
  const l = $('login-logo-container'), h = $('header-logo');
  if (l) l.innerHTML = DEFAULT_APP_LOGO_SVG; if (h) h.innerHTML = DEFAULT_APP_LOGO_SVG;
}

// ---------- login ----------
let failCount = 0, lockUntil = 0;
function validateArabicName(input) {
  const c = input.value.replace(/[^ء-ي\s]/g, ''); if (input.value !== c) input.value = c;
  $('username-error') && $('username-error').classList.add('hidden');
}
async function handleLogin(ev) {
  ev.preventDefault();
  const uEl = $('login-username'), pEl = $('login-password');
  const username = (uEl ? uEl.value : '').trim(), pin = (pEl ? pEl.value : '').trim();
  $('username-error').classList.add('hidden'); $('password-error').classList.add('hidden');
  if (!username || !/^[ء-ي\s]+$/.test(username)) { $('username-error').classList.remove('hidden'); uEl && uEl.focus(); return; }
  if (Date.now() < lockUntil) { showToast(`محاولات كثيرة، انتظر ${Math.ceil((lockUntil - Date.now()) / 1000)} ثانية`, 'error'); return; }
  const ok = /^\d{6}$/.test(pin) && await N.checkPin(pin, appState.user);
  if (!ok) {
    failCount++; if (failCount >= 5) { lockUntil = Date.now() + 30000; failCount = 0; }
    $('password-error').classList.remove('hidden'); clearPinBoxes(); return;
  }
  failCount = 0; appState.user.username = username; saveState(); enterMainApp();
}
async function handleBiometricLogin() {
  if (!appState.user.biometricEnabled) return;
  const ok = N.biometricAuthenticate ? await N.biometricAuthenticate('تسجيل الدخول إلى KAMiO') : false;
  if (!ok) return showToast('لم يتم التحقق من البصمة', 'error');
  const name = ($('login-username') && $('login-username').value.trim()) || appState.user.username;
  if (/^[ء-ي\s]+$/.test(name)) appState.user.username = name;
  saveState(); enterMainApp();
}
function enterMainApp() {
  $('display-username').textContent = appState.user.username || 'التاجر';
  $('screen-login').classList.add('hidden'); $('app-main').classList.remove('hidden');
  navigateTo('home');
}
function logout() {
  clearPinBoxes(); closeAllModals();
  $('app-main').classList.add('hidden'); $('screen-login').classList.remove('hidden'); updateLoginExtras();
}

// ---------- modals / navigation ----------
function openModal(id) { const m = $(id); if (m) { m.classList.remove('hidden'); safeCreateIcons(); } }
function closeModal(id) { const m = $(id); if (m) m.classList.add('hidden'); if (id === 'modal-checkout' && checkoutState.lastCompletedInvoice && !$('checkout-step-2').classList.contains('hidden')) finishCheckoutFlow(true); }
function closeAllModals() { document.querySelectorAll('[id^="modal-"]').forEach((m) => { if (!m.classList.contains('hidden')) { if (m.id === 'modal-scanner') closeBarcodeScanner(); else m.classList.add('hidden'); } }); }
const VIEWS = ['home', 'pos', 'customers', 'customer-add', 'customer-details', 'invoices', 'products', 'pos-products', 'settings'];
let currentView = 'home';
function navigateTo(v) {
  VIEWS.forEach((x) => $('view-' + x) && $('view-' + x).classList.add('hidden'));
  $('view-' + v) && $('view-' + v).classList.remove('hidden');
  currentView = v; closePosMenu(); closePartyAddMenu(); window.scrollTo(0, 0);
  if (v === 'home') { updateDashboardStats(); renderLogos(); }
  else if (v === 'pos') { renderPosCart(); updatePosTotals(); }
  else if (v === 'customers') renderCustomersList();
  else if (v === 'invoices') { renderInvoicesList(); refreshFilterUi(); }
  else if (v === 'products') { renderProductsList(); }
  else if (v === 'pos-products') renderPosCatalogList();
  else if (v === 'settings') loadSettingsForm();
  safeCreateIcons();
}
function handleBack() {
  const open = [...document.querySelectorAll('[id^="modal-"]')].filter((m) => !m.classList.contains('hidden'));
  if (open.length) { const top = open[open.length - 1]; if (top.id === 'modal-scanner') closeBarcodeScanner(); else closeModal(top.id); return; }
  if (!$('screen-login').classList.contains('hidden') || currentView === 'home') { N.exitApp ? N.exitApp() : 0; return; }
  const parent = { 'customer-add': 'customers', 'customer-details': 'customers', 'pos-products': 'pos' }[currentView] || 'home';
  navigateTo(parent);
}
function updateDashboardStats() {
  if (!appState) return;
  const today = localDay();
  const sales = appState.invoices.filter((i) => i.type === 'sale' && localDay(i.date) === today).reduce((s, i) => s + num(i.total), 0);
  const debts = appState.customers.filter((c) => (c.partyType || 'customer') === 'customer').reduce((s, c) => s + Math.max(0, num(c.debt)), 0);
  $('dash-today-sales') && ($('dash-today-sales').textContent = formatMoney(sales));
  $('dash-total-debts') && ($('dash-total-debts').textContent = formatMoney(debts));
}

// ---------- POS ----------
let posState = { priceTier: 1, itemPriceTiers: {}, selectedCustomerId: null, cart: [], editingInvoiceId: null, lastInvoiceId: null };
let posCat = '';
function getProductPriceByTier(p, tier) {
  if (!p) return 0;
  const t = Number((posState.itemPriceTiers && posState.itemPriceTiers[p.id]) || tier || posState.priceTier || 1);
  if (t === 2 && num(p.price2) > 0) return num(p.price2);
  if (t === 3 && num(p.price3) > 0) return num(p.price3);
  return num(p.price1);
}
function getCartSubtotal() { return round2(posState.cart.reduce((s, i) => s + Math.max(0, num(i.qty) * num(i.price) - num(i.discount)), 0)); }
function updatePosTotals() {
  $('pos-total-display') && ($('pos-total-display').textContent = formatMoney(getCartSubtotal()));
  const c = appState.customers.find((x) => x.id === posState.selectedCustomerId);
  const card = $('pos-old-debt-card'), el = $('pos-old-debt-display');
  if (card && el) { if (c && num(c.debt) > 0) { card.classList.remove('hidden'); el.textContent = formatMoney(c.debt); } else { card.classList.add('hidden'); el.textContent = '0.00'; } }
}
function refreshPosViews() {
  renderPosCart(); updatePosTotals();
  if (!$('view-pos-products').classList.contains('hidden')) renderPosCatalogList();
}
function setPriceTier(tier) {
  tier = Number(tier); if (![1, 2, 3].includes(tier)) return;
  posState.priceTier = tier; posState.itemPriceTiers = {};
  const r = $('pos-price-tab-' + tier); if (r) r.checked = true;
  posState.cart = posState.cart.map((it) => { const p = appState.products.find((x) => x.id === it.productId); return p ? { ...it, price: getProductPriceByTier(p, tier) } : it; });
  refreshPosViews();
}
function setIndividualProductPriceTier(pid, tier) {
  tier = Number(tier); pid = sid(pid); if (![1, 2, 3].includes(tier)) return;
  posState.itemPriceTiers[pid] = tier;
  const p = appState.products.find((x) => x.id === pid);
  if (p) { const price = getProductPriceByTier(p, tier); posState.cart = posState.cart.map((it) => it.productId === pid ? { ...it, price } : it); }
  refreshPosViews(); openPosProductInfo(pid);
}
function openPosProductsCatalog() { $('pos-catalog-search').value = ''; posCat = ''; navigateTo('pos-products'); }
function addProductToCart(pid, qty = 1) {
  const p = appState.products.find((x) => x.id === pid); if (!p) return;
  const price = getProductPriceByTier(p, posState.priceTier);
  const ex = posState.cart.find((i) => i.productId === pid);
  const want = (ex ? num(ex.qty) : 0) + qty;
  if (want > num(p.qty)) showToast(`تنبيه: المتوفر من «${p.name}» ${num(p.qty)} فقط`, 'warn');
  if (ex) { ex.qty = want; ex.price = price; } else posState.cart.push({ productId: p.id, name: p.name, qty, price, discount: 0 });
  refreshPosViews();
}
function updateCartItemField(i, f, v) {
  const it = posState.cart[i]; if (!it) return;
  if (f === 'qty') { const q = num(v); if (q <= 0) posState.cart.splice(i, 1); else it.qty = q; }
  else if (f === 'price') it.price = Math.max(0, num(v));
  else if (f === 'discount') it.discount = Math.max(0, num(v));
  refreshPosViews();
}
function removeCartItem(i) { posState.cart.splice(i, 1); refreshPosViews(); }
function openPosProductInfo(pid) {
  const p = appState.products.find((x) => x.id === sid(pid)); if (!p) return;
  const cur = Number(posState.itemPriceTiers[p.id] || posState.priceTier || 1);
  const btn = (n, v) => `<button type="button" onclick="setIndividualProductPriceTier('${p.id}', ${n})" class="p-2.5 rounded-2xl border transition-all cursor-pointer ${cur === n ? 'bg-brandGreen text-white border-brandGreen shadow-md' : 'bg-slate-100 dark:bg-slate-800 border-transparent text-slate-800 dark:text-white'}"><span class="text-[11px] block opacity-80">السعر ${n}</span><span class="font-extrabold num">${formatMoney(v)}</span></button>`;
  $('pos-prod-info-content').innerHTML = `
    <div class="bg-slate-100 dark:bg-slate-800 p-3.5 rounded-2xl flex items-center justify-between"><span class="text-xs font-bold text-slate-500">رقم الباركود</span><span class="font-extrabold text-sm num">${esc(p.barcode || 'غير محدد')}</span></div>
    <div class="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
      <div class="flex justify-between"><span class="text-slate-500">اسم المنتج:</span><span class="font-extrabold">${esc(p.name)}</span></div>
      ${p.category ? `<div class="flex justify-between"><span class="text-slate-500">التصنيف:</span><span class="font-bold">${esc(p.category)}</span></div>` : ''}
      <div class="flex justify-between"><span class="text-slate-500">الكمية بالمخزون:</span><span class="font-extrabold num ${num(p.qty) <= 5 ? 'text-brandRed' : 'text-brandGreen'}">${num(p.qty)}</span></div>
      <div class="flex justify-between"><span class="text-slate-500">سعر الشراء:</span><span class="font-bold num">${formatMoney(p.buyPrice)}</span></div>
    </div>
    <div><span class="text-xs font-extrabold text-slate-500 block mb-2">اختر تسعيرة هذا المنتج:</span>
      <div class="grid grid-cols-3 gap-2 text-center">${btn(1, p.price1)}${btn(2, p.price2)}${btn(3, p.price3)}</div></div>`;
  openModal('modal-pos-product-info');
}
function renderPosCart() {
  const el = $('pos-cart-list'); if (!el) return;
  if (!posState.cart.length) {
    el.innerHTML = `<div id="pos-empty-state" class="h-full flex flex-col items-center justify-center text-slate-400 py-10"><i data-lucide="shopping-bag" class="w-14 h-14 mb-2 opacity-30"></i><p class="font-bold text-sm">قائمة البيع فارغة</p><p class="text-xs mt-1">ابحث عن منتج أو امسح الباركود لإضافته</p></div>`;
    safeCreateIcons(); return;
  }
  el.innerHTML = posState.cart.map((it, i) => {
    const row = Math.max(0, num(it.qty) * num(it.price) - num(it.discount));
    return `<div class="bg-white dark:bg-slate-900 p-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto">
      <button type="button" onclick="openPosProductInfo('${sid(it.productId)}')" class="min-w-[84px] max-w-[110px] truncate text-right font-extrabold text-xs hover:text-brandGreen" title="${esc(it.name)}">${esc(it.name)}</button>
      <input type="number" step="any" min="0" value="${num(it.qty)}" onchange="updateCartItemField(${i}, 'qty', this.value)" title="الكمية" class="w-12 px-1.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-center font-extrabold text-xs outline-none num">
      <input type="number" step="0.01" min="0" value="${num(it.price)}" onchange="updateCartItemField(${i}, 'price', this.value)" title="السعر" class="w-16 px-1.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-center font-extrabold text-xs outline-none num">
      <input type="number" step="0.01" min="0" value="${num(it.discount)}" onchange="updateCartItemField(${i}, 'discount', this.value)" title="الخصم" class="w-14 px-1.5 py-1.5 rounded-xl bg-orange-50 dark:bg-orange-950/30 text-brandOrange text-center font-extrabold text-xs outline-none num">
      <span class="min-w-[54px] text-left font-extrabold text-xs text-brandGreen num">${formatMoney(row)}</span>
      <button type="button" onclick="removeCartItem(${i})" class="p-1.5 rounded-xl text-brandRed shrink-0" title="حذف"><i data-lucide="trash-2" class="w-4 h-4"></i></button></div>`;
  }).join('');
  safeCreateIcons();
}
function catChips(containerId, current, onclickFn) {
  const cats = [...new Set(appState.products.map((p) => (p.category || '').trim()).filter(Boolean))].sort();
  const el = $(containerId); if (!el) return;
  if (!cats.length) { el.innerHTML = ''; return; }
  const chip = (label, val) => `<button type="button" onclick="${onclickFn}(this.dataset.c)" data-c="${esc(val)}" class="px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap ${current === val ? 'bg-brandGreen text-white' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'}">${esc(label)}</button>`;
  el.innerHTML = chip('الكل', '') + cats.map((c) => chip(c, c)).join('');
}
function setPosCat(c) { posCat = c || ''; renderPosCatalogList(); }
function renderPosCatalogList() {
  const list = $('pos-catalog-list'); if (!list) return;
  const tier = posState.priceTier;
  $('pos-catalog-tier-badge').textContent = `السعر ${tier}`;
  $('pos-catalog-total-badge').textContent = `المجموع: ${formatMoney(getCartSubtotal())}`;
  catChips('pos-catalog-chips', posCat, 'setPosCat');
  const q = $('pos-catalog-search').value.trim().toLowerCase();
  const f = appState.products.filter((p) => (!posCat || p.category === posCat) && (!q || p.name.toLowerCase().includes(q) || String(p.barcode).toLowerCase().includes(q)));
  if (!f.length) { list.innerHTML = `<div class="col-span-2 sm:col-span-3 text-center text-slate-400 text-sm py-10 font-bold">لا توجد منتجات مطابقة للبحث</div>`; return; }
  list.innerHTML = f.map((p) => {
    const inCart = posState.cart.find((i) => i.productId === p.id); const sq = inCart ? num(inCart.qty) : 0;
    const t = Number(posState.itemPriceTiers[p.id] || tier);
    const cell = (n, v) => `<div class="px-1.5 py-1 rounded-lg ${t === n ? 'bg-brandGreen text-white' : 'bg-white/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}">${n}: ${formatMoney(v)}</div>`;
    return `<button type="button" onclick="addProductToCart('${p.id}', 1)" class="uiverse-neumorphic-card p-3.5 flex flex-col justify-between text-right cursor-pointer border-2 ${sq > 0 ? 'border-brandGreen' : 'border-transparent'}">
      <div class="flex items-start justify-between gap-1.5 w-full mb-2"><span class="font-extrabold text-sm leading-snug line-clamp-2">${esc(p.name)}</span>${sq > 0 ? `<span class="px-2 py-0.5 rounded-lg bg-brandGreen text-white text-xs font-extrabold num shrink-0">${sq}</span>` : ''}</div>
      <div class="w-full space-y-1.5 pt-2 border-t border-slate-300/60 dark:border-slate-700/70">
        <div class="grid grid-cols-3 gap-1 text-center text-[11px] font-extrabold num">${cell(1, p.price1)}${cell(2, p.price2)}${cell(3, p.price3)}</div>
        <div class="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400"><span>${p.category ? esc(p.category) : 'المخزون:'}</span><span class="num ${num(p.qty) <= 5 ? 'text-brandRed' : 'text-slate-700 dark:text-slate-200'}">${num(p.qty)}</span></div>
      </div></button>`;
  }).join('');
}
function filterPosCustomers(qt) {
  const dd = $('pos-customer-dropdown'); if (!dd) return;
  const q = String(qt || '').trim().toLowerCase();
  const m = appState.customers.filter((c) => (c.partyType || 'customer') === 'customer' && (!q || c.name.toLowerCase().includes(q) || String(c.phone).includes(q)));
  dd.innerHTML = m.length ? m.map((c) => `<button type="button" onclick="selectPosCustomer('${c.id}')" class="w-full px-3.5 py-2.5 text-right hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-between border-b last:border-b-0 border-slate-100 dark:border-slate-700"><span class="font-extrabold text-xs">${esc(c.name)}</span><span class="text-[11px] font-bold num ${num(c.debt) > 0 ? 'text-brandRed' : 'text-brandGreen'}">${formatMoney(c.debt)}</span></button>`).join('') : `<div class="p-3 text-xs text-slate-400 text-center font-bold">لا يوجد عميل مطابق</div>`;
  dd.classList.remove('hidden');
}
function selectPosCustomer(id) {
  const c = appState.customers.find((x) => x.id === id); if (!c) return;
  posState.selectedCustomerId = c.id; $('pos-customer-search').value = c.name;
  $('pos-clear-customer') && $('pos-clear-customer').classList.remove('hidden'); $('pos-customer-dropdown').classList.add('hidden'); updatePosTotals();
}
function clearPosCustomer() {
  posState.selectedCustomerId = null; $('pos-customer-search').value = '';
  $('pos-clear-customer') && $('pos-clear-customer').classList.add('hidden'); updatePosTotals();
}
function filterPosProducts(qt) {
  const dd = $('pos-product-dropdown'); if (!dd) return;
  const q = String(qt || '').trim().toLowerCase(); if (!q) return dd.classList.add('hidden');
  const m = appState.products.filter((p) => p.name.toLowerCase().includes(q) || String(p.barcode).toLowerCase().includes(q)).slice(0, 30);
  dd.innerHTML = m.length ? m.map((p) => `<button type="button" onclick="addProductToCart('${p.id}', 1); $('pos-product-search').value=''; $('pos-product-dropdown').classList.add('hidden');" class="w-full px-3.5 py-2.5 text-right hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-between border-b last:border-b-0 border-slate-100 dark:border-slate-700"><div><span class="font-extrabold text-xs block">${esc(p.name)}</span><span class="text-[11px] text-slate-400 num">المخزون: ${num(p.qty)}</span></div><span class="font-extrabold text-xs text-brandGreen num">${formatMoney(getProductPriceByTier(p, posState.priceTier))}</span></button>`).join('') : `<div class="p-3 text-xs text-slate-400 text-center font-bold">لا يوجد منتج مطابق</div>`;
  dd.classList.remove('hidden');
}

// ---------- invoice ops (apply / revert) ----------
function applySaleStock(items, sign) { items.forEach((it) => { const p = appState.products.find((x) => x.id === it.productId); if (p) p.qty = num(p.qty) + sign * num(it.qty); }); }
/** يلغي أثر الفاتورة على المخزون والرصيد والحركات */
function revertInvoice(inv) {
  if (inv.type === 'sale') applySaleStock(inv.items, +1);
  else if (inv.type === 'purchase') inv.items.forEach((it) => { const p = appState.products.find((x) => x.id === it.productId); if (p) p.qty = Math.max(0, num(p.qty) - num(it.qty)); });
  const c = appState.customers.find((x) => x.id === inv.customerId);
  if (c) c.debt = round2(num(c.debt) - (num(inv.total) - num(inv.paid)));
  appState.transactions = appState.transactions.filter((t) => t.invoiceId !== inv.id);
}
function deleteInvoice(id) {
  const idx = appState.invoices.findIndex((i) => i.id === id); if (idx < 0) return;
  revertInvoice(appState.invoices[idx]); appState.invoices.splice(idx, 1); saveState();
  closeAllModals(); renderInvoicesList(); showToast('تم حذف الفاتورة وإرجاع المخزون والرصيد');
}
function reprintLastInvoice() { closePosMenu(); const last = appState.invoices.find((i) => i.type === 'sale'); if (!last) return showToast('لا توجد فواتير سابقة', 'warn'); printInvoiceDocument(last); }
function openPosInvoiceSelector(mode) {
  closePosMenu();
  $('inv-selector-title').textContent = mode === 'edit' ? 'اختر فاتورة لتعديلها' : 'اختر فاتورة لحذفها';
  const sales = appState.invoices.filter((i) => i.type === 'sale');
  $('inv-selector-list').innerHTML = sales.length ? sales.map((inv) => `<button type="button" onclick="handlePosInvoiceAction('${mode}', '${inv.id}')" class="w-full p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-transparent flex items-center justify-between text-right"><div><span class="font-extrabold text-sm block">${esc(inv.customerName)} (#${inv.id})</span><span class="text-xs text-slate-400">${formatArabicDate(inv.date)}</span></div><span class="font-extrabold text-sm text-brandGreen num">${formatMoney(inv.total)}</span></button>`).join('') : `<p class="text-center text-slate-400 text-xs py-6">لا توجد فواتير مبيعات سابقة</p>`;
  openModal('modal-invoice-selector');
}
function handlePosInvoiceAction(mode, id) {
  const inv = appState.invoices.find((i) => i.id === id); if (!inv) return;
  closeModal('modal-invoice-selector');
  if (mode === 'delete') confirmDialog('حذف الفاتورة', `سيتم حذف الفاتورة #${inv.id} وإرجاع المخزون ورصيد العميل. متابعة؟`, () => deleteInvoice(id), 'حذف');
  else loadInvoiceForEdit(inv);
}
function loadInvoiceForEdit(inv) {
  if (inv.type !== 'sale') return showToast('يمكن تعديل فواتير المبيعات فقط', 'warn');
  closeAllModals(); navigateTo('pos');
  posState.editingInvoiceId = inv.id; posState.selectedCustomerId = inv.customerId || null; posState.itemPriceTiers = {};
  posState.cart = JSON.parse(JSON.stringify(inv.items));
  $('pos-customer-search').value = inv.customerId ? inv.customerName : '';
  $('pos-clear-customer') && $('pos-clear-customer').classList.toggle('hidden', !inv.customerId);
  $('pos-edit-badge').classList.remove('hidden'); refreshPosViews();
}

// ---------- checkout ----------
let checkoutState = { isPaid: true, lastCompletedInvoice: null };
const BTN_ON_G = 'py-3.5 rounded-xl font-extrabold text-lg bg-brandGreen text-white shadow-md transition-all';
const BTN_ON_R = 'py-3.5 rounded-xl font-extrabold text-lg bg-brandRed text-white shadow-md transition-all';
const BTN_OFF = 'py-3.5 rounded-xl font-extrabold text-lg text-slate-500 dark:text-slate-400 transition-all';
function checkoutCustomer() {
  let c = appState.customers.find((x) => x.id === posState.selectedCustomerId);
  const name = $('chk-customer-name').value.trim();
  if (!c && name) c = appState.customers.find((x) => (x.partyType || 'customer') === 'customer' && x.name === name);
  return c;
}
/** الدين القديم للعميل بدون أثر الفاتورة قيد التعديل */
function oldDebtFor(c) {
  if (!c) return 0; let d = num(c.debt);
  if (posState.editingInvoiceId) { const o = appState.invoices.find((i) => i.id === posState.editingInvoiceId); if (o && o.customerId === c.id) d -= num(o.total) - num(o.paid); }
  return round2(d);
}
function openCheckoutModal() {
  if (!posState.cart.length) return showToast('أضف منتجاً إلى الفاتورة أولاً', 'warn');
  const c = appState.customers.find((x) => x.id === posState.selectedCustomerId);
  $('checkout-step-1').classList.remove('hidden'); $('checkout-step-2').classList.add('hidden');
  $('chk-subtotal').textContent = formatMoney(getCartSubtotal()); $('chk-discount').value = 0;
  $('chk-customer-name').value = c ? c.name : '';
  checkoutState.lastCompletedInvoice = null; setCheckoutStatus(true); openModal('modal-checkout');
}
function setCheckoutStatus(paid) {
  checkoutState.isPaid = paid;
  $('btn-status-paid').className = paid ? BTN_ON_G : BTN_OFF; $('btn-status-unpaid').className = paid ? BTN_OFF : BTN_ON_R;
  const net = Math.max(0, getCartSubtotal() - num($('chk-discount').value));
  $('chk-paid').value = paid ? net.toFixed(2) : '0'; recalculateCheckout(false);
}
function recalculateCheckout(fromPaid) {
  const net = Math.max(0, getCartSubtotal() - Math.max(0, num($('chk-discount').value)));
  let paid = Math.max(0, num($('chk-paid').value));
  if (!fromPaid && checkoutState.isPaid) { paid = net; $('chk-paid').value = net.toFixed(2); }
  if (fromPaid) { checkoutState.isPaid = paid >= net; $('btn-status-paid').className = checkoutState.isPaid ? BTN_ON_G : BTN_OFF; $('btn-status-unpaid').className = checkoutState.isPaid ? BTN_OFF : BTN_ON_R; }
  const old = oldDebtFor(checkoutCustomer());
  $('chk-old-debt').textContent = formatMoney(old);
  $('chk-new-debt').textContent = formatMoney(old + Math.max(0, net - paid));
}
function openQuickAddCustomerModal() { $('quick-cust-name').value = $('chk-customer-name').value.trim(); $('quick-cust-phone').value = ''; openModal('modal-quick-customer'); }
function saveQuickCustomer() {
  const name = $('quick-cust-name').value.trim(); if (!name) return showToast('اكتب اسم العميل', 'error');
  const c = { id: uid('c_'), partyType: 'customer', name, phone: $('quick-cust-phone').value.trim(), address: '', allowDebt: true, debtLimit: 0, debt: 0 };
  appState.customers.unshift(c); saveState(); selectPosCustomer(c.id); $('chk-customer-name').value = c.name; recalculateCheckout(false); closeModal('modal-quick-customer');
}
function finalizeSale(shouldPrint) {
  if (!posState.cart.length) return showToast('الفاتورة فارغة', 'error');
  const subtotal = getCartSubtotal(), discount = Math.min(subtotal, Math.max(0, num($('chk-discount').value)));
  const net = round2(subtotal - discount); const paid = Math.max(0, num($('chk-paid').value)); const remaining = round2(Math.max(0, net - paid));
  const nameInput = $('chk-customer-name').value.trim(); const customer = checkoutCustomer();
  const editing = posState.editingInvoiceId ? appState.invoices.find((i) => i.id === posState.editingInvoiceId) : null;

  if (remaining > 0 && !customer) return showToast('لتسجيل دين اختر عميلاً مسجلاً أو أضفه بزر +', 'error');
  if (remaining > 0 && customer.allowDebt === false) return showToast('هذا العميل ممنوع من الاستدانة', 'error');
  const oldDebt = oldDebtFor(customer);
  if (remaining > 0 && num(customer.debtLimit) > 0 && oldDebt + remaining > num(customer.debtLimit)) return showToast(`يتجاوز الحد الأقصى للدين (${formatMoney(customer.debtLimit)})`, 'error');
  // المخزون المتاح (مع إضافة ما أعيد من الفاتورة قيد التعديل)
  const back = {}; if (editing) editing.items.forEach((i) => { back[i.productId] = (back[i.productId] || 0) + num(i.qty); });
  const need = {}; posState.cart.forEach((i) => { need[i.productId] = (need[i.productId] || 0) + num(i.qty); });
  for (const pid of Object.keys(need)) { const p = appState.products.find((x) => x.id === pid); if (p && need[pid] > num(p.qty) + (back[pid] || 0)) return showToast(`المتوفر من «${p.name}» ${num(p.qty) + (back[pid] || 0)} فقط`, 'error'); }

  if (editing) revertInvoice(editing);
  applySaleStock(posState.cart, -1);
  const date = editing ? editing.date : new Date().toISOString();
  const invoice = { id: editing ? editing.id : 'INV-' + String(Date.now()).slice(-6), type: 'sale', date, customerId: customer ? customer.id : null,
    customerName: customer ? customer.name : (nameInput || 'زبون نقدي'), items: JSON.parse(JSON.stringify(posState.cart)), subtotal, discount, total: net, paid, oldDebt, newDebt: round2(oldDebt + remaining), isPaid: remaining <= 0 };
  if (customer) { customer.debt = round2(num(customer.debt) + remaining);
    appState.transactions.unshift({ id: uid('tx_'), customerId: customer.id, type: 'invoice', invoiceId: invoice.id, amount: net, paid, date, note: `فاتورة مبيعات #${invoice.id}` }); }
  const idx = appState.invoices.findIndex((i) => i.id === invoice.id);
  if (idx > -1) appState.invoices[idx] = invoice; else appState.invoices.unshift(invoice);
  posState.lastInvoiceId = invoice.id; checkoutState.lastCompletedInvoice = invoice; saveState();
  if (shouldPrint) printInvoiceDocument(invoice);
  $('checkout-step-1').classList.add('hidden'); $('checkout-step-2').classList.remove('hidden'); safeCreateIcons();
}
function invoiceMessage(inv) {
  return [`*${appState.settings.storeName}*`, `فاتورة رقم: ${inv.id}`, `التاريخ: ${formatArabicDate(inv.date)}`, `العميل: ${inv.customerName}`, '----------------',
    ...inv.items.map((i) => `• ${i.name} (${i.qty} × ${formatMoney(i.price || i.cost)}) = ${formatMoney(i.qty * (i.price ?? i.cost) - (i.discount || 0))}`), '----------------',
    `الإجمالي: ${formatMoney(inv.total)}`, `المدفوع: ${formatMoney(inv.paid)}`, ...(inv.customerId ? [`الحساب الجديد: ${formatMoney(inv.newDebt)}`] : []), appState.settings.storeFooter].join('\n');
}
function shareInvoiceWhatsApp(inv) {
  if (!inv) return; const c = appState.customers.find((x) => x.id === inv.customerId);
  const phone = c && c.phone ? String(c.phone).replace(/\D/g, '') : '';
  const url = `https://wa.me/${phone}?text=${encodeURIComponent(invoiceMessage(inv))}`;
  (N.openExternal ? N.openExternal(url) : Promise.resolve(window.open(url, '_blank'))).catch(() => showToast('تعذر فتح واتساب', 'error'));
}
function shareCurrentInvoiceWhatsApp() { shareInvoiceWhatsApp(checkoutState.lastCompletedInvoice); }
function finishCheckoutFlow(silent) {
  posState.cart = []; posState.itemPriceTiers = {}; posState.editingInvoiceId = null;
  $('pos-edit-badge').classList.add('hidden'); clearPosCustomer(); renderPosCart(); updatePosTotals();
  if (!silent) closeModal('modal-checkout'); else $('modal-checkout').classList.add('hidden');
  checkoutState.lastCompletedInvoice = null;
}

// ---------- printing ----------
function receiptLinesFor(inv) {
  const s = appState.settings; const L = [{ t: 'title', text: s.storeName }, { t: 'center', text: `${{ sale: 'فاتورة مبيعات', purchase: 'فاتورة مشتريات', order: 'فاتورة طلب' }[inv.type] || 'فاتورة'} رقم ${inv.id}` }, { t: 'center', text: formatDateTime(inv.date) }];
  L.push({ t: 'text', text: `${inv.type === 'sale' ? 'العميل' : 'المورد'}: ${inv.customerName}` }, { t: 'rule' });
  inv.items.forEach((i) => { const p = num(i.price ?? i.cost); L.push({ t: 'item', name: i.name, detail: `${i.qty} × ${formatMoney(p)}`, value: formatMoney(i.qty * p - num(i.discount)) }); });
  L.push({ t: 'rule' });
  if (num(inv.discount)) { L.push({ t: 'row', label: 'الإجمالي', value: formatMoney(inv.subtotal) }, { t: 'row', label: 'الخصم', value: formatMoney(inv.discount) }); }
  L.push({ t: 'row', label: 'الصافي', value: formatMoney(inv.total), bold: true }, { t: 'row', label: 'المدفوع', value: formatMoney(inv.paid) });
  if (inv.customerId) L.push({ t: 'row', label: 'الحساب القديم', value: formatMoney(inv.oldDebt) }, { t: 'row', label: 'الحساب الجديد', value: formatMoney(inv.newDebt), bold: true });
  L.push({ t: 'rule' }, { t: 'center', text: s.storeFooter || '' }); return L;
}
async function printLines(lines) {
  const s = appState.settings; const r = await N.printLines(lines, s.paperSize === '58mm' ? '58' : '80', s.printerAddress);
  if (!r.ok) showToast(r.message, 'error'); return r;
}
function printInvoiceDocument(inv) { if (inv) printLines(receiptLinesFor(inv)); }
function testPrintReceipt() {
  printInvoiceDocument({ id: 'TEST-01', type: 'sale', date: new Date().toISOString(), customerName: 'عميل تجريبي', customerId: null, items: [{ name: 'منتج تجريبي', qty: 1, price: 100, discount: 0 }], total: 100, paid: 100 });
}
async function pickPrinter() {
  const list = $('printer-list'); list.innerHTML = '<p class="text-xs text-slate-400">جارٍ البحث عن الطابعات…</p>';
  try {
    const found = await N.findPrinters();
    list.innerHTML = found.length ? found.map((p, i) => `<button type="button" data-i="${i}" class="pp w-full text-right px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold">${esc(p.name)} <span class="text-xs text-slate-400 num">${esc(p.address)}</span></button>`).join('') : '<p class="text-xs text-slate-400">لا توجد أجهزة، شغّل الطابعة واقترنها من إعدادات البلوتوث</p>';
    list.querySelectorAll('.pp').forEach((b) => b.onclick = () => { const p = found[+b.dataset.i]; appState.settings.printerAddress = p.address; appState.settings.printerName = p.name; saveState(); list.innerHTML = ''; loadSettingsForm(); showToast('تم اختيار الطابعة'); });
  } catch (e) { list.innerHTML = ''; showToast('تعذر البحث، فعّل البلوتوث وامنح الإذن', 'error'); }
}

// ---------- customers / suppliers ----------
let activePartiesTab = 'customer', newCustomerAllowDebt = true, currentViewingCustomerId = null;
        function togglePartyAddMenu() {
            const btn = document.getElementById('party-circle-fab');
            const backdrop = document.getElementById('party-add-backdrop');
            if (!btn || !backdrop) return;

            const isOpen = btn.classList.contains('is-centered');
            if (isOpen) {
                closePartyAddMenu();
            } else {
                btn.classList.add('is-centered');
                backdrop.classList.remove('hidden');
                requestAnimationFrame(() => {
                    backdrop.classList.add('party-overlay-open');
                });
                safeCreateIcons();
            }
        }

        function closePartyAddMenu() {
            const btn = document.getElementById('party-circle-fab');
            const backdrop = document.getElementById('party-add-backdrop');
            if (btn) btn.classList.remove('is-centered');
            if (backdrop) {
                backdrop.classList.remove('party-overlay-open');
                setTimeout(() => {
                    if (!backdrop.classList.contains('party-overlay-open')) {
                        backdrop.classList.add('hidden');
                    }
                }, 320);
            }
        }
        function switchPartiesTab(tab) {
            activePartiesTab = tab === 'supplier' ? 'supplier' : 'customer';
            const tabCust = document.getElementById('tab-parties-customers');
            const tabSupp = document.getElementById('tab-parties-suppliers');
            const searchInput = document.getElementById('customers-search-input');

            if (activePartiesTab === 'customer') {
                if (tabCust) tabCust.className = 'py-2.5 rounded-xl font-extrabold text-sm bg-white dark:bg-slate-900 text-brandGreen shadow-sm transition-all flex items-center justify-center gap-1.5';
                if (tabSupp) tabSupp.className = 'py-2.5 rounded-xl font-extrabold text-sm text-slate-600 dark:text-slate-300 transition-all flex items-center justify-center gap-1.5';
                if (searchInput) searchInput.placeholder = 'بحث في العملاء بالاسم أو الهاتف...';
            } else {
                if (tabSupp) tabSupp.className = 'py-2.5 rounded-xl font-extrabold text-sm bg-white dark:bg-slate-900 text-brandOrange shadow-sm transition-all flex items-center justify-center gap-1.5';
                if (tabCust) tabCust.className = 'py-2.5 rounded-xl font-extrabold text-sm text-slate-600 dark:text-slate-300 transition-all flex items-center justify-center gap-1.5';
                if (searchInput) searchInput.placeholder = 'بحث في الموردين بالاسم أو الهاتف...';
            }

            renderCustomersList();
            safeCreateIcons();
        }
        function setDebtPermission(allowed) {
            newCustomerAllowDebt = allowed;
            const btnAllow = document.getElementById('btn-debt-allowed');
            const btnForbid = document.getElementById('btn-debt-forbidden');
            const limitWrap = document.getElementById('debt-limit-wrapper');

            if (allowed) {
                btnAllow.className = 'py-3.5 px-3 rounded-2xl font-extrabold text-sm border-2 border-brandGreen bg-brandGreen text-white transition-all flex items-center justify-center gap-1.5';
                btnForbid.className = 'py-3.5 px-3 rounded-2xl font-extrabold text-sm border-2 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 transition-all flex items-center justify-center gap-1.5';
                limitWrap.classList.remove('hidden');
            } else {
                btnForbid.className = 'py-3.5 px-3 rounded-2xl font-extrabold text-sm border-2 border-brandRed bg-brandRed text-white transition-all flex items-center justify-center gap-1.5';
                btnAllow.className = 'py-3.5 px-3 rounded-2xl font-extrabold text-sm border-2 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 transition-all flex items-center justify-center gap-1.5';
                limitWrap.classList.add('hidden');
            }
        }
function openAddPartyWithType(t) { closePartyAddMenu(); switchPartiesTab(t); openAddCustomerPage(); }
function openAddCustomerPage() {
  const sup = activePartiesTab === 'supplier';
  ['cust-name', 'cust-phone', 'cust-address', 'cust-debt-limit'].forEach((i) => $(i).value = ''); $('cust-opening-balance').value = '0';
  $('add-party-page-title').textContent = sup ? 'إضافة مورد جديد' : 'إضافة عميل جديد'; $('add-party-name-label').textContent = sup ? 'اسم المورد / الشركة *' : 'اسم العميل *';
  $('add-party-balance-label').textContent = sup ? 'الرصيد الافتتاحي (مستحقات سابقة للمورد)' : 'الرصيد الافتتاحي (دين سابق إن وجد)'; $('add-party-submit-btn').textContent = sup ? 'حفظ المورد' : 'حفظ العميل';
  if (sup) { $('party-debt-permission-section').classList.add('hidden'); $('debt-limit-wrapper').classList.add('hidden'); } else { $('party-debt-permission-section').classList.remove('hidden'); setDebtPermission(true); }
  navigateTo('customer-add');
}
function saveNewCustomer(e) {
  e.preventDefault(); const name = $('cust-name').value.trim(); if (!name) return showToast('اكتب الاسم', 'error');
  const sup = activePartiesTab === 'supplier';
  if (appState.customers.some((c) => c.partyType === activePartiesTab && c.name === name)) return showToast('الاسم موجود مسبقاً', 'error');
  appState.customers.unshift({ id: uid(sup ? 's_' : 'c_'), partyType: activePartiesTab, name, phone: $('cust-phone').value.trim(), address: $('cust-address').value.trim(),
    allowDebt: sup ? true : newCustomerAllowDebt, debtLimit: sup ? 0 : Math.max(0, num($('cust-debt-limit').value)), debt: num($('cust-opening-balance').value) });
  saveState(); navigateTo('customers'); showToast('تم الحفظ');
}
function renderCustomersList() {
  const box = $('customers-list-container'); if (!box) return;
  const q = ($('customers-search-input').value || '').trim().toLowerCase(); const sup = activePartiesTab === 'supplier';
  const f = appState.customers.filter((c) => (c.partyType || 'customer') === activePartiesTab && (!q || c.name.toLowerCase().includes(q) || String(c.phone).includes(q)));
  if (!f.length) { box.innerHTML = `<p class="text-center text-slate-400 text-sm py-10 font-bold">${sup ? 'لا يوجد موردون مسجلون' : 'لا يوجد عملاء مسجلون'}</p>`; return; }
  box.innerHTML = f.map((c) => `<button type="button" onclick="openCustomerDetails('${c.id}')" class="uiverse-neumorphic-card w-full p-4 flex items-center justify-between gap-3 text-right cursor-pointer">
    <div class="min-w-0"><h3 class="font-extrabold text-base truncate">${esc(c.name)}</h3><p class="text-xs text-slate-600 dark:text-slate-300 mt-0.5 num truncate">${esc(c.phone || 'بدون هاتف')}${c.address ? ' • ' + esc(c.address) : ''}</p></div>
    <span class="font-extrabold text-base shrink-0 ${num(c.debt) > 0 ? 'text-brandRed' : 'text-brandGreen'} num">${formatMoney(c.debt)}</span></button>`).join('');
}
function openCustomerDetails(id) {
  const c = appState.customers.find((x) => x.id === id); if (!c) return; currentViewingCustomerId = c.id;
  const sup = c.partyType === 'supplier';
  $('detail-party-header-title').textContent = sup ? 'ملف المورد' : 'ملف العميل'; $('detail-cust-name').textContent = c.name;
  $('detail-cust-phone').textContent = c.phone || 'بدون رقم هاتف'; $('detail-cust-address').textContent = c.address || 'بدون عنوان';
  $('detail-cust-debt').textContent = formatMoney(c.debt); $('detail-party-debt-label').textContent = sup ? 'مستحقات المورد' : 'الدين الحالي';
  $('detail-party-total-label').textContent = sup ? 'إجمالي المشتريات منه' : 'إجمالي مشترياته';
  const total = appState.invoices.filter((i) => i.customerId === c.id).reduce((s, i) => s + num(i.total), 0); $('detail-cust-total').textContent = formatMoney(total);
  $('detail-btn-add-debt-text').textContent = sup ? 'إضافة مستحقات' : 'إضافة دين'; $('detail-btn-pay-debt-text').textContent = sup ? 'تسديد للمورد' : 'تسديد';
  const b = $('detail-cust-status');
  if (sup) { b.textContent = 'مورد'; b.className = 'px-3 py-1 rounded-xl text-xs font-bold bg-orange-100 text-brandOrange'; }
  else if (c.allowDebt !== false) { b.textContent = 'مسموح الاستدانة'; b.className = 'px-3 py-1 rounded-xl text-xs font-bold bg-green-100 text-brandGreen'; }
  else { b.textContent = 'ممنوع من الاستدانة'; b.className = 'px-3 py-1 rounded-xl text-xs font-bold bg-red-100 text-brandRed'; }
  const { rows } = ledgerFor(c.id); const list = $('detail-cust-transactions');
  list.innerHTML = rows.length ? rows.slice().reverse().map(({ tx }) => `<button type="button" onclick="openTransactionModal('${tx.id}')" class="w-full bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-right"><div><span class="font-bold text-sm block">${esc(tx.note || 'معاملة')}</span><span class="text-[11px] text-slate-400">${formatArabicDate(tx.date)}</span></div><span class="font-extrabold text-sm ${tx.type === 'payment' ? 'text-brandGreen' : 'text-brandRed'} num">${formatMoney(tx.amount)}</span></button>`).join('') : `<p class="text-center text-slate-400 text-xs py-6">لا توجد معاملات مسجلة</p>`;
  navigateTo('customer-details');
}
function deleteCurrentCustomer() {
  const c = appState.customers.find((x) => x.id === currentViewingCustomerId); if (!c) return;
  const hasInv = appState.invoices.some((i) => i.customerId === c.id);
  confirmDialog('حذف ' + (c.partyType === 'supplier' ? 'المورد' : 'العميل'), `سيتم حذف «${c.name}» وكل حركاته${hasInv ? '، وستبقى فواتيره محفوظة باسمه' : ''}. متابعة؟`, () => {
    appState.customers = appState.customers.filter((x) => x.id !== c.id); appState.transactions = appState.transactions.filter((t) => t.customerId !== c.id);
    appState.invoices.forEach((i) => { if (i.customerId === c.id) i.customerId = null; });
    saveState(); navigateTo('customers'); showToast('تم الحذف');
  }, 'حذف');
}
function openDebtActionModal(type) { $('debt-modal-type').value = type; $('debt-modal-title').textContent = type === 'payment' ? 'تسديد مبلغ' : 'إضافة دين جديد'; $('debt-modal-amount').value = ''; $('debt-modal-note').value = ''; openModal('modal-debt-action'); }
function submitDebtAction() {
  const type = $('debt-modal-type').value, amount = round2(num($('debt-modal-amount').value)), note = $('debt-modal-note').value.trim();
  const c = appState.customers.find((x) => x.id === currentViewingCustomerId); if (!c) return;
  if (amount <= 0) return showToast('أدخل مبلغاً صحيحاً', 'error');
  if (type === 'payment' && amount > num(c.debt) + 0.001) return showToast(`المبلغ أكبر من الرصيد الحالي (${formatMoney(c.debt)})`, 'error');
  if (type !== 'payment' && c.partyType !== 'supplier' && c.allowDebt === false) return showToast('هذا العميل ممنوع من الاستدانة', 'error');
  if (type !== 'payment' && num(c.debtLimit) > 0 && num(c.debt) + amount > num(c.debtLimit)) return showToast(`يتجاوز الحد الأقصى للدين (${formatMoney(c.debtLimit)})`, 'error');
  c.debt = round2(num(c.debt) + (type === 'payment' ? -amount : amount));
  appState.transactions.unshift({ id: uid('tx_'), customerId: c.id, type: type === 'payment' ? 'payment' : 'debt', amount, date: new Date().toISOString(), note: note || (type === 'payment' ? 'سند تسديد نقدي' : 'إضافة دين يدوي') });
  saveState(); closeModal('modal-debt-action'); openCustomerDetails(c.id); showToast('تم تسجيل المعاملة');
}
function openTransactionModal(txId) {
  const tx = appState.transactions.find((t) => t.id === txId); if (!tx) return;
  const c = appState.customers.find((x) => x.id === tx.customerId); const row = c && ledgerFor(c.id).rows.find((r) => r.tx.id === txId);
  const r = (a, b, cls = '') => `<div class="flex justify-between"><span class="text-slate-500">${a}:</span><strong class="${cls}">${b}</strong></div>`;
  $('tx-modal-content').innerHTML = `<div class="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 space-y-1.5">${r('البيان', esc(tx.note))}${r('التاريخ', formatDateTime(tx.date))}${r('المبلغ', formatMoney(tx.amount), 'num')}${tx.type === 'invoice' ? r('المدفوع', formatMoney(tx.paid), 'num') : ''}</div>
    ${row ? `<div class="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-1.5">${r('الرصيد قبل', formatMoney(row.before), 'num')}${r('الرصيد بعد', formatMoney(row.after), 'num ' + (row.after > 0 ? 'text-brandRed' : 'text-brandGreen'))}</div>` : ''}`;
  const inv = tx.invoiceId ? appState.invoices.find((i) => i.id === tx.invoiceId) : null;
  const docBtn = $('tx-btn-open-doc'); $('tx-btn-open-doc-text').textContent = inv ? 'فتح الفاتورة' : 'طباعة السند'; docBtn.onclick = () => { closeModal('modal-tx-details'); inv ? openInvoiceDetail(inv.id) : printVoucher(tx, c, row); };
  $('tx-btn-print').onclick = () => (inv ? printInvoiceDocument(inv) : printVoucher(tx, c, row));
  $('tx-btn-whatsapp').onclick = () => { if (inv) return shareInvoiceWhatsApp(inv); const url = `https://wa.me/${c && c.phone ? String(c.phone).replace(/\D/g, '') : ''}?text=${encodeURIComponent(`${appState.settings.storeName}\n${tx.note}\nالمبلغ: ${formatMoney(tx.amount)}${row ? `\nالرصيد الحالي: ${formatMoney(row.after)}` : ''}`)}`; N.openExternal(url).catch(() => {}); };
  openModal('modal-tx-details');
}
function printVoucher(tx, c, row) {
  const s = appState.settings;
  printLines([{ t: 'title', text: s.storeName }, { t: 'center', text: tx.type === 'payment' ? 'سند قبض' : 'سند دين' }, { t: 'center', text: formatDateTime(tx.date) }, { t: 'text', text: `${c && c.partyType === 'supplier' ? 'المورد' : 'العميل'}: ${c ? c.name : ''}` }, { t: 'rule' },
    { t: 'row', label: 'المبلغ', value: formatMoney(tx.amount), bold: true }, ...(row ? [{ t: 'row', label: 'الرصيد قبل', value: formatMoney(row.before) }, { t: 'row', label: 'الرصيد بعد', value: formatMoney(row.after), bold: true }] : []), { t: 'rule' }, { t: 'center', text: s.storeFooter || '' }]);
}

// ---------- invoices ----------
let currentInvoiceFilter = 'all', poTempItems = [];
const FILTER_LABEL = { all: 'الكل' };
function toggleInvoiceFilterMenu() { $('inv-filter-menu').classList.toggle('hidden'); }
function refreshFilterUi() {
  $('inv-filter-dot').classList.toggle('hidden', currentInvoiceFilter === 'all');
  document.querySelectorAll('.inv-filter-opt').forEach((b) => b.classList.toggle('bg-slate-100', b.dataset.f === currentInvoiceFilter) || b.classList.toggle('dark:bg-slate-700', b.dataset.f === currentInvoiceFilter));
}
function setInvoiceFilter(f) { currentInvoiceFilter = f; $('inv-filter-menu').classList.add('hidden'); refreshFilterUi(); renderInvoicesList(); }
function renderInvoicesList() {
  const box = $('invoices-list-container'); if (!box) return;
  const q = ($('invoices-search-input').value || '').trim().toLowerCase(); let l = appState.invoices;
  const f = currentInvoiceFilter; if (['sale', 'purchase', 'order'].includes(f)) l = l.filter((i) => i.type === f); else if (f === 'paid') l = l.filter((i) => i.isPaid); else if (f === 'unpaid') l = l.filter((i) => !i.isPaid);
  if (q) l = l.filter((i) => String(i.customerName || '').toLowerCase().includes(q) || i.id.toLowerCase().includes(q));
  if (!l.length) { box.innerHTML = `<p class="text-center text-slate-400 text-sm py-12 font-bold">لا توجد فواتير</p>`; return; }
  const tl = { sale: 'مبيعات', purchase: 'مشتريات', order: 'طلب' };
  box.innerHTML = l.map((i) => `<button type="button" onclick="openInvoiceDetail('${i.id}')" class="uiverse-neumorphic-card w-full p-4 flex items-center justify-between text-right">
    <div class="min-w-0"><span class="font-extrabold text-sm block truncate">${esc(i.customerName || 'فاتورة')} (#${i.id})</span><span class="text-xs text-slate-500 dark:text-slate-300">${formatArabicDate(i.date)} • ${tl[i.type] || ''}</span></div>
    <div class="text-left shrink-0"><span class="font-extrabold text-base ${i.isPaid ? 'text-brandGreen' : 'text-brandRed'} num block">${formatMoney(i.total)}</span><span class="text-[11px] font-bold ${i.isPaid ? 'text-brandGreen' : 'text-brandRed'}">${i.isPaid ? 'خالص' : 'غير خالص'}</span></div></button>`).join('');
}
function openInvoiceDetail(id) {
  const inv = appState.invoices.find((i) => i.id === id); if (!inv) return;
  const r = (a, b, c = '') => `<div class="flex justify-between"><span class="text-slate-500">${a}</span><strong class="${c}">${b}</strong></div>`;
  $('invd-title').textContent = `فاتورة #${inv.id}`;
  $('invd-content').innerHTML = `<div class="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 space-y-1.5">${r(inv.type === 'sale' ? 'العميل' : 'المورد', esc(inv.customerName))}${r('التاريخ', formatDateTime(inv.date))}</div>
    <div class="space-y-1.5">${inv.items.map((i) => { const p = num(i.price ?? i.cost); return `<div class="flex justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"><span>${esc(i.name)} <span class="text-slate-400 num">(${num(i.qty)} × ${formatMoney(p)})</span></span><span class="num">${formatMoney(i.qty * p - num(i.discount))}</span></div>`; }).join('')}</div>
    <div class="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 space-y-1.5 num">${num(inv.discount) ? r('الخصم', formatMoney(inv.discount)) : ''}${r('الإجمالي', formatMoney(inv.total))}${r('المدفوع', formatMoney(inv.paid))}${inv.customerId ? r('الحساب القديم', formatMoney(inv.oldDebt)) + r('الحساب الجديد', formatMoney(inv.newDebt), 'text-brandRed') : ''}</div>`;
  $('invd-print').onclick = () => printInvoiceDocument(inv); $('invd-share').onclick = () => shareInvoiceWhatsApp(inv);
  $('invd-edit').classList.toggle('hidden', inv.type !== 'sale'); $('invd-edit').onclick = () => loadInvoiceForEdit(inv);
  $('invd-delete').onclick = () => { closeModal('modal-invoice-detail'); confirmDialog('حذف الفاتورة', `سيتم حذف الفاتورة #${inv.id} وإرجاع المخزون والرصيد. متابعة؟`, () => deleteInvoice(inv.id), 'حذف'); };
  openModal('modal-invoice-detail');
}
function startNewInvoiceFromFab(type) {
  toggleInvoicesFab(); if (type === 'sale') return navigateTo('pos');
  poTempItems = []; $('po-type').value = type; $('po-modal-title').textContent = type === 'purchase' ? 'فاتورة مشتريات من مورد' : 'فاتورة طلب جديدة';
  $('po-party-name').value = ''; $('po-paid').value = ''; $('po-paid-wrap').classList.toggle('hidden', type !== 'purchase');
  $('po-party-list').innerHTML = appState.customers.filter((c) => c.partyType === 'supplier').map((c) => `<option value="${esc(c.name)}">`).join('');
  renderPoItems(); openModal('modal-purchase-order');
}
function addPoItem() {
  const name = $('po-item-name').value.trim(), barcode = $('po-item-barcode').value.trim(), qty = num($('po-item-qty').value), cost = num($('po-item-cost').value);
  if (!name || qty <= 0) return showToast('اكتب اسم المنتج والكمية', 'error');
  poTempItems.push({ name, barcode, qty, cost }); ['po-item-name', 'po-item-barcode', 'po-item-qty', 'po-item-cost'].forEach((i) => $(i).value = ''); renderPoItems();
}
function removePoItem(i) { poTempItems.splice(i, 1); renderPoItems(); }
function renderPoItems() {
  $('po-total').textContent = formatMoney(poTempItems.reduce((s, i) => s + i.qty * i.cost, 0));
  $('po-items-list').innerHTML = poTempItems.map((it, i) => `<div class="flex justify-between items-center p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold"><span>${esc(it.name)} (${it.qty} × ${formatMoney(it.cost)})</span><button type="button" onclick="removePoItem(${i})" class="text-brandRed">حذف</button></div>`).join('');
}
function savePurchaseOrOrderInvoice() {
  const type = $('po-type').value; const party = $('po-party-name').value.trim() || 'مورد عام';
  if (!poTempItems.length) return showToast('أضف صنفاً واحداً على الأقل', 'error');
  const total = round2(poTempItems.reduce((s, i) => s + i.qty * i.cost, 0));
  const paidRaw = $('po-paid').value.trim(); const paid = type === 'purchase' ? Math.min(total, Math.max(0, paidRaw === '' ? total : num(paidRaw))) : total; const remaining = round2(total - paid);
  const items = poTempItems.map((i) => ({ ...i }));
  if (type === 'purchase') items.forEach((item) => {
    let p = appState.products.find((x) => (item.barcode && x.barcode === item.barcode) || x.name === item.name);
    if (p) { p.qty = num(p.qty) + item.qty; p.buyPrice = item.cost; }
    else { p = { id: uid('p_'), barcode: item.barcode || generateBarcode(), category: '', name: item.name, buyPrice: item.cost, qty: item.qty, price1: Math.round(item.cost * 1.2), price2: Math.round(item.cost * 1.15), price3: Math.round(item.cost * 1.1) }; appState.products.unshift(p); }
    item.productId = p.id;
  });
  let sup = null;
  if (type === 'purchase' && party !== 'مورد عام') { sup = appState.customers.find((c) => c.partyType === 'supplier' && c.name === party); if (!sup) { sup = { id: uid('s_'), partyType: 'supplier', name: party, phone: '', address: '', allowDebt: true, debtLimit: 0, debt: 0 }; appState.customers.unshift(sup); } }
  if (remaining > 0 && !sup) return showToast('لتسجيل مبلغ متبقٍّ اكتب اسم المورد', 'error');
  const inv = { id: (type === 'purchase' ? 'PUR-' : 'ORD-') + String(Date.now()).slice(-6), type, date: new Date().toISOString(), customerId: sup ? sup.id : null, customerName: party, items, total, paid, isPaid: remaining <= 0 };
  if (sup) { sup.debt = round2(num(sup.debt) + remaining); appState.transactions.unshift({ id: uid('tx_'), customerId: sup.id, type: 'invoice', invoiceId: inv.id, amount: total, paid, date: inv.date, note: `فاتورة مشتريات #${inv.id}` }); }
  appState.invoices.unshift(inv); saveState(); closeModal('modal-purchase-order'); renderInvoicesList(); showToast('تم حفظ الفاتورة');
}

// ---------- products ----------
let productsCat = '';
function ean13(body12) { let s = 0; for (let i = 0; i < 12; i++) s += +body12[i] * (i % 2 ? 3 : 1); return body12 + ((10 - (s % 10)) % 10); }
function generateBarcode() {
  const used = new Set(appState.products.map((p) => String(p.barcode)));
  for (let k = 0; k < 50; k++) { const b = ean13('200' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0')); if (!used.has(b)) return b; }
  return ean13('200' + String(Date.now()).slice(-9));
}
function setProductsCat(c) { productsCat = c || ''; renderProductsList(); }
function renderProductsList() {
  const box = $('products-list-container'); if (!box) return; catChips('products-cat-chips', productsCat, 'setProductsCat');
  const q = ($('products-search-input').value || '').trim().toLowerCase();
  const f = appState.products.filter((p) => (!productsCat || p.category === productsCat) && (!q || p.name.toLowerCase().includes(q) || String(p.barcode).toLowerCase().includes(q)));
  box.innerHTML = f.length ? f.map((p) => `<button type="button" onclick="openProductModal('${p.id}')" class="uiverse-neumorphic-card w-full p-4 flex items-center justify-between text-right cursor-pointer"><div class="min-w-0"><h3 class="font-extrabold text-sm truncate">${esc(p.name)}</h3><span class="text-xs text-slate-600 dark:text-slate-300 num">${p.category ? esc(p.category) + ' • ' : ''}باركود: <bdi>${esc(p.barcode || '-')}</bdi> • المخزون: <bdi>${num(p.qty)}</bdi></span></div><div class="text-left shrink-0"><span class="font-extrabold text-sm text-brandGreen num block">${formatMoney(p.price1)}</span><span class="text-[11px] text-slate-500 dark:text-slate-300 num"><bdi>${formatMoney(p.price2)} / ${formatMoney(p.price3)}</bdi></span></div></button>`).join('') : `<p class="text-center text-slate-400 text-sm py-10 font-bold">لا توجد منتجات</p>`;
}
function openProductModal(id) {
  const p = id ? appState.products.find((x) => x.id === id) : null;
  $('prod-id').value = p ? p.id : ''; $('prod-barcode').value = p ? p.barcode || '' : generateBarcode(); $('prod-name').value = p ? p.name : ''; $('prod-category').value = p ? p.category || '' : '';
  $('prod-buy-price').value = p ? p.buyPrice : 0; $('prod-qty').value = p ? p.qty : 0; $('prod-price-1').value = p ? p.price1 : 0; $('prod-price-2').value = p ? p.price2 : 0; $('prod-price-3').value = p ? p.price3 : 0;
  $('prod-category-list').innerHTML = [...new Set(appState.products.map((x) => x.category).filter(Boolean))].map((c) => `<option value="${esc(c)}">`).join('');
  $('btn-delete-prod').classList.toggle('hidden', !p); openModal('modal-product');
}
function saveProduct() {
  const id = $('prod-id').value, name = $('prod-name').value.trim(); if (!name) return showToast('اكتب اسم المنتج', 'error');
  let barcode = $('prod-barcode').value.trim() || generateBarcode();
  if (appState.products.some((p) => p.id !== id && String(p.barcode) === barcode)) return showToast('هذا الباركود مستخدم لمنتج آخر', 'error');
  const d = { id: id || uid('p_'), barcode, category: $('prod-category').value.trim(), name, buyPrice: num($('prod-buy-price').value), qty: num($('prod-qty').value), price1: num($('prod-price-1').value), price2: num($('prod-price-2').value), price3: num($('prod-price-3').value) };
  if (d.price1 <= 0) return showToast('أدخل سعر البيع 1', 'error');
  const i = appState.products.findIndex((p) => p.id === id); if (i > -1) appState.products[i] = d; else appState.products.unshift(d);
  saveState(); closeModal('modal-product'); renderProductsList(); showToast('تم حفظ المنتج');
}
function deleteProduct() {
  const id = $('prod-id').value; const p = appState.products.find((x) => x.id === id); if (!p) return;
  confirmDialog('حذف المنتج', `حذف «${p.name}»؟ تبقى الفواتير السابقة كما هي.`, () => { appState.products = appState.products.filter((x) => x.id !== id); posState.cart = posState.cart.filter((i) => i.productId !== id); saveState(); closeModal('modal-product'); renderProductsList(); showToast('تم الحذف'); }, 'حذف');
}

// ---------- scanner ----------
let html5QrScanner = null, scannerTargetMode = 'pos';
async function openBarcodeScanner(mode) {
  scannerTargetMode = mode; $('manual-barcode-input').value = ''; openModal('modal-scanner');
  if (typeof Html5Qrcode === 'undefined') return showToast('الماسح غير متاح، أدخل الرقم يدوياً', 'warn');
  try {
    html5QrScanner = new Html5Qrcode('qr-reader');
    await html5QrScanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 240, height: 140 } }, (t) => handleScannedBarcode(t));
  } catch (e) { showToast('تعذر تشغيل الكاميرا، تحقق من الإذن أو أدخل الرقم يدوياً', 'error'); }
}
function closeBarcodeScanner() {
  const s = html5QrScanner; html5QrScanner = null;
  if (s) { Promise.resolve().then(() => s.stop()).then(() => s.clear()).catch(() => {}); }
  $('modal-scanner').classList.add('hidden');
}
function submitManualBarcode() { const c = $('manual-barcode-input').value.trim(); if (c) handleScannedBarcode(c); }
function handleScannedBarcode(code) {
  if ($('modal-scanner').classList.contains('hidden')) return; closeBarcodeScanner(); code = String(code).trim();
  const p = appState.products.find((x) => String(x.barcode) === code);
  if (scannerTargetMode === 'pos') { if (p) { addProductToCart(p.id, 1); showToast('أُضيف: ' + p.name); } else showToast('لا يوجد منتج بهذا الباركود', 'error'); }
  else if (p) openProductModal(p.id); else { openProductModal(null); $('prod-barcode').value = code; }
}

// ---------- settings / backup / security ----------
function loadSettingsForm() {
  const s = appState.settings; $('set-store-name').value = s.storeName || ''; $('set-store-footer').value = s.storeFooter || ''; selectPaperSize(s.paperSize || '80mm', false);
  $('printer-pick-wrap').classList.toggle('hidden', !(N.isNative)); $('printer-name').textContent = s.printerName || 'لم تُحدد'; updateBiometricToggleUI(); applyTheme();
}
function selectPaperSize(size, persist = true) {
  appState.settings.paperSize = size; const on = 'py-2.5 rounded-xl font-bold text-sm border-2 border-brandGreen bg-green-50 dark:bg-green-950/30 text-brandGreen num', off = 'py-2.5 rounded-xl font-bold text-sm border-2 border-slate-200 dark:border-slate-700 num';
  $('paper-58').className = size === '58mm' ? on : off; $('paper-80').className = size === '58mm' ? off : on; if (persist) saveState();
}
function savePrinterSettings() { appState.settings.storeName = $('set-store-name').value.trim() || 'متجر المبيعات'; appState.settings.storeFooter = $('set-store-footer').value.trim(); saveState(); showToast('تم حفظ الإعدادات'); }
async function exportBackup() {
  const json = JSON.stringify(appState, null, 2); const name = `kamio-backup-${localDay()}.json`;
  try {
    if (N.isNative) await N.shareFile(name, json, 'نسخة KAMiO الاحتياطية');
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
    showToast('تم تصدير النسخة');
  } catch (e) { showToast('تعذر التصدير', 'error'); }
}
function importBackup(ev) {
  const file = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (!file) return;
  const rd = new FileReader();
  rd.onload = (e) => {
    try {
      const p = JSON.parse(e.target.result);
      if (!p || typeof p !== 'object' || !p.user || !p.settings || !Array.isArray(p.customers) || !Array.isArray(p.products)) throw new Error('bad');
      confirmDialog('استعادة نسخة', `ستُستبدل كل بيانات التطبيق الحالية بالنسخة المختارة (${p.customers.length} عميل/مورد، ${p.products.length} منتج، ${(p.invoices || []).length} فاتورة). متابعة؟`, async () => {
        appState = sanitizeState(p); await ensurePin(); saveState(); applyTheme(); renderLogos(); updateLoginExtras(); navigateTo('settings'); showToast('تمت استعادة النسخة');
      }, 'استعادة');
    } catch (err) { showToast('ملف النسخة غير صالح', 'error'); }
  };
  rd.readAsText(file);
}
async function toggleBiometricSetting() {
  if (appState.user.biometricEnabled) { appState.user.biometricEnabled = false; saveState(); updateBiometricToggleUI(); return; }
  if (!(N.biometricAvailable && await N.biometricAvailable())) return showToast('البصمة متاحة في تطبيق الأندرويد فقط وعلى جهاز مسجَّل فيه بصمة', 'warn');
  if (!(await N.biometricAuthenticate('تفعيل الدخول بالبصمة'))) return showToast('لم يتم التحقق من البصمة', 'error');
  appState.user.biometricEnabled = true; saveState(); updateBiometricToggleUI(); showToast('تم تفعيل الدخول بالبصمة');
}
function updateBiometricToggleUI() {
  const b = $('toggle-biometric-btn'), d = $('toggle-biometric-dot'); if (!b || !d) return; const on = appState.user.biometricEnabled;
  b.classList.toggle('bg-brandGreen', on); b.classList.toggle('bg-slate-300', !on); b.classList.toggle('dark:bg-slate-700', !on); d.style.transform = on ? 'translateX(-20px)' : 'translateX(0)';
}
async function changePassword() {
  const v = $('new-pin-input').value.trim(); if (!/^\d{6}$/.test(v)) return showToast('كلمة السر يجب أن تكون 6 أرقام', 'error');
  Object.assign(appState.user, await N.makePinRecord(v)); appState.user.pinIsDefault = false; delete appState.user.pin; $('new-pin-input').value = ''; saveState(); updateLoginExtras(); showToast('تم تغيير كلمة السر');
}

        function initPinBoxes() {
            const container = document.getElementById('pin-boxes-container');
            if (!container) return;
            const boxes = Array.from(container.querySelectorAll('.pin-box-input'));
            const hiddenInput = document.getElementById('login-password');
            const errEl = document.getElementById('password-error');

            const syncPinValue = () => {
                const code = boxes.map(b => b.value).join('');
                if (hiddenInput) hiddenInput.value = code;
                boxes.forEach(b => {
                    if (b.value) b.classList.add('has-value');
                    else b.classList.remove('has-value');
                });
                if (errEl && code.length > 0) {
                    errEl.classList.add('hidden');
                }
            };

            boxes.forEach((box, idx) => {
                box.addEventListener('input', (e) => {
                    const digitsOnly = (box.value || '').replace(/[^0-9]/g, '');
                    if (digitsOnly.length > 1) {
                        const chars = digitsOnly.slice(0, 6 - idx).split('');
                        chars.forEach((ch, offset) => {
                            if (boxes[idx + offset]) boxes[idx + offset].value = ch;
                        });
                        syncPinValue();
                        const nextIdx = Math.min(boxes.length - 1, idx + chars.length);
                        boxes[nextIdx].focus();
                        return;
                    }

                    box.value = digitsOnly.slice(0, 1);
                    syncPinValue();

                    if (box.value && idx < boxes.length - 1) {
                        boxes[idx + 1].focus();
                    }
                });

                box.addEventListener('keydown', (e) => {
                    if (e.key === 'Backspace') {
                        if (!box.value && idx > 0) {
                            boxes[idx - 1].value = '';
                            boxes[idx - 1].focus();
                            syncPinValue();
                            e.preventDefault();
                        } else {
                            box.value = '';
                            syncPinValue();
                        }
                    } else if (e.key === 'ArrowLeft' && idx > 0) {
                        boxes[idx - 1].focus();
                    } else if (e.key === 'ArrowRight' && idx < boxes.length - 1) {
                        boxes[idx + 1].focus();
                    }
                });

                box.addEventListener('paste', (e) => {
                    e.preventDefault();
                    const pasted = (e.clipboardData?.getData('text') || '').replace(/[^0-9]/g, '').slice(0, 6);
                    if (!pasted) return;
                    boxes.forEach((b, i) => {
                        b.value = pasted[i] || '';
                    });
                    syncPinValue();
                    const focusIdx = Math.min(boxes.length - 1, pasted.length);
                    boxes[focusIdx].focus();
                });
            });
        }

        function clearPinBoxes() {
            const container = document.getElementById('pin-boxes-container');
            const hiddenInput = document.getElementById('login-password');
            if (hiddenInput) hiddenInput.value = '';
            if (!container) return;
            const boxes = Array.from(container.querySelectorAll('.pin-box-input'));
            boxes.forEach(b => {
                b.value = '';
                b.classList.remove('has-value');
            });
            if (boxes[0]) boxes[0].focus();
        }
        function closePosMenu() {
            const menu = document.getElementById('pos-options-menu');
            const checkbox = document.getElementById('pos-hamburger-checkbox');
            if (menu) menu.classList.add('hidden');
            if (checkbox) checkbox.checked = false;
        }

        window.togglePosMenu = function(isOpen) {
            const menu = document.getElementById('pos-options-menu');
            const checkbox = document.getElementById('pos-hamburger-checkbox');
            const shouldOpen = typeof isOpen === 'boolean'
                ? isOpen
                : (checkbox ? checkbox.checked : (menu ? menu.classList.contains('hidden') : false));

            if (checkbox) checkbox.checked = shouldOpen;
            if (menu) {
                if (shouldOpen) menu.classList.remove('hidden');
                else menu.classList.add('hidden');
            }
            safeCreateIcons();
        };
        function toggleInvoicesFab() {
            const container = document.getElementById('invoices-fab-container');
            const btn = document.getElementById('invoices-fab-btn');
            container.classList.toggle('fab-open');
            btn.classList.toggle('rotate-45');
        }

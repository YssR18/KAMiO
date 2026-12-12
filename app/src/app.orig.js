        // ==========================================
        // 1. STATE & LOCAL STORAGE PERSISTENCE
        // ==========================================
        const STORAGE_KEY = 'tajir_pos_app_v1';

        const defaultState = {
            user: {
                username: 'التاجر',
                pin: '123456',
                logo: null,
                biometricEnabled: false
            },
            settings: {
                darkMode: false,
                storeName: 'متجر البركة للمبيعات',
                paperSize: '80mm',
                storeFooter: 'شكراً لتسوقكم معنا!'
            },
            customers: [
                {
                    id: 'c1',
                    partyType: 'customer',
                    name: 'أحمد بن علي',
                    phone: '0550123456',
                    address: 'حي النصر، وسط المدينة',
                    allowDebt: true,
                    debtLimit: 50000,
                    debt: 1500
                },
                {
                    id: 'c2',
                    partyType: 'customer',
                    name: 'خالد محمود',
                    phone: '0661987654',
                    address: 'الحي الغربي',
                    allowDebt: false,
                    debtLimit: 0,
                    debt: 0
                },
                {
                    id: 's1',
                    partyType: 'supplier',
                    name: 'شركة البركة للتوزيع',
                    phone: '0770112233',
                    address: 'المنطقة الصناعية',
                    allowDebt: true,
                    debtLimit: 0,
                    debt: 4200
                }
            ],
            products: [
                { id: 'p1', barcode: '1001', name: 'سكر أبيض 1 كغ', buyPrice: 90, qty: 50, price1: 110, price2: 105, price3: 100 },
                { id: 'p2', barcode: '1002', name: 'زيت نباتي 2 لتر', buyPrice: 240, qty: 30, price1: 280, price2: 270, price3: 260 },
                { id: 'p3', barcode: '1003', name: 'قهوة مطحونة 250 غ', buyPrice: 300, qty: 25, price1: 360, price2: 345, price3: 330 },
                { id: 'p4', barcode: '1004', name: 'حليب مجفف 500 غ', buyPrice: 420, qty: 18, price1: 480, price2: 465, price3: 450 }
            ],
            invoices: [],
            transactions: []
        };

        let appState = loadState();

        function loadState() {
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    return { ...defaultState, ...parsed };
                }
            } catch (e) {
                console.error('Error loading state:', e);
            }
            return JSON.parse(JSON.stringify(defaultState));
        }

        function saveState() {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
                updateDashboardStats();
            } catch (e) {
                showToast('حدث خطأ أثناء حفظ البيانات محلياً', 'error');
            }
        }

        // ==========================================
        // 2. DATE FORMATTING (8 ديسمبر 2026)
        // ==========================================
        const ARABIC_MONTHS = [
            'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
            'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
        ];

        function formatArabicDate(dateInput = new Date()) {
            const d = new Date(dateInput);
            const day = d.getDate();
            const month = ARABIC_MONTHS[d.getMonth()];
            const year = d.getFullYear();
            return `${day} ${month} ${year}`;
        }

        function formatMoney(num) {
            return Number(num || 0).toFixed(2);
        }

        // ==========================================
        // 3. INITIALIZATION & THEME
        // ==========================================
        function safeCreateIcons() {
            if (typeof lucide !== 'undefined' && lucide.createIcons) {
                lucide.createIcons();
            }
        }

        window.onload = function() {
            safeCreateIcons();
            applyTheme();
            renderLogos();
            initPinBoxes();
            const currentDateEl = document.getElementById('current-date-display');
            if (currentDateEl) {
                currentDateEl.textContent = formatArabicDate();
            }

            // Pre-fill username if saved
            const loginUsernameEl = document.getElementById('login-username');
            if (loginUsernameEl && appState.user.username) {
                loginUsernameEl.value = appState.user.username;
            }
            if (appState.user.biometricEnabled) {
                document.getElementById('btn-biometric-login').classList.remove('hidden');
            }

            setupInstallablePWA();

            // Close dropdowns on outside click
            document.addEventListener('click', (e) => {
                const custDropdown = document.getElementById('pos-customer-dropdown');
                if (custDropdown && !e.target.closest('#pos-customer-search') && !e.target.closest('#pos-customer-dropdown')) {
                    custDropdown.classList.add('hidden');
                }
                const prodDropdown = document.getElementById('pos-product-dropdown');
                if (prodDropdown && !e.target.closest('#pos-product-search') && !e.target.closest('#pos-product-dropdown')) {
                    prodDropdown.classList.add('hidden');
                }
                if (!e.target.closest('#pos-menu-wrapper')) {
                    closePosMenu();
                }
            });
        };

        function applyTheme() {
            const html = document.documentElement;
            const headerSwitch = document.getElementById('header-sky-switch');
            const settingsSwitch = document.getElementById('settings-sky-switch');
            const statusText = document.getElementById('settings-theme-status');

            // Checked = Light mode (Blue sky & Sun), Unchecked = Dark mode (Night sky & Moon/Stars)
            const isLightMode = !appState.settings.darkMode;

            if (appState.settings.darkMode) {
                html.classList.add('dark');
                if (statusText) statusText.textContent = 'الوضع الداكن مفعل';
            } else {
                html.classList.remove('dark');
                if (statusText) statusText.textContent = 'الوضع الفاتح مفعل';
            }

            if (headerSwitch) headerSwitch.checked = isLightMode;
            if (settingsSwitch) settingsSwitch.checked = isLightMode;
            safeCreateIcons();
        }

        function validateArabicName(input) {
            const cleaned = input.value.replace(/[^ء-ي\s]/g, '');
            if (input.value !== cleaned) {
                input.value = cleaned;
            }
            const errEl = document.getElementById('username-error');
            if (errEl) {
                errEl.classList.add('hidden');
            }
        }

        function handleLogoUpload(event) {
            const file = event.target.files && event.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = function(e) {
                appState.user.logo = e.target.result;
                saveState();
                renderLogos();
            };
            reader.readAsDataURL(file);
        }

        function handleLogin(event) {
            event.preventDefault();
            const usernameInput = document.getElementById('login-username');
            const passwordInput = document.getElementById('login-password');
            const usernameErr = document.getElementById('username-error');
            const passwordErr = document.getElementById('password-error');

            const username = (usernameInput ? usernameInput.value : '').trim();
            const password = (passwordInput ? passwordInput.value : '').trim();

            if (usernameErr) usernameErr.classList.add('hidden');
            if (passwordErr) passwordErr.classList.add('hidden');

            const arabicOnlyRegex = /^[ء-ي\s]+$/;
            if (!username || !arabicOnlyRegex.test(username)) {
                if (usernameErr) usernameErr.classList.remove('hidden');
                if (usernameInput) usernameInput.focus();
                return;
            }

            const savedPin = (appState.user && appState.user.pin) ? String(appState.user.pin) : '123456';
            if (!/^\d{6}$/.test(password) || password !== savedPin) {
                if (passwordErr) passwordErr.classList.remove('hidden');
                if (passwordInput) passwordInput.focus();
                return;
            }

            appState.user.username = username;
            saveState();
            enterMainApp();
        }

        function handleBiometricLogin() {
            if (!appState.user || !appState.user.biometricEnabled) return;
            const usernameInput = document.getElementById('login-username');
            const enteredName = (usernameInput && usernameInput.value.trim()) ? usernameInput.value.trim() : (appState.user.username || 'التاجر');
            appState.user.username = enteredName;
            saveState();
            enterMainApp();
        }

        function enterMainApp() {
            const loginScreen = document.getElementById('screen-login');
            const mainApp = document.getElementById('app-main');
            const displayUser = document.getElementById('display-username');

            if (displayUser) {
                displayUser.textContent = appState.user.username || 'التاجر';
            }
            if (loginScreen) loginScreen.classList.add('hidden');
            if (mainApp) mainApp.classList.remove('hidden');

            renderLogos();
            navigateTo('home');
        }

        function logout() {
            const loginScreen = document.getElementById('screen-login');
            const mainApp = document.getElementById('app-main');

            clearPinBoxes();
            if (mainApp) mainApp.classList.add('hidden');
            if (loginScreen) loginScreen.classList.remove('hidden');
            renderLogos();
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

        // ==========================================
        // 5. NAVIGATION, MODALS & DASHBOARD
        // ==========================================
        function openModal(id) {
            const modal = document.getElementById(id);
            if (modal) {
                modal.classList.remove('hidden');
                safeCreateIcons();
            }
        }

        function closeModal(id) {
            const modal = document.getElementById(id);
            if (modal) {
                modal.classList.add('hidden');
            }
        }

        function navigateTo(viewName) {
            const views = [
                'view-home',
                'view-pos',
                'view-customers',
                'view-customer-add',
                'view-customer-details',
                'view-invoices',
                'view-products',
                'view-pos-products',
                'view-settings'
            ];

            views.forEach(id => {
                const el = document.getElementById(id);
                if (el) el.classList.add('hidden');
            });

            const target = document.getElementById(`view-${viewName}`);
            if (target) {
                target.classList.remove('hidden');
            }

            closePosMenu();
            if (typeof closePartyAddMenu === 'function') closePartyAddMenu();

            if (viewName === 'home') {
                updateDashboardStats();
                renderLogos();
            } else if (viewName === 'pos') {
                if (typeof renderPosCart === 'function') renderPosCart();
                if (typeof updatePosTotals === 'function') updatePosTotals();
            } else if (viewName === 'customers') {
                if (typeof renderCustomersList === 'function') renderCustomersList();
            } else if (viewName === 'invoices') {
                if (typeof renderInvoicesList === 'function') renderInvoicesList();
            } else if (viewName === 'products') {
                if (typeof renderProductsList === 'function') renderProductsList();
            } else if (viewName === 'pos-products') {
                if (typeof renderPosCatalogList === 'function') renderPosCatalogList();
            } else if (viewName === 'settings') {
                if (typeof loadSettingsForm === 'function') loadSettingsForm();
            }

            safeCreateIcons();
        }

        function updateDashboardStats() {
            const salesEl = document.getElementById('dash-today-sales');
            const debtsEl = document.getElementById('dash-total-debts');

            const todayStr = new Date().toISOString().slice(0, 10);
            const invoices = Array.isArray(appState.invoices) ? appState.invoices : [];
            const customers = Array.isArray(appState.customers) ? appState.customers : [];

            const todaySales = invoices
                .filter(inv => inv.type === 'sale' && (!inv.date || String(inv.date).slice(0, 10) === todayStr))
                .reduce((sum, inv) => sum + Number(inv.total || inv.subtotal || 0), 0);

            const totalDebts = customers
                .filter(cust => (cust.partyType || 'customer') === 'customer')
                .reduce((sum, cust) => sum + Math.max(0, Number(cust.debt || 0)), 0);

            if (salesEl) salesEl.textContent = formatMoney(todaySales);
            if (debtsEl) debtsEl.textContent = formatMoney(totalDebts);
        }

        function toggleTheme() {
            appState.settings.darkMode = !appState.settings.darkMode;
            saveState();
            applyTheme();
        }

        function handleThemeSwitchChange(isLightMode) {
            appState.settings.darkMode = !isLightMode;
            saveState();
            applyTheme();
        }

        function showToast(message, type = 'success') {
            return;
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

        // Ensure POS globals are immediately bound on window
        window.posState = window.posState || {
            priceTier: 1,
            selectedCustomerId: null,
            cart: [],
            editingInvoiceId: null,
            lastInvoiceId: null
        };

        window.getProductPriceByTier = window.getProductPriceByTier || function(product, tier = window.posState.priceTier) {
            if (!product) return 0;
            const customTier = window.posState && window.posState.itemPriceTiers && window.posState.itemPriceTiers[product.id];
            const effectiveTier = Number(customTier || tier || 1);
            if (effectiveTier === 2 && Number(product.price2) > 0) return Number(product.price2);
            if (effectiveTier === 3 && Number(product.price3) > 0) return Number(product.price3);
            return Number(product.price1 || 0);
        };

        window.setPriceTier = function(tier) {
            const parsedTier = Number(tier);
            if (![1, 2, 3].includes(parsedTier)) return;
            window.posState.priceTier = parsedTier;
            window.posState.itemPriceTiers = {};

            const radio = document.getElementById(`pos-price-tab-${parsedTier}`);
            if (radio) radio.checked = true;

            window.posState.cart = (window.posState.cart || []).map(item => {
                const prod = (appState.products || []).find(p => p.id === item.productId);
                if (!prod) return item;
                return {
                    ...item,
                    price: window.getProductPriceByTier(prod, parsedTier)
                };
            });

            if (typeof window.renderPosCart === 'function') window.renderPosCart();
            if (typeof window.updatePosTotals === 'function') window.updatePosTotals();
            const catalogView = document.getElementById('view-pos-products');
            if (catalogView && !catalogView.classList.contains('hidden') && typeof window.renderPosCatalogList === 'function') {
                window.renderPosCatalogList();
            }
        };

        window.setIndividualProductPriceTier = function(productId, tier) {
            const parsedTier = Number(tier);
            if (!productId || ![1, 2, 3].includes(parsedTier)) return;
            if (!window.posState.itemPriceTiers) window.posState.itemPriceTiers = {};
            window.posState.itemPriceTiers[productId] = parsedTier;

            const prod = (appState.products || []).find(p => p.id === productId);
            if (prod) {
                const newPrice = window.getProductPriceByTier(prod, parsedTier);
                window.posState.cart = (window.posState.cart || []).map(item =>
                    item.productId === productId ? { ...item, price: newPrice } : item
                );
            }

            if (typeof window.renderPosCart === 'function') window.renderPosCart();
            if (typeof window.updatePosTotals === 'function') window.updatePosTotals();
            if (typeof window.openPosProductInfo === 'function') window.openPosProductInfo(productId);
            const catalogView = document.getElementById('view-pos-products');
            if (catalogView && !catalogView.classList.contains('hidden') && typeof window.renderPosCatalogList === 'function') {
                window.renderPosCatalogList();
            }
        };

        window.openPosProductsCatalog = function() {
            const searchEl = document.getElementById('pos-catalog-search');
            if (searchEl) searchEl.value = '';
            navigateTo('pos-products');
            if (typeof window.renderPosCatalogList === 'function') {
                window.renderPosCatalogList();
            }
        };

        window.getCartSubtotal = window.getCartSubtotal || function() {
            const cart = (window.posState && Array.isArray(window.posState.cart)) ? window.posState.cart : [];
            return cart.reduce((sum, item) => {
                const line = (Number(item.qty || 0) * Number(item.price || 0)) - Number(item.discount || 0);
                return sum + Math.max(0, line);
            }, 0);
        };

        window.updatePosTotals = window.updatePosTotals || function() {
            const totalEl = document.getElementById('pos-total-display');
            const oldDebtCard = document.getElementById('pos-old-debt-card');
            const oldDebtEl = document.getElementById('pos-old-debt-display');

            const subtotal = window.getCartSubtotal();
            if (totalEl) totalEl.textContent = formatMoney(subtotal);

            const selectedCustId = window.posState ? window.posState.selectedCustomerId : null;
            const customer = (appState.customers || []).find(c => c.id === selectedCustId);

            if (oldDebtCard && oldDebtEl) {
                if (customer && Number(customer.debt || 0) > 0) {
                    oldDebtCard.classList.remove('hidden');
                    oldDebtEl.textContent = formatMoney(customer.debt);
                } else {
                    oldDebtCard.classList.add('hidden');
                    oldDebtEl.textContent = '0.00';
                }
            }
        };

        window.renderPosCatalogList = function() {
            const listEl = document.getElementById('pos-catalog-list');
            const searchEl = document.getElementById('pos-catalog-search');
            const tierBadge = document.getElementById('pos-catalog-tier-badge');
            const totalBadge = document.getElementById('pos-catalog-total-badge');

            const activeTier = (window.posState && window.posState.priceTier) ? Number(window.posState.priceTier) : 1;
            if (tierBadge) tierBadge.textContent = `السعر ${activeTier}`;
            if (totalBadge) totalBadge.textContent = `المجموع: ${formatMoney(window.getCartSubtotal())}`;

            if (!listEl) return;
            const q = (searchEl ? searchEl.value : '').trim().toLowerCase();

            const filtered = (appState.products || []).filter(p =>
                !q ||
                String(p.name || '').toLowerCase().includes(q) ||
                String(p.barcode || '').toLowerCase().includes(q)
            );

            if (!filtered.length) {
                listEl.innerHTML = `<div class="col-span-2 sm:col-span-3 text-center text-slate-400 text-sm py-10 font-bold">لا توجد منتجات مطابقة للبحث</div>`;
                return;
            }

            const cart = (window.posState && Array.isArray(window.posState.cart)) ? window.posState.cart : [];

            listEl.innerHTML = filtered.map(p => {
                const inCart = cart.find(item => item.productId === p.id);
                const selectedQty = inCart ? Number(inCart.qty || 0) : 0;
                const stockQty = Number(p.qty || 0);
                const itemTier = Number((window.posState && window.posState.itemPriceTiers && window.posState.itemPriceTiers[p.id]) || activeTier);

                return `
                    <button type="button" onclick="addProductToCart('${p.id}', 1)"
                        class="uiverse-neumorphic-card p-3.5 flex flex-col justify-between text-right cursor-pointer border-2 ${selectedQty > 0 ? 'border-brandGreen' : 'border-transparent'}">
                        <div class="flex items-start justify-between gap-1.5 w-full mb-2">
                            <span class="font-extrabold text-sm text-slate-900 dark:text-white leading-snug line-clamp-2">${p.name}</span>
                            ${selectedQty > 0 ? `<span class="px-2 py-0.5 rounded-lg bg-brandGreen text-white text-xs font-extrabold num shrink-0">${selectedQty}</span>` : ''}
                        </div>

                        <div class="w-full space-y-1.5 pt-2 border-t border-slate-300/60 dark:border-slate-700/70">
                            <div class="grid grid-cols-3 gap-1 text-center text-[11px] font-extrabold num">
                                <div class="px-1.5 py-1 rounded-lg ${itemTier === 1 ? 'bg-brandGreen text-white' : 'bg-white/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}">
                                    1: ${formatMoney(p.price1)}
                                </div>
                                <div class="px-1.5 py-1 rounded-lg ${itemTier === 2 ? 'bg-brandGreen text-white' : 'bg-white/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}">
                                    2: ${formatMoney(p.price2)}
                                </div>
                                <div class="px-1.5 py-1 rounded-lg ${itemTier === 3 ? 'bg-brandGreen text-white' : 'bg-white/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}">
                                    3: ${formatMoney(p.price3)}
                                </div>
                            </div>
                            <div class="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                <span>المخزون:</span>
                                <span class="num ${stockQty <= 5 ? 'text-brandRed' : 'text-slate-700 dark:text-slate-200'}">${stockQty}</span>
                            </div>
                        </div>
                    </button>
                `;
            }).join('');
        };

        window.filterPosCustomers = function(queryText) {
            const dropdown = document.getElementById('pos-customer-dropdown');
            if (!dropdown) return;
            const q = String(queryText || '').trim().toLowerCase();
            const customers = (appState.customers || []).filter(c => (c.partyType || 'customer') === 'customer');
            const matches = customers.filter(c =>
                !q || String(c.name || '').toLowerCase().includes(q) || String(c.phone || '').includes(q)
            );

            if (!matches.length) {
                dropdown.innerHTML = `<div class="p-3 text-xs text-slate-400 text-center font-bold">لا يوجد عميل مطابق</div>`;
            } else {
                dropdown.innerHTML = matches.map(c => `
                    <button type="button" onclick="selectPosCustomer('${c.id}')" class="w-full px-3.5 py-2.5 text-right hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-between border-b last:border-b-0 border-slate-100 dark:border-slate-700">
                        <span class="font-extrabold text-xs text-slate-900 dark:text-white">${c.name}</span>
                        <span class="text-[11px] font-bold num ${Number(c.debt || 0) > 0 ? 'text-brandRed' : 'text-brandGreen'}">دين: ${formatMoney(c.debt)}</span>
                    </button>
                `).join('');
            }
            dropdown.classList.remove('hidden');
        };

        window.selectPosCustomer = function(customerId) {
            const cust = (appState.customers || []).find(c => c.id === customerId);
            if (!cust) return;
            window.posState.selectedCustomerId = cust.id;
            const input = document.getElementById('pos-customer-search');
            const clearBtn = document.getElementById('pos-clear-customer');
            const dropdown = document.getElementById('pos-customer-dropdown');
            if (input) input.value = cust.name;
            if (clearBtn) clearBtn.classList.remove('hidden');
            if (dropdown) dropdown.classList.add('hidden');
            window.updatePosTotals();
        };

        window.clearPosCustomer = function() {
            window.posState.selectedCustomerId = null;
            const input = document.getElementById('pos-customer-search');
            const clearBtn = document.getElementById('pos-clear-customer');
            if (input) input.value = '';
            if (clearBtn) clearBtn.classList.add('hidden');
            window.updatePosTotals();
        };

        window.filterPosProducts = function(queryText) {
            const dropdown = document.getElementById('pos-product-dropdown');
            if (!dropdown) return;
            const q = String(queryText || '').trim().toLowerCase();
            if (!q) {
                dropdown.classList.add('hidden');
                return;
            }
            const matches = (appState.products || []).filter(p =>
                String(p.name || '').toLowerCase().includes(q) || String(p.barcode || '').toLowerCase().includes(q)
            );
            const activeTier = (window.posState && window.posState.priceTier) ? Number(window.posState.priceTier) : 1;

            if (!matches.length) {
                dropdown.innerHTML = `<div class="p-3 text-xs text-slate-400 text-center font-bold">لا يوجد منتج مطابق</div>`;
            } else {
                dropdown.innerHTML = matches.map(p => {
                    const price = window.getProductPriceByTier(p, activeTier);
                    return `
                        <button type="button" onclick="addProductToCart('${p.id}', 1); document.getElementById('pos-product-search').value=''; document.getElementById('pos-product-dropdown').classList.add('hidden');"
                            class="w-full px-3.5 py-2.5 text-right hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-between border-b last:border-b-0 border-slate-100 dark:border-slate-700">
                            <div>
                                <span class="font-extrabold text-xs block text-slate-900 dark:text-white">${p.name}</span>
                                <span class="text-[11px] text-slate-400 num">المخزون: ${Number(p.qty || 0)}</span>
                            </div>
                            <span class="font-extrabold text-xs text-brandGreen num">${formatMoney(price)}</span>
                        </button>
                    `;
                }).join('');
            }
            dropdown.classList.remove('hidden');
        };

        // ==========================================
        // 4. LOGIN & LOGO UPLOAD
        // ==========================================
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
            const loginContainer = document.getElementById('login-logo-container');
            const headerContainer = document.getElementById('header-logo');

            if (loginContainer) {
                loginContainer.innerHTML = DEFAULT_APP_LOGO_SVG;
            }

            if (headerContainer) {
                headerContainer.innerHTML = DEFAULT_APP_LOGO_SVG;
            }

            safeCreateIcons();
        }

        // ==========================================
        // 5.5 INSTALLABLE PWA (MANIFEST + SERVICE WORKER)
        // ==========================================
        let deferredInstallPrompt = null;

        function buildAppIconDataUrl(size = 512) {
            const svgWithSize = DEFAULT_APP_LOGO_SVG.replace(
                '<svg viewBox="0 0 240 240"',
                `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 240 240"`
            );
            return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgWithSize);
        }

        function setupInstallablePWA() {
            try {
                const iconUrl = buildAppIconDataUrl(512);
                const appleIcon = document.getElementById('pwa-apple-icon');
                if (appleIcon) appleIcon.href = iconUrl;

                const manifestData = {
                    name: 'KAMiO - نظام المبيعات والمخزون',
                    short_name: 'KAMiO',
                    description: 'تطبيق المبيعات وإدارة المخزون والعملاء والموردين والفواتير',
                    start_url: './',
                    scope: './',
                    display: 'standalone',
                    orientation: 'portrait',
                    background_color: '#e0e0e0',
                    theme_color: '#16a34a',
                    lang: 'ar',
                    dir: 'rtl',
                    icons: [
                        {
                            src: iconUrl,
                            sizes: '192x192',
                            type: 'image/svg+xml',
                            purpose: 'any maskable'
                        },
                        {
                            src: iconUrl,
                            sizes: '512x512',
                            type: 'image/svg+xml',
                            purpose: 'any maskable'
                        }
                    ]
                };

                const manifestBlob = new Blob([JSON.stringify(manifestData)], { type: 'application/manifest+json' });
                const manifestUrl = URL.createObjectURL(manifestBlob);
                const manifestLink = document.getElementById('pwa-manifest-link');
                if (manifestLink) manifestLink.setAttribute('href', manifestUrl);

                if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
                    const swCode = `
                        const CACHE_NAME = 'kamio-pos-cache-v1';
                        self.addEventListener('install', event => {
                            event.waitUntil(
                                caches.open(CACHE_NAME).then(cache => {
                                    return cache.addAll([self.registration.scope]).catch(() => {});
                                })
                            );
                            self.skipWaiting();
                        });
                        self.addEventListener('activate', event => {
                            event.waitUntil(
                                caches.keys().then(keys => Promise.all(
                                    keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
                                ))
                            );
                            self.clients.claim();
                        });
                        self.addEventListener('fetch', event => {
                            if (event.request.method !== 'GET') return;
                            event.respondWith(
                                caches.match(event.request).then(cached => {
                                    return cached || fetch(event.request).then(response => {
                                        if (response && response.status === 200 && response.type === 'basic') {
                                            const copy = response.clone();
                                            caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
                                        }
                                        return response;
                                    }).catch(() => cached);
                                })
                            );
                        });
                    `;
                    const swBlob = new Blob([swCode], { type: 'application/javascript' });
                    const swUrl = URL.createObjectURL(swBlob);
                    navigator.serviceWorker.register(swUrl).catch(() => {});
                }
            } catch (e) {
                console.error('PWA setup error:', e);
            }
        }

        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredInstallPrompt = e;
            const installBtn = document.getElementById('btn-install-pwa');
            if (installBtn) {
                installBtn.classList.remove('hidden');
                safeCreateIcons();
            }
        });

        window.addEventListener('appinstalled', () => {
            deferredInstallPrompt = null;
            const installBtn = document.getElementById('btn-install-pwa');
            if (installBtn) installBtn.classList.add('hidden');
        });

        async function triggerInstallPWA() {
            if (!deferredInstallPrompt) {
                openModal('modal-apk-guide');
                return;
            }
            deferredInstallPrompt.prompt();
            try {
                await deferredInstallPrompt.userChoice;
            } catch (e) {}
            deferredInstallPrompt = null;
            const installBtn = document.getElementById('btn-install-pwa');
            if (installBtn) installBtn.classList.add('hidden');
        }

        // ==========================================
        // 6. POS STATE, PRICE TIERS, CART & CATALOG
        // ==========================================
        let posState = {
            priceTier: 1,
            itemPriceTiers: {},
            selectedCustomerId: null,
            cart: [], // { productId, name, qty, price, discount }
            editingInvoiceId: null,
            lastInvoiceId: null
        };

        function getProductPriceByTier(product, tier = posState.priceTier) {
            if (!product) return 0;
            const customTier = posState.itemPriceTiers && posState.itemPriceTiers[product.id];
            const effectiveTier = Number(customTier || tier || 1);
            if (effectiveTier === 2 && Number(product.price2) > 0) return Number(product.price2);
            if (effectiveTier === 3 && Number(product.price3) > 0) return Number(product.price3);
            return Number(product.price1 || 0);
        }

        function setPriceTier(tier) {
            const parsedTier = Number(tier);
            if (![1, 2, 3].includes(parsedTier)) return;
            posState.priceTier = parsedTier;
            posState.itemPriceTiers = {};

            const radio = document.getElementById(`pos-price-tab-${parsedTier}`);
            if (radio) radio.checked = true;

            posState.cart = posState.cart.map(item => {
                const prod = (appState.products || []).find(p => p.id === item.productId);
                if (!prod) return item;
                return {
                    ...item,
                    price: getProductPriceByTier(prod, parsedTier)
                };
            });

            renderPosCart();
            updatePosTotals();
            if (!document.getElementById('view-pos-products').classList.contains('hidden')) {
                renderPosCatalogList();
            }
        }

        function addProductToCart(productId, qtyToAdd = 1) {
            const prod = (appState.products || []).find(p => p.id === productId);
            if (!prod) return;

            const unitPrice = getProductPriceByTier(prod, posState.priceTier);
            const existingIdx = posState.cart.findIndex(item => item.productId === productId);

            if (existingIdx > -1) {
                posState.cart[existingIdx].qty = Number(posState.cart[existingIdx].qty || 0) + Number(qtyToAdd || 1);
                posState.cart[existingIdx].price = unitPrice;
            } else {
                posState.cart.push({
                    productId: prod.id,
                    name: prod.name,
                    qty: Number(qtyToAdd || 1),
                    price: unitPrice,
                    discount: 0
                });
            }

            renderPosCart();
            updatePosTotals();
            if (!document.getElementById('view-pos-products').classList.contains('hidden')) {
                renderPosCatalogList();
            }
        }

        function updateCartItemField(index, field, value) {
            const item = posState.cart[index];
            if (!item) return;

            if (field === 'qty') {
                const parsedQty = parseFloat(value);
                if (isNaN(parsedQty) || parsedQty <= 0) {
                    posState.cart.splice(index, 1);
                } else {
                    item.qty = parsedQty;
                }
            } else if (field === 'price') {
                item.price = Math.max(0, parseFloat(value) || 0);
            } else if (field === 'discount') {
                item.discount = Math.max(0, parseFloat(value) || 0);
            }

            renderPosCart();
            updatePosTotals();
        }

        function removeCartItem(index) {
            posState.cart.splice(index, 1);
            renderPosCart();
            updatePosTotals();
        }

        function openPosProductInfo(productId) {
            const prod = (appState.products || []).find(p => p.id === productId);
            const contentEl = document.getElementById('pos-prod-info-content');
            if (!prod || !contentEl) return;

            const currentTier = Number((posState.itemPriceTiers && posState.itemPriceTiers[prod.id]) || posState.priceTier || 1);

            contentEl.innerHTML = `
                <div class="bg-slate-100 dark:bg-slate-800 p-3.5 rounded-2xl flex items-center justify-between">
                    <span class="text-xs font-bold text-slate-500">رقم الباركود</span>
                    <span class="font-extrabold text-sm num">${prod.barcode || 'غير محدد'}</span>
                </div>
                <div class="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <div class="flex justify-between">
                        <span class="text-slate-500">اسم المنتج:</span>
                        <span class="font-extrabold text-slate-900 dark:text-white">${prod.name}</span>
                    </div>
                    <div class="flex justify-between">
                        <span class="text-slate-500">الكمية بالمخزون:</span>
                        <span class="font-extrabold num ${Number(prod.qty) <= 5 ? 'text-brandRed' : 'text-brandGreen'}">${Number(prod.qty || 0)}</span>
                    </div>
                    <div class="flex justify-between">
                        <span class="text-slate-500">سعر الشراء:</span>
                        <span class="font-bold num">${formatMoney(prod.buyPrice)}</span>
                    </div>
                </div>
                <div>
                    <span class="text-xs font-extrabold text-slate-500 block mb-2">اختر تسعيرة هذا المنتج:</span>
                    <div class="grid grid-cols-3 gap-2 text-center">
                        <button type="button" onclick="setIndividualProductPriceTier('${prod.id}', 1)"
                            class="p-2.5 rounded-2xl border transition-all cursor-pointer ${currentTier === 1 ? 'bg-brandGreen text-white border-brandGreen shadow-md' : 'bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-900/50 text-slate-800 dark:text-white'}">
                            <span class="text-[11px] block opacity-80">السعر 1</span>
                            <span class="font-extrabold num">${formatMoney(prod.price1)}</span>
                        </button>
                        <button type="button" onclick="setIndividualProductPriceTier('${prod.id}', 2)"
                            class="p-2.5 rounded-2xl border transition-all cursor-pointer ${currentTier === 2 ? 'bg-brandGreen text-white border-brandGreen shadow-md' : 'bg-slate-100 dark:bg-slate-800 border-transparent text-slate-800 dark:text-white'}">
                            <span class="text-[11px] block opacity-80">السعر 2</span>
                            <span class="font-extrabold num">${formatMoney(prod.price2)}</span>
                        </button>
                        <button type="button" onclick="setIndividualProductPriceTier('${prod.id}', 3)"
                            class="p-2.5 rounded-2xl border transition-all cursor-pointer ${currentTier === 3 ? 'bg-brandGreen text-white border-brandGreen shadow-md' : 'bg-slate-100 dark:bg-slate-800 border-transparent text-slate-800 dark:text-white'}">
                            <span class="text-[11px] block opacity-80">السعر 3</span>
                            <span class="font-extrabold num">${formatMoney(prod.price3)}</span>
                        </button>
                    </div>
                </div>
            `;
            openModal('modal-pos-product-info');
        }

        function renderPosCart() {
            const listEl = document.getElementById('pos-cart-list');
            if (!listEl) return;

            if (!posState.cart.length) {
                listEl.innerHTML = `
                    <div id="pos-empty-state" class="h-full flex flex-col items-center justify-center text-slate-400 py-10">
                        <i data-lucide="shopping-bag" class="w-14 h-14 mb-2 opacity-30"></i>
                        <p class="font-bold text-sm">قائمة البيع فارغة</p>
                        <p class="text-xs mt-1">ابحث عن منتج أو امسح الباركود لإضافته</p>
                    </div>
                `;
                safeCreateIcons();
                return;
            }

            listEl.innerHTML = posState.cart.map((item, idx) => {
                const rowTotal = Math.max(0, (Number(item.qty || 0) * Number(item.price || 0)) - Number(item.discount || 0));
                return `
                    <div class="bg-white dark:bg-slate-900 p-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto">
                        <button type="button" onclick="openPosProductInfo('${item.productId}')" class="min-w-[84px] max-w-[110px] truncate text-right font-extrabold text-xs text-slate-900 dark:text-white hover:text-brandGreen underline-offset-2 hover:underline" title="${item.name}">
                            ${item.name}
                        </button>
                        <input type="number" step="1" min="1" value="${item.qty}" onchange="updateCartItemField(${idx}, 'qty', this.value)" title="الكمية"
                            class="w-12 px-1.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-center font-extrabold text-xs outline-none num">
                        <input type="number" step="0.01" min="0" value="${item.price}" onchange="updateCartItemField(${idx}, 'price', this.value)" title="السعر"
                            class="w-16 px-1.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-center font-extrabold text-xs outline-none num">
                        <input type="number" step="0.01" min="0" value="${item.discount}" onchange="updateCartItemField(${idx}, 'discount', this.value)" title="الخصم"
                            class="w-14 px-1.5 py-1.5 rounded-xl bg-orange-50 dark:bg-orange-950/30 text-brandOrange text-center font-extrabold text-xs outline-none num">
                        <span class="min-w-[54px] text-left font-extrabold text-xs text-brandGreen num">${formatMoney(rowTotal)}</span>
                        <button type="button" onclick="removeCartItem(${idx})" class="p-1.5 rounded-xl text-brandRed hover:bg-red-50 dark:hover:bg-red-950/30 shrink-0" title="حذف">
                            <i data-lucide="trash-2" class="w-4 h-4"></i>
                        </button>
                    </div>
                `;
            }).join('');

            safeCreateIcons();
        }

        function reprintLastInvoice() {
            closePosMenu();
            const last = (appState.invoices || []).find(i => i.type === 'sale');
            if (last) printInvoiceDocument(last);
        }

        function openPosInvoiceSelector(mode) {
            closePosMenu();
            const titleEl = document.getElementById('inv-selector-title');
            const listEl = document.getElementById('inv-selector-list');
            const sales = (appState.invoices || []).filter(i => i.type === 'sale');
            if (titleEl) titleEl.textContent = mode === 'edit' ? 'اختر فاتورة لتعديلها' : 'اختر فاتورة لحذفها';

            if (!sales.length) {
                listEl.innerHTML = `<p class="text-center text-slate-400 text-xs py-6">لا توجد فواتير مبيعات سابقة</p>`;
            } else {
                listEl.innerHTML = sales.map(inv => `
                    <button type="button" onclick="handlePosInvoiceAction('${mode}', '${inv.id}')" class="w-full p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:border-brandGreen border border-transparent flex items-center justify-between text-right">
                        <div>
                            <span class="font-extrabold text-sm block">${inv.customerName} (#${inv.id})</span>
                            <span class="text-xs text-slate-400">${formatArabicDate(inv.date)}</span>
                        </div>
                        <span class="font-extrabold text-sm text-brandGreen num">${formatMoney(inv.total)}</span>
                    </button>
                `).join('');
            }
            openModal('modal-invoice-selector');
        }

        function handlePosInvoiceAction(mode, invoiceId) {
            const idx = (appState.invoices || []).findIndex(i => i.id === invoiceId);
            if (idx === -1) return;
            const inv = appState.invoices[idx];

            if (mode === 'delete') {
                appState.invoices.splice(idx, 1);
                saveState();
                closeModal('modal-invoice-selector');
            } else if (mode === 'edit') {
                posState.editingInvoiceId = inv.id;
                posState.selectedCustomerId = inv.customerId || null;
                posState.cart = JSON.parse(JSON.stringify(inv.items || []));
                const custInput = document.getElementById('pos-customer-search');
                if (custInput) custInput.value = inv.customerId ? inv.customerName : '';
                const editBadge = document.getElementById('pos-edit-badge');
                if (editBadge) editBadge.classList.remove('hidden');
                renderPosCart();
                updatePosTotals();
                closeModal('modal-invoice-selector');
            }
        }

        // ==========================================
        // 7. CHECKOUT, INVOICES, CUSTOMERS, PRODUCTS & SETTINGS
        // ==========================================
        let checkoutState = {
            isPaid: true,
            lastCompletedInvoice: null
        };

        function openCheckoutModal() {
            if (!posState.cart.length) return;
            const subtotal = getCartSubtotal();
            const customer = (appState.customers || []).find(c => c.id === posState.selectedCustomerId);
            const oldDebt = customer ? Number(customer.debt || 0) : 0;

            document.getElementById('checkout-step-1').classList.remove('hidden');
            document.getElementById('checkout-step-2').classList.add('hidden');

            document.getElementById('chk-subtotal').textContent = formatMoney(subtotal);
            document.getElementById('chk-discount').value = 0;
            document.getElementById('chk-paid').value = subtotal.toFixed(2);
            document.getElementById('chk-old-debt').textContent = formatMoney(oldDebt);
            document.getElementById('chk-customer-name').value = customer ? customer.name : '';

            setCheckoutStatus(true);
            openModal('modal-checkout');
        }

        function setCheckoutStatus(isPaid) {
            checkoutState.isPaid = isPaid;
            const btnPaid = document.getElementById('btn-status-paid');
            const btnUnpaid = document.getElementById('btn-status-unpaid');
            const subtotal = getCartSubtotal();
            const discount = Math.max(0, parseFloat(document.getElementById('chk-discount').value) || 0);
            const netTotal = Math.max(0, subtotal - discount);

            if (isPaid) {
                btnPaid.className = 'py-3.5 rounded-xl font-extrabold text-lg bg-brandGreen text-white shadow-md transition-all';
                btnUnpaid.className = 'py-3.5 rounded-xl font-extrabold text-lg text-slate-500 dark:text-slate-400 transition-all';
                document.getElementById('chk-paid').value = netTotal.toFixed(2);
            } else {
                btnUnpaid.className = 'py-3.5 rounded-xl font-extrabold text-lg bg-brandRed text-white shadow-md transition-all';
                btnPaid.className = 'py-3.5 rounded-xl font-extrabold text-lg text-slate-500 dark:text-slate-400 transition-all';
                document.getElementById('chk-paid').value = '0';
            }
            recalculateCheckout(false);
        }

        function recalculateCheckout(fromPaidInput = false) {
            const subtotal = getCartSubtotal();
            const discount = Math.max(0, parseFloat(document.getElementById('chk-discount').value) || 0);
            const netTotal = Math.max(0, subtotal - discount);
            let paid = Math.max(0, parseFloat(document.getElementById('chk-paid').value) || 0);

            if (!fromPaidInput && checkoutState.isPaid) {
                paid = netTotal;
                document.getElementById('chk-paid').value = netTotal.toFixed(2);
            }

            if (fromPaidInput) {
                const btnPaid = document.getElementById('btn-status-paid');
                const btnUnpaid = document.getElementById('btn-status-unpaid');
                checkoutState.isPaid = paid >= netTotal;
                if (checkoutState.isPaid) {
                    btnPaid.className = 'py-3.5 rounded-xl font-extrabold text-lg bg-brandGreen text-white shadow-md transition-all';
                    btnUnpaid.className = 'py-3.5 rounded-xl font-extrabold text-lg text-slate-500 dark:text-slate-400 transition-all';
                } else {
                    btnUnpaid.className = 'py-3.5 rounded-xl font-extrabold text-lg bg-brandRed text-white shadow-md transition-all';
                    btnPaid.className = 'py-3.5 rounded-xl font-extrabold text-lg text-slate-500 dark:text-slate-400 transition-all';
                }
            }

            const customer = (appState.customers || []).find(c => c.id === posState.selectedCustomerId);
            const oldDebt = customer ? Number(customer.debt || 0) : 0;
            const remainingInvoice = Math.max(0, netTotal - paid);
            const newDebt = oldDebt + remainingInvoice;

            document.getElementById('chk-new-debt').textContent = formatMoney(newDebt);
        }

        function openQuickAddCustomerModal() {
            document.getElementById('quick-cust-name').value = document.getElementById('chk-customer-name').value.trim();
            document.getElementById('quick-cust-phone').value = '';
            openModal('modal-quick-customer');
        }

        function saveQuickCustomer() {
            const name = document.getElementById('quick-cust-name').value.trim();
            const phone = document.getElementById('quick-cust-phone').value.trim();
            if (!name) return;

            const newCust = {
                id: 'c_' + Date.now(),
                name,
                phone,
                address: '',
                allowDebt: true,
                debtLimit: 0,
                debt: 0
            };
            appState.customers.push(newCust);
            saveState();

            selectPosCustomer(newCust.id);
            document.getElementById('chk-customer-name').value = newCust.name;
            recalculateCheckout();
            closeModal('modal-quick-customer');
        }

        function finalizeSale(shouldPrint) {
            const subtotal = getCartSubtotal();
            const discount = Math.max(0, parseFloat(document.getElementById('chk-discount').value) || 0);
            const netTotal = Math.max(0, subtotal - discount);
            const paid = Math.max(0, parseFloat(document.getElementById('chk-paid').value) || 0);
            const remaining = Math.max(0, netTotal - paid);
            const customerNameInput = document.getElementById('chk-customer-name').value.trim();

            let customer = (appState.customers || []).find(c => c.id === posState.selectedCustomerId);
            if (!customer && customerNameInput) {
                customer = (appState.customers || []).find(c => c.name === customerNameInput);
            }

            if (remaining > 0 && customer && customer.allowDebt === false) {
                return;
            }

            const oldDebt = customer ? Number(customer.debt || 0) : 0;
            const newDebt = oldDebt + remaining;

            // Update stock quantities
            posState.cart.forEach(item => {
                const prod = (appState.products || []).find(p => p.id === item.productId);
                if (prod) {
                    prod.qty = Math.max(0, Number(prod.qty || 0) - Number(item.qty || 0));
                }
            });

            if (customer) {
                customer.debt = newDebt;
            }

            const invoice = {
                id: posState.editingInvoiceId || ('INV-' + String(Date.now()).slice(-6)),
                type: 'sale',
                date: new Date().toISOString(),
                customerId: customer ? customer.id : null,
                customerName: customer ? customer.name : (customerNameInput || 'زبون نقدي'),
                items: JSON.parse(JSON.stringify(posState.cart)),
                subtotal,
                discount,
                total: netTotal,
                paid,
                oldDebt,
                newDebt,
                isPaid: remaining <= 0
            };

            if (posState.editingInvoiceId) {
                const idx = appState.invoices.findIndex(i => i.id === posState.editingInvoiceId);
                if (idx > -1) appState.invoices[idx] = invoice;
                else appState.invoices.unshift(invoice);
            } else {
                appState.invoices.unshift(invoice);
            }

            if (customer) {
                appState.transactions.unshift({
                    id: 'tx_' + Date.now(),
                    customerId: customer.id,
                    type: 'invoice',
                    invoiceId: invoice.id,
                    amount: netTotal,
                    paid,
                    date: invoice.date,
                    note: `فاتورة مبيعات #${invoice.id}`
                });
            }

            posState.lastInvoiceId = invoice.id;
            checkoutState.lastCompletedInvoice = invoice;
            saveState();

            if (shouldPrint) {
                printInvoiceDocument(invoice);
            }

            document.getElementById('checkout-step-1').classList.add('hidden');
            document.getElementById('checkout-step-2').classList.remove('hidden');
            safeCreateIcons();
        }

        function shareCurrentInvoiceWhatsApp() {
            const inv = checkoutState.lastCompletedInvoice;
            if (!inv) return;
            const lines = [
                `*${appState.settings.storeName}*`,
                `فاتورة رقم: ${inv.id}`,
                `التاريخ: ${formatArabicDate(inv.date)}`,
                `العميل: ${inv.customerName}`,
                `----------------`,
                ...inv.items.map(i => `• ${i.name} (${i.qty} × ${formatMoney(i.price)}) = ${formatMoney(i.qty * i.price - (i.discount || 0))}`),
                `----------------`,
                `الإجمالي: ${formatMoney(inv.total)}`,
                `المدفوع: ${formatMoney(inv.paid)}`,
                `الحساب الجديد: ${formatMoney(inv.newDebt)}`
            ];
            const url = `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
            window.open(url, '_blank');
        }

        function finishCheckoutFlow() {
            posState.cart = [];
            posState.itemPriceTiers = {};
            posState.editingInvoiceId = null;
            document.getElementById('pos-edit-badge').classList.add('hidden');
            clearPosCustomer();
            renderPosCart();
            updatePosTotals();
            closeModal('modal-checkout');
        }

        function printInvoiceDocument(inv) {
            const printArea = document.getElementById('print-area');
            if (!printArea || !inv) return;
            printArea.classList.remove('hidden');
            printArea.innerHTML = `
                <div dir="rtl" style="max-width:${appState.settings.paperSize === '58mm' ? '58mm' : '80mm'};margin:auto;font-family:Cairo,sans-serif;font-size:12px;">
                    <h2 style="text-align:center;font-weight:800;margin:0 0 4px;">${appState.settings.storeName}</h2>
                    <p style="text-align:center;margin:0 0 8px;font-size:11px;">فاتورة #${inv.id} | ${formatArabicDate(inv.date)}</p>
                    <p style="margin:0 0 6px;">العميل: <strong>${inv.customerName}</strong></p>
                    <hr/>
                    <table style="width:100%;border-collapse:collapse;margin:6px 0;">
                        <thead><tr><th align="right">الصنف</th><th>الكمية</th><th align="left">المجموع</th></tr></thead>
                        <tbody>
                            ${inv.items.map(i => `<tr><td>${i.name}</td><td align="center">${i.qty}</td><td align="left">${formatMoney(i.qty * i.price - (i.discount || 0))}</td></tr>`).join('')}
                        </tbody>
                    </table>
                    <hr/>
                    <p style="display:flex;justify-content:space-between;margin:3px 0;"><span>الإجمالي:</span><strong>${formatMoney(inv.total)}</strong></p>
                    <p style="display:flex;justify-content:space-between;margin:3px 0;"><span>المدفوع:</span><strong>${formatMoney(inv.paid)}</strong></p>
                    <p style="display:flex;justify-content:space-between;margin:3px 0;"><span>الحساب الجديد:</span><strong>${formatMoney(inv.newDebt)}</strong></p>
                    <p style="text-align:center;margin-top:10px;font-size:11px;">${appState.settings.storeFooter}</p>
                </div>
            `;
            window.print();
            printArea.classList.add('hidden');
        }

        // Customers & Suppliers Logic
        let activePartiesTab = 'customer'; // 'customer' | 'supplier'
        let newCustomerAllowDebt = true;
        let currentViewingCustomerId = null;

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

        function openAddPartyWithType(partyType) {
            closePartyAddMenu();
            switchPartiesTab(partyType);
            openAddCustomerPage();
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

        function openAddCustomerPage() {
            const isSupplier = activePartiesTab === 'supplier';
            document.getElementById('cust-name').value = '';
            document.getElementById('cust-phone').value = '';
            document.getElementById('cust-address').value = '';
            document.getElementById('cust-debt-limit').value = '';
            document.getElementById('cust-opening-balance').value = '0';

            document.getElementById('add-party-page-title').textContent = isSupplier ? 'إضافة مورد جديد' : 'إضافة عميل جديد';
            document.getElementById('add-party-name-label').textContent = isSupplier ? 'اسم المورد / الشركة *' : 'اسم العميل *';
            document.getElementById('add-party-balance-label').textContent = isSupplier ? 'الرصيد الافتتاحي (مستحقات سابقة للمورد)' : 'الرصيد الافتتاحي (دين سابق إن وجد)';
            document.getElementById('add-party-submit-btn').textContent = isSupplier ? 'حفظ المورد' : 'حفظ العميل';

            const permSection = document.getElementById('party-debt-permission-section');
            const limitWrap = document.getElementById('debt-limit-wrapper');
            if (isSupplier) {
                if (permSection) permSection.classList.add('hidden');
                if (limitWrap) limitWrap.classList.add('hidden');
            } else {
                if (permSection) permSection.classList.remove('hidden');
                setDebtPermission(true);
            }

            navigateTo('customer-add');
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

        function saveNewCustomer(e) {
            e.preventDefault();
            const name = document.getElementById('cust-name').value.trim();
            if (!name) return;

            const isSupplier = activePartiesTab === 'supplier';
            const customer = {
                id: (isSupplier ? 's_' : 'c_') + Date.now(),
                partyType: activePartiesTab,
                name,
                phone: document.getElementById('cust-phone').value.trim(),
                address: document.getElementById('cust-address').value.trim(),
                allowDebt: isSupplier ? true : newCustomerAllowDebt,
                debtLimit: isSupplier ? 0 : (parseFloat(document.getElementById('cust-debt-limit').value) || 0),
                debt: parseFloat(document.getElementById('cust-opening-balance').value) || 0
            };

            appState.customers.unshift(customer);
            saveState();
            navigateTo('customers');
        }

        function renderCustomersList() {
            const container = document.getElementById('customers-list-container');
            const q = (document.getElementById('customers-search-input')?.value || '').trim().toLowerCase();
            if (!container) return;

            const isSupplier = activePartiesTab === 'supplier';
            const filtered = (appState.customers || []).filter(c =>
                (c.partyType || 'customer') === activePartiesTab &&
                (!q || String(c.name || '').toLowerCase().includes(q) || String(c.phone || '').includes(q))
            );

            if (!filtered.length) {
                container.innerHTML = `<p class="text-center text-slate-400 text-sm py-10 font-bold">${isSupplier ? 'لا يوجد موردون مسجلون' : 'لا يوجد عملاء مسجلون'}</p>`;
                return;
            }

            container.innerHTML = filtered.map(c => `
                <button type="button" onclick="openCustomerDetails('${c.id}')" class="uiverse-neumorphic-card w-full p-4 flex items-center justify-between text-right cursor-pointer">
                    <div>
                        <h3 class="font-extrabold text-base text-slate-900 dark:text-white">${c.name}</h3>
                        <p class="text-xs text-slate-600 dark:text-slate-300 mt-0.5 num">${c.phone || 'بدون هاتف'} ${c.address ? '• ' + c.address : ''}</p>
                    </div>
                    <div class="text-left">
                        <span class="text-[11px] text-slate-500 dark:text-slate-400 block">${isSupplier ? 'المستحقات' : 'الدين'}</span>
                        <span class="font-extrabold text-base ${Number(c.debt || 0) > 0 ? 'text-brandRed' : 'text-brandGreen'} num">${formatMoney(c.debt)}</span>
                    </div>
                </button>
            `).join('');
        }

        function openCustomerDetails(customerId) {
            const c = (appState.customers || []).find(item => item.id === customerId);
            if (!c) return;
            currentViewingCustomerId = c.id;
            const isSupplier = (c.partyType || 'customer') === 'supplier';

            document.getElementById('detail-party-header-title').textContent = isSupplier ? 'ملف المورد' : 'ملف العميل';
            document.getElementById('detail-cust-name').textContent = c.name;
            document.getElementById('detail-cust-phone').textContent = c.phone || 'بدون رقم هاتف';
            document.getElementById('detail-cust-address').textContent = c.address || 'بدون عنوان';
            document.getElementById('detail-cust-debt').textContent = formatMoney(c.debt);
            document.getElementById('detail-party-debt-label').textContent = isSupplier ? 'المستحقات الحالية للمورد:' : 'الدين الحالي المستحق:';
            document.getElementById('detail-btn-add-debt-text').textContent = isSupplier ? 'إضافة مستحقات' : 'إضافة دين';
            document.getElementById('detail-btn-pay-debt-text').textContent = isSupplier ? 'تسديد للمورد' : 'تسديد';

            const statusBadge = document.getElementById('detail-cust-status');
            if (isSupplier) {
                statusBadge.textContent = 'مورد معتمد';
                statusBadge.className = 'px-3 py-1 rounded-xl text-xs font-bold bg-orange-100 text-brandOrange';
            } else if (c.allowDebt !== false) {
                statusBadge.textContent = 'مسموح الاستدانة';
                statusBadge.className = 'px-3 py-1 rounded-xl text-xs font-bold bg-green-100 text-brandGreen';
            } else {
                statusBadge.textContent = 'ممنوع من الاستدانة';
                statusBadge.className = 'px-3 py-1 rounded-xl text-xs font-bold bg-red-100 text-brandRed';
            }

            const txs = (appState.transactions || []).filter(t => t.customerId === c.id);
            const txList = document.getElementById('detail-cust-transactions');
            if (!txs.length) {
                txList.innerHTML = `<p class="text-center text-slate-400 text-xs py-6">${isSupplier ? 'لا توجد معاملات مسجلة لهذا المورد' : 'لا توجد معاملات مسجلة لهذا العميل'}</p>`;
            } else {
                txList.innerHTML = txs.map(t => `
                    <button type="button" onclick="openTransactionModal('${t.id}')" class="w-full bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-right">
                        <div>
                            <span class="font-bold text-sm block">${t.note || 'معاملة'}</span>
                            <span class="text-[11px] text-slate-400">${formatArabicDate(t.date)}</span>
                        </div>
                        <span class="font-extrabold text-sm ${t.type === 'payment' ? 'text-brandGreen' : 'text-brandRed'} num">${formatMoney(t.amount)}</span>
                    </button>
                `).join('');
            }

            navigateTo('customer-details');
        }

        function deleteCurrentCustomer() {
            if (!currentViewingCustomerId) return;
            appState.customers = appState.customers.filter(c => c.id !== currentViewingCustomerId);
            saveState();
            navigateTo('customers');
        }

        function openDebtActionModal(type) {
            document.getElementById('debt-modal-type').value = type;
            document.getElementById('debt-modal-title').textContent = type === 'payment' ? 'تسديد مبلغ من الدين' : 'إضافة دين جديد';
            document.getElementById('debt-modal-amount').value = '';
            document.getElementById('debt-modal-note').value = '';
            openModal('modal-debt-action');
        }

        function submitDebtAction() {
            const type = document.getElementById('debt-modal-type').value;
            const amount = parseFloat(document.getElementById('debt-modal-amount').value) || 0;
            const note = document.getElementById('debt-modal-note').value.trim();
            const customer = (appState.customers || []).find(c => c.id === currentViewingCustomerId);
            if (!customer || amount <= 0) return;

            if (type === 'payment') {
                customer.debt = Math.max(0, Number(customer.debt || 0) - amount);
            } else {
                customer.debt = Number(customer.debt || 0) + amount;
            }

            appState.transactions.unshift({
                id: 'tx_' + Date.now(),
                customerId: customer.id,
                type,
                amount,
                date: new Date().toISOString(),
                note: note || (type === 'payment' ? 'سند تسديد نقدي' : 'إضافة دين يدوي')
            });

            saveState();
            closeModal('modal-debt-action');
            openCustomerDetails(customer.id);
        }

        function openTransactionModal(txId) {
            const tx = (appState.transactions || []).find(t => t.id === txId);
            if (!tx) return;
            const content = document.getElementById('tx-modal-content');
            const docBtnText = document.getElementById('tx-btn-open-doc-text');

            content.innerHTML = `
                <div class="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 space-y-1.5">
                    <div class="flex justify-between"><span class="text-slate-500">البيان:</span><strong>${tx.note}</strong></div>
                    <div class="flex justify-between"><span class="text-slate-500">التاريخ:</span><strong>${formatArabicDate(tx.date)}</strong></div>
                    <div class="flex justify-between"><span class="text-slate-500">المبلغ:</span><strong class="num">${formatMoney(tx.amount)}</strong></div>
                </div>
            `;
            docBtnText.textContent = tx.invoiceId ? 'فتح الفاتورة' : 'عرض السند';
            openModal('modal-tx-details');
        }

        // Invoices Section
        let currentInvoiceFilter = 'all';
        let poTempItems = [];

        function setInvoiceFilter(filter) {
            currentInvoiceFilter = filter;
            document.querySelectorAll('.inv-filter-btn').forEach(btn => {
                btn.classList.remove('bg-slate-900', 'text-white', 'dark:bg-white', 'dark:text-slate-900');
                btn.classList.add('bg-slate-100', 'dark:bg-slate-800');
            });
            const active = document.getElementById(`inv-filter-${filter}`);
            if (active) {
                active.classList.remove('bg-slate-100', 'dark:bg-slate-800');
                active.classList.add('bg-slate-900', 'text-white', 'dark:bg-white', 'dark:text-slate-900');
            }
            renderInvoicesList();
        }

        function renderInvoicesList() {
            const container = document.getElementById('invoices-list-container');
            if (!container) return;

            let list = appState.invoices || [];
            if (currentInvoiceFilter === 'sale') list = list.filter(i => i.type === 'sale');
            else if (currentInvoiceFilter === 'purchase') list = list.filter(i => i.type === 'purchase');
            else if (currentInvoiceFilter === 'order') list = list.filter(i => i.type === 'order');
            else if (currentInvoiceFilter === 'paid') list = list.filter(i => i.isPaid);
            else if (currentInvoiceFilter === 'unpaid') list = list.filter(i => !i.isPaid);

            if (!list.length) {
                container.innerHTML = `<p class="text-center text-slate-400 text-sm py-12 font-bold">لا توجد فواتير في هذا التصنيف</p>`;
                return;
            }

            container.innerHTML = list.map(inv => `
                <div class="uiverse-neumorphic-card p-4 flex items-center justify-between">
                    <div>
                        <span class="font-extrabold text-sm block text-slate-900 dark:text-white">${inv.customerName || inv.partyName || 'فاتورة'} (#${inv.id})</span>
                        <span class="text-xs text-slate-500 dark:text-slate-300">${formatArabicDate(inv.date)}</span>
                    </div>
                    <div class="text-left">
                        <span class="font-extrabold text-base ${inv.isPaid ? 'text-brandGreen' : 'text-brandRed'} num block">${formatMoney(inv.total)}</span>
                        <span class="text-[11px] font-bold ${inv.isPaid ? 'text-brandGreen' : 'text-brandRed'}">${inv.isPaid ? 'خالص' : 'غير خالص'}</span>
                    </div>
                </div>
            `).join('');
        }

        function toggleInvoicesFab() {
            const container = document.getElementById('invoices-fab-container');
            const btn = document.getElementById('invoices-fab-btn');
            container.classList.toggle('fab-open');
            btn.classList.toggle('rotate-45');
        }

        function startNewInvoiceFromFab(type) {
            toggleInvoicesFab();
            if (type === 'sale') {
                navigateTo('pos');
                return;
            }
            poTempItems = [];
            document.getElementById('po-type').value = type;
            document.getElementById('po-modal-title').textContent = type === 'purchase' ? 'فاتورة مشتريات من مورد' : 'فاتورة طلب جديدة';
            document.getElementById('po-party-name').value = '';
            renderPoItems();
            openModal('modal-purchase-order');
        }

        function addPoItem() {
            const name = document.getElementById('po-item-name').value.trim();
            const barcode = document.getElementById('po-item-barcode').value.trim();
            const qty = parseFloat(document.getElementById('po-item-qty').value) || 0;
            const cost = parseFloat(document.getElementById('po-item-cost').value) || 0;
            if (!name || qty <= 0) return;

            poTempItems.push({ name, barcode, qty, cost });
            document.getElementById('po-item-name').value = '';
            document.getElementById('po-item-barcode').value = '';
            document.getElementById('po-item-qty').value = '';
            document.getElementById('po-item-cost').value = '';
            renderPoItems();
        }

        function renderPoItems() {
            const listEl = document.getElementById('po-items-list');
            const totalEl = document.getElementById('po-total');
            const total = poTempItems.reduce((s, i) => s + i.qty * i.cost, 0);
            totalEl.textContent = formatMoney(total);

            listEl.innerHTML = poTempItems.map((item, i) => `
                <div class="flex justify-between items-center p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
                    <span>${item.name} (${item.qty} × ${formatMoney(item.cost)})</span>
                    <button type="button" onclick="poTempItems.splice(${i},1);renderPoItems()" class="text-brandRed">حذف</button>
                </div>
            `).join('');
        }

        function savePurchaseOrOrderInvoice() {
            const type = document.getElementById('po-type').value;
            const partyName = document.getElementById('po-party-name').value.trim() || 'مورد عام';
            if (!poTempItems.length) return;

            const total = poTempItems.reduce((s, i) => s + i.qty * i.cost, 0);

            if (type === 'purchase') {
                poTempItems.forEach(item => {
                    let existing = appState.products.find(p => (item.barcode && p.barcode === item.barcode) || p.name === item.name);
                    if (existing) {
                        existing.qty = Number(existing.qty || 0) + item.qty;
                        existing.buyPrice = item.cost;
                    } else {
                        appState.products.unshift({
                            id: 'p_' + Date.now() + Math.random().toString(36).slice(2, 5),
                            barcode: item.barcode || String(Math.floor(1000 + Math.random() * 9000)),
                            name: item.name,
                            buyPrice: item.cost,
                            qty: item.qty,
                            price1: Math.round(item.cost * 1.2),
                            price2: Math.round(item.cost * 1.15),
                            price3: Math.round(item.cost * 1.1)
                        });
                    }
                });
            }

            appState.invoices.unshift({
                id: (type === 'purchase' ? 'PUR-' : 'ORD-') + String(Date.now()).slice(-6),
                type,
                date: new Date().toISOString(),
                customerName: partyName,
                items: poTempItems,
                total,
                isPaid: true
            });

            saveState();
            closeModal('modal-purchase-order');
            renderInvoicesList();
        }

        // Products Section
        function renderProductsList() {
            const container = document.getElementById('products-list-container');
            const q = (document.getElementById('products-search-input')?.value || '').trim().toLowerCase();
            if (!container) return;

            const filtered = (appState.products || []).filter(p =>
                !q || String(p.name || '').toLowerCase().includes(q) || String(p.barcode || '').toLowerCase().includes(q)
            );

            container.innerHTML = filtered.map(p => `
                <button type="button" onclick="openProductModal('${p.id}')" class="uiverse-neumorphic-card w-full p-4 flex items-center justify-between text-right cursor-pointer">
                    <div>
                        <h3 class="font-extrabold text-sm text-slate-900 dark:text-white">${p.name}</h3>
                        <span class="text-xs text-slate-600 dark:text-slate-300 num">باركود: ${p.barcode || '-'} • المخزون: ${p.qty}</span>
                    </div>
                    <div class="text-left">
                        <span class="font-extrabold text-sm text-brandGreen num block">${formatMoney(p.price1)}</span>
                        <span class="text-[11px] text-slate-500 dark:text-slate-300 num">${formatMoney(p.price2)} / ${formatMoney(p.price3)}</span>
                    </div>
                </button>
            `).join('');
        }

        function openProductModal(productId) {
            const prod = productId ? (appState.products || []).find(p => p.id === productId) : null;
            document.getElementById('prod-id').value = prod ? prod.id : '';
            document.getElementById('prod-barcode').value = prod ? (prod.barcode || '') : '';
            document.getElementById('prod-name').value = prod ? prod.name : '';
            document.getElementById('prod-buy-price').value = prod ? prod.buyPrice : 0;
            document.getElementById('prod-qty').value = prod ? prod.qty : 0;
            document.getElementById('prod-price-1').value = prod ? prod.price1 : 0;
            document.getElementById('prod-price-2').value = prod ? prod.price2 : 0;
            document.getElementById('prod-price-3').value = prod ? prod.price3 : 0;

            const delBtn = document.getElementById('btn-delete-prod');
            if (prod) delBtn.classList.remove('hidden');
            else delBtn.classList.add('hidden');

            openModal('modal-product');
        }

        function saveProduct() {
            const id = document.getElementById('prod-id').value;
            const name = document.getElementById('prod-name').value.trim();
            if (!name) return;

            const data = {
                id: id || ('p_' + Date.now()),
                barcode: document.getElementById('prod-barcode').value.trim(),
                name,
                buyPrice: parseFloat(document.getElementById('prod-buy-price').value) || 0,
                qty: parseInt(document.getElementById('prod-qty').value, 10) || 0,
                price1: parseFloat(document.getElementById('prod-price-1').value) || 0,
                price2: parseFloat(document.getElementById('prod-price-2').value) || 0,
                price3: parseFloat(document.getElementById('prod-price-3').value) || 0
            };

            if (id) {
                const idx = appState.products.findIndex(p => p.id === id);
                if (idx > -1) appState.products[idx] = data;
            } else {
                appState.products.unshift(data);
            }

            saveState();
            closeModal('modal-product');
            renderProductsList();
        }

        function deleteProduct() {
            const id = document.getElementById('prod-id').value;
            if (!id) return;
            appState.products = appState.products.filter(p => p.id !== id);
            saveState();
            closeModal('modal-product');
            renderProductsList();
        }

        // Barcode Scanner
        let html5QrScanner = null;
        let scannerTargetMode = 'pos';

        function openBarcodeScanner(mode) {
            scannerTargetMode = mode;
            document.getElementById('manual-barcode-input').value = '';
            openModal('modal-scanner');

            if (typeof Html5Qrcode !== 'undefined') {
                try {
                    html5QrScanner = new Html5Qrcode('qr-reader');
                    html5QrScanner.start(
                        { facingMode: 'environment' },
                        { fps: 10, qrbox: { width: 220, height: 140 } },
                        (decodedText) => {
                            handleScannedBarcode(decodedText);
                        }
                    ).catch(() => {});
                } catch (e) {}
            }
        }

        function closeBarcodeScanner() {
            if (html5QrScanner) {
                html5QrScanner.stop().catch(() => {});
                html5QrScanner = null;
            }
            closeModal('modal-scanner');
        }

        function submitManualBarcode() {
            const code = document.getElementById('manual-barcode-input').value.trim();
            if (code) handleScannedBarcode(code);
        }

        function handleScannedBarcode(code) {
            closeBarcodeScanner();
            const prod = (appState.products || []).find(p => String(p.barcode) === String(code));
            if (scannerTargetMode === 'pos') {
                if (prod) addProductToCart(prod.id, 1);
            } else {
                if (prod) openProductModal(prod.id);
                else {
                    openProductModal(null);
                    document.getElementById('prod-barcode').value = code;
                }
            }
        }

        // Settings, Backup & Security
        function loadSettingsForm() {
            document.getElementById('set-store-name').value = appState.settings.storeName || '';
            document.getElementById('set-store-footer').value = appState.settings.storeFooter || '';
            selectPaperSize(appState.settings.paperSize || '80mm', false);
            updateBiometricToggleUI();
        }

        function selectPaperSize(size, persist = true) {
            appState.settings.paperSize = size;
            const p58 = document.getElementById('paper-58');
            const p80 = document.getElementById('paper-80');
            if (size === '58mm') {
                p58.className = 'py-2.5 rounded-xl font-bold text-sm border-2 border-brandGreen bg-green-50 dark:bg-green-950/30 text-brandGreen num';
                p80.className = 'py-2.5 rounded-xl font-bold text-sm border-2 border-slate-200 dark:border-slate-700 num';
            } else {
                p80.className = 'py-2.5 rounded-xl font-bold text-sm border-2 border-brandGreen bg-green-50 dark:bg-green-950/30 text-brandGreen num';
                p58.className = 'py-2.5 rounded-xl font-bold text-sm border-2 border-slate-200 dark:border-slate-700 num';
            }
            if (persist) saveState();
        }

        function savePrinterSettings() {
            appState.settings.storeName = document.getElementById('set-store-name').value.trim() || 'متجر المبيعات';
            appState.settings.storeFooter = document.getElementById('set-store-footer').value.trim();
            saveState();
        }

        function testPrintReceipt() {
            printInvoiceDocument({
                id: 'TEST-01',
                date: new Date().toISOString(),
                customerName: 'عميل تجريبي',
                items: [{ name: 'منتج تجريبي', qty: 1, price: 100, discount: 0 }],
                total: 100,
                paid: 100,
                newDebt: 0
            });
        }

        function exportBackup() {
            const blob = new Blob([JSON.stringify(appState, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `tajir-backup-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(url);
        }

        function importBackup(event) {
            const file = event.target.files && event.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = function(e) {
                try {
                    const parsed = JSON.parse(e.target.result);
                    if (parsed && parsed.user && parsed.settings) {
                        appState = { ...defaultState, ...parsed };
                        saveState();
                        applyTheme();
                        renderLogos();
                    }
                } catch (err) {}
            };
            reader.readAsText(file);
        }

        function toggleBiometricSetting() {
            appState.user.biometricEnabled = !appState.user.biometricEnabled;
            saveState();
            updateBiometricToggleUI();
        }

        function updateBiometricToggleUI() {
            const btn = document.getElementById('toggle-biometric-btn');
            const dot = document.getElementById('toggle-biometric-dot');
            if (!btn || !dot) return;
            if (appState.user.biometricEnabled) {
                btn.classList.remove('bg-slate-300', 'dark:bg-slate-700');
                btn.classList.add('bg-brandGreen');
                dot.style.transform = 'translateX(-20px)';
            } else {
                btn.classList.add('bg-slate-300', 'dark:bg-slate-700');
                btn.classList.remove('bg-brandGreen');
                dot.style.transform = 'translateX(0)';
            }
        }

        function changePassword() {
            const newPin = document.getElementById('new-pin-input').value.trim();
            if (/^\d{6}$/.test(newPin)) {
                appState.user.pin = newPin;
                document.getElementById('new-pin-input').value = '';
                saveState();
            }
        }

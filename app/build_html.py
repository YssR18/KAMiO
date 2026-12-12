import re
L = open('src/orig.html', encoding='utf-8').read().split('\n')
# 1-indexed helpers
def seg(a, b): return '\n'.join(L[a-1:b])
css = seg(39, 440)          # inside <style>
body = seg(442, 1514)       # <body ...> .. modals
def rep(s, old, new, count=1):
    assert old in s, old[:60]
    return s.replace(old, new, count)


# ---- repair damaged home view in the source file ----
broken = '<div class="w-16 h-16 rounded-2xl bg-white/80 dark:bg-slate-800 text-slate-800 dark:text-slate-200 flex items-center justify-center">\n        <!-- MODAL 10'
assert broken in body
body = body.replace(broken, '''<div class="w-16 h-16 rounded-2xl bg-white/80 dark:bg-slate-800 text-slate-800 dark:text-slate-200 flex items-center justify-center">
                        <i data-lucide="package" class="w-8 h-8"></i>
                    </div>
                    <div>
                        <h3 class="text-xl font-extrabold text-slate-800 dark:text-white">المنتجات</h3>
                        <p class="text-xs text-slate-500 dark:text-slate-300 mt-1">المخزون والأسعار والباركود</p>
                    </div>
                </button>
            </div>
        </div>

        <!-- MODAL 10''')

# ---- body edits ----
body = rep(body, '<div class="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">\n                <p class="text-xs text-slate-500">',
 '<div id="default-pin-hint" class="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">\n                <p class="text-xs text-slate-500">')

# customer details: top info + two cards
a = body.index('<!-- Top Info Card -->')
b = body.index('<!-- Two Action Buttons: Add Debt / Pay Debt -->')
new_top = '''<!-- Top Info Card -->
                <div class="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div class="flex justify-between items-start">
                        <div>
                            <h3 id="detail-cust-name" class="text-xl font-extrabold">اسم العميل</h3>
                            <p id="detail-cust-phone" class="text-sm text-slate-500 mt-0.5 num">0000000000</p>
                            <p id="detail-cust-address" class="text-xs text-slate-400 mt-0.5">العنوان</p>
                        </div>
                        <span id="detail-cust-status" class="px-3 py-1 rounded-xl text-xs font-bold bg-green-100 text-brandGreen">مسموح الاستدانة</span>
                    </div>
                </div>

                <!-- Two cards -->
                <div class="grid grid-cols-2 gap-3">
                    <div class="bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm">
                        <span id="detail-party-debt-label" class="text-[11px] font-bold text-slate-500 block mb-1">الرصيد الحالي</span>
                        <span id="detail-cust-debt" class="text-2xl font-extrabold text-brandRed num block">0.00</span>
                    </div>
                    <div class="bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm">
                        <span id="detail-party-total-label" class="text-[11px] font-bold text-slate-500 block mb-1">إجمالي المشتريات</span>
                        <span id="detail-cust-total" class="text-2xl font-extrabold text-slate-800 dark:text-white num block">0.00</span>
                    </div>
                </div>

                <div class="bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm">
                    '''
body = body[:a] + new_top + body[b:]
# the original action-buttons block sat inside the first card; close structure: find its end
# original: after buttons comes "</div>\n                </div>" closing grid + card. We opened a new card wrapper so same count.

# invoices filter pills -> search + filter button
a = body.index('<!-- Filter Pills -->')
b = body.index('<!-- Invoices List -->')
body = body[:a] + '''<!-- Search + filter -->
            <div class="p-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex gap-2 relative">
                <input type="text" id="invoices-search-input" placeholder="بحث باسم العميل أو رقم الفاتورة..." oninput="renderInvoicesList()"
                    class="flex-1 min-w-0 px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-bold outline-none focus:ring-2 focus:ring-brandGreen">
                <button type="button" id="inv-filter-btn" onclick="toggleInvoiceFilterMenu()" class="relative p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200" title="تصفية">
                    <i data-lucide="list-filter" class="w-5 h-5"></i>
                    <span id="inv-filter-dot" class="hidden absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-brandRed"></span>
                </button>
                <div id="inv-filter-menu" class="hidden absolute top-full left-3 mt-1 z-30 w-48 rounded-2xl bg-white dark:bg-slate-800 shadow-xl border border-slate-200 dark:border-slate-700 p-1.5 text-sm font-bold">
                    <button onclick="setInvoiceFilter('all')" data-f="all" class="inv-filter-opt w-full text-right px-3 py-2 rounded-xl">الكل</button>
                    <button onclick="setInvoiceFilter('sale')" data-f="sale" class="inv-filter-opt w-full text-right px-3 py-2 rounded-xl">فواتير مبيعات</button>
                    <button onclick="setInvoiceFilter('purchase')" data-f="purchase" class="inv-filter-opt w-full text-right px-3 py-2 rounded-xl">فواتير مشتريات</button>
                    <button onclick="setInvoiceFilter('order')" data-f="order" class="inv-filter-opt w-full text-right px-3 py-2 rounded-xl">فواتير طلب</button>
                    <button onclick="setInvoiceFilter('paid')" data-f="paid" class="inv-filter-opt w-full text-right px-3 py-2 rounded-xl text-brandGreen">مدفوعة</button>
                    <button onclick="setInvoiceFilter('unpaid')" data-f="unpaid" class="inv-filter-opt w-full text-right px-3 py-2 rounded-xl text-brandRed">غير خالصة</button>
                </div>
            </div>

            ''' + body[b:]

# products: category chips under search
body = rep(body, '<!-- Products Grid/List -->', '''<div id="products-cat-chips" class="px-4 pb-1 flex gap-2 overflow-x-auto"></div>
            <!-- Products Grid/List -->''')
# POS catalog: chips
body = rep(body, '<div id="pos-catalog-list"', '<div id="pos-catalog-chips" class="px-4 pb-1 flex gap-2 overflow-x-auto"></div>\n\n            <div id="pos-catalog-list"')
# product modal: category + auto barcode
body = rep(body, '<input type="text" id="prod-barcode" placeholder="رقم الباركود" class="bg-transparent text-left font-extrabold text-sm outline-none w-36 num">',
 '<input type="text" id="prod-barcode" inputmode="numeric" placeholder="يُولَّد تلقائياً" class="bg-transparent text-left font-extrabold text-sm outline-none w-36 num">')
body = rep(body, '<div class="grid grid-cols-2 gap-3">\n                <div>\n                    <label class="block text-xs font-bold text-slate-500 mb-1">سعر الشراء</label>',
 '''<div>
                <label class="block text-xs font-bold text-slate-500 mb-1">التصنيف</label>
                <input type="text" id="prod-category" list="prod-category-list" placeholder="مثال: مواد غذائية" class="w-full px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 font-bold text-sm outline-none focus:ring-2 focus:ring-brandGreen">
                <datalist id="prod-category-list"></datalist>
            </div>

            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label class="block text-xs font-bold text-slate-500 mb-1">سعر الشراء</label>''')
# PO modal: paid + supplier datalist
body = rep(body, 'id="po-party-name" placeholder="مثال: شركة التوزيع"', 'id="po-party-name" list="po-party-list" placeholder="مثال: شركة التوزيع"')
body = rep(body, '<button onclick="savePurchaseOrOrderInvoice()"', '''<datalist id="po-party-list"></datalist>
            <div id="po-paid-wrap" class="flex justify-between items-center gap-3">
                <span class="font-bold text-sm">المدفوع للمورد:</span>
                <input type="number" step="0.01" id="po-paid" placeholder="الكل" class="w-32 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-left font-extrabold outline-none num">
            </div>

            <button onclick="savePurchaseOrOrderInvoice()"''')
# invoice detail modal + toast, scanner label
extra = '''
    <!-- MODAL 11: INVOICE DETAILS -->
    <div id="modal-invoice-detail" class="hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
        <div class="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div class="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
                <h3 id="invd-title" class="font-extrabold text-lg">تفاصيل الفاتورة</h3>
                <button onclick="closeModal('modal-invoice-detail')" class="p-2 rounded-xl bg-slate-100 dark:bg-slate-800"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <div id="invd-content" class="space-y-2 text-sm"></div>
            <div class="grid grid-cols-2 gap-2 pt-1">
                <button id="invd-print" class="py-3 rounded-2xl bg-slate-900 dark:bg-slate-700 text-white font-bold text-sm flex items-center justify-center gap-1.5"><i data-lucide="printer" class="w-4 h-4"></i><span>طباعة</span></button>
                <button id="invd-share" class="py-3 rounded-2xl bg-brandGreen text-white font-bold text-sm flex items-center justify-center gap-1.5"><i data-lucide="send" class="w-4 h-4"></i><span>واتساب</span></button>
                <button id="invd-edit" class="py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 font-bold text-sm">تعديل</button>
                <button id="invd-delete" class="py-3 rounded-2xl bg-red-50 dark:bg-red-950/40 text-brandRed font-bold text-sm">حذف</button>
            </div>
        </div>
    </div>

    <!-- MODAL 12: CONFIRM -->
    <div id="modal-confirm" class="hidden fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
        <div class="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-5 space-y-4 shadow-2xl">
            <h3 id="confirm-title" class="font-extrabold text-lg">تأكيد</h3>
            <p id="confirm-text" class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed"></p>
            <div class="flex gap-2">
                <button id="confirm-ok" class="flex-1 py-3 rounded-2xl bg-brandRed text-white font-bold text-sm">تأكيد</button>
                <button onclick="closeModal('modal-confirm')" class="px-5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 font-bold text-sm">إلغاء</button>
            </div>
        </div>
    </div>

    <div id="toast-host" class="fixed top-4 inset-x-0 z-[100] flex flex-col items-center gap-2 pointer-events-none px-4"></div>
'''
body += extra
# printer picker in settings
body = rep(body, '<div class="flex gap-2">\n                        <button onclick="savePrinterSettings()"', '''<div id="printer-pick-wrap" class="hidden">
                        <label class="block text-xs font-bold text-slate-500 mb-1">الطابعة الحرارية (بلوتوث)</label>
                        <div class="flex gap-2">
                            <span id="printer-name" class="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold truncate">لم تُحدد</span>
                            <button type="button" onclick="pickPrinter()" class="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white font-bold text-sm">بحث</button>
                        </div>
                        <div id="printer-list" class="space-y-1.5 mt-2"></div>
                    </div>

                    <div class="flex gap-2">
                        <button onclick="savePrinterSettings()"''')
# APK guide card: replace text for native
body = rep(body, 'accept=".json" class="hidden" onchange="importBackup(event)"', 'accept=".json,application/json" class="hidden" onchange="importBackup(event)"')

logo = '\n'.join(open('src/app.orig.js', encoding='utf-8').read().split('\n')[718:779])
open('build/logo.js','w',encoding='utf-8').write(logo)

html = '''<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>KAMiO - نظام المبيعات والمخزون</title>
    <meta name="theme-color" content="#16a34a">
    <meta name="color-scheme" content="light dark">
    <link rel="icon" href="icon.png">
    <link rel="stylesheet" href="app.css">
</head>
''' + body + '''
    <script src="native.js"></script>
    <script src="vendor/lucide.min.js"></script>
    <script src="vendor/html5-qrcode.min.js"></script>
    <script src="app.js"></script>
</body>
</html>
'''
open('build/index.html','w',encoding='utf-8').write(html)
open('src/custom.css','w',encoding='utf-8').write(css)
print('ok', len(html))

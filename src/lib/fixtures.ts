/**
 * Sample data shown in the app until on-device storage lands (see PLAN.md, milestone 2).
 * Everything the screens display starts from here, so swapping in real persistence
 * only means replacing these initial values in the store.
 */
import type { AccountEntry, AppSettings, Customer, Invoice, Product } from './types'

const daysAgo = (d: number, h = 10) => {
  const date = new Date()
  date.setDate(date.getDate() - d)
  date.setHours(h, 15, 0, 0)
  return date.toISOString()
}

export const DEMO_PIN = '123456'

export const fixtureProducts: Product[] = [
  { id: 'p1', name: 'زيت زيتون 1 لتر', barcode: '6111245780012', buyPrice: 420, quantity: 36, prices: [520, 500, 480], source: 'purchase', unit: 'قارورة', category: 'زيوت' },
  { id: 'p2', name: 'سكر أبيض 1 كغ', barcode: '6130001200457', buyPrice: 85, quantity: 120, prices: [100, 95, 92], source: 'purchase', unit: 'كيس', category: 'مواد غذائية' },
  { id: 'p3', name: 'أرز بسمتي 5 كغ', barcode: '8901234567890', buyPrice: 900, quantity: 14, prices: [1100, 1050, 1000], source: 'purchase', unit: 'كيس', category: 'مواد غذائية' },
  { id: 'p4', name: 'حليب مجفف 400 غ', barcode: '7613035123456', buyPrice: 560, quantity: 4, prices: [680, 650, 630], source: 'manual', unit: 'علبة', category: 'ألبان' },
  { id: 'p5', name: 'شاي أخضر 250 غ', barcode: '6191513400089', buyPrice: 210, quantity: 48, prices: [280, 265, 250], source: 'manual', unit: 'علبة', category: 'مشروبات' },
  { id: 'p6', name: 'معكرونة 500 غ', barcode: '6130003400012', buyPrice: 60, quantity: 0, prices: [80, 75, 70], source: 'purchase', unit: 'كيس', category: 'مواد غذائية' },
  { id: 'p7', name: 'قهوة مطحونة 250 غ', barcode: '6111099000332', buyPrice: 330, quantity: 22, prices: [420, 400, 380], source: 'manual', unit: 'علبة', category: 'مشروبات' },
  { id: 'p8', name: 'طماطم مصبرة 800 غ', barcode: '6130214700201', buyPrice: 150, quantity: 60, prices: [190, 180, 175], source: 'purchase', unit: 'علبة', category: 'معلبات' },
  { id: 'p9', name: 'ماء معدني 1.5 لتر ×6', barcode: '6130120000158', buyPrice: 180, quantity: 30, prices: [240, 225, 210], source: 'purchase', unit: 'رزمة', category: 'مشروبات' },
  { id: 'p10', name: 'صابون سائل 1 لتر', barcode: '6224000589123', buyPrice: 240, quantity: 9, prices: [320, 300, 290], source: 'manual', unit: 'قارورة', category: 'منظفات' },
]

export const fixtureCustomers: Customer[] = [
  { id: 'c1', name: 'محمد بن علي', phone: '0555 12 34 56', address: 'حي النصر، شارع 12', canBorrow: true, creditLimit: 50000, openingBalance: 4500, createdAt: daysAgo(60) },
  { id: 'c2', name: 'فاطمة الزهراء', phone: '0661 98 76 54', address: 'وسط المدينة', canBorrow: true, creditLimit: 20000, openingBalance: 0, createdAt: daysAgo(45) },
  { id: 'c3', name: 'بقالة السلام', phone: '0770 11 22 33', address: 'السوق المركزي، محل 7', canBorrow: true, openingBalance: 12000, createdAt: daysAgo(90) },
  { id: 'c4', name: 'يوسف عمر', phone: '0550 44 55 66', address: 'حي الأمل', canBorrow: false, openingBalance: 0, createdAt: daysAgo(20) },
  { id: 'c5', name: 'مطعم الريف', phone: '0698 33 21 00', address: 'الطريق الوطني رقم 5', canBorrow: true, creditLimit: 80000, openingBalance: 0, createdAt: daysAgo(30) },
]

export const fixtureInvoices: Invoice[] = [
  { id: 'i1', number: 1001, type: 'sale', customerId: 'c1', priceLevel: 1, date: daysAgo(12), discount: 0, paid: 3000,
    items: [ { productId: 'p1', name: 'زيت زيتون 1 لتر', quantity: 4, price: 520 }, { productId: 'p2', name: 'سكر أبيض 1 كغ', quantity: 10, price: 100 }, { productId: 'p5', name: 'شاي أخضر 250 غ', quantity: 3, price: 280 } ] },
  { id: 'i2', number: 1002, type: 'sale', customerId: 'c3', priceLevel: 3, date: daysAgo(9), discount: 500, paid: 10000,
    items: [ { productId: 'p3', name: 'أرز بسمتي 5 كغ', quantity: 8, price: 1000 }, { productId: 'p8', name: 'طماطم مصبرة 800 غ', quantity: 24, price: 175 } ] },
  { id: 'i3', number: 1003, type: 'sale', customerId: 'c2', priceLevel: 1, date: daysAgo(6), discount: 0, paid: 2520,
    items: [ { productId: 'p4', name: 'حليب مجفف 400 غ', quantity: 2, price: 680 }, { productId: 'p7', name: 'قهوة مطحونة 250 غ', quantity: 2, price: 420 }, { productId: 'p2', name: 'سكر أبيض 1 كغ', quantity: 3, price: 100 } ] },
  { id: 'i4', number: 1004, type: 'purchase', partyName: 'مؤسسة الوفاء للتوزيع', priceLevel: 1, date: daysAgo(5), discount: 0, paid: 20000,
    items: [ { productId: 'p1', name: 'زيت زيتون 1 لتر', quantity: 24, price: 420 }, { productId: 'p9', name: 'ماء معدني 1.5 لتر ×6', quantity: 30, price: 180 } ] },
  { id: 'i5', number: 1005, type: 'order', customerId: 'c5', priceLevel: 2, date: daysAgo(3), discount: 0, paid: 0,
    items: [ { productId: 'p9', name: 'ماء معدني 1.5 لتر ×6', quantity: 10, price: 225 }, { productId: 'p8', name: 'طماطم مصبرة 800 غ', quantity: 12, price: 180 } ] },
  { id: 'i6', number: 1006, type: 'sale', customerId: 'c5', priceLevel: 2, date: daysAgo(2), discount: 0, paid: 0,
    items: [ { productId: 'p3', name: 'أرز بسمتي 5 كغ', quantity: 5, price: 1050 }, { productId: 'p1', name: 'زيت زيتون 1 لتر', quantity: 6, price: 500 } ] },
  { id: 'i7', number: 1007, type: 'sale', customerId: 'c4', priceLevel: 1, date: daysAgo(1), discount: 0, paid: 860,
    items: [ { productId: 'p10', name: 'صابون سائل 1 لتر', quantity: 2, price: 320 }, { productId: 'p6', name: 'معكرونة 500 غ', quantity: 3, price: 80 } ] },
  { id: 'i8', number: 1008, type: 'sale', priceLevel: 1, date: daysAgo(0, 9), discount: 0, paid: 960,
    items: [ { productId: 'p2', name: 'سكر أبيض 1 كغ', quantity: 4, price: 100 }, { productId: 'p5', name: 'شاي أخضر 250 غ', quantity: 2, price: 280 } ] },
  { id: 'i9', number: 1009, type: 'purchase', partyName: 'شركة النور للمواد الغذائية', priceLevel: 1, date: daysAgo(0, 11), discount: 0, paid: 0,
    items: [ { productId: 'p6', name: 'معكرونة 500 غ', quantity: 50, price: 60 } ] },
]

export const fixtureEntries: AccountEntry[] = [
  { id: 'e1', customerId: 'c1', kind: 'payment', amount: 2000, note: 'تسديد نقدي', date: daysAgo(7) },
  { id: 'e2', customerId: 'c3', kind: 'payment', amount: 5000, note: 'تسديد جزئي', date: daysAgo(4) },
  { id: 'e3', customerId: 'c2', kind: 'debt', amount: 1500, note: 'سلفة', date: daysAgo(3) },
  { id: 'e4', customerId: 'c5', kind: 'payment', amount: 3000, note: 'دفعة على الحساب', date: daysAgo(1) },
]

/** Settings for a brand-new install. */
export const fixtureSettings: AppSettings = {
  dark: false,
  // The real hash of the factory PIN is filled in by the store on first run.
  pinHash: '',
  pinSalt: '',
  pinIsDefault: true,
  fingerprint: false,
  autoBackup: true,
  showCurrency: true,
  printer: { name: '', paperWidth: '58', autoPrint: false, shopName: 'متجري', footer: 'شكراً لتعاملكم معنا', showCurrency: true, labelName: true, labelPrice: true },
}

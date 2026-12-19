import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Banknote, Bluetooth, DatabaseBackup, Download, Fingerprint, KeyRound, Loader2, Moon, Printer, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'

import { Screen, ScreenHeader } from '@/components/app/Screen'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { formatDateTime } from '@/lib/format'
import { biometricAuthenticate, biometricAvailable } from '@/lib/biometric'
import { isNative } from '@/lib/native'
import { formatMoney } from '@/lib/format'
import { LABEL_SIZES } from '@/lib/label'
import { bluetoothStatus, openBluetoothSettings, pairedPrinters, printLabelItems, scanNearby, sortPrinters, stopScan, type FoundPrinter } from '@/lib/printer'
import { printInvoice, reportPrint } from '@/lib/share'
import { shareTextFile } from '@/lib/storage'
import { type BackupFile, useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/settings')({
  component: SettingsScreen,
})

function SettingsScreen() {
  const { settings, toggleDark, updateSettings } = useStore()

  return (
    <Screen>
      <ScreenHeader title="الإعدادات" />
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between rounded-2xl border bg-card px-4 py-4">
          <Label htmlFor="dark" className="flex items-center gap-3 text-base font-bold">
            <Moon className="size-5" /> الوضع الداكن
          </Label>
          <Switch id="dark" variant="theme" checked={settings.dark} onCheckedChange={toggleDark} />
        </div>

        <div className="flex items-center justify-between rounded-2xl border bg-card px-4 py-4">
          <Label htmlFor="currency" className="flex items-center gap-3 text-base font-bold">
            <Banknote className="size-5" /> إظهار رمز العملة (د.ج) في التطبيق
          </Label>
          <Switch id="currency" checked={settings.showCurrency !== false} onCheckedChange={(v) => updateSettings({ showCurrency: v })} />
        </div>

        <Accordion type="single" collapsible className="flex flex-col gap-3">
          <Section value="printer" icon={<Printer />} title="إعدادات الطابعة" hint={settings.printer.name || 'لا توجد طابعة مقترنة'}>
            <PrinterSettings />
          </Section>
          <Section
            value="backup"
            icon={<DatabaseBackup />}
            title="النسخ الاحتياطي"
            hint={settings.lastBackup ? `آخر نسخة: ${formatDateTime(settings.lastBackup)}` : 'لم تُنشأ نسخة بعد'}
          >
            <BackupSettings />
          </Section>
          <Section value="security" icon={<ShieldCheck />} title="الأمان" hint={settings.fingerprint ? 'كلمة السر والبصمة' : 'كلمة السر فقط'}>
            <SecuritySettings />
          </Section>
        </Accordion>

      </div>
    </Screen>
  )
}

function Section({ value, icon, title, hint, children }: { value: string; icon: React.ReactNode; title: string; hint: string; children: React.ReactNode }) {
  return (
    <AccordionItem value={value} className="rounded-2xl border bg-card px-4 last:border-b">
      <AccordionTrigger className="py-4 hover:no-underline">
        <span className="flex items-center gap-3 text-start">
          <span className="flex size-10 items-center justify-center rounded-xl bg-muted [&_svg]:size-5">{icon}</span>
          <span>
            <span className="block text-base font-bold">{title}</span>
            <span className="block text-xs font-normal text-muted-foreground">{hint}</span>
          </span>
        </span>
      </AccordionTrigger>
      <AccordionContent className="flex flex-col gap-4 pb-5">{children}</AccordionContent>
    </AccordionItem>
  )
}

function PrinterSettings() {
  const { settings, updateSettings } = useStore()
  const p = settings.printer
  const set = (patch: Partial<typeof p>) => updateSettings({ printer: { ...p, ...patch } })
  const native = isNative()
  const [found, setFound] = React.useState<FoundPrinter[] | null>(null)
  /** 'paired' = reading the phone's paired devices, 'nearby' = scanning for new ones */
  const [phase, setPhase] = React.useState<'idle' | 'paired' | 'nearby'>('idle')
  const [hint, setHint] = React.useState('')
  const run = React.useRef(0)
  const busy = phase !== 'idle'
  /** Which printer the search is for: the receipt printer or the barcode-label printer */
  const [target, setTarget] = React.useState<'receipt' | 'label'>('receipt')

  const add = (list: FoundPrinter[]) =>
    setFound((prev) => {
      const map = new Map((prev ?? []).map((d) => [d.address, d]))
      for (const d of list) map.set(d.address, { ...map.get(d.address), ...d, paired: map.get(d.address)?.paired || d.paired })
      return sortPrinters([...map.values()])
    })

  const search = async (forTarget: 'receipt' | 'label' = 'receipt') => {
    const id = ++run.current
    setTarget(forTarget)
    setHint('')
    setFound([])
    setPhase('paired')
    try {
      // 1) paired devices appear at once, 2) nearby devices are added one by one while the scan runs
      add(await pairedPrinters())
      if (run.current !== id) return
      setPhase('nearby')
      await scanNearby((d) => run.current === id && add([d]))
      if (run.current !== id) return
      const st = await bluetoothStatus().catch(() => null)
      if (st && st.sdk < 31 && !st.locationOn) setHint('شغّل الموقع (GPS) من الهاتف ليتمكن أندرويد من البحث عن الأجهزة القريبة، أو اقترن بالطابعة من إعدادات البلوتوث.')
    } catch (e) {
      if (run.current !== id) return
      const text = String((e as { message?: string })?.message ?? e)
      if (/permission/i.test(text)) setHint('لم تُمنح صلاحية «الأجهزة القريبة». افتح إعدادات الهاتف ← التطبيقات ← KAMiO ← الأذونات وفعّلها، ثم أعد البحث.')
      else if (/disabled|not enabled/i.test(text)) setHint('البلوتوث مغلق. شغّله من الهاتف ثم اضغط بحث.')
      else if (/timeout/i.test(text)) setHint('انتهت مهلة البحث. تأكد أن البلوتوث يعمل وأعد المحاولة.')
      else setHint('تعذر البحث عن الأجهزة القريبة. إن كانت طابعتك مقترنة فهي في القائمة أعلاه، وإلا اقترنها من إعدادات البلوتوث.')
    } finally {
      if (run.current === id) setPhase('idle')
    }
  }
  const stop = () => {
    run.current++
    void stopScan()
    setPhase('idle')
  }
  React.useEffect(() => () => void stopScan(), [])

  return (
    <>
      <div className="flex items-center justify-between gap-3 rounded-xl bg-muted px-3 py-3">
        <span className="text-sm">
          <span className="block font-semibold">طابعة الوصل</span>
          <span className={cn('block', p.name ? 'text-success' : 'text-warning')}>{p.name || 'غير مقترنة'}</span>
        </span>
        {p.name && (
          <Button variant="ghost" size="icon" className="text-danger" aria-label="إزالة الطابعة" onClick={() => { set({ name: '', address: undefined }); toast.success('تمت إزالة الطابعة') }}>
            <Trash2 className="size-5" />
          </Button>
        )}
        {native ? (
          <Button variant="outline" onClick={busy && target === 'receipt' ? stop : () => void search('receipt')}>
            {busy && target === 'receipt' ? <Loader2 className="size-5 animate-spin" /> : <Bluetooth className="size-5" />} {busy && target === 'receipt' ? 'إيقاف' : 'بحث'}
          </Button>
        ) : (
          <Button
            variant="outline"
            onClick={() => {
              set({ name: 'طابعة حرارية (النظام)' })
              toast.success('ستُستخدم طابعة النظام')
            }}
          >
            طابعة النظام
          </Button>
        )}
      </div>
      {native && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-muted px-3 py-3">
          <span className="text-sm">
            <span className="block font-semibold">طابعة ملصقات الكود بار</span>
            <span className={cn('block', p.labelPrinterName ? 'text-success' : 'text-muted-foreground')}>{p.labelPrinterName || 'غير محددة (تُطبع على طابعة الوصل)'}</span>
          </span>
          {p.labelPrinterName && (
            <Button variant="ghost" size="icon" className="text-danger" aria-label="إزالة طابعة الملصقات" onClick={() => { set({ labelPrinterName: '', labelAddress: undefined }); toast.success('تمت إزالة طابعة الملصقات') }}>
              <Trash2 className="size-5" />
            </Button>
          )}
          <Button variant="outline" onClick={busy && target === 'label' ? stop : () => void search('label')}>
            {busy && target === 'label' ? <Loader2 className="size-5 animate-spin" /> : <Bluetooth className="size-5" />} {busy && target === 'label' ? 'إيقاف' : 'بحث'}
          </Button>
        </div>
      )}
      {native && (
        <div className="flex flex-col gap-2">
          {phase === 'paired' && <p className="text-sm text-muted-foreground">جارٍ قراءة الأجهزة المقترنة...</p>}
          {phase === 'nearby' && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> جارٍ البحث عن أجهزة قريبة، ويمكنك اختيار طابعة من القائمة الآن
            </p>
          )}
          {hint && <p className="rounded-xl bg-warning-soft px-3 py-2.5 text-sm font-medium text-warning">{hint}</p>}
          {found && found.length === 0 && phase === 'idle' && !hint && (
            <p className="rounded-xl bg-warning-soft px-3 py-2.5 text-sm font-medium text-warning">
              لم يظهر أي جهاز. شغّل الطابعة وقرّبها من الهاتف ثم أعد البحث. إن لم تظهر، اقترنها أولاً من إعدادات البلوتوث في الهاتف (الرمز غالباً 0000 أو 1234).
            </p>
          )}
          {found?.map((d) => (
            <button
              key={d.address}
              onClick={() => {
                stop()
                set(target === 'label' ? { labelPrinterName: d.name, labelAddress: d.address } : { name: d.name, address: d.address })
                setFound(null)
                setHint('')
                toast.success(`تم اختيار ${d.name}`)
              }}
              className="flex h-12 items-center justify-between rounded-xl border px-3 text-start font-semibold"
            >
              <span>
                {d.name}
                {d.likely && <span className="ms-2 rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">طابعة</span>}
                {d.paired && <span className="ms-2 rounded-full bg-success-soft px-2 py-0.5 text-xs font-bold text-success">مقترن</span>}
              </span>
              <span dir="ltr" className="num text-xs text-muted-foreground">{d.address}</span>
            </button>
          ))}
          <Button variant="ghost" className="h-11 justify-start text-sm" onClick={() => void openBluetoothSettings()}>
            <Bluetooth className="size-4" /> فتح إعدادات بلوتوث الهاتف (للاقتران بالطابعة)
          </Button>
        </div>
      )}
      <div className="flex flex-col gap-2">
        <Label>عرض الورق</Label>
        <div className="grid grid-cols-2 gap-2">
          {(['58', '80'] as const).map((w) => (
            <button
              key={w}
              onClick={() => set({ paperWidth: w })}
              className={cn('num h-12 rounded-xl border-2 font-bold', p.paperWidth === w ? 'border-foreground bg-primary text-primary-foreground' : 'text-muted-foreground')}
            >
              {w} مم
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label>سماكة الخط في الوصل</Label>
        <div className="grid grid-cols-3 gap-2">
          {([['light', 'رفيع'], ['normal', 'عادي'], ['bold', 'سميك (أوضح)']] as const).map(([v, text]) => (
            <button
              key={v}
              onClick={() => set({ thickness: v })}
              className={cn('h-12 rounded-xl border-2 text-sm font-bold', (p.thickness ?? 'normal') === v ? 'border-foreground bg-primary text-primary-foreground' : 'text-muted-foreground')}
            >
              {text}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label>بعد الوصل</Label>
        <div className="grid grid-cols-2 gap-2">
          {([['manual', 'قطع يدوي (تمرير الورق)'], ['auto', 'قطع تلقائي (الطابعة فيها قاطع)']] as const).map(([v, text]) => (
            <button
              key={v}
              onClick={() => set({ cut: v })}
              className={cn('min-h-12 rounded-xl border-2 px-2 text-sm font-bold', (p.cut ?? 'manual') === v ? 'border-foreground bg-primary text-primary-foreground' : 'text-muted-foreground')}
            >
              {text}
            </button>
          ))}
        </div>
        {(p.cut ?? 'manual') === 'manual' && (
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="feed" className="text-sm font-normal text-muted-foreground">مسافة تمرير الورق (أسطر، السطر نحو 4 مم)</Label>
            <Input
              id="feed"
              type="number"
              inputMode="numeric"
              min={0}
              max={60}
              value={p.feed ?? 7}
              onChange={(e) => set({ feed: Math.max(0, Math.min(60, Math.round(Number(e.target.value) || 0))) })}
              className="num h-12 w-24 text-center text-base"
            />
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="shop">اسم المحل (رأس الفاتورة)</Label>
        <Input id="shop" value={p.shopName} onChange={(e) => set({ shopName: e.target.value })} className="h-12 text-base" />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="footer">نص أسفل الفاتورة</Label>
        <Input id="footer" value={p.footer} onChange={(e) => set({ footer: e.target.value })} className="h-12 text-base" />
      </div>
      <div className="flex items-center justify-between">
        <Label htmlFor="rcur">إظهار رمز العملة في الوصل</Label>
        <Switch id="rcur" checked={p.showCurrency !== false} onCheckedChange={(v) => set({ showCurrency: v })} />
      </div>
      <div className="flex items-center justify-between">
        <Label htmlFor="autoprint">طباعة تلقائية بعد كل بيع</Label>
        <Switch id="autoprint" checked={p.autoPrint} onCheckedChange={(v) => set({ autoPrint: v })} />
      </div>
      {native && (
        <div className="flex flex-col gap-3 rounded-xl border p-3">
          <p className="font-semibold">ملصقات الكود بار</p>
          <div className="flex flex-col gap-2">
            <Label>مقاس الملصق (عرض × ارتفاع بالمليمتر)</Label>
            <div className="grid grid-cols-3 gap-2">
              {LABEL_SIZES.map((size) => (
                <button
                  key={size}
                  onClick={() => set({ labelSize: size })}
                  dir="ltr" className={cn('num h-11 rounded-xl border-2 text-sm font-bold', (p.labelSize ?? '50x30') === size ? 'border-foreground bg-primary text-primary-foreground' : 'text-muted-foreground')}
                >
                  {size.replace('x', ' × ')}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="lrot">تدوير الملصق 90° (إن كان الورق يدخل بالعرض)</Label>
            <Switch id="lrot" checked={!!p.labelRotate} onCheckedChange={(v) => set({ labelRotate: v })} />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="linv">عكس الألوان (فقط إن خرجت الملصقات معكوسة)</Label>
            <Switch id="linv" checked={!!p.labelInvert} onCheckedChange={(v) => set({ labelInvert: v })} />
          </div>
          <Button
            variant="outline"
            className="h-12"
            onClick={() =>
              void reportPrint(
                printLabelItems([{ name: 'KAMiO تجربة', code: '2000000000015', price: formatMoney(250, p.showCurrency !== false), copies: 1 }], p, () => [
                  [{ t: 'center', text: 'KAMiO تجربة', bold: true }, { t: 'barcode', code: '2000000000015' }, { t: 'rule' }],
                ]),
              )
            }
          >
            <Printer className="size-5" /> طباعة ملصق تجريبي
          </Button>
        </div>
      )}
      <Button
        variant="outline"
        className="h-12"
        onClick={() =>
          void reportPrint(
            printInvoice(
              { id: 't', number: 0, type: 'sale', items: [{ productId: 't', name: 'صفحة تجريبية', quantity: 1, price: 100 }], discount: 0, paid: 100, priceLevel: 1, date: new Date().toISOString() },
              undefined,
              p,
            ),
          )
        }
      >
        <Printer className="size-5" /> طباعة صفحة تجريبية
      </Button>
    </>
  )
}

function BackupSettings() {
  const { updateSettings, exportBackup, importBackup, invoices, customers, products } = useStore()
  const fileRef = React.useRef<HTMLInputElement>(null)

  const download = async () => {
    const json = JSON.stringify(exportBackup(), null, 2)
    const fileName = `نسخة-احتياطية-${new Date().toISOString().slice(0, 10)}.json`
    try {
      if (isNative()) {
        // Android share sheet: save to Files / Drive, or send on WhatsApp.
        await shareTextFile(fileName, json, 'نسخة دفتر المبيعات')
      } else {
        const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
        const a = document.createElement('a')
        a.href = url
        a.download = fileName
        a.click()
        URL.revokeObjectURL(url)
      }
      updateSettings({ lastBackup: new Date().toISOString() })
      toast.success('تم تصدير النسخة الاحتياطية')
    } catch (e) {
      // Closing the share sheet without choosing is not an error.
      if (!/cancel/i.test(String((e as { message?: string })?.message ?? e))) toast.error('تعذر تصدير النسخة')
    }
  }

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const data = JSON.parse(await file.text()) as BackupFile
      if (data.app !== 'daftar-almabiat' || !Array.isArray(data.invoices)) throw new Error('bad file')
      if (!window.confirm(`استيراد نسخة ${formatDateTime(data.createdAt)}؟ ستُستبدل جميع البيانات الحالية.`)) return
      importBackup(data)
      toast.success('تم استيراد النسخة الاحتياطية')
    } catch {
      toast.error('الملف غير صالح')
    }
  }

  return (
    <>
      <p className="rounded-xl bg-muted px-3 py-2.5 text-sm">
        تشمل النسخة: <span className="num font-semibold">{invoices.length}</span> فاتورة، <span className="num font-semibold">{customers.length}</span> عميل،{' '}
        <span className="num font-semibold">{products.length}</span> منتج، وجميع التسديدات والإعدادات.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button className="h-12 bg-success text-base font-bold text-white hover:bg-success/90" onClick={() => void download()}>
          <Download className="size-5" /> تصدير
        </Button>
        <Button className="h-12 bg-info text-base font-bold text-white hover:bg-info/90" onClick={() => fileRef.current?.click()}>
          <Upload className="size-5" /> استيراد
        </Button>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
    </>
  )
}

function SecuritySettings() {
  const { settings, updateSettings, changePin } = useStore()
  const [bioReady, setBioReady] = React.useState(false)
  React.useEffect(() => {
    void biometricAvailable().then(setBioReady)
  }, [])
  const [current, setCurrent] = React.useState('')
  const [next, setNext] = React.useState('')
  const [again, setAgain] = React.useState('')
  const digits = (s: string) => s.replace(/\D/g, '').slice(0, 6)

  const mismatch = again.length === 6 && next !== again
  const canSave = current.length === 6 && next.length === 6 && next === again

  return (
    <>
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!(await changePin(current, next))) return toast.error('كلمة السر الحالية غير صحيحة')
          setCurrent('')
          setNext('')
          setAgain('')
          toast.success('تم تغيير كلمة السر')
        }}
      >
        <p className="flex items-center gap-2 font-bold">
          <KeyRound className="size-5" /> تغيير كلمة السر
        </p>
        {(
          [
            ['cur', 'كلمة السر الحالية', current, setCurrent],
            ['new', 'كلمة السر الجديدة (6 أرقام)', next, setNext],
            ['rep', 'تأكيد كلمة السر الجديدة', again, setAgain],
          ] as const
        ).map(([id, label, v, setV]) => (
          <div key={id} className="flex flex-col gap-1.5">
            <Label htmlFor={id} className="text-sm text-muted-foreground">{label}</Label>
            <Input
              id={id}
              type="password"
              inputMode="numeric"
              dir="ltr"
              maxLength={6}
              value={v}
              onChange={(e) => setV(digits(e.target.value))}
              aria-invalid={id === 'rep' && mismatch}
              className="num h-12 text-center text-xl tracking-[0.5em]"
            />
          </div>
        ))}
        {mismatch && <p className="text-sm font-medium text-danger">كلمتا السر غير متطابقتين</p>}
        <Button type="submit" disabled={!canSave} className="h-12 text-base">
          حفظ كلمة السر
        </Button>
      </form>
      <div className="flex items-center justify-between rounded-xl bg-muted px-3 py-3">
        <Label htmlFor="finger" className="flex items-center gap-2 font-bold">
          <Fingerprint className="size-5" /> الدخول بالبصمة
        </Label>
        <Switch
          id="finger"
          checked={settings.fingerprint}
          onCheckedChange={async (on) => {
            if (!on) return updateSettings({ fingerprint: false })
            if (!isNative()) return toast.warning('البصمة تعمل في تطبيق الأندرويد فقط')
            if (!bioReady) return toast.error('لا توجد بصمة مسجلة في هذا الهاتف. أضفها من إعدادات الهاتف أولاً')
            // Confirm with a real fingerprint before turning it on.
            if (await biometricAuthenticate('أكّد بصمتك لتفعيل الدخول بالبصمة')) {
              updateSettings({ fingerprint: true })
              toast.success('تم تفعيل الدخول بالبصمة')
            }
          }}
        />
      </div>
    </>
  )
}

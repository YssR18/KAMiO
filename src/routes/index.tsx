import * as React from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Fingerprint, LogIn, Moon, Sun, UserRound } from 'lucide-react'

import { AppIcon, Screen } from '@/components/app/Screen'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { biometricAuthenticate, biometricAvailable } from '@/lib/biometric'
import { DEMO_PIN } from '@/lib/fixtures'
import { ARABIC_NAME } from '@/lib/format'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/')({
  component: LoginScreen,
})

function LoginScreen() {
  const { login, loginWithFingerprint, settings, loaded, toggleDark } = useStore()
  const navigate = useNavigate()
  const [typed, setTyped] = React.useState('')
  // The user name is typed once: afterwards the app remembers it and only asks for the password.
  const [changing, setChanging] = React.useState(false)
  const remembered = loaded ? settings.lastUser : undefined
  const name = remembered && !changing ? remembered : typed
  const [pin, setPin] = React.useState('')
  const pinInput = React.useRef<HTMLInputElement>(null)
  const [error, setError] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [bioReady, setBioReady] = React.useState(false)
  const canFinger = loaded && settings.fingerprint && !!settings.lastUser && bioReady

  // Name already known and no fingerprint prompt on top: go straight to the password.
  const focusPin = !!remembered && !changing && !canFinger
  React.useEffect(() => {
    if (focusPin) pinInput.current?.focus()
  }, [focusPin])

  React.useEffect(() => {
    void biometricAvailable().then(setBioReady)
  }, [])

  const fingerprint = React.useCallback(async () => {
    if (await biometricAuthenticate('ادخل ببصمتك')) {
      if (loginWithFingerprint()) navigate({ to: '/home' })
    }
  }, [loginWithFingerprint, navigate])

  // Offer the fingerprint prompt as soon as the screen opens.
  const prompted = React.useRef(false)
  React.useEffect(() => {
    if (canFinger && !prompted.current) {
      prompted.current = true
      void fingerprint()
    }
  }, [canFinger, fingerprint])

  const nameInvalid = name.length > 0 && !ARABIC_NAME.test(name)
  const ready = loaded && !busy && name.trim().length > 1 && !nameInvalid && pin.length === 6

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!ARABIC_NAME.test(name) || name.trim().length < 2) return setError('اكتب اسم المستخدم بالحروف العربية')
    if (pin.length !== 6) return setError('كلمة السر 6 أرقام')
    setBusy(true)
    const ok = await login(name, pin)
    setBusy(false)
    if (!ok) {
      setPin('')
      return setError('كلمة السر غير صحيحة')
    }
    navigate({ to: '/home' })
  }

  return (
    <Screen className="justify-center px-6 py-10">
      <button
        type="button"
        onClick={toggleDark}
        aria-label={settings.dark ? 'الوضع الفاتح' : 'الوضع الداكن'}
        className="absolute end-4 top-[calc(var(--app-top)+1rem)] flex size-11 items-center justify-center rounded-xl border bg-background hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        {settings.dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
      </button>
      <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
        <div className="flex flex-col items-center gap-4 pb-4">
          <AppIcon className="size-24" />
          <div className="text-center">
            <h1 className="wordmark text-5xl" dir="ltr">
              KAMi<span className="text-[#f08a24]">O</span>
              <span className="sr-only"> — دفتر المبيعات</span>
            </h1>
            <p className="mt-1 text-xl font-bold" aria-hidden="true">دفتر المبيعات</p>
            <p className="mt-1 text-muted-foreground">سجّل الدخول للمتابعة</p>
          </div>
        </div>

        {remembered && !changing ? (
          <div className="flex items-center gap-3 rounded-2xl border-2 bg-card px-4 py-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted">
              <UserRound className="size-6" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted-foreground">مرحباً بعودتك</p>
              <p className="truncate text-lg font-extrabold">{remembered}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setTyped(remembered)
                setChanging(true)
                setError('')
              }}
              className="rounded-lg px-2 py-1 text-sm font-bold text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              تغيير
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Label htmlFor="username" className="text-base">اسم المستخدم</Label>
            <Input
              id="username"
              autoComplete="username"
              value={name}
              onChange={(e) => {
                setTyped(e.target.value)
                setError('')
              }}
              placeholder="مثال: أحمد"
              aria-invalid={nameInvalid}
              className="h-14 text-lg"
            />
            {nameInvalid && <p className="text-sm font-medium text-danger">يُقبل الاسم بالحروف العربية فقط</p>}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <Label htmlFor="pin" className="text-base">كلمة السر</Label>
          <div className="relative">
            <Input
              id="pin"
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              maxLength={6}
              dir="ltr"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                setError('')
              }}
              ref={pinInput}
              className="absolute inset-0 h-full opacity-0"
              aria-describedby="pin-hint"
            />
            <div className="pointer-events-none grid grid-cols-6 gap-2" dir="ltr" aria-hidden>
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className={cn(
                    'flex h-14 items-center justify-center rounded-xl border-2 bg-card text-2xl transition-colors',
                    i < pin.length ? 'border-foreground' : 'border-input',
                    i === pin.length && 'border-ring',
                  )}
                >
                  {i < pin.length ? '●' : ''}
                </div>
              ))}
            </div>
          </div>
          <p id="pin-hint" className="text-sm text-muted-foreground">
            6 أرقام
            {loaded && settings.pinIsDefault && (
              <>
                {' '}· كلمة السر الأولى: <span dir="ltr" className="num font-semibold">{DEMO_PIN}</span> (غيّرها من الإعدادات)
              </>
            )}
          </p>
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-center font-semibold text-danger">
            {error}
          </p>
        )}

        {/* Button style: Uiverse.io by ke1221 (MIT), see styles.css */}
        <Button type="submit" disabled={!ready} className="btn-uiverse h-14 font-bold">
          <LogIn className="size-5" /> دخول
        </Button>

        {canFinger && (
          <Button type="button" variant="outline" onClick={() => void fingerprint()} className="h-14 text-lg font-bold">
            <Fingerprint className="size-6" /> الدخول بالبصمة
          </Button>
        )}
      </form>
    </Screen>
  )
}

'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Play } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email'))
    const password = String(form.get('password'))
    const supabase = createClient()
    const result = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ?? `${window.location.origin}/auth/callback` } })
    setLoading(false)
    if (result.error) return setError(result.error.message)
    if (mode === 'signup' && !result.data.session) return setError('Check your email to confirm your account.')
    router.push('/')
    router.refresh()
  }

  return <main className="flex min-h-screen items-center justify-center bg-background p-4"><section className="w-full max-w-sm rounded-2xl border border-border bg-card p-6"><div className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground"><Play className="size-4 fill-current" /></span><div><h1 className="font-semibold">Stick Man Video</h1><p className="text-xs text-muted-foreground">Supabase workspace</p></div></div><h2 className="mt-8 text-2xl font-medium tracking-tight">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2><p className="mt-2 text-sm text-muted-foreground">Your projects and approvals are stored securely.</p><form onSubmit={submit} className="mt-6 flex flex-col gap-4"><label className="text-xs text-muted-foreground">Email<input name="email" type="email" required className="mt-2 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring" /></label><label className="text-xs text-muted-foreground">Password<input name="password" type="password" minLength={8} required className="mt-2 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring" /></label>{error && <p role="alert" className="text-sm text-primary">{error}</p>}<button disabled={loading} className="h-11 rounded-lg bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50">{loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button></form><button onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError('') }} className="mt-5 w-full text-center text-sm text-muted-foreground hover:text-foreground">{mode === 'login' ? 'Need an account? Sign up' : 'Already registered? Sign in'}</button></section></main>
}

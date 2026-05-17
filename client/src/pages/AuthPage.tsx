import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useForm, useWatch } from 'react-hook-form'
import { request } from '../services/api'
import { useAuth } from '../store/useAuth'
import type { AuthFormValues, User } from '../types'
import {
  authCtaButtonClass,
  DragonLogo,
  FieldLabel,
  fileInputClass,
  inputClass,
  primarySegmentClass,
  secondarySegmentClass,
  StateMessage,
  uploadZoneClass,
} from '../components/ui'

export function AuthPage() {
  const { setSession, setSessionStatus } = useAuth()
  const [mode, setMode] = useState<'register' | 'login'>('register')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { isSubmitting },
  } = useForm<AuthFormValues>({ defaultValues: { email: '', password: '' } })
  const signatureFile = useWatch({ control, name: 'signatureImage' })?.[0]
  const previewUrl = useMemo(
    () => (signatureFile ? URL.createObjectURL(signatureFile) : ''),
    [signatureFile],
  )

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  function switchMode(nextMode: 'register' | 'login') {
    setMode(nextMode)
    setError('')
    setStatus('')
  }

  async function onSubmit(values: AuthFormValues) {
    setError('')
    setStatus('')

    try {
      const body =
        mode === 'register'
          ? createRegistrationBody(values)
          : JSON.stringify({ email: values.email, password: values.password })

      const data = await request<{ token: string; user: User }>(
        mode === 'register' ? '/auth/register' : '/auth/login',
        {
          method: 'POST',
          headers: mode === 'login' ? { 'content-type': 'application/json' } : undefined,
          body,
        },
      )

      setSession(data.token, data.user)
      reset()
      const message = mode === 'register' ? 'Your account is ready.' : 'Signed in successfully.'
      setStatus(message)
      setSessionStatus(message)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Something went wrong.')
    }
  }

  return (
    <main className="grid min-h-svh grid-cols-1 bg-parchment md:grid-cols-[minmax(0,1fr)_480px]">
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="auth-sanctuary relative grid min-h-[42svh] place-items-center overflow-hidden bg-emerald px-6 pb-12 pt-20 text-center md:min-h-svh md:px-12 md:py-12"
      >
        <Link
          className="sayig-dark-ghost-button !absolute left-6 top-6 z-20 inline-flex min-h-10 items-center rounded-md border border-brass px-3 py-2 text-sm font-bold text-[#fff8df] transition duration-200 hover:-translate-y-0.5 hover:border-gold hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass/70 md:left-8 md:top-8"
          to="/"
        >
          <span>Back</span>
        </Link>
        <div className="relative z-10 grid max-w-2xl justify-items-center">
          <DragonLogo size="full" state={error ? 'error' : status ? 'success' : undefined} />
          <p className="mt-8 font-dzongkha text-2xl font-bold uppercase text-gold md:text-3xl">Sayig</p>
          <h1 className="mt-3 max-w-xl text-4xl font-bold leading-tight text-[#fff8df] md:text-5xl">
            Sayig. Sealing trust into every document.
          </h1>
          <p className="mt-5 max-w-lg text-base font-medium leading-7 text-brass md:text-lg">
            Secure signing for official documents, anchored by the Ethereum blockchain.
          </p>
        </div>
      </motion.section>

      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32 }}
        className="flex items-center bg-parchment px-5 py-8 lg:px-8"
      >
        <div
          className="w-full rounded-lg border border-brass bg-parchment p-5 md:p-7"
          aria-labelledby="auth-title"
        >
          <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-borderGold bg-transparent p-1">
            <button
              type="button"
              className={mode === 'register' ? primarySegmentClass : secondarySegmentClass}
              onClick={() => switchMode('register')}
            >
              Create account
            </button>
            <button
              type="button"
              className={mode === 'login' ? primarySegmentClass : secondarySegmentClass}
              onClick={() => switchMode('login')}
            >
              Sign in
            </button>
          </div>

          <div className="my-7">
            <h2 id="auth-title" className="text-2xl font-bold text-ink">
              {mode === 'register' ? 'Create your account' : 'Welcome back'}
            </h2>
            <p className="mt-2 leading-6 text-sage">
              {mode === 'register'
                ? 'Use an email, password, and optional signature image.'
                : 'Enter your email and password to continue.'}
            </p>
          </div>

          <form className="grid gap-4" onSubmit={handleSubmit(onSubmit)}>
            <FieldLabel text="Email address">
              <input
                className={inputClass}
                type="email"
                placeholder="name@example.com"
                autoComplete="email"
                required
                {...register('email')}
              />
            </FieldLabel>

            <FieldLabel text="Password">
              <input
                className={inputClass}
                type="password"
                placeholder="At least 8 characters"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                minLength={8}
                required
                {...register('password')}
              />
            </FieldLabel>

            {mode === 'register' && (
              <FieldLabel text="Signature image">
                <div className={uploadZoneClass}>
                  <input
                    className={fileInputClass}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    {...register('signatureImage')}
                  />
                  <span className="text-sm font-semibold text-sage">
                    {signatureFile ? signatureFile.name : 'PNG, JPEG, or WebP'}
                  </span>
                  {previewUrl && (
                    <img
                      className="max-h-28 w-full rounded-md border border-borderGold bg-white object-contain"
                      src={previewUrl}
                      alt="Signature preview"
                    />
                  )}
                </div>
              </FieldLabel>
            )}

            {error && <StateMessage tone="error">{error}</StateMessage>}
            {status && <StateMessage tone="success">{status}</StateMessage>}

            <button className={authCtaButtonClass} type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Please wait...' : mode === 'register' ? 'Create account' : 'Sign in'}
            </button>
          </form>
        </div>
      </motion.section>
    </main>
  )
}


function createRegistrationBody(values: AuthFormValues) {
  const body = new FormData()
  body.append('email', values.email)
  body.append('password', values.password)
  const signatureImage = values.signatureImage?.[0]
  if (signatureImage) body.append('signatureImage', signatureImage)
  return body
}

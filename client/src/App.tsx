import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useForm, useWatch } from 'react-hook-form'
import { Document, Page, pdfjs } from 'react-pdf'
import { PDFDocument } from 'pdf-lib'
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  FileText,
  LogOut,
  Mail,
  Maximize2,
  RefreshCw,
  UserCheck,
  ZoomIn,
  ZoomOut,
  Check,
  Copy,
  X,
  AlertTriangle,
} from 'lucide-react'
import 'react-pdf/dist/Page/TextLayer.css'
import 'react-pdf/dist/Page/AnnotationLayer.css'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api'
const SAYIG_LOGO_SRC = '/sayiglogo-transparent.png'
const SIGNATURE_PLACEMENT_SIZE = { width: 180, height: 64 }

type User = {
  email: string
  role?: string
  signingAuthority?: string
  publicAddress?: string
  hasSignatureImage?: boolean
}

type AuthFormValues = {
  email: string
  password: string
  signatureImage?: FileList
}

type SignaturePlacement = {
  pageNumber: number
  x: number
  y: number
  width: number
  height: number
}

type SignatureRequest = {
  id: string
  documentId: string
  signerEmail?: string
  signerFullName?: string
  signerHolderDid?: string
  status: string
  createdAt?: string
  updatedAt?: string
  requestedAt?: string
  signedAt?: string
  placement: SignaturePlacement
  document?: {
    title?: string
    originalFilename?: string
    encryptionSalt?: string
    encryptionIv?: string
    encryptionAlgorithm?: string
  }
}

type CreatedDocument = {
  id: string
  title?: string
  originalFilename?: string
  status: string
  createdAt?: string
  updatedAt?: string
  pageCount?: number
  encryptionSalt?: string
  encryptionIv?: string
  encryptionAlgorithm?: string
  verificationEnvelopeHash?: string
}

type VerificationResult = {
  verified: boolean
  documentHash: string
  verification?: {
    envelopeHash?: string
    signatureValid?: boolean
    signedAt?: string
    envelope?: {
      document?: {
        signedAt?: string
      }
      signatureRequest?: {
        signerFullName?: string
        signerHolderDid?: string
      }
    }
    anchor?: {
      checked?: boolean
      anchored?: boolean
      chainId?: string | number
      reason?: string
    }
  }
}

type AuthContextValue = {
  token: string
  user: User | null
  setSession: (token: string, user: User) => void
  clearSession: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

type ApiValidationIssue = {
  path?: Array<string | number>
  message?: string
}

async function request<T>(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, options)
  const contentType = response.headers.get('content-type') ?? ''
  const data = contentType.includes('application/json') ? await response.json() : null

  if (!response.ok) {
    throw new Error(formatApiError(data))
  }

  return data as T
}

function formatApiError(data: unknown) {
  if (!data || typeof data !== 'object') return 'Something went wrong. Please try again.'

  const payload = data as { message?: string; errors?: ApiValidationIssue[] }
  if (Array.isArray(payload.errors) && payload.errors.length > 0) {
    const fields = payload.errors
      .map((issue) => formatValidationIssue(issue))
      .filter(Boolean)

    if (fields.length > 0) return fields.join(' ')
  }

  return payload.message ?? 'Something went wrong. Please try again.'
}

function formatValidationIssue(issue: ApiValidationIssue) {
  const fieldName = issue.path?.length ? formatFieldName(String(issue.path[issue.path.length - 1])) : ''
  const message = issue.message?.trim()

  if (fieldName && message) return `${fieldName}: ${message}`
  if (fieldName) return `${fieldName} needs attention.`
  return message ?? ''
}

function formatFieldName(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

async function authRequest<T>(path: string, token: string, options: RequestInit = {}) {
  return request<T>(path, {
    ...options,
    headers: {
      ...(options.headers ?? {}),
      authorization: `Bearer ${token}`,
    },
  })
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('sayig_token') ?? '')
  const [user, setUser] = useState<User | null>(null)
  const [savedSignatureUrl, setSavedSignatureUrl] = useState('')
  const [sessionStatus, setSessionStatus] = useState('')

  useEffect(() => {
    if (!token) return

    request<{ user: User }>('/auth/me', {
      headers: { authorization: `Bearer ${token}` },
    })
      .then((data) => setUser(data.user))
      .catch(() => {
        localStorage.removeItem('sayig_token')
        setToken('')
        setUser(null)
        setSavedSignatureUrl('')
      })
  }, [token])

  useEffect(() => {
    if (!token || !user?.hasSignatureImage) return undefined

    let objectUrl = ''

    fetch(`${API_BASE_URL}/users/me/signature-image`, {
      headers: { authorization: `Bearer ${token}` },
    })
      .then((response) => {
        if (!response.ok) throw new Error('Could not load signature image.')
        return response.blob()
      })
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob)
        setSavedSignatureUrl(objectUrl)
      })
      .catch(() => setSavedSignatureUrl(''))

    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [token, user?.hasSignatureImage])

  const authValue = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      setSession(nextToken, nextUser) {
        localStorage.setItem('sayig_token', nextToken)
        setToken(nextToken)
        setUser(nextUser)
        setSavedSignatureUrl('')
      },
      clearSession() {
        localStorage.removeItem('sayig_token')
        setToken('')
        setUser(null)
        setSavedSignatureUrl('')
        setSessionStatus('')
      },
    }),
    [token, user],
  )

  return (
    <AuthContext.Provider value={authValue}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        {user ? (
          <DashboardLayout
            savedSignatureUrl={savedSignatureUrl}
            sessionStatus={sessionStatus}
            onSessionStatus={setSessionStatus}
          />
        ) : (
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<AuthPage onSessionStatus={setSessionStatus} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </BrowserRouter>
    </AuthContext.Provider>
  )
}

function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('AuthContext is missing.')
  return auth
}

export function LandingPage() {
  return (
    <main className="min-h-svh bg-parchment text-ink">
      <header className="sticky top-0 z-40 border-b border-brass bg-parchment/95 px-5 py-3 backdrop-blur lg:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <DragonLogo size="compact" />
            <div className="min-w-0">
              <strong className="block font-dzongkha leading-tight text-emerald">Sayig</strong>
              <span className="block truncate text-sm text-sage">Document signing</span>
            </div>
          </div>
          <nav className="flex items-center gap-2 text-sm font-bold">
            <a className="rounded-md px-3 py-2 text-sage hover:bg-white hover:text-emerald" href="#verify">
              Verify
            </a>
            <Link
              className="rounded-md border border-borderGold px-3 py-2 text-emerald hover:border-gold hover:bg-white"
              to="/auth"
            >
              Sign in
            </Link>
          </nav>
        </div>
      </header>

      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="auth-sanctuary relative grid min-h-[calc(100svh-65px)] place-items-center overflow-hidden bg-emerald px-6 py-14 text-center md:px-12"
      >
        <div className="relative z-10 grid max-w-3xl justify-items-center">
          <DragonLogo size="full" />
          <p className="mt-8 font-dzongkha text-2xl font-bold uppercase text-gold md:text-3xl">Sayig</p>
          <h1 className="mt-3 max-w-2xl text-4xl font-bold leading-tight text-[#fff8df] md:text-6xl">
            Trustless document signing for Bhutan.
          </h1>
          <p className="mt-5 max-w-2xl text-base font-medium leading-7 text-brass md:text-lg">
            Create encrypted signing requests, collect NDI wallet signatures, and verify sealed PDFs without a Sayig account.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link className={authCtaButtonClass + ' w-auto px-5'} to="/auth">
              Create or sign in
            </Link>
            <a
              className="inline-flex min-h-12 items-center justify-center rounded-md border border-brass bg-transparent px-5 text-sm font-bold text-[#fff8df] hover:border-gold hover:text-gold"
              href="#verify"
            >
              Verify a document
            </a>
          </div>
        </div>
      </motion.section>

      <section id="verify" className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
        <VerifyDocumentPage embedded />
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-14 lg:px-8">
        <section className="rounded-lg border border-borderGold bg-white p-6 md:p-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <PanelHeading eyebrow="Workspace" title="Create and manage signing requests" />
            <Link className={smallButtonClass + ' w-auto'} to="/auth">
              Sign in
            </Link>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-borderGold bg-[#fff8df] p-4">
              <FileText className="text-gold" size={24} aria-hidden="true" />
              <h3 className="mt-4 font-bold text-emerald">Encrypted documents</h3>
              <p className="mt-2 text-sm leading-6 text-sage">Document contents stay protected by the document secret.</p>
            </div>
            <div className="rounded-lg border border-borderGold bg-[#fff8df] p-4">
              <UserCheck className="text-gold" size={24} aria-hidden="true" />
              <h3 className="mt-4 font-bold text-emerald">NDI signatures</h3>
              <p className="mt-2 text-sm leading-6 text-sage">Signers share their signature and identity from their wallet.</p>
            </div>
            <div className="rounded-lg border border-borderGold bg-[#fff8df] p-4">
              <Check className="text-gold" size={24} aria-hidden="true" />
              <h3 className="mt-4 font-bold text-emerald">Public verification</h3>
              <p className="mt-2 text-sm leading-6 text-sage">Anyone can validate the final PDF from the landing page.</p>
            </div>
          </div>
        </section>
      </section>

      <footer className="border-t border-brass px-5 py-6 text-center text-sm font-semibold text-sage lg:px-8">
        Built with &#10084;&#65039; by team Casper · Powered by NDI and Ethereum blockchain.
      </footer>
    </main>
  )
}

export function AuthPage({ onSessionStatus }: { onSessionStatus: (value: string) => void }) {
  const { setSession } = useAuth()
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
      onSessionStatus(message)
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
        className="auth-sanctuary relative grid min-h-[42svh] place-items-center overflow-hidden bg-emerald px-6 py-12 text-center md:min-h-svh md:px-12"
      >
        <Link
          className="absolute left-5 top-5 z-20 rounded-md border border-brass px-3 py-2 text-sm font-bold text-[#fff8df] hover:border-gold hover:text-gold"
          to="/"
        >
          Back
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

export function DashboardLayout({
  savedSignatureUrl,
  sessionStatus,
}: {
  savedSignatureUrl: string
  sessionStatus: string
  onSessionStatus: (value: string) => void
}) {
  const { user, token, clearSession } = useAuth()
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() =>
    typeof window === 'undefined'
      ? false
      : window.matchMedia('(min-width: 768px) and (max-width: 1023px)').matches,
  )
  const [isTabletHoveringSidebar, setIsTabletHoveringSidebar] = useState(false)
  const isEffectiveSidebarCollapsed = isSidebarCollapsed && !isTabletHoveringSidebar

  useEffect(() => {
    const tabletQuery = window.matchMedia('(min-width: 768px) and (max-width: 1023px)')
    const syncTabletDefault = () => setIsSidebarCollapsed(tabletQuery.matches)

    syncTabletDefault()
    tabletQuery.addEventListener('change', syncTabletDefault)
    return () => tabletQuery.removeEventListener('change', syncTabletDefault)
  }, [])

  if (!user) return null

  return (
    <main className="min-h-svh bg-parchment pb-24 text-ink md:pb-0">
      <header className="sticky top-0 z-40 flex min-h-[65px] items-center justify-between gap-5 border-b border-brass bg-parchment px-5 py-3 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <DragonLogo size="compact" />
          <div className="hidden min-w-0 sm:block">
            <strong className="block font-dzongkha leading-tight text-ink">Sayig</strong>
            <span className="block truncate text-sm text-sage">{user.email}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="relative grid min-h-12 w-12 place-items-center rounded-md border border-transparent text-emerald hover:border-borderGold hover:bg-white"
            aria-label="Notifications"
          >
            <Bell size={19} aria-hidden="true" />
            <span className="absolute right-3 top-3 h-2 w-2 rounded-full bg-gold" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-borderGold bg-transparent px-3 text-sm font-bold text-ink hover:border-emerald hover:bg-emerald hover:text-gold sm:px-4"
            onClick={clearSession}
          >
            <LogOut size={18} aria-hidden="true" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      <div
        className={[
          'grid min-h-[calc(100svh-65px)] grid-cols-1 transition-[grid-template-columns] duration-300 md:grid-cols-[280px_minmax(0,1fr)]',
          isEffectiveSidebarCollapsed ? 'md:grid-cols-[80px_minmax(0,1fr)]' : '',
        ].join(' ')}
      >
        <Sidebar
          user={user}
          collapsed={isEffectiveSidebarCollapsed}
          onHoverChange={setIsTabletHoveringSidebar}
        />
        <section className="mx-auto w-full max-w-[1440px] px-4 py-6 md:py-8 lg:px-5 xl:px-6">
          {sessionStatus && <StateMessage tone="success">{sessionStatus}</StateMessage>}
          <Routes>
            <Route path="/" element={<Navigate to="/create" replace />} />
            <Route path="/create" element={<CreateDocumentPage token={token} />} />
            <Route path="/documents" element={<CreatedDocumentsPage token={token} />} />
            <Route path="/requests" element={<SignatureRequestsPage token={token} />} />
            <Route path="/verify" element={<VerifyDocumentPage />} />
            <Route
              path="/profile"
              element={<ProfilePage user={user} savedSignatureUrl={savedSignatureUrl} />}
            />
            <Route path="*" element={<Navigate to="/create" replace />} />
          </Routes>
        </section>
      </div>
    </main>
  )
}

export function Sidebar({
  user,
  collapsed,
  onHoverChange,
}: {
  user: User
  collapsed: boolean
  onHoverChange: (hovering: boolean) => void
}) {
  return (
    <motion.aside
      layout
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className={[
        'sidebar-scale-texture fixed inset-x-2 bottom-3 z-30 rounded-xl border border-borderGold border-l-4 border-l-emerald bg-parchment p-3 md:sticky md:inset-auto md:top-[65px] md:z-10 md:flex md:h-[calc(100svh-65px)] md:flex-col md:overflow-y-auto md:overscroll-contain md:rounded-none md:border-b-0 md:border-r md:p-4',
        collapsed ? 'md:px-3' : '',
      ].join(' ')}
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
    >
      <div className="hidden items-center gap-3 border-b border-borderGold pb-4 md:flex">
        <div className="flex min-w-0 items-center gap-3">
          <DragonLogo size="compact" />
          <motion.div
            className="min-w-0 overflow-hidden"
            animate={{ opacity: collapsed ? 0 : 1, width: collapsed ? 0 : 'auto' }}
            transition={{ duration: 0.22 }}
          >
            <strong className="block font-dzongkha leading-tight text-emerald">Sayig</strong>
            <span className="block text-sm text-sage">Document signing</span>
          </motion.div>
        </div>
      </div>

      <div className="mt-5 hidden items-center gap-2 border-b border-borderGold pb-4 md:flex">
        <DragonLogo size="tiny" />
        <motion.div
          className="min-w-0 overflow-hidden"
          animate={{ opacity: collapsed ? 0 : 1, width: collapsed ? 0 : 'auto' }}
          transition={{ duration: 0.22 }}
        >
          <strong className="block truncate text-sm text-emerald">{getDisplayName(user.email)}</strong>
          <span className="block truncate text-xs text-emerald/75">{user.email}</span>
        </motion.div>
      </div>

      <nav className="grid grid-cols-5 gap-2 md:mt-5 md:grid-cols-1" aria-label="Main navigation">
        <NavItem collapsed={collapsed} to="/create" icon={<DocumentGoldDotIcon />} label="Create document" />
        <NavItem collapsed={collapsed} to="/documents" icon={<DocumentGoldDotIcon />} label="My documents" />
        <NavItem collapsed={collapsed} to="/requests" icon={<ScaleEnvelopeIcon />} label="Signature requests" />
        <NavItem collapsed={collapsed} to="/verify" icon={<DragonSealMark />} label="Verify document" />
        <NavItem collapsed={collapsed} to="/profile" icon={<ProfileSealIcon />} label="Profile" />
      </nav>

      <motion.p
        className="mt-6 hidden text-xs font-semibold text-sage md:block lg:mt-auto"
        animate={{ opacity: collapsed ? 0 : 1 }}
        transition={{ duration: 0.2 }}
      >
        Secured by NDI · Dragon-Sealed
      </motion.p>
    </motion.aside>
  )
}

function NavItem({
  to,
  icon,
  label,
  collapsed,
}: {
  to: string
  icon: React.ReactNode
  label: string
  collapsed: boolean
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        [
          'group relative flex min-h-12 items-center justify-center gap-3 rounded-md border border-transparent px-2 text-xs font-bold transition-colors hover:border-r-brass md:justify-start md:px-3 md:text-sm',
          collapsed ? 'md:justify-center md:px-0' : '',
          isActive
            ? 'bg-white text-gold before:absolute before:left-0 before:top-2 before:h-8 before:w-1 before:rounded-r-full before:bg-emerald'
            : 'text-sage hover:bg-white/60 hover:text-emerald',
        ].join(' ')
      }
      title={collapsed ? label : undefined}
    >
      {icon}
      <motion.span
        className="hidden overflow-hidden whitespace-nowrap md:inline-block"
        animate={{ opacity: collapsed ? 0 : 1, width: collapsed ? 0 : 'auto' }}
        transition={{ duration: 0.2 }}
      >
        {label}
      </motion.span>
    </NavLink>
  )
}

export function CreateDocumentPage({ token }: { token: string }) {
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const sealDragRef = useRef<{ offsetX: number; offsetY: number } | null>(null)
  const [title, setTitle] = useState('')
  const [signerEmail, setSignerEmail] = useState('')
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [pageNumber, setPageNumber] = useState(1)
  const [pageCount, setPageCount] = useState(0)
  const [pageSize, setPageSize] = useState<{ width: number; height: number } | null>(null)
  const [renderWidth, setRenderWidth] = useState(620)
  const [zoom, setZoom] = useState(1)
  const [placement, setPlacement] = useState<DOMRectShape | null>(null)
  const [isPlacementConfirmed, setIsPlacementConfirmed] = useState(false)
  const [isDraggingSeal, setIsDraggingSeal] = useState(false)
  const [createStatus, setCreateStatus] = useState('')
  const [createError, setCreateError] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [createdSecret, setCreatedSecret] = useState('')
  const [isSecretCopied, setIsSecretCopied] = useState(false)
  const effectiveRenderWidth = Math.round(renderWidth * zoom)
  const renderScale = pageSize ? effectiveRenderWidth / pageSize.width : 1
  const hasDocumentDetails = Boolean(title.trim() && signerEmail.trim())
  const detailsComplete = hasDocumentDetails
  const pdfComplete = Boolean(pdfFile)
  const sealComplete = Boolean(placement && isPlacementConfirmed)

  useEffect(() => {
    if (!pdfFile || !pageSize || !overlayRef.current) return

    const bounds = overlayRef.current.getBoundingClientRect()
    const width = Math.min(SIGNATURE_PLACEMENT_SIZE.width * renderScale, bounds.width)
    const height = Math.min(SIGNATURE_PLACEMENT_SIZE.height * renderScale, bounds.height)

    setPlacement((current) => {
      if (!current) {
        return {
          x: Math.max((bounds.width - width) / 2, 0),
          y: Math.max((bounds.height - height) / 2, 0),
          width,
          height,
        }
      }

      return {
        x: Math.min(Math.max(current.x, 0), Math.max(bounds.width - width, 0)),
        y: Math.min(Math.max(current.y, 0), Math.max(bounds.height - height, 0)),
        width,
        height,
      }
    })
    setIsPlacementConfirmed(false)
  }, [pdfFile, pageNumber, pageSize, renderScale])

  function handlePdfChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null
    setPdfFile(file)
    setPageCount(0)
    setPageNumber(1)
    setPageSize(null)
    setPlacement(null)
    setIsPlacementConfirmed(false)
    setZoom(1)
    setCreateStatus('')
    setCreateError('')
    setCreatedSecret('')
    setIsSecretCopied(false)
  }

  async function copyCreatedSecret() {
    setCreateError('')

    try {
      await navigator.clipboard.writeText(createdSecret)
      setIsSecretCopied(true)
    } catch {
      setCreateError('Could not copy the document secret. Please copy it manually.')
    }
  }

  async function handlePageLoadSuccess(page: { getViewport: (args: { scale: number }) => { width: number; height: number } }) {
    const viewport = page.getViewport({ scale: 1 })
    const targetWidth = Math.min(820, Math.max(420, viewport.width))
    setRenderWidth(targetWidth)
    setPageSize({ width: viewport.width, height: viewport.height })
    setPlacement(null)
    setIsPlacementConfirmed(false)
  }

  function getLocalPoint(event: Pick<React.PointerEvent<HTMLDivElement>, 'clientX' | 'clientY'>) {
    const bounds = overlayRef.current!.getBoundingClientRect()
    return {
      x: Math.min(Math.max(event.clientX - bounds.left, 0), bounds.width),
      y: Math.min(Math.max(event.clientY - bounds.top, 0), bounds.height),
    }
  }

  function getDraggedPlacement(point: { x: number; y: number }) {
    const bounds = overlayRef.current!.getBoundingClientRect()
    const width = placement?.width ?? Math.min(SIGNATURE_PLACEMENT_SIZE.width * renderScale, bounds.width)
    const height = placement?.height ?? Math.min(SIGNATURE_PLACEMENT_SIZE.height * renderScale, bounds.height)
    const dragOffset = sealDragRef.current ?? { offsetX: width / 2, offsetY: height / 2 }

    return {
      x: Math.min(Math.max(point.x - dragOffset.offsetX, 0), Math.max(bounds.width - width, 0)),
      y: Math.min(Math.max(point.y - dragOffset.offsetY, 0), Math.max(bounds.height - height, 0)),
      width,
      height,
    }
  }

  function beginSealDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (!placement || !overlayRef.current) return
    event.preventDefault()
    event.stopPropagation()
    const point = getLocalPoint(event)
    sealDragRef.current = {
      offsetX: point.x - placement.x,
      offsetY: point.y - placement.y,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    setIsDraggingSeal(true)
    setIsPlacementConfirmed(false)
  }

  function dragSeal(event: React.PointerEvent<HTMLDivElement>) {
    if (!sealDragRef.current || !overlayRef.current) return
    event.preventDefault()
    setPlacement(getDraggedPlacement(getLocalPoint(event)))
  }

  function endSealDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (!sealDragRef.current) return
    sealDragRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setIsDraggingSeal(false)
  }

  function nudgeSeal(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!placement || !overlayRef.current) return

    const distance = event.shiftKey ? 24 : 8
    const directions: Record<string, { x: number; y: number }> = {
      ArrowUp: { x: 0, y: -distance },
      ArrowDown: { x: 0, y: distance },
      ArrowLeft: { x: -distance, y: 0 },
      ArrowRight: { x: distance, y: 0 },
    }
    const direction = directions[event.key]

    if (!direction) return

    event.preventDefault()
    const bounds = overlayRef.current.getBoundingClientRect()
    setPlacement({
      ...placement,
      x: Math.min(Math.max(placement.x + direction.x, 0), Math.max(bounds.width - placement.width, 0)),
      y: Math.min(Math.max(placement.y + direction.y, 0), Math.max(bounds.height - placement.height, 0)),
    })
    setIsPlacementConfirmed(false)
  }

  function movePage(direction: number) {
    setPageNumber((current) => Math.min(Math.max(current + direction, 1), pageCount))
    setPlacement(null)
    setIsPlacementConfirmed(false)
  }

  function getPdfPlacement() {
    if (!placement || !pageSize) return null
    return {
      pageNumber,
      x: roundPoint(placement.x / renderScale),
      y: roundPoint(pageSize.height - placement.y / renderScale - placement.height / renderScale),
      width: roundPoint(placement.width / renderScale),
      height: roundPoint(placement.height / renderScale),
    }
  }

  async function submitDocument() {
    setCreateError('')
    setCreateStatus('')

    const pdfPlacement = getPdfPlacement()
    if (!title.trim()) {
      setCreateError('Document title is required.')
      return
    }
    if (!signerEmail.trim()) {
      setCreateError('Signer email is required.')
      return
    }
    if (!pdfFile) {
      setCreateError('Choose a PDF before creating a request.')
      return
    }
    if (!pageSize || pageCount < 1) {
      setCreateError('Wait for the PDF page details to load before sending.')
      return
    }
    if (!pdfPlacement) {
      setCreateError('Drag the seal onto the PDF before sending.')
      return
    }
    if (!isPlacementConfirmed) {
      setCreateError('Confirm the dragged seal position with Seal here before sending.')
      return
    }

    setIsSending(true)

    try {
      const documentSecret = generateDocumentSecret()
      const plaintextBytes = new Uint8Array(await pdfFile.arrayBuffer())
      const encrypted = await encryptBytes(plaintextBytes, documentSecret)
      const body = new FormData()
      body.append(
        'document',
        new Blob([encrypted.bytes], { type: 'application/octet-stream' }),
        `${pdfFile.name}.encrypted`,
      )
      body.append('title', title)
      body.append('signerEmail', signerEmail)
      body.append('pageNumber', String(pdfPlacement.pageNumber))
      body.append('x', String(pdfPlacement.x))
      body.append('y', String(pdfPlacement.y))
      body.append('width', String(pdfPlacement.width))
      body.append('height', String(pdfPlacement.height))
      body.append('pageWidth', String(roundPoint(pageSize.width)))
      body.append('pageHeight', String(roundPoint(pageSize.height)))
      body.append('pageCount', String(pageCount))
      body.append('plaintextSha256Hash', await sha256Hex(plaintextBytes))
      body.append('encryptionAlgorithm', encrypted.algorithm)
      body.append('encryptionSalt', encrypted.salt)
      body.append('encryptionIv', encrypted.iv)

      const result = await authRequest<{ signatureRequest: SignatureRequest }>(
        '/documents',
        token,
        { method: 'POST', body },
      )

      setCreateStatus(`Signature request sent to ${result.signatureRequest.document?.title ?? signerEmail}.`)
      setCreatedSecret(documentSecret)
      setIsSecretCopied(false)
      setTitle('')
      setSignerEmail('')
      setPdfFile(null)
      setPageCount(0)
      setPageNumber(1)
      setPageSize(null)
      setPlacement(null)
      setIsPlacementConfirmed(false)
      setZoom(1)
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : 'Something went wrong.')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="mt-6 grid gap-6">
      <section>
        <p className="text-xs font-black uppercase text-gold">Dashboard</p>
        <h1 className="mt-2 text-3xl font-bold leading-tight text-ink md:text-4xl">
          Create a sealed document
        </h1>
        <div className="mt-3 h-1 w-3 rounded-full bg-gold" aria-hidden="true" />
        <p className="mt-4 max-w-2xl text-base leading-7 text-sage md:text-lg">
          Dragon-sealed documents are legally binding in Bhutan
        </p>
      </section>

      <div className="grid items-stretch gap-5 md:grid-cols-[420px_minmax(0,1fr)] lg:grid-cols-[460px_minmax(0,1fr)] xl:grid-cols-[500px_minmax(0,1fr)]">
        <section className="grid h-full gap-4 rounded-lg border border-borderGold border-t-4 border-t-emerald bg-[#fffdf7] p-5 md:sticky md:top-24 md:min-h-[760px] md:p-6">
          <div className="flex items-center justify-between gap-3">
            <PanelHeading eyebrow="Step 1" title="Document details" />
            <div className="flex items-center gap-1.5" aria-label="Completion steps">
              <StepScale complete={detailsComplete} />
              <StepScale complete={pdfComplete} />
              <StepScale complete={sealComplete} />
            </div>
          </div>
          <FieldLabel text="Document title">
            <input
              className={inputClass}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Land lease approval"
              required
            />
          </FieldLabel>
          <FieldLabel text="Signer email">
            <input
              className={inputClass}
              type="email"
              value={signerEmail}
              onChange={(event) => setSignerEmail(event.target.value)}
              placeholder="signer@example.com"
              required
            />
          </FieldLabel>
          <FieldLabel text="PDF document">
            <div className={uploadZoneClass}>
              <input
                className={fileInputClass}
                type="file"
                accept="application/pdf"
                onChange={handlePdfChange}
              />
              <p className="mt-3 text-sm font-semibold text-sage">
                {pdfFile ? pdfFile.name : 'Choose the PDF that needs a signature'}
              </p>
              {pdfFile && (
                <div className="mt-4">
                  <div className="dragon-scale-weave mb-3 h-3 rounded-full bg-[#eee8d7]" />
                  <div className="seal-stamp-frame grid min-h-28 place-items-center rounded-lg border border-brass bg-white p-4 text-center">
                    <FileText className="text-gold" size={30} aria-hidden="true" />
                    <p className="mt-2 max-w-full truncate text-sm font-bold text-ink">{pdfFile.name}</p>
                  </div>
                </div>
              )}
            </div>
          </FieldLabel>
          {createError && <StateMessage tone="error">{createError}</StateMessage>}
          {createStatus && <StateMessage tone="success">{createStatus}</StateMessage>}
          {createdSecret && (
            <div className="rounded-lg border border-brass bg-[#fff8df] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-black uppercase text-sage">Document secret</p>
                <button
                  type="button"
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-borderGold bg-white px-3 text-xs font-bold text-emerald hover:border-gold"
                  onClick={() => void copyCreatedSecret()}
                >
                  {isSecretCopied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  {isSecretCopied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <code className="mt-2 block break-all rounded-md border border-borderGold bg-white p-3 text-xs font-bold text-emerald">
                {createdSecret}
              </code>
              <p className="mt-3 text-sm leading-6 text-sage">
                Save this secret and share it with the signer through a secure channel. Sayig cannot recover it.
              </p>
            </div>
          )}
          <button
            className={[
              authCtaButtonClass,
              'signature-request-cta',
              isSending ? 'dragon-sending-active' : '',
            ].join(' ')}
            type="button"
            disabled={isSending}
            onClick={() => void submitDocument()}
          >
            {isSending ? (
              <>
                <span className="dragon-scale-loader" aria-hidden="true" />
                Sending signature request...
              </>
            ) : (
              'Send signature request'
            )}
          </button>
        </section>

        <section className="flex min-w-0 flex-col rounded-lg border border-borderGold bg-parchment p-4 md:min-h-[760px] md:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <PanelHeading eyebrow="PDF workbench" title="Drag the seal" />
            {pageCount > 0 && (
              <div className="flex flex-wrap items-center gap-2" aria-label="PDF toolbar">
                <button className={iconButtonClass} type="button" onClick={() => setZoom((current) => Math.max(0.7, roundPoint(current - 0.1)))}>
                  <ZoomOut size={17} aria-hidden="true" />
                </button>
                <button className={iconButtonClass} type="button" onClick={() => setZoom((current) => Math.min(1.5, roundPoint(current + 0.1)))}>
                  <ZoomIn size={17} aria-hidden="true" />
                </button>
                <button className={iconButtonClass} type="button" onClick={() => setZoom(1)}>
                  <Maximize2 size={16} aria-hidden="true" />
                </button>
                <button className={iconButtonClass} type="button" onClick={() => movePage(-1)} disabled={pageNumber === 1}>
                  <ChevronLeft size={18} aria-hidden="true" />
                </button>
                <span className="min-w-14 text-center text-sm font-bold text-sage">
                  {pageNumber} / {pageCount}
                </span>
                <button className={iconButtonClass} type="button" onClick={() => movePage(1)} disabled={pageNumber === pageCount}>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          <div className="grid min-h-[420px] flex-1 place-items-center overflow-auto rounded-lg border border-brass bg-[#f3eddf] p-3 md:min-h-0 md:p-5">
            {!pdfFile ? (
              <div className="grid place-items-center p-8 text-center">
                <div className="grid h-24 w-24 place-items-center rounded-full border-2 border-brass bg-[#fff8df] shadow-[0_0_0_6px_rgba(212,175,55,0.12)]">
                  <DragonLogo size="large" />
                </div>
                <h2 className="mt-4 text-2xl font-bold text-ink">Upload a PDF to begin sealing</h2>
              </div>
            ) : (
              <Document
                file={pdfFile}
                loading={<p className="text-sm font-semibold text-sage">Loading PDF...</p>}
                error={<StateMessage tone="error">This PDF could not be opened. Please choose another PDF.</StateMessage>}
                onLoadSuccess={({ numPages }) => setPageCount(numPages)}
              >
                <div className="relative mx-auto w-fit max-w-full">
                  <Page
                    pageNumber={pageNumber}
                    width={effectiveRenderWidth}
                    onLoadSuccess={handlePageLoadSuccess}
                    renderTextLayer={false}
                    renderAnnotationLayer={false}
                  />
                  <div
                    ref={overlayRef}
                    className="absolute inset-0 cursor-default"
                  >
                    {placement && (
                      <div
                        className={[
                          'gold-stamp-animation absolute grid touch-none select-none place-items-center rounded-full border-2 border-gold bg-[#fff8df] text-xs font-black text-emerald shadow-[0_0_0_4px_rgba(212,175,55,0.18)]',
                          isDraggingSeal ? 'cursor-grabbing ring-2 ring-brass' : 'cursor-grab',
                        ].join(' ')}
                        style={{
                          left: placement.x,
                          top: placement.y,
                          width: placement.width,
                          height: placement.height,
                        }}
                        role="button"
                        tabIndex={0}
                        aria-label="Drag seal position"
                        onPointerDown={beginSealDrag}
                        onPointerMove={dragSeal}
                        onPointerUp={endSealDrag}
                        onPointerCancel={endSealDrag}
                        onKeyDown={nudgeSeal}
                      >
                        <DragonLogo size="compact" />
                        <button
                          type="button"
                          className="absolute -bottom-12 left-1/2 min-h-10 -translate-x-1/2 whitespace-nowrap rounded-md border border-gold bg-gold px-4 text-sm font-black text-emerald"
                          onPointerDown={(event) => {
                            event.stopPropagation()
                          }}
                          onClick={(event) => {
                            event.stopPropagation()
                            setIsPlacementConfirmed(true)
                          }}
                        >
                          {isPlacementConfirmed ? 'Sealed here' : 'Seal here'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </Document>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

export function CreatedDocumentsPage({ token }: { token: string }) {
  const [documents, setDocuments] = useState<CreatedDocument[]>([])
  const [selectedDocument, setSelectedDocument] = useState<CreatedDocument | null>(null)
  const [selectedRequests, setSelectedRequests] = useState<SignatureRequest[] | null>(null)
  const [documentSecret, setDocumentSecret] = useState('')
  const [pdfUrl, setPdfUrl] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDocuments = useCallback(async () => {
    setIsLoading(true)
    setError('')

    try {
      const data = await authRequest<{ documents: CreatedDocument[] }>('/documents', token)
      setDocuments(data.documents)
      setSelectedDocument((current) => {
        if (!current) return data.documents[0] ?? null
        return data.documents.find((document) => document.id === current.id) ?? data.documents[0] ?? null
      })
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Something went wrong.')
    } finally {
      setIsLoading(false)
    }
  }, [token])

  useEffect(() => {
    queueMicrotask(loadDocuments)
  }, [loadDocuments])

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl)
    }
  }, [pdfUrl])

  const selectedDocumentId = selectedDocument?.id

  useEffect(() => {
    if (!selectedDocumentId) {
      queueMicrotask(() => setSelectedRequests(null))
      return undefined
    }

    let cancelled = false
    authRequest<{ document: CreatedDocument; signatureRequests: SignatureRequest[] }>(
      `/documents/${selectedDocumentId}`,
      token,
    )
      .then((data) => {
        if (cancelled) return
        setSelectedDocument(data.document)
        setSelectedRequests(data.signatureRequests)
      })
      .catch((detailsError) => {
        if (cancelled) return
        setError(detailsError instanceof Error ? detailsError.message : 'Something went wrong.')
      })

    return () => {
      cancelled = true
    }
  }, [selectedDocumentId, token])

  async function previewSelectedDocument() {
    setError('')

    try {
      if (!selectedDocument) {
        throw new Error('Choose a document to preview.')
      }

      if (!documentSecret.trim()) {
        throw new Error('Enter the document secret to decrypt this PDF.')
      }

      const response = await fetch(`${API_BASE_URL}/documents/${selectedDocument.id}/pdf`, {
        headers: { authorization: `Bearer ${token}` },
      })

      if (!response.ok) {
        const message = await response.text()
        throw new Error(message || 'Could not load the PDF.')
      }

      const encryptedBytes = new Uint8Array(await response.arrayBuffer())
      const plaintextBytes = await decryptBytes(encryptedBytes, documentSecret, selectedDocument)

      if (pdfUrl) URL.revokeObjectURL(pdfUrl)
      setPdfUrl(URL.createObjectURL(new Blob([plaintextBytes], { type: 'application/pdf' })))
    } catch (previewError) {
      setError(previewError instanceof Error ? previewError.message : 'Something went wrong.')
    }
  }

  function selectDocument(document: CreatedDocument) {
    setSelectedDocument(document)
    setSelectedRequests(null)
    if (pdfUrl) URL.revokeObjectURL(pdfUrl)
    setPdfUrl('')
  }

  return (
    <div className="mt-6 grid gap-6">
      <HeroPanel
        logoState={error ? 'error' : selectedDocument?.status === 'completed' ? 'success' : undefined}
        eyebrow="Created documents"
        title="Documents you requested"
        copy="Track signature status and decrypt your stored signed documents with the document secret."
      />

      <div className="grid items-start gap-6 md:grid-cols-[340px_minmax(0,1fr)] lg:grid-cols-[420px_minmax(0,1fr)]">
        <section className={panelClass}>
          <div className="mb-4 flex items-start justify-between gap-3">
            <PanelHeading eyebrow="Outbox" title={`${documents.length} document${documents.length === 1 ? '' : 's'}`} />
            <button type="button" className={smallButtonClass + ' w-auto'} onClick={loadDocuments}>
              <RefreshCw size={16} aria-hidden="true" />
              Refresh
            </button>
          </div>

          <FieldLabel text="Document secret">
            <input
              className={inputClass}
              value={documentSecret}
              onChange={(event) => setDocumentSecret(event.target.value)}
              placeholder="sayig-v1_..."
              autoComplete="off"
            />
          </FieldLabel>

          {error && <StateMessage tone="error">{error}</StateMessage>}
          {isLoading && <p className="text-sm text-sage">Loading documents...</p>}
          {!isLoading && documents.length === 0 && (
            <div className="rounded-lg border border-dashed border-borderGold bg-[#f3eddf] p-5">
              <h3 className="font-bold text-ink">No created documents yet</h3>
              <p className="mt-1 text-sm leading-6 text-sage">
                Documents you send for signature will appear here.
              </p>
            </div>
          )}

          <div className="mt-4 grid gap-3">
            {documents.map((document) => (
              <button
                type="button"
                className={[
                  'grid gap-3 rounded-lg border bg-white p-4 text-left transition duration-200 hover:border-gold',
                  selectedDocument?.id === document.id ? 'border-gold' : 'border-borderGold',
                ].join(' ')}
                key={document.id}
                onClick={() => selectDocument(document)}
              >
                <div className="flex items-start gap-3">
                  <RequestStatusDragon status={document.status} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="truncate font-bold text-emerald">{document.title ?? 'Untitled document'}</h3>
                      <RequestStatusPill status={document.status} />
                    </div>
                    <p className="mt-1 truncate text-sm leading-6 text-sage">{document.originalFilename}</p>
                    <time className="mt-2 block text-xs font-semibold text-sage">
                      {formatRequestTime(document.createdAt ?? document.updatedAt)}
                    </time>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className={panelClass}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <PanelHeading
              eyebrow="Preview"
              title={selectedDocument ? selectedDocument.title ?? 'Selected document' : 'Select a document'}
            />
            {selectedDocument && <RequestStatusPill status={selectedDocument.status} />}
          </div>

          {selectedDocument && (
            <div className="mt-4 grid gap-3 rounded-lg border border-brass bg-[#fff8df] p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <ProfileField label="File" value={selectedDocument.originalFilename} />
                <ProfileField label="Pages" value={String(selectedDocument.pageCount ?? 'Unknown')} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {selectedRequests && selectedRequests.length > 0 ? (
                  selectedRequests.map((request) => (
                    <div key={request.id} className="rounded-md border border-borderGold bg-white p-3">
                      <p className="text-xs font-black uppercase text-sage">Signer</p>
                      <p className="mt-1 break-words text-sm font-bold text-ink">
                        {request.signerFullName ?? request.signerEmail ?? 'Pending signer'}
                      </p>
                      {request.signerFullName && request.signerEmail && (
                        <p className="mt-1 break-words text-xs font-semibold text-sage">{request.signerEmail}</p>
                      )}
                      <div className="mt-3">
                        <RequestStatusPill status={request.status} />
                      </div>
                      <time className="mt-3 block text-xs font-semibold text-sage">
                        {formatRequestTime(request.signedAt ?? request.requestedAt ?? request.createdAt)}
                      </time>
                    </div>
                  ))
                ) : selectedRequests === null ? (
                  <p className="text-sm text-sage">Loading signature request details...</p>
                ) : (
                  <p className="text-sm text-sage">No signature requests found for this document.</p>
                )}
              </div>
            </div>
          )}

          <div className="mt-4">
            {pdfUrl ? (
              <iframe
                className="block min-h-[460px] w-full rounded-lg border border-brass bg-white md:min-h-[660px]"
                src={pdfUrl}
                title="Created document preview"
              />
            ) : (
              <EmptyPreview copy="Choose a document and enter its secret to preview the encrypted PDF." compact />
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              className="inline-flex min-h-12 items-center justify-center rounded-md border border-borderGold bg-transparent px-4 text-sm font-bold text-emerald hover:border-gold disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => void previewSelectedDocument()}
              disabled={!selectedDocument}
            >
              Preview document
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}

export function SignatureRequestsPage({ token }: { token: string }) {
  const [requests, setRequests] = useState<SignatureRequest[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [pdfUrl, setPdfUrl] = useState('')
  const [selectedRequest, setSelectedRequest] = useState<SignatureRequest | null>(null)
  const [ndiProof, setNdiProof] = useState<{ qrSvg: string; deepLinkURL?: string } | null>(null)
  const [isNdiModalOpen, setIsNdiModalOpen] = useState(false)
  const [signingRequestId, setSigningRequestId] = useState('')
  const [signingStatus, setSigningStatus] = useState('')
  const [signingError, setSigningError] = useState('')
  const [documentSecret, setDocumentSecret] = useState('')
  const [decryptedPdfBytes, setDecryptedPdfBytes] = useState<Uint8Array | null>(null)

  const loadRequests = useCallback(async () => {
    setIsLoading(true)
    setError('')
    try {
      const data = await authRequest<{ signatureRequests: SignatureRequest[] }>('/signature-requests', token)
      setRequests(data.signatureRequests)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Something went wrong.')
    } finally {
      setIsLoading(false)
    }
  }, [token])

  useEffect(() => {
    queueMicrotask(loadRequests)
  }, [loadRequests])

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl)
    }
  }, [pdfUrl])

  const completeBrowserSideSigning = useCallback(async (signatureRequest: SignatureRequest, signatureImage: string) => {
    try {
      if (!decryptedPdfBytes) {
        throw new Error('The decrypted PDF is no longer available. Review the document again.')
      }

      const signedPdfBytes = await stampSignatureOnPdf(
        decryptedPdfBytes,
        signatureImage,
        signatureRequest.placement,
      )
      const plaintextSha256Hash = await sha256Hex(signedPdfBytes)
      const encrypted = await encryptBytes(signedPdfBytes, documentSecret)
      const body = new FormData()
      body.append(
        'document',
        new Blob([encrypted.bytes], { type: 'application/octet-stream' }),
        `${signatureRequest.document?.originalFilename ?? 'signed.pdf'}.encrypted`,
      )
      body.append('plaintextSha256Hash', plaintextSha256Hash)
      body.append('encryptionAlgorithm', encrypted.algorithm)
      body.append('encryptionSalt', encrypted.salt)
      body.append('encryptionIv', encrypted.iv)

      const data = await authRequest<{ signatureRequest: SignatureRequest }>(
        `/signature-requests/${signatureRequest.id}/complete`,
        token,
        { method: 'POST', body },
      )

      setSelectedRequest(data.signatureRequest)
      setSigningRequestId('')
      setSigningStatus('Document sealed by the dragon')
      setSigningError('')
      window.setTimeout(() => setIsNdiModalOpen(false), 900)
      await loadRequests()

      if (pdfUrl) URL.revokeObjectURL(pdfUrl)
      setPdfUrl(URL.createObjectURL(new Blob([signedPdfBytes], { type: 'application/pdf' })))
      setDecryptedPdfBytes(signedPdfBytes)
    } catch (completeError) {
      setSigningRequestId('')
      setSigningStatus('')
      const message = completeError instanceof Error ? completeError.message : 'Something went wrong.'
      setSigningError(message)
      setError(message)
    }
  }, [decryptedPdfBytes, documentSecret, loadRequests, pdfUrl, token])

  useEffect(() => {
    if (!signingRequestId) return undefined

    const interval = window.setInterval(async () => {
      try {
        const data = await authRequest<{
          signatureRequest: SignatureRequest
          ready?: boolean
          signatureImage?: string
        }>(
          `/signature-requests/${signingRequestId}/sign/ndi-result`,
          token,
        )
        setSelectedRequest(data.signatureRequest)

        if (data.ready && data.signatureImage) {
          window.clearInterval(interval)
          setSigningStatus('NDI signature received. Finalizing encrypted PDF...')
          await completeBrowserSideSigning(data.signatureRequest, data.signatureImage)
        }
      } catch (pollError) {
        window.clearInterval(interval)
        setSigningRequestId('')
        setSigningError(pollError instanceof Error ? pollError.message : 'Something went wrong.')
        setError(pollError instanceof Error ? pollError.message : 'Something went wrong.')
      }
    }, 5000)

    return () => window.clearInterval(interval)
  }, [completeBrowserSideSigning, signingRequestId, token])

  async function openDocument(signatureRequest: SignatureRequest) {
    setError('')

    try {
      if (!documentSecret.trim()) {
        throw new Error('Enter the document secret to decrypt this PDF.')
      }

      const response = await fetch(`${API_BASE_URL}/documents/${signatureRequest.documentId}/pdf`, {
        headers: { authorization: `Bearer ${token}` },
      })

      if (!response.ok) {
        const message = await response.text()
        throw new Error(message || 'Could not load the PDF.')
      }

      const encryptedBytes = new Uint8Array(await response.arrayBuffer())
      const plaintextBytes = await decryptBytes(encryptedBytes, documentSecret, signatureRequest.document)
      if (pdfUrl) URL.revokeObjectURL(pdfUrl)
      setPdfUrl(URL.createObjectURL(new Blob([plaintextBytes], { type: 'application/pdf' })))
      setDecryptedPdfBytes(plaintextBytes)
      setSelectedRequest(signatureRequest)
      setSigningStatus('')
    } catch (openError) {
      setError(openError instanceof Error ? openError.message : 'Something went wrong.')
    }
  }

  async function startNdiSignature(signatureRequest: SignatureRequest) {
    setError('')
    setSigningStatus('Waiting for NDI wallet approval...')
    setSigningError('')

    try {
      if (!decryptedPdfBytes || selectedRequest?.id !== signatureRequest.id) {
        throw new Error('Review and decrypt the document before signing.')
      }

      const data = await authRequest<{
        signatureRequest: SignatureRequest
        qrSvg: string
        deepLinkURL?: string
      }>(`/signature-requests/${signatureRequest.id}/sign/ndi`, token, { method: 'POST' })
      setSelectedRequest(data.signatureRequest)
      setNdiProof(data)
      setIsNdiModalOpen(true)
      setSigningRequestId(signatureRequest.id)
    } catch (signError) {
      setSigningStatus('')
      const message = signError instanceof Error ? signError.message : 'Something went wrong.'
      setSigningError(message)
      setIsNdiModalOpen(true)
      setError(message)
    }
  }

  async function declineRequest(signatureRequest: SignatureRequest) {
    setError('')
    try {
      await authRequest(`/signature-requests/${signatureRequest.id}/decline`, token, { method: 'POST' })
      await loadRequests()
      if (selectedRequest?.id === signatureRequest.id) {
        setSelectedRequest(null)
        setDecryptedPdfBytes(null)
        if (pdfUrl) URL.revokeObjectURL(pdfUrl)
        setPdfUrl('')
      }
    } catch (declineError) {
      setError(declineError instanceof Error ? declineError.message : 'Something went wrong.')
    }
  }

  return (
    <div className="mt-6 grid gap-6">
      <HeroPanel
        logoState={error ? 'error' : signingStatus ? 'success' : undefined}
        eyebrow="Signature requests"
        title="Documents waiting for you"
        copy="Review requests sent to your email. The signing action will appear here in the next step."
      />

      <div className="grid items-start gap-6 md:grid-cols-[340px_minmax(0,1fr)] lg:grid-cols-[420px_minmax(0,1fr)]">
        <section className={panelClass}>
          <div className="mb-4 flex items-start justify-between gap-3">
            <PanelHeading eyebrow="Inbox" title={`${requests.length} request${requests.length === 1 ? '' : 's'}`} />
          <button type="button" className={smallButtonClass + ' w-auto'} onClick={loadRequests}>
              <RefreshCw size={16} aria-hidden="true" />
              Refresh
            </button>
          </div>

          <FieldLabel text="Document secret">
            <input
              className={inputClass}
              value={documentSecret}
              onChange={(event) => setDocumentSecret(event.target.value)}
              placeholder="sayig-v1_..."
              autoComplete="off"
            />
          </FieldLabel>

          {error && <StateMessage tone="error">{error}</StateMessage>}
          {isLoading && <p className="text-sm text-sage">Loading requests...</p>}
          {!isLoading && requests.length === 0 && (
            <div className="rounded-lg border border-dashed border-borderGold bg-[#f3eddf] p-5">
              <h3 className="font-bold text-ink">No signature requests yet</h3>
              <p className="mt-1 text-sm leading-6 text-sage">
                When someone asks you to sign a document, it will appear here.
              </p>
            </div>
          )}

          <div className="mt-4 grid gap-3">
            {requests.map((signatureRequest) => (
              <button
                type="button"
                className={[
                  'grid gap-3 rounded-lg border bg-white p-4 text-left transition duration-200 hover:border-gold',
                  selectedRequest?.id === signatureRequest.id ? 'border-gold' : 'border-borderGold',
                ].join(' ')}
                key={signatureRequest.id}
                onClick={() => setSelectedRequest(signatureRequest)}
              >
                <div className="flex items-start gap-3">
                  <RequestStatusDragon status={signatureRequest.status} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="truncate font-bold text-emerald">
                        {signatureRequest.document?.title ?? 'Untitled document'}
                      </h3>
                      <RequestStatusPill status={signatureRequest.status} />
                    </div>
                    <p className="mt-1 truncate text-sm leading-6 text-sage">
                      {signatureRequest.document?.originalFilename}
                    </p>
                    <time className="mt-2 block text-xs font-semibold text-sage">
                      {formatRequestTime(signatureRequest.createdAt ?? signatureRequest.updatedAt)}
                    </time>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className={panelClass}>
          <PanelHeading
            eyebrow="Preview"
            title={selectedRequest ? selectedRequest.document?.title ?? 'Selected request' : 'Select a request'}
          />
          <div className="mt-4">
            {pdfUrl ? (
              <iframe className="block min-h-[460px] w-full rounded-lg border border-brass bg-white md:min-h-[660px]" src={pdfUrl} title="Requested document preview" />
            ) : (
              <EmptyPreview copy="Choose a request to preview its PDF." compact />
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              className="inline-flex min-h-12 items-center justify-center rounded-md border border-borderGold bg-transparent px-4 text-sm font-bold text-emerald hover:border-gold"
              onClick={() => selectedRequest && openDocument(selectedRequest)}
              disabled={!selectedRequest}
            >
              Review document
            </button>
            <button
              type="button"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-emerald bg-emerald px-4 text-sm font-bold text-gold disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => selectedRequest && startNdiSignature(selectedRequest)}
              disabled={!selectedRequest || selectedRequest.status !== 'pending' || signingRequestId === selectedRequest.id}
            >
              <DragonHeadOutlineIcon />
              {selectedRequest && signingRequestId === selectedRequest.id ? 'Waiting...' : 'Sign with NDI'}
            </button>
            <button
              type="button"
              className="inline-flex min-h-12 items-center justify-center rounded-md border border-crimson bg-transparent px-4 text-sm font-bold text-crimson disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => selectedRequest && declineRequest(selectedRequest)}
              disabled={!selectedRequest || selectedRequest.status !== 'pending'}
            >
              Decline
            </button>
          </div>
        </section>
      </div>

      <NDIModal
        open={isNdiModalOpen}
        proof={ndiProof}
        status={signingStatus}
        error={signingError}
        waiting={Boolean(signingRequestId)}
        deepLinkURL={ndiProof?.deepLinkURL}
        onDone={() => setIsNdiModalOpen(false)}
      />
    </div>
  )
}

export function VerifyDocumentPage({ embedded = false }: { embedded?: boolean }) {
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<VerificationResult | null>(null)
  const [error, setError] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)

  async function submitVerification(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setResult(null)

    if (!file) {
      setError('Choose a PDF to verify.')
      return
    }

    setIsVerifying(true)

    try {
      const body = new FormData()
      body.append('document', file)
      setResult(await request<VerificationResult>('/verify', {
        method: 'POST',
        body,
      }))
    } catch (verifyError) {
      setError(verifyError instanceof Error ? verifyError.message : 'Something went wrong.')
    } finally {
      setIsVerifying(false)
    }
  }

  const signedAt = result?.verification?.signedAt ?? result?.verification?.envelope?.document?.signedAt

  return (
    <div className={embedded ? 'grid gap-6' : 'mt-6 grid gap-6'}>
      {embedded ? (
        <section className="flex flex-col gap-5 rounded-lg border border-borderGold bg-white p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <div>
            <p className="text-xs font-black uppercase text-gold">Public verification</p>
            <h2 className="mt-2 text-3xl font-bold leading-tight text-ink md:text-4xl">Verify a Sayig document</h2>
            <p className="mt-3 max-w-2xl text-base leading-7 text-sage">
              Upload a signed PDF to check its hash, certificate, and blockchain anchor.
            </p>
          </div>
          <DragonLogo size="large" state={result?.verified ? 'success' : error ? 'error' : undefined} />
        </section>
      ) : (
        <HeroPanel
          logoState={result?.verified ? 'success' : error ? 'error' : undefined}
          eyebrow="Verification"
          title="Verify a Sayig document"
          copy="Upload a signed PDF to check its hash, certificate, and blockchain anchor."
        />
      )}

      <section className={panelClass}>
        <form className="grid gap-4" onSubmit={submitVerification}>
          <FieldLabel text="PDF document">
            <div className={uploadZoneClass}>
              <input
                className={fileInputClass}
                type="file"
                accept="application/pdf"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
              <p className="mt-3 text-sm font-semibold text-sage">
                {file ? file.name : 'Choose a signed PDF'}
              </p>
            </div>
          </FieldLabel>

          {error && <StateMessage tone="error">{error}</StateMessage>}

          <button className={authCtaButtonClass} type="submit" disabled={isVerifying}>
            {isVerifying ? 'Verifying...' : 'Verify document'}
          </button>
        </form>

        {result && (
          <section className="mt-6 rounded-lg border border-borderGold bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <PanelHeading
                eyebrow="Result"
                title={result.verified ? 'Verified Sayig document' : 'No matching record'}
              />
              <StatusPill active={result.verified}>{result.verified ? 'Valid' : 'Unknown'}</StatusPill>
            </div>

            {result.verified ? (
              <div className="mt-5 rounded-lg border border-brass bg-[#fff8df] p-5">
                <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
                  <div className="verified-check-seal grid h-24 w-24 shrink-0 place-items-center rounded-full border-2 border-gold bg-white text-emerald">
                    <Check size={42} strokeWidth={3} aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-black uppercase text-gold">Dragon-sealed verification</p>
                    <h3 className="mt-2 text-2xl font-bold text-emerald">Valid Sayig document</h3>
                    <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                      <VerificationItem
                        label="Sayig signature"
                        value={result.verification?.signatureValid ? 'Valid' : 'Missing or invalid'}
                      />
                      <VerificationItem
                        label="Signer name"
                        value={result.verification?.envelope?.signatureRequest?.signerFullName ?? 'Not recorded'}
                      />
                      <VerificationItem
                        label="Signed at"
                        value={formatVerificationTimestamp(signedAt)}
                      />
                    </dl>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-lg border border-crimson bg-[#fbefec] p-5">
                <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
                  <div className="invalid-check-seal grid h-24 w-24 shrink-0 place-items-center rounded-full border-2 border-crimson bg-white text-crimson">
                    <X size={42} strokeWidth={3} aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-black uppercase text-emerald">Dragon seal not found</p>
                    <h3 className="mt-2 text-2xl font-bold text-crimson">Unverified Sayig document</h3>
                    <p className="mt-4 max-w-xl text-sm leading-6 text-sage">
                      This PDF does not match a Sayig verification record. Confirm that the file is the final sealed PDF and try again.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}
      </section>
    </div>
  )
}

export function ProfilePage({ user, savedSignatureUrl }: { user: User; savedSignatureUrl: string }) {
  const displayName = getDisplayName(user.email)
  const role = user.role ?? 'Citizen'
  const signingAuthority = user.signingAuthority ?? user.publicAddress

  return (
    <div className="mt-6 grid gap-6">
      <section className="flex flex-col gap-5 rounded-lg border border-borderGold bg-white p-6 md:flex-row md:items-center">
        <DragonLogo size="large" state={user.hasSignatureImage ? 'success' : undefined} />
        <div>
          <h1 className="text-3xl font-bold leading-tight text-ink">{displayName}</h1>
          <p className="mt-1 text-base font-medium text-sage">{role}</p>
          <p className="mt-2 text-sm font-bold text-gold">NDI verified · Dragon Seal enabled</p>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-[0.9fr_1.1fr]">
        <section className="grid content-start gap-6 rounded-lg border border-borderGold bg-parchment p-6">
          <div>
            <p className="text-xs font-black uppercase text-sage">Email</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <p className="break-words text-xl font-bold text-ink">{user.email}</p>
              <span className="inline-flex rounded-full border border-gold bg-[#fff8df] px-2.5 py-1 text-xs font-black uppercase text-emerald">
                Verified
              </span>
            </div>
          </div>
          <ProfileField label="Role" value={role} />
          {signingAuthority && (
            <div>
              <p className="text-xs font-black uppercase text-sage">Signing authority</p>
              <p className="mt-2 break-words font-mono text-sm leading-7 text-ink">{signingAuthority}</p>
            </div>
          )}
        </section>

        <section className="rounded-lg border border-borderGold bg-parchment p-6">
          <div className="flex items-start justify-between gap-4">
            <PanelHeading
              eyebrow="Signature image"
              title={user.hasSignatureImage ? 'Your seal' : 'No official signature'}
            />
            <StatusPill active={Boolean(user.hasSignatureImage)}>
              {user.hasSignatureImage ? 'Available' : 'Missing'}
            </StatusPill>
          </div>
          <div className="mt-4 grid min-h-64 place-items-center rounded-lg border border-borderGold bg-white p-5 text-center text-sage">
            {savedSignatureUrl ? (
              <div className="seal-stamp-frame grid w-full max-w-md place-items-center rounded-lg border border-brass bg-[#fff8df] p-8">
                <p className="mb-4 text-xs font-black uppercase text-gold">Your seal</p>
                <img className="max-h-40 max-w-full object-contain" src={savedSignatureUrl} alt="Uploaded signature" />
              </div>
            ) : user.hasSignatureImage ? (
              <p>Loading your signature image...</p>
            ) : (
              <div className="grid w-full max-w-md gap-4 rounded-lg border border-dashed border-brass bg-[#fbf8ee] p-6">
                <DragonSilhouette />
                <p className="text-sm leading-6 text-sage">
                  Add an official signature image before sealing documents.
                </p>
                <button
                  type="button"
                  className="inline-flex min-h-12 items-center justify-center rounded-md border border-emerald bg-emerald px-4 text-sm font-bold text-gold"
                >
                  Upload your official signature
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

type DOMRectShape = { x: number; y: number; width: number; height: number }

function createRegistrationBody(values: AuthFormValues) {
  const body = new FormData()
  body.append('email', values.email)
  body.append('password', values.password)
  const signatureImage = values.signatureImage?.[0]
  if (signatureImage) body.append('signatureImage', signatureImage)
  return body
}

function roundPoint(value: number) {
  return Math.round(value * 100) / 100
}

function bytesToBase64Url(bytes: Uint8Array) {
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/u, '')
}

function base64UrlToBytes(value: string) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=')
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0))
}

function toArrayBuffer(bytes: Uint8Array) {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

function generateDocumentSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return `sayig-v1_${bytesToBase64Url(bytes)}`
}

function parseDocumentSecret(secret: string) {
  const trimmed = secret.trim()
  if (!trimmed.startsWith('sayig-v1_')) {
    throw new Error('Enter a valid Sayig document secret.')
  }

  const bytes = base64UrlToBytes(trimmed.slice('sayig-v1_'.length))
  if (bytes.length !== 32) {
    throw new Error('Enter a valid Sayig document secret.')
  }

  return bytes
}

async function deriveDocumentKey(secret: string, salt: Uint8Array) {
  const keyMaterial = await crypto.subtle.importKey('raw', toArrayBuffer(parseDocumentSecret(secret)), 'HKDF', false, [
    'deriveKey',
  ])

  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: toArrayBuffer(salt),
      info: new TextEncoder().encode('sayig document encryption v1'),
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

async function encryptBytes(bytes: Uint8Array, secret: string) {
  const salt = crypto.getRandomValues(new Uint8Array(32))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveDocumentKey(secret, salt)
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: toArrayBuffer(iv) }, key, toArrayBuffer(bytes))

  return {
    bytes: new Uint8Array(ciphertext),
    algorithm: 'AES-256-GCM-HKDF-SHA256',
    salt: bytesToBase64Url(salt),
    iv: bytesToBase64Url(iv),
  }
}

async function decryptBytes(bytes: Uint8Array, secret: string, metadata?: SignatureRequest['document']) {
  if (!metadata?.encryptionSalt || !metadata.encryptionIv) {
    throw new Error('This document is missing encryption metadata.')
  }

  const key = await deriveDocumentKey(secret, base64UrlToBytes(metadata.encryptionSalt))
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(base64UrlToBytes(metadata.encryptionIv)) },
    key,
    toArrayBuffer(bytes),
  )

  return new Uint8Array(plaintext)
}

async function sha256Hex(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest('SHA-256', toArrayBuffer(bytes))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function dataUrlToBytes(value: string) {
  const match = /^data:([^;]+);base64,(.+)$/iu.exec(value.trim())
  const base64 = match ? match[2] : value.trim()
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
}

async function embedSignatureImage(pdf: PDFDocument, signatureValue: string) {
  const bytes = dataUrlToBytes(signatureValue)

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return pdf.embedJpg(bytes)
  }

  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return pdf.embedPng(bytes)
  }

  try {
    return await pdf.embedPng(bytes)
  } catch {
    return pdf.embedJpg(bytes)
  }
}

async function stampSignatureOnPdf(pdfBytes: Uint8Array, signatureValue: string, placement: SignaturePlacement) {
  const pdf = await PDFDocument.load(pdfBytes)
  const page = pdf.getPage(placement.pageNumber - 1)
  const signatureImage = await embedSignatureImage(pdf, signatureValue)

  page.drawImage(signatureImage, {
    x: placement.x,
    y: placement.y,
    width: placement.width,
    height: placement.height,
  })

  return new Uint8Array(await pdf.save())
}

function getDisplayName(email: string) {
  return email.split('@')[0] || 'Sayig user'
}

function formatRequestTime(value?: string) {
  if (!value) return 'Timestamp unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Timestamp unavailable'
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function DragonLogo({ size = 'avatar', state }: { size?: 'full' | 'large' | 'avatar' | 'compact' | 'tiny'; state?: 'success' | 'error' }) {
  const sizeClass = {
    full: 'h-32 w-32 border-2 md:h-36 md:w-36',
    large: 'h-16 w-16 border-2 md:h-20 md:w-20',
    avatar: 'h-10 w-10',
    compact: 'h-8 w-8',
    tiny: 'h-6 w-6',
  }[size]

  return (
    <span
      className={[
        'relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full border border-borderGold bg-white',
        sizeClass,
        state === 'success' ? 'dragon-eye-glow dragon-wing-success' : '',
        state === 'error' ? 'saturate-[0.3] hue-rotate-[18deg]' : '',
      ].join(' ')}
      aria-label="Sayig dragon logo"
    >
      <img className="h-full w-full object-contain" src={SAYIG_LOGO_SRC} alt="" />
    </span>
  )
}

export function HeroPanel({
  eyebrow,
  title,
  copy,
  logoState,
}: {
  eyebrow: string
  title: string
  copy: string
  logoState?: 'success' | 'error'
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col gap-5 rounded-lg border border-borderGold bg-white p-5 md:flex-row md:items-center md:justify-between md:p-6"
    >
      <div>
        <p className="text-xs font-black uppercase text-gold">{eyebrow}</p>
        <h1 className="mt-2 text-3xl font-bold leading-tight text-ink md:text-4xl">{title}</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-sage md:text-lg">{copy}</p>
      </div>
      <div className="shrink-0">
        <DragonLogo size="large" state={logoState} />
      </div>
    </motion.section>
  )
}

export function EmptyPreview({ title, copy, compact = false }: { title?: string; copy: string; compact?: boolean }) {
  return (
    <div
      className={[
        'flex flex-col items-center justify-center text-center',
        compact
          ? 'min-h-[420px] rounded-lg border border-dashed border-borderGold bg-[#f3eddf] px-6 py-12'
          : 'max-w-lg p-8',
      ].join(' ')}
    >
      <DragonLogo size={compact ? 'large' : 'avatar'} />
      {title && <h2 className="mt-4 text-2xl font-bold text-ink">{title}</h2>}
      <p className="mt-3 max-w-lg leading-7 text-sage">{copy}</p>
    </div>
  )
}

export function FieldLabel({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-2 text-sm font-bold text-ink">
      {text}
      {children}
    </label>
  )
}

export function PanelHeading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div>
      <p className="text-xs font-black uppercase text-sage">{eyebrow}</p>
      <h2 className="mt-1 text-xl font-bold text-ink">{title}</h2>
    </div>
  )
}

export function StateMessage({ tone, children }: { tone: 'success' | 'error'; children: React.ReactNode }) {
  return (
    <p
      className={
        tone === 'success'
          ? 'state-message-success flex items-start gap-3 rounded-md border border-brass/50 bg-[#fff8df] px-4 py-3 text-sm font-bold leading-6 text-emerald'
          : 'state-message-error flex items-start gap-3 rounded-md border border-crimson/30 bg-[#fbefec] px-4 py-3 text-sm font-bold leading-6 text-crimson'
      }
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <span
        className={[
          'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border',
          tone === 'success' ? 'border-brass bg-[#fff8df] text-emerald' : 'border-crimson/50 bg-white text-crimson',
        ].join(' ')}
        aria-hidden="true"
      >
        {tone === 'success' ? <Check size={13} strokeWidth={3} /> : <AlertTriangle size={13} strokeWidth={2.8} />}
      </span>
      <span>{children}</span>
    </p>
  )
}

export function StatusPill({ active, children }: { active?: boolean; children: React.ReactNode }) {
  return (
    <span
      className={[
        'inline-flex rounded-full border px-3 py-1 text-xs font-black uppercase',
        active ? 'border-gold bg-[#fff8df] text-emerald' : 'border-borderGold bg-white text-sage',
      ].join(' ')}
    >
      {children}
    </span>
  )
}

function RequestStatusDragon({ status }: { status: string }) {
  const normalized = status.toLowerCase()
  const className =
    normalized === 'signed'
      ? 'border-emerald bg-emerald text-gold'
      : normalized === 'declined'
        ? 'border-crimson bg-white text-crimson'
        : 'border-gold bg-white text-gold'

  return (
    <span className={['grid h-10 w-10 shrink-0 place-items-center rounded-full border-2', className].join(' ')}>
      <DragonHeadOutlineIcon compact />
    </span>
  )
}

function RequestStatusPill({ status }: { status: string }) {
  const normalized = status.toLowerCase()
  const className =
    normalized === 'signed'
      ? 'border-emerald bg-emerald text-gold'
      : normalized === 'declined'
        ? 'border-crimson bg-white text-crimson'
        : 'border-gold bg-[#fff8df] text-emerald'

  return (
    <span className={['rounded-full border px-3 py-1 text-xs font-black uppercase', className].join(' ')}>
      {status}
    </span>
  )
}

export function NDIModal({
  open,
  proof,
  status,
  error,
  waiting,
  deepLinkURL,
  onDone,
}: {
  open: boolean
  proof: { qrSvg: string; deepLinkURL?: string } | null
  status: string
  error: string
  waiting: boolean
  deepLinkURL?: string
  onDone: () => void
}) {
  const isSuccess = status === 'Document sealed by the dragon'

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-40 bg-ink/30" role="dialog" aria-modal="true">
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="ml-auto grid h-full w-full max-w-md content-start gap-5 border-l border-brass bg-parchment p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase text-gold">NDI wallet</p>
                <h2 className="mt-1 text-2xl font-bold text-ink">
                  {isSuccess ? 'Document sealed by the dragon' : 'Scan to sign'}
                </h2>
              </div>
              <button
                type="button"
                className="min-h-10 rounded-md border border-borderGold bg-white px-4 text-sm font-bold text-emerald"
                onClick={onDone}
              >
                Done
              </button>
            </div>

            <div className="relative grid place-items-center rounded-lg border border-borderGold bg-white p-5">
              <div className="absolute inset-0 grid place-items-center opacity-10">
                <DragonSilhouette />
              </div>
              {proof?.qrSvg ? (
                <div
                  className="ndi-qr-frame relative z-10 grid aspect-square w-full max-w-[280px] place-items-center overflow-hidden rounded-lg border border-borderGold bg-white p-3"
                  dangerouslySetInnerHTML={{ __html: proof.qrSvg }}
                />
              ) : (
                <div className="relative z-10 grid min-h-64 place-items-center text-center text-sage">
                  QR code unavailable
                </div>
              )}
            </div>

            {waiting && (
              <div className="flex items-center gap-3 rounded-lg border border-borderGold bg-[#fff8df] p-4">
                <span className="gold-wallet-pulse h-3 w-3 rounded-full bg-gold" />
                <p className="text-sm font-bold text-emerald">Waiting for wallet connection...</p>
              </div>
            )}

            {isSuccess && (
              <div className="grid gap-3 rounded-lg border border-brass bg-[#fff8df] p-4 text-center">
                <div className="dragon-success-spread mx-auto grid h-20 w-20 place-items-center rounded-full border-2 border-gold bg-white shadow-[0_0_0_6px_rgba(212,175,55,0.14)]">
                  <DragonLogo size="large" state="success" />
                </div>
                <p className="font-bold text-emerald">Document sealed by the dragon</p>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-crimson bg-[#fbefec] p-4">
                <div className="opacity-60 saturate-[0.3]">
                  <DragonSilhouette />
                </div>
                <p className="mt-3 font-dzongkha text-sm font-bold text-emerald">དལ་བུར་བྱོས།</p>
                <p className="mt-1 text-sm font-bold text-crimson">
                  Move carefully. The dragon seal could not be completed.
                </p>
                <p className="mt-2 text-sm leading-6 text-sage">{error}</p>
              </div>
            )}

            {deepLinkURL && (
              <a className={secondaryButtonClass + ' w-fit'} href={deepLinkURL}>
                Open NDI app
              </a>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}

function ProfileField({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <p className="text-xs font-black uppercase text-sage">{label}</p>
      <p className="mt-2 break-words text-xl font-bold text-ink">{value}</p>
    </div>
  )
}

function formatVerificationTimestamp(value?: string) {
  if (!value) return 'Not recorded'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function VerificationItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-black uppercase text-sage">{label}</dt>
      <dd className="mt-1 break-words text-base font-semibold leading-6 text-ink">{value}</dd>
    </div>
  )
}

function StepScale({ complete }: { complete: boolean }) {
  return (
    <span
      className={[
        'h-3 w-3 rounded-full border',
        complete ? 'border-gold bg-gold' : 'border-borderGold bg-transparent',
      ].join(' ')}
      aria-hidden="true"
    />
  )
}

function DragonSilhouette() {
  return (
    <div className="relative h-16 w-24 text-emerald" aria-hidden="true">
      <div className="absolute left-2 top-5 h-8 w-16 rounded-r-full border-2 border-current border-l-0" />
      <div className="absolute left-0 top-3 h-7 w-9 rounded-full border-2 border-current" />
      <div className="absolute left-1 top-0 h-5 w-4 rotate-45 border-l-2 border-t-2 border-current" />
      <div className="absolute right-4 top-8 h-3 w-8 rounded-full border-b-2 border-current" />
    </div>
  )
}

function DocumentGoldDotIcon() {
  return (
    <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full border border-borderGold bg-[#fff8df] text-gold">
      <FileText size={16} aria-hidden="true" />
      <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
    </span>
  )
}

function ScaleEnvelopeIcon() {
  return (
    <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full border border-borderGold bg-[#fff8df] text-gold">
      <Mail size={16} aria-hidden="true" />
      <span className="absolute bottom-1 left-1 h-1.5 w-1.5 rounded-full border border-gold" aria-hidden="true" />
      <span className="absolute bottom-1.5 left-2.5 h-1.5 w-1.5 rounded-full border border-gold" aria-hidden="true" />
    </span>
  )
}

function DragonHeadOutlineIcon({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={[
        'relative grid shrink-0 place-items-center rounded-full border border-borderGold bg-[#fff8df]',
        compact ? 'h-6 w-6' : 'h-7 w-7',
      ].join(' ')}
    >
      <span className="h-3.5 w-4 rounded-[45%_55%_55%_45%] border-2 border-gold" aria-hidden="true" />
      <span className="absolute left-1.5 top-1 h-2 w-2 rotate-45 border-l-2 border-t-2 border-gold" aria-hidden="true" />
    </span>
  )
}

function ProfileSealIcon() {
  return (
    <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full border border-borderGold bg-[#fff8df] text-gold">
      <UserCheck size={16} strokeWidth={2.4} aria-hidden="true" />
      <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-white bg-emerald" aria-hidden="true" />
    </span>
  )
}

function DragonSealMark() {
  return <DragonLogo size="compact" />
}

const inputClass =
  'min-h-12 w-full rounded-md border border-borderGold bg-white px-3 text-ink outline-none placeholder:text-sage/70 focus:border-brass focus:ring-2 focus:ring-emerald/20'
const uploadZoneClass =
  'dragon-upload-zone grid gap-3 rounded-lg border border-dashed border-brass bg-[#fbf8ee] p-4'
const fileInputClass =
  'dragon-file-input text-sm font-semibold text-sage file:mr-4 file:min-h-12 file:rounded-md file:border file:border-borderGold file:bg-white file:px-4 file:font-bold file:text-ink'
const authCtaButtonClass =
  'auth-dragon-cta inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md border border-emerald bg-emerald px-4 text-sm font-bold text-gold transition duration-200 hover:-translate-y-0.5 hover:border-brass active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70'
const secondaryButtonClass =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-borderGold bg-white px-4 text-sm font-bold text-ink disabled:cursor-not-allowed disabled:opacity-70'
const smallButtonClass =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-borderGold bg-white px-3 text-sm font-bold text-ink disabled:cursor-not-allowed disabled:opacity-50'
const iconButtonClass =
  'grid min-h-10 w-10 place-items-center rounded-md border border-borderGold bg-white text-gold hover:border-brass disabled:cursor-not-allowed disabled:opacity-50'
const primarySegmentClass = 'min-h-12 rounded-md bg-emerald px-3 text-sm font-bold text-gold'
const secondarySegmentClass = 'min-h-12 rounded-md px-3 text-sm font-bold text-sage hover:text-ink'
const panelClass = 'rounded-lg border border-borderGold bg-parchment p-6'

export default App

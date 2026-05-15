import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api'

const emptyForm = {
  email: '',
  password: '',
  signatureImage: null,
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, options)
  const contentType = response.headers.get('content-type') ?? ''
  const data = contentType.includes('application/json') ? await response.json() : null

  if (!response.ok) {
    throw new Error(data?.message ?? 'Something went wrong. Please try again.')
  }

  return data
}

function App() {
  const [mode, setMode] = useState('register')
  const [form, setForm] = useState(emptyForm)
  const [token, setToken] = useState(() => localStorage.getItem('sayig_token') ?? '')
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [savedSignatureUrl, setSavedSignatureUrl] = useState('')
  const [activeTab, setActiveTab] = useState('create')

  const signaturePreview = useMemo(() => {
    if (!form.signatureImage) return ''
    return URL.createObjectURL(form.signatureImage)
  }, [form.signatureImage])

  useEffect(() => {
    return () => {
      if (signaturePreview) URL.revokeObjectURL(signaturePreview)
    }
  }, [signaturePreview])

  useEffect(() => {
    if (!token) return

    request('/auth/me', {
      headers: {
        authorization: `Bearer ${token}`,
      },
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
    if (!token || !user?.hasSignatureImage) {
      return
    }

    let objectUrl = ''

    fetch(`${API_BASE_URL}/users/me/signature-image`, {
      headers: {
        authorization: `Bearer ${token}`,
      },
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

  function updateField(event) {
    const { name, value, files } = event.target
    setForm((current) => ({
      ...current,
      [name]: files ? files[0] ?? null : value,
    }))
  }

  function switchMode(nextMode) {
    setMode(nextMode)
    setError('')
    setStatus('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setStatus('')
    setIsSubmitting(true)

    try {
      const body =
        mode === 'register'
          ? createRegistrationBody(form)
          : JSON.stringify({ email: form.email, password: form.password })

      const data = await request(mode === 'register' ? '/auth/register' : '/auth/login', {
        method: 'POST',
        headers: mode === 'login' ? { 'content-type': 'application/json' } : undefined,
        body,
      })

      localStorage.setItem('sayig_token', data.token)
      setToken(data.token)
      setUser(data.user)
      setSavedSignatureUrl('')
      setForm(emptyForm)
      setStatus(mode === 'register' ? 'Your account is ready.' : 'Signed in successfully.')
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleSignOut() {
    localStorage.removeItem('sayig_token')
    setToken('')
    setUser(null)
    setSavedSignatureUrl('')
    setStatus('')
    setError('')
  }

  if (user) {
    return (
      <main className="app-shell">
        <Header onSignOut={handleSignOut} user={user} />
        <div className="dashboard-layout">
          <Sidebar activeTab={activeTab} onTabChange={setActiveTab} user={user} />
          <section className="workspace">
            {status && <p className="success-message workspace-message">{status}</p>}
            {activeTab === 'create' ? (
              <CreateDocumentPage />
            ) : (
              <ProfilePage user={user} savedSignatureUrl={savedSignatureUrl} />
            )}
          </section>
        </div>
      </main>
    )
  }

  return (
    <main className="auth-layout">
      <section className="intro">
        <div className="brand-mark">S</div>
        <p className="eyebrow">Sayig</p>
        <h1>Digital signing for public documents</h1>
        <p className="lede">
          Create a secure signing account, save your signature image, and get ready to sign PDFs.
        </p>
      </section>

      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="mode-switch" role="tablist" aria-label="Choose account action">
          <button
            type="button"
            className={mode === 'register' ? 'selected' : ''}
            onClick={() => switchMode('register')}
          >
            Create account
          </button>
          <button
            type="button"
            className={mode === 'login' ? 'selected' : ''}
            onClick={() => switchMode('login')}
          >
            Sign in
          </button>
        </div>

        <div className="form-heading">
          <h2 id="auth-title">{mode === 'register' ? 'Create your account' : 'Welcome back'}</h2>
          <p>
            {mode === 'register'
              ? 'Use an email, password, and optional signature image.'
              : 'Enter your email and password to continue.'}
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            Email address
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={updateField}
              placeholder="name@example.com"
              autoComplete="email"
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={updateField}
              placeholder="At least 8 characters"
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              minLength={8}
              required
            />
          </label>

          {mode === 'register' && (
            <label className="upload-box">
              Signature image
              <input
                type="file"
                name="signatureImage"
                accept="image/png,image/jpeg,image/webp"
                onChange={updateField}
              />
              <span>{form.signatureImage ? form.signatureImage.name : 'PNG, JPEG, or WebP'}</span>
              {signaturePreview && <img src={signaturePreview} alt="Signature preview" />}
            </label>
          )}

          {error && <p className="error-message">{error}</p>}
          {status && <p className="success-message">{status}</p>}

          <button className="primary-action" type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? 'Please wait...'
              : mode === 'register'
                ? 'Create account'
                : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  )
}

function createRegistrationBody(form) {
  const body = new FormData()
  body.append('email', form.email)
  body.append('password', form.password)

  if (form.signatureImage) {
    body.append('signatureImage', form.signatureImage)
  }

  return body
}

function Header({ user, onSignOut }) {
  return (
    <header className="topbar">
      <div className="topbar-brand">
        <div className="brand-mark small">S</div>
        <div>
          <strong>Sayig</strong>
          <span>{user.email}</span>
        </div>
      </div>
      <button type="button" className="secondary-action" onClick={onSignOut}>
        Sign out
      </button>
    </header>
  )
}

function Sidebar({ activeTab, onTabChange, user }) {
  return (
    <aside className="sidebar" aria-label="Main navigation">
      <div className="sidebar-profile">
        <DefaultAvatar email={user.email} />
        <div>
          <strong>{getDisplayName(user.email)}</strong>
          <span>Signing account</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        <button
          type="button"
          className={activeTab === 'create' ? 'nav-item active' : 'nav-item'}
          onClick={() => onTabChange('create')}
        >
          <span className="nav-icon" aria-hidden="true">+</span>
          <span>Create document</span>
        </button>
        <button
          type="button"
          className={activeTab === 'profile' ? 'nav-item active' : 'nav-item'}
          onClick={() => onTabChange('profile')}
        >
          <span className="nav-icon" aria-hidden="true">o</span>
          <span>Profile</span>
        </button>
      </nav>

      <div className="sidebar-note">
        <span>Next</span>
        <p>Document upload, preview, and signing actions will appear here as the workflow grows.</p>
      </div>
    </aside>
  )
}

function CreateDocumentPage() {
  return (
    <div className="content-stack">
      <section className="hero-panel">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1>Create a signed document</h1>
          <p className="lede">
            Start with a PDF, place your saved signature, and prepare a verifiable digital signature.
          </p>
        </div>
        <div className="document-illustration" aria-hidden="true">
          <div className="paper-sheet">
            <span></span>
            <span></span>
            <span></span>
            <div className="signature-line"></div>
          </div>
        </div>
      </section>

      <section className="create-panel">
        <div className="drop-zone">
          <div className="upload-symbol" aria-hidden="true">^</div>
          <h2>PDF upload coming next</h2>
          <p>
            This space is reserved for the document creation flow. Once the PDF signer is connected,
            this will become the upload and signing workspace.
          </p>
          <button type="button" className="primary-action" disabled>
            Select PDF
          </button>
        </div>
      </section>
    </div>
  )
}

function ProfilePage({ user, savedSignatureUrl }) {
  return (
    <div className="content-stack">
      <section className="profile-hero">
        <DefaultAvatar email={user.email} large />
        <div>
          <p className="eyebrow">Profile</p>
          <h1>{getDisplayName(user.email)}</h1>
          <p className="lede">Your profile and signing details are ready for document workflows.</p>
        </div>
      </section>

      <div className="info-grid">
        <section className="account-panel">
          <div>
            <p className="panel-label">Email</p>
            <p className="panel-value">{user.email}</p>
          </div>
          <div>
            <p className="panel-label">Default role</p>
            <p className="panel-value">Citizen signer</p>
          </div>
          <div>
            <p className="panel-label">Signing address</p>
            <p className="address">{user.publicAddress}</p>
          </div>
        </section>

        <section className="signature-panel">
          <div className="panel-heading">
            <div>
              <p className="panel-label">Signature image</p>
              <h2>{user.hasSignatureImage ? 'Saved signature' : 'No image uploaded'}</h2>
            </div>
            <span className={user.hasSignatureImage ? 'status-pill active' : 'status-pill'}>
              {user.hasSignatureImage ? 'Available' : 'Missing'}
            </span>
          </div>

          <div className="signature-frame">
            {savedSignatureUrl ? (
              <img src={savedSignatureUrl} alt="Uploaded signature" />
            ) : user.hasSignatureImage ? (
              <p>Loading your signature image...</p>
            ) : (
              <p>Add a signature image during registration to place it on signed PDFs later.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

function DefaultAvatar({ email, large = false }) {
  const initial = email.trim().charAt(0).toUpperCase() || 'S'

  return (
    <div className={large ? 'default-avatar large' : 'default-avatar'} aria-hidden="true">
      {initial}
    </div>
  )
}

function getDisplayName(email) {
  return email.split('@')[0] || 'Sayig user'
}

export default App

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import { PDFDocument } from 'pdf-lib'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url'
import './App.css'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api'
const SIGNATURE_PLACEMENT_SIZE = {
  width: 180,
  height: 64,
}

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

async function authRequest(path, token, options = {}) {
  return request(path, {
    ...options,
    headers: {
      ...(options.headers ?? {}),
      authorization: `Bearer ${token}`,
    },
  })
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
            {activeTab === 'create' && <CreateDocumentPage token={token} />}
            {activeTab === 'requests' && <SignatureRequestsPage token={token} />}
            {activeTab === 'verify' && <VerifyDocumentPage />}
            {activeTab === 'profile' && (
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
          <button
            type="button"
            className={mode === 'verify' ? 'selected' : ''}
            onClick={() => switchMode('verify')}
          >
            Verify
          </button>
        </div>

        {mode === 'verify' ? (
          <VerifyDocumentPage compact />
        ) : (
          <>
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
          </>
        )}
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

function roundPoint(value) {
  return Math.round(value * 100) / 100
}

function bytesToBase64Url(bytes) {
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/u, '')
}

function base64UrlToBytes(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=')
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0))
}

function generateDocumentSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return `sayig-v1_${bytesToBase64Url(bytes)}`
}

function parseDocumentSecret(secret) {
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

async function deriveDocumentKey(secret, salt) {
  const keyMaterial = await crypto.subtle.importKey('raw', parseDocumentSecret(secret), 'HKDF', false, [
    'deriveKey',
  ])

  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt,
      info: new TextEncoder().encode('sayig document encryption v1'),
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

async function encryptBytes(bytes, secret) {
  const salt = crypto.getRandomValues(new Uint8Array(32))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveDocumentKey(secret, salt)
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes)

  return {
    bytes: new Uint8Array(ciphertext),
    algorithm: 'AES-256-GCM-HKDF-SHA256',
    salt: bytesToBase64Url(salt),
    iv: bytesToBase64Url(iv),
  }
}

async function decryptBytes(bytes, secret, metadata) {
  const key = await deriveDocumentKey(secret, base64UrlToBytes(metadata.encryptionSalt))
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64UrlToBytes(metadata.encryptionIv) },
    key,
    bytes,
  )

  return new Uint8Array(plaintext)
}

async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function dataUrlToBytes(value) {
  const match = /^data:([^;]+);base64,(.+)$/iu.exec(value.trim())
  const base64 = match ? match[2] : value.trim()
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
}

async function embedSignatureImage(pdf, signatureValue) {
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

async function stampSignatureOnPdf(pdfBytes, signatureValue, placement) {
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
          className={activeTab === 'requests' ? 'nav-item active' : 'nav-item'}
          onClick={() => onTabChange('requests')}
        >
          <span className="nav-icon" aria-hidden="true">?</span>
          <span>Signature requests</span>
        </button>
        <button
          type="button"
          className={activeTab === 'profile' ? 'nav-item active' : 'nav-item'}
          onClick={() => onTabChange('profile')}
        >
          <span className="nav-icon" aria-hidden="true">o</span>
          <span>Profile</span>
        </button>
        <button
          type="button"
          className={activeTab === 'verify' ? 'nav-item active' : 'nav-item'}
          onClick={() => onTabChange('verify')}
        >
          <span className="nav-icon" aria-hidden="true">#</span>
          <span>Verify document</span>
        </button>
      </nav>

      <div className="sidebar-note">
        <span>Workflow</span>
        <p>Prepare signature boxes for others, then track incoming requests from this workspace.</p>
      </div>
    </aside>
  )
}

function CreateDocumentPage({ token }) {
  const canvasRef = useRef(null)
  const overlayRef = useRef(null)
  const [title, setTitle] = useState('')
  const [signerEmail, setSignerEmail] = useState('')
  const [pdfFile, setPdfFile] = useState(null)
  const [pdfDoc, setPdfDoc] = useState(null)
  const [pageNumber, setPageNumber] = useState(1)
  const [pageCount, setPageCount] = useState(0)
  const [pageSize, setPageSize] = useState(null)
  const [renderScale, setRenderScale] = useState(1)
  const [placement, setPlacement] = useState(null)
  const [dragOffset, setDragOffset] = useState(null)
  const [createStatus, setCreateStatus] = useState('')
  const [createError, setCreateError] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [createdSecret, setCreatedSecret] = useState('')

  useEffect(() => {
    if (!pdfDoc) return

    let cancelled = false

    async function renderPage() {
      const page = await pdfDoc.getPage(pageNumber)
      if (cancelled) return

      const baseViewport = page.getViewport({ scale: 1 })
      const targetWidth = Math.min(820, Math.max(420, baseViewport.width))
      const scale = targetWidth / baseViewport.width
      const viewport = page.getViewport({ scale })
      const canvas = canvasRef.current
      const context = canvas?.getContext('2d')

      if (!canvas || !context) return

      canvas.width = viewport.width
      canvas.height = viewport.height
      canvas.style.width = `${viewport.width}px`
      canvas.style.height = `${viewport.height}px`

      await page.render({ canvasContext: context, viewport }).promise

      if (!cancelled) {
        setPageSize({ width: baseViewport.width, height: baseViewport.height })
        setRenderScale(scale)
        setPlacement(null)
      }
    }

    renderPage().catch((error) => setCreateError(error.message))

    return () => {
      cancelled = true
    }
  }, [pdfDoc, pageNumber])

  async function handlePdfChange(event) {
    const file = event.target.files?.[0] ?? null
    setPdfFile(file)
    setPdfDoc(null)
    setPageCount(0)
    setPageNumber(1)
    setPageSize(null)
    setPlacement(null)
    setCreateStatus('')
    setCreateError('')
    setCreatedSecret('')

    if (!file) return

    try {
      const data = await file.arrayBuffer()
      const loadedPdf = await pdfjsLib.getDocument({ data }).promise
      setPdfDoc(loadedPdf)
      setPageCount(loadedPdf.numPages)
    } catch {
      setCreateError('This PDF could not be opened. Please choose another PDF.')
    }
  }

  function getLocalPoint(event) {
    const bounds = overlayRef.current.getBoundingClientRect()

    return {
      x: Math.min(Math.max(event.clientX - bounds.left, 0), bounds.width),
      y: Math.min(Math.max(event.clientY - bounds.top, 0), bounds.height),
    }
  }

  function getFixedPlacement(point, offset = null) {
    const bounds = overlayRef.current.getBoundingClientRect()
    const width = Math.min(SIGNATURE_PLACEMENT_SIZE.width * renderScale, bounds.width)
    const height = Math.min(SIGNATURE_PLACEMENT_SIZE.height * renderScale, bounds.height)
    const nextOffset = offset ?? { x: width / 2, y: height / 2 }

    return {
      x: Math.min(Math.max(point.x - nextOffset.x, 0), bounds.width - width),
      y: Math.min(Math.max(point.y - nextOffset.y, 0), bounds.height - height),
      width,
      height,
    }
  }

  function beginPlacement(event) {
    if (!pdfDoc) return

    const point = getLocalPoint(event)
    const offset =
      placement &&
      point.x >= placement.x &&
      point.x <= placement.x + placement.width &&
      point.y >= placement.y &&
      point.y <= placement.y + placement.height
        ? { x: point.x - placement.x, y: point.y - placement.y }
        : null
    const nextPlacement = getFixedPlacement(point, offset)

    event.currentTarget.setPointerCapture(event.pointerId)
    setDragOffset(offset ?? { x: nextPlacement.width / 2, y: nextPlacement.height / 2 })
    setPlacement(nextPlacement)
  }

  function updatePlacement(event) {
    if (dragOffset === null) return

    const point = getLocalPoint(event)
    setPlacement(getFixedPlacement(point, dragOffset))
  }

  function finishPlacement() {
    setDragOffset(null)
  }

  function movePage(direction) {
    setPageNumber((current) => Math.min(Math.max(current + direction, 1), pageCount))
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

  async function submitDocument(event) {
    event.preventDefault()
    setCreateError('')
    setCreateStatus('')

    const pdfPlacement = getPdfPlacement()

    if (!pdfFile || !pdfDoc) {
      setCreateError('Choose a PDF before creating a request.')
      return
    }

    if (!pdfPlacement) {
      setCreateError('Place the signature marker on the PDF before sending.')
      return
    }

    setIsSending(true)

    try {
      const documentSecret = generateDocumentSecret()
      const plaintextBytes = new Uint8Array(await pdfFile.arrayBuffer())
      const encrypted = await encryptBytes(plaintextBytes, documentSecret)
      const body = new FormData()
      body.append('document', new Blob([encrypted.bytes], { type: 'application/octet-stream' }), `${pdfFile.name}.encrypted`)
      body.append('title', title || pdfFile.name.replace(/\.pdf$/i, ''))
      body.append('signerEmail', signerEmail)
      body.append('pageNumber', String(pdfPlacement.pageNumber))
      body.append('x', String(pdfPlacement.x))
      body.append('y', String(pdfPlacement.y))
      body.append('width', String(pdfPlacement.width))
      body.append('height', String(pdfPlacement.height))
      body.append('pageWidth', String(pageSize.width))
      body.append('pageHeight', String(pageSize.height))
      body.append('pageCount', String(pageCount))
      body.append('encryptionAlgorithm', encrypted.algorithm)
      body.append('encryptionSalt', encrypted.salt)
      body.append('encryptionIv', encrypted.iv)

      const result = await authRequest('/documents', token, {
        method: 'POST',
        body,
      })

      setCreateStatus(`Signature request sent to ${result.signatureRequest.signerEmail}.`)
      setCreatedSecret(documentSecret)
      setTitle('')
      setSignerEmail('')
      setPdfFile(null)
      setPdfDoc(null)
      setPageCount(0)
      setPageNumber(1)
      setPageSize(null)
      setPlacement(null)
      if (canvasRef.current) {
        canvasRef.current.width = 0
        canvasRef.current.height = 0
      }
    } catch (error) {
      setCreateError(error.message)
    } finally {
      setIsSending(false)
    }
  }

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

      <form className="document-builder" onSubmit={submitDocument}>
        <section className="builder-panel setup-panel">
          <div className="panel-heading compact">
            <div>
              <p className="panel-label">Step 1</p>
              <h2>Document details</h2>
            </div>
          </div>

          <label>
            Document title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Land lease approval"
            />
          </label>

          <label>
            Signer email
            <input
              type="email"
              value={signerEmail}
              onChange={(event) => setSignerEmail(event.target.value)}
              placeholder="signer@example.com"
              required
            />
          </label>

          <label className="upload-box pdf-upload">
            PDF document
            <input type="file" accept="application/pdf" onChange={handlePdfChange} />
            <span>{pdfFile ? pdfFile.name : 'Choose the PDF that needs a signature'}</span>
          </label>

          {createError && <p className="error-message">{createError}</p>}
          {createStatus && <p className="success-message">{createStatus}</p>}
          {createdSecret && (
            <div className="secret-panel">
              <p className="panel-label">Document secret</p>
              <code>{createdSecret}</code>
              <p>Save this secret and share it with the signer through a secure channel. Sayig cannot recover it.</p>
            </div>
          )}

          <button className="primary-action" type="submit" disabled={isSending}>
            {isSending ? 'Sending request...' : 'Send signature request'}
          </button>
        </section>

        <section className="builder-panel preview-panel">
          <div className="panel-heading compact">
            <div>
              <p className="panel-label">Step 2</p>
              <h2>Place the signature</h2>
            </div>
            {pageCount > 0 && (
              <div className="page-controls" aria-label="PDF page controls">
                <button type="button" onClick={() => movePage(-1)} disabled={pageNumber === 1}>
                  Prev
                </button>
                <span>
                  {pageNumber} / {pageCount}
                </span>
                <button type="button" onClick={() => movePage(1)} disabled={pageNumber === pageCount}>
                  Next
                </button>
              </div>
            )}
          </div>

          <div className={pdfDoc ? 'pdf-workbench ready' : 'pdf-workbench'}>
            {!pdfDoc && (
              <div className="empty-preview">
                <div className="upload-symbol" aria-hidden="true">PDF</div>
                <h2>Upload a PDF to begin</h2>
                <p>The first page will appear here. Drag the marker to place the signature area.</p>
              </div>
            )}
            {pdfDoc && (
              <div className="pdf-canvas-wrap">
                <canvas ref={canvasRef} />
                <div
                  ref={overlayRef}
                  className="placement-layer"
                  onPointerDown={beginPlacement}
                  onPointerMove={updatePlacement}
                  onPointerUp={finishPlacement}
                  onPointerCancel={finishPlacement}
                >
                  {placement && (
                    <div
                      className="signature-box"
                      style={{
                        left: placement.x,
                        top: placement.y,
                        width: placement.width,
                        height: placement.height,
                      }}
                    >
                      <span>Signature</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </form>
    </div>
  )
}

function SignatureRequestsPage({ token }) {
  const [requests, setRequests] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [pdfUrl, setPdfUrl] = useState('')
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [ndiProof, setNdiProof] = useState(null)
  const [signingRequestId, setSigningRequestId] = useState('')
  const [signingStatus, setSigningStatus] = useState('')
  const [documentSecret, setDocumentSecret] = useState('')
  const [decryptedPdfBytes, setDecryptedPdfBytes] = useState(null)

  const loadRequests = useCallback(async () => {
    setIsLoading(true)
    setError('')

    try {
      const data = await authRequest('/signature-requests', token)
      setRequests(data.signatureRequests)
    } catch (loadError) {
      setError(loadError.message)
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

  const completeBrowserSideSigning = useCallback(async (signatureRequest, signatureImage) => {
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

      const data = await authRequest(`/signature-requests/${signatureRequest.id}/complete`, token, {
        method: 'POST',
        body,
      })

      setSelectedRequest(data.signatureRequest)
      setSigningRequestId('')
      setSigningStatus('Signature added and encrypted PDF stored.')
      await loadRequests()

      if (pdfUrl) URL.revokeObjectURL(pdfUrl)
      setPdfUrl(URL.createObjectURL(new Blob([signedPdfBytes], { type: 'application/pdf' })))
      setDecryptedPdfBytes(signedPdfBytes)
    } catch (completeError) {
      setSigningRequestId('')
      setSigningStatus('')
      setError(completeError.message)
    }
  }, [decryptedPdfBytes, documentSecret, loadRequests, pdfUrl, token])

  useEffect(() => {
    if (!signingRequestId) return undefined

    const interval = window.setInterval(async () => {
      try {
        const data = await authRequest(`/signature-requests/${signingRequestId}/sign/ndi-result`, token)
        setSelectedRequest(data.signatureRequest)

        if (data.ready) {
          window.clearInterval(interval)
          setSigningStatus('NDI signature received. Finalizing encrypted PDF...')
          await completeBrowserSideSigning(data.signatureRequest, data.signatureImage)
          setNdiProof(null)
        }
      } catch (pollError) {
        window.clearInterval(interval)
        setSigningRequestId('')
        setError(pollError.message)
      }
    }, 5000)

    return () => window.clearInterval(interval)
  }, [completeBrowserSideSigning, signingRequestId, token])

  async function openDocument(signatureRequest) {
    setError('')

    try {
      if (!documentSecret.trim()) {
        throw new Error('Enter the document secret to decrypt this PDF.')
      }

      const response = await fetch(`${API_BASE_URL}/documents/${signatureRequest.documentId}/pdf`, {
        headers: {
          authorization: `Bearer ${token}`,
        },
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
      setError(openError.message)
    }
  }

  async function startNdiSignature(signatureRequest) {
    setError('')
    setSigningStatus('Waiting for NDI wallet approval...')

    try {
      if (!decryptedPdfBytes || selectedRequest?.id !== signatureRequest.id) {
        throw new Error('Review and decrypt the document before signing.')
      }

      const data = await authRequest(`/signature-requests/${signatureRequest.id}/sign/ndi`, token, {
        method: 'POST',
      })
      setSelectedRequest(data.signatureRequest)
      setNdiProof(data)
      setSigningRequestId(signatureRequest.id)
    } catch (signError) {
      setSigningStatus('')
      setError(signError.message)
    }
  }

  async function declineRequest(signatureRequest) {
    setError('')

    try {
      await authRequest(`/signature-requests/${signatureRequest.id}/decline`, token, {
        method: 'POST',
      })
      await loadRequests()
      if (selectedRequest?.id === signatureRequest.id) {
        setSelectedRequest(null)
        if (pdfUrl) URL.revokeObjectURL(pdfUrl)
        setPdfUrl('')
      }
    } catch (declineError) {
      setError(declineError.message)
    }
  }

  return (
    <div className="content-stack">
      <section className="profile-hero requests-hero">
        <div className="request-emblem" aria-hidden="true">SR</div>
        <div>
          <p className="eyebrow">Signature requests</p>
          <h1>Documents waiting for you</h1>
          <p className="lede">
            Review requests sent to your email. The signing action will appear here in the next step.
          </p>
        </div>
      </section>

      <div className="requests-layout">
        <section className="builder-panel request-list-panel">
          <div className="panel-heading compact">
            <div>
              <p className="panel-label">Inbox</p>
              <h2>{requests.length} request{requests.length === 1 ? '' : 's'}</h2>
            </div>
            <button type="button" className="secondary-action small" onClick={loadRequests}>
              Refresh
            </button>
          </div>

          <label className="secret-input">
            Document secret
            <input
              value={documentSecret}
              onChange={(event) => setDocumentSecret(event.target.value)}
              placeholder="sayig-v1_..."
              autoComplete="off"
            />
          </label>

          {error && <p className="error-message">{error}</p>}
          {isLoading && <p className="muted-copy">Loading requests...</p>}
          {!isLoading && requests.length === 0 && (
            <div className="empty-state">
              <h3>No signature requests yet</h3>
              <p>When someone asks you to sign a document, it will appear here.</p>
            </div>
          )}

          <div className="request-list">
            {requests.map((signatureRequest) => (
              <article
                className={
                  selectedRequest?.id === signatureRequest.id ? 'request-card selected' : 'request-card'
                }
                key={signatureRequest.id}
              >
                <div>
                  <span className={signatureRequest.status === 'pending' ? 'status-pill active' : 'status-pill'}>
                    {signatureRequest.status}
                  </span>
                  <h3>{signatureRequest.document?.title ?? 'Untitled document'}</h3>
                  <p>{signatureRequest.document?.originalFilename}</p>
                </div>
                <dl className="request-meta">
                  <div>
                    <dt>Page</dt>
                    <dd>{signatureRequest.placement.pageNumber}</dd>
                  </div>
                  <div>
                    <dt>Box</dt>
                    <dd>
                      {signatureRequest.placement.width} x {signatureRequest.placement.height}
                    </dd>
                  </div>
                </dl>
                <div className="request-actions">
                  <button type="button" className="primary-action" onClick={() => openDocument(signatureRequest)}>
                    Review
                  </button>
                  {signatureRequest.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        className="secondary-action"
                        onClick={() => startNdiSignature(signatureRequest)}
                        disabled={signingRequestId === signatureRequest.id}
                      >
                        {signingRequestId === signatureRequest.id ? 'Waiting...' : 'Sign with NDI'}
                      </button>
                      <button
                        type="button"
                        className="secondary-action"
                        onClick={() => declineRequest(signatureRequest)}
                      >
                        Decline
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="builder-panel request-preview-panel">
          <div className="panel-heading compact">
            <div>
              <p className="panel-label">Preview</p>
              <h2>{selectedRequest ? selectedRequest.document?.title : 'Select a request'}</h2>
            </div>
          </div>

          {pdfUrl ? (
            <iframe className="request-pdf" src={pdfUrl} title="Requested document preview" />
          ) : (
            <div className="empty-preview compact-preview">
              <div className="upload-symbol" aria-hidden="true">PDF</div>
              <p>Choose a request to preview its PDF.</p>
            </div>
          )}

          {ndiProof && (
            <section className="ndi-sign-panel">
              <div>
                <p className="panel-label">NDI e-signature</p>
                <h3>Scan to share your signature</h3>
                <p>Approve the proof request in the Bhutan NDI app. The signature will be placed on the PDF automatically.</p>
              </div>
              <div className="ndi-qr" dangerouslySetInnerHTML={{ __html: ndiProof.qrSvg }} />
              {ndiProof.deepLinkURL && (
                <a className="secondary-action" href={ndiProof.deepLinkURL}>
                  Open NDI app
                </a>
              )}
              {signingStatus && <p className="success-message">{signingStatus}</p>}
            </section>
          )}
        </section>
      </div>
    </div>
  )
}

function VerifyDocumentPage({ compact = false }) {
  const [file, setFile] = useState(null)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)

  async function submitVerification(event) {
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
      setResult(await request('/verify', {
        method: 'POST',
        body,
      }))
    } catch (verifyError) {
      setError(verifyError.message)
    } finally {
      setIsVerifying(false)
    }
  }

  return (
    <div className={compact ? 'verify-stack compact' : 'content-stack verify-stack'}>
      {!compact && (
        <section className="profile-hero requests-hero">
          <div className="request-emblem" aria-hidden="true">V</div>
          <div>
            <p className="eyebrow">Verification</p>
            <h1>Verify a Sayig document</h1>
            <p className="lede">Upload a signed PDF to check its hash, certificate, and blockchain anchor.</p>
          </div>
        </section>
      )}

      <section className={compact ? 'verify-panel compact' : 'builder-panel verify-panel'}>
        <form className="auth-form" onSubmit={submitVerification}>
          <label className="upload-box pdf-upload">
            PDF document
            <input
              type="file"
              accept="application/pdf"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
            <span>{file ? file.name : 'Choose a signed PDF'}</span>
          </label>

          {error && <p className="error-message">{error}</p>}

          <button className="primary-action" type="submit" disabled={isVerifying}>
            {isVerifying ? 'Verifying...' : 'Verify document'}
          </button>
        </form>

        {result && (
          <section className={result.verified ? 'verification-result valid' : 'verification-result invalid'}>
            <div className="panel-heading compact">
              <div>
                <p className="panel-label">Result</p>
                <h2>{result.verified ? 'Verified Sayig document' : 'No matching record'}</h2>
              </div>
              <span className={result.verified ? 'status-pill active' : 'status-pill'}>
                {result.verified ? 'Valid' : 'Unknown'}
              </span>
            </div>

            <dl className="verification-list">
              <div>
                <dt>Document hash</dt>
                <dd>{result.documentHash}</dd>
              </div>
              {result.verified && (
                <>
                  <div>
                    <dt>Envelope hash</dt>
                    <dd>{result.verification?.envelopeHash ?? 'Not available'}</dd>
                  </div>
                  <div>
                    <dt>Sayig signature</dt>
                    <dd>{result.verification?.signatureValid ? 'Valid' : 'Missing or invalid'}</dd>
                  </div>
                  <div>
                    <dt>Signer name</dt>
                    <dd>{result.verification?.envelope?.signatureRequest?.signerFullName ?? 'Not recorded'}</dd>
                  </div>
                  <div>
                    <dt>Signer DID</dt>
                    <dd>{result.verification?.envelope?.signatureRequest?.signerHolderDid ?? 'Not recorded'}</dd>
                  </div>
                  <div>
                    <dt>Anchor</dt>
                    <dd>
                      {result.verification?.anchor?.checked
                        ? result.verification.anchor.anchored
                          ? `Anchored on chain ${result.verification.anchor.chainId}`
                          : 'Not anchored'
                        : result.verification?.anchor?.reason ?? 'Anchor not configured'}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </section>
        )}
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

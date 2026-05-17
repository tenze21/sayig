import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { API_BASE_URL } from '../config/constants'
import { authRequest } from '../services/api'
import type { SignatureRequest } from '../types'
import { decryptBytes, encryptBytes, sha256Hex, stampSignatureOnPdf } from '../utils/documentCrypto'
import { formatRequestTime } from '../utils/format'
import { NDIModal } from '../components/NDIModal'
import ndiSLogo from '../assets/ndiS-500x330.jpg'
import {
  EmptyPreview,
  FieldLabel,
  authCtaButtonClass,
  HeroPanel,
  inputClass,
  panelClass,
  PanelHeading,
  RequestStatusDragon,
  RequestStatusPill,
  secondaryButtonClass,
  smallButtonClass,
  StateMessage,
} from '../components/ui'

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
      setSigningStatus('Document signed successfully')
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

      <div className="grid min-w-0 items-start gap-6 md:grid-cols-[340px_minmax(0,1fr)] lg:grid-cols-[420px_minmax(0,1fr)]">
        <section className={`${panelClass} min-w-0`}>
          <div className="mb-4 flex min-w-0 items-start justify-between gap-3">
            <PanelHeading eyebrow="Inbox" title={`${requests.length} request${requests.length === 1 ? '' : 's'}`} />
          <button type="button" className={smallButtonClass + ' w-auto shrink-0'} onClick={loadRequests}>
              <RefreshCw size={16} aria-hidden="true" />
              Refresh
            </button>
          </div>

          <FieldLabel text="Document secret">
            <input
              className={`${inputClass} min-w-0`}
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
                  'grid w-full min-w-0 gap-3 overflow-hidden rounded-lg border bg-white p-4 text-left transition duration-200 hover:border-gold',
                  selectedRequest?.id === signatureRequest.id ? 'border-gold' : 'border-borderGold',
                ].join(' ')}
                key={signatureRequest.id}
                onClick={() => setSelectedRequest(signatureRequest)}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <RequestStatusDragon status={signatureRequest.status} variant="request" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="min-w-0 flex-1 truncate font-bold text-emerald">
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

        <section className={`${panelClass} min-w-0`}>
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
              className={secondaryButtonClass}
              onClick={() => selectedRequest && openDocument(selectedRequest)}
              disabled={!selectedRequest}
            >
              Review document
            </button>
            <button
              type="button"
              className={authCtaButtonClass + ' !w-auto px-4'}
              onClick={() => selectedRequest && startNdiSignature(selectedRequest)}
              disabled={!selectedRequest || selectedRequest.status !== 'pending' || signingRequestId === selectedRequest.id}
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full border border-gold/60 bg-[#111722]" aria-hidden="true">
                <img className="h-full w-full scale-[1.58] object-cover" src={ndiSLogo} alt="" />
              </span>
              {selectedRequest && signingRequestId === selectedRequest.id ? 'Waiting...' : 'Sign with NDI'}
            </button>
            <button
              type="button"
              className="sayig-danger-button inline-flex min-h-12 items-center justify-center rounded-md border border-crimson bg-transparent px-4 text-sm font-bold text-crimson transition duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson/30 focus-visible:ring-offset-2 focus-visible:ring-offset-parchment active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => selectedRequest && declineRequest(selectedRequest)}
              disabled={!selectedRequest || selectedRequest.status !== 'pending'}
            >
              <span>Decline</span>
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



import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { API_BASE_URL } from '../config/constants'
import { authRequest } from '../services/api'
import type { CreatedDocument, SignatureRequest } from '../types'
import { decryptBytes } from '../utils/documentCrypto'
import { formatRequestTime } from '../utils/format'
import {
  EmptyPreview,
  FieldLabel,
  HeroPanel,
  inputClass,
  panelClass,
  PanelHeading,
  ProfileField,
  RequestStatusDragon,
  RequestStatusPill,
  secondaryButtonClass,
  smallButtonClass,
  StateMessage,
} from '../components/ui'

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

      <div className="grid min-w-0 items-start gap-6 md:grid-cols-[340px_minmax(0,1fr)] lg:grid-cols-[420px_minmax(0,1fr)]">
        <section className={panelClass}>
          <div className="mb-4 flex min-w-0 items-start justify-between gap-3">
            <PanelHeading eyebrow="Outbox" title={`${documents.length} document${documents.length === 1 ? '' : 's'}`} />
            <button type="button" className={smallButtonClass + ' w-auto shrink-0'} onClick={loadDocuments}>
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
                  'grid w-full min-w-0 gap-3 overflow-hidden rounded-lg border bg-white p-4 text-left transition duration-200 hover:border-gold',
                  selectedDocument?.id === document.id ? 'border-gold' : 'border-borderGold',
                ].join(' ')}
                key={document.id}
                onClick={() => selectDocument(document)}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <RequestStatusDragon status={document.status} variant="document" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="min-w-0 flex-1 truncate font-bold text-emerald">
                        {document.title ?? 'Untitled document'}
                      </h3>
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
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
            <PanelHeading
              eyebrow="Preview"
              title={selectedDocument ? selectedDocument.title ?? 'Selected document' : 'Select a document'}
            />
            {selectedDocument && <RequestStatusPill status={selectedDocument.status} />}
          </div>

          {selectedDocument && (
            <div className="mt-4 grid min-w-0 gap-3 rounded-lg border border-brass bg-[#fff8df] p-4">
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                <ProfileField label="File" value={selectedDocument.originalFilename} />
                <ProfileField label="Pages" value={String(selectedDocument.pageCount ?? 'Unknown')} />
              </div>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                {selectedRequests && selectedRequests.length > 0 ? (
                  selectedRequests.map((request) => (
                    <div key={request.id} className="min-w-0 rounded-md border border-borderGold bg-white p-3">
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
              className={secondaryButtonClass}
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



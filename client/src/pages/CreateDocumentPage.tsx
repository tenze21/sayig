import { useEffect, useRef, useState } from 'react'
import { Document, Page } from 'react-pdf'
import { Check, ChevronLeft, ChevronRight, Copy, FileText, Maximize2, ZoomIn, ZoomOut } from 'lucide-react'
import { SIGNATURE_PLACEMENT_SIZE } from '../config/constants'
import { authRequest } from '../services/api'
import type { DOMRectShape, SignatureRequest } from '../types'
import { encryptBytes, generateDocumentSecret, roundPoint, sha256Hex } from '../utils/documentCrypto'
import {
  authCtaButtonClass,
  DragonLogo,
  FieldLabel,
  fileInputClass,
  iconButtonClass,
  inputClass,
  PanelHeading,
  StateMessage,
  StepScale,
  uploadZoneClass,
} from '../components/ui'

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

      setCreateStatus(`Signature request sent to ${result.signatureRequest.signerEmail}.`)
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
          Sayig-signed documents are legally binding in Bhutan
        </p>
      </section>

      <div className="grid min-w-0 items-stretch gap-5 md:grid-cols-[420px_minmax(0,1fr)] lg:grid-cols-[460px_minmax(0,1fr)] xl:grid-cols-[500px_minmax(0,1fr)]">
        <section className="grid min-w-0 h-full gap-4 rounded-lg border border-borderGold border-t-4 border-t-emerald bg-[#fffdf7] p-5 md:sticky md:top-24 md:min-h-[760px] md:p-6">
          <div className="flex min-w-0 items-center justify-between gap-3">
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
              <p className="mt-3 max-w-full truncate text-sm font-semibold text-sage">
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



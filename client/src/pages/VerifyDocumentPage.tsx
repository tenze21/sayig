import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { request } from '../services/api'
import type { VerificationResult } from '../types'
import { sha256Hex } from '../utils/documentCrypto'
import { formatVerificationTimestamp } from '../utils/format'
import {
  authCtaButtonClass,
  DragonLogo,
  FieldLabel,
  fileInputClass,
  HeroPanel,
  panelClass,
  PanelHeading,
  StateMessage,
  StatusPill,
  uploadZoneClass,
  VerificationItem,
} from '../components/ui'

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
      const documentHash = await sha256Hex(new Uint8Array(await file.arrayBuffer()))
      setResult(await request<VerificationResult>('/verify', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ documentHash }),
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
              Select a signed PDF to hash it in your browser and check its certificate and blockchain anchor.
            </p>
          </div>
          <DragonLogo size="large" state={result?.verified ? 'success' : error ? 'error' : undefined} />
        </section>
      ) : (
        <HeroPanel
          logoState={result?.verified ? 'success' : error ? 'error' : undefined}
          eyebrow="Verification"
          title="Verify a Sayig document"
          copy="Select a signed PDF to hash it in your browser and check its certificate and blockchain anchor."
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
              <p className="mt-2 text-xs font-semibold text-sage">
                The document doesn't leave your device - only its hash is used for verification. Make sure to select the final sealed PDF you received after signing, not the original unsigned file.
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


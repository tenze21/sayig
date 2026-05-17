import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle } from 'lucide-react'
import { DragonLogo, DragonSilhouette, secondaryButtonClass } from './ui'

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
  const isSuccess = status === 'Document signed successfully'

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
                  {isSuccess ? 'Document signed successfully' : 'Scan to sign'}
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
                  className="ndi-qr-frame relative z-10 grid aspect-square w-full max-w-[320px] place-items-center overflow-hidden rounded-lg border border-borderGold bg-white"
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
                <p className="font-bold text-emerald">Document signed successfully</p>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-crimson bg-[#fbefec] p-4">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full border-2 border-crimson bg-white text-crimson shadow-[0_0_0_5px_rgba(139,44,45,0.08)] sm:mx-0">
                  <AlertTriangle size={28} strokeWidth={2.6} aria-hidden="true" />
                </div>
                <p className="mt-1 text-sm font-bold text-crimson">
                  Move carefully. The Sayig signature could not be completed.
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


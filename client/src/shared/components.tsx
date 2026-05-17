import { type ReactNode } from 'react'
import { Document, Page } from 'react-pdf'
import { DragonLogo, EmptyPreview } from '../components/ui'

type DragonButtonProps = {
  children: ReactNode
  variant?: 'primary' | 'ghost' | 'danger'
} & React.ButtonHTMLAttributes<HTMLButtonElement>

export function DragonButton({
  children,
  variant = 'primary',
  className = '',
  ...props
}: DragonButtonProps) {
  const variantClass = {
    primary: 'border-emerald bg-emerald text-gold hover:border-brass',
    ghost: 'border-borderGold bg-transparent text-emerald hover:border-gold',
    danger: 'border-crimson bg-transparent text-crimson',
  }[variant]

  return (
    <button
      className={[
        'inline-flex min-h-12 items-center justify-center gap-2 rounded-md border px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        variantClass,
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </button>
  )
}

type DragonCardProps = {
  children: ReactNode
  className?: string
}

export function DragonCard({ children, className = '' }: DragonCardProps) {
  return (
    <section
      className={[
        'rounded-lg border border-borderGold bg-parchment p-6 transition-colors hover:border-gold',
        className,
      ].join(' ')}
    >
      {children}
    </section>
  )
}

type PDFViewerProps = {
  file: File | string | null
  pageNumber?: number
  width?: number
  onLoadSuccess?: (payload: { numPages: number }) => void
  onPageLoadSuccess?: (page: { getViewport: (args: { scale: number }) => { width: number; height: number } }) => void
  children?: ReactNode
}

export function PDFViewer({
  file,
  pageNumber = 1,
  width = 620,
  onLoadSuccess,
  onPageLoadSuccess,
  children,
}: PDFViewerProps) {
  if (!file) {
    return <EmptyPreview title="Upload a PDF to begin sealing" copy="Choose a document to preview it here." />
  }

  return (
    <div className="overflow-auto rounded-lg border border-brass bg-[#f3eddf] p-3 md:p-5">
      <Document
        file={file}
        loading={<div className="dragon-scale-weave h-3 rounded-full bg-[#eee8d7]" />}
        onLoadSuccess={onLoadSuccess}
      >
        <div className="relative mx-auto w-fit max-w-full">
          <Page
            pageNumber={pageNumber}
            width={width}
            onLoadSuccess={onPageLoadSuccess}
            renderTextLayer={false}
            renderAnnotationLayer={false}
          />
          {children}
        </div>
      </Document>
    </div>
  )
}

export function DragonSealMark({ state }: { state?: 'success' | 'error' }) {
  // Dragon-specific trust mark used where a compact seal is clearer than an icon.
  return <DragonLogo size="compact" state={state} />
}

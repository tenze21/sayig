import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { AlertTriangle, Check, FileText, Mail, UserCheck } from 'lucide-react'
import { SAYIG_LOGO_SRC } from '../config/constants'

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

export function FieldLabel({ text, children }: { text: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 gap-2 text-sm font-bold text-ink">
      {text}
      {children}
    </label>
  )
}

export function PanelHeading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-black uppercase text-sage">{eyebrow}</p>
      <h2 className="mt-1 break-words text-xl font-bold text-ink">{title}</h2>
    </div>
  )
}

export function StateMessage({ tone, children }: { tone: 'success' | 'error'; children: ReactNode }) {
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

export function StatusPill({ active, children }: { active?: boolean; children: ReactNode }) {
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

function getStatusTone(status: string) {
  const normalized = status.toLowerCase()
  if (normalized === 'signed' || normalized === 'completed') return 'success'
  if (normalized === 'declined' || normalized === 'failed' || normalized === 'rejected') return 'error'
  return 'pending'
}

export function RequestStatusDragon({ status, variant = 'request' }: { status: string; variant?: 'document' | 'request' }) {
  const tone = getStatusTone(status)
  const className =
    tone === 'success'
      ? 'border-emerald bg-emerald text-gold'
      : tone === 'error'
        ? 'border-crimson bg-white text-crimson'
        : 'border-gold bg-white text-gold'
  const Icon = tone === 'success' ? Check : tone === 'error' ? AlertTriangle : variant === 'document' ? FileText : Mail

  return (
    <span className={['grid h-10 w-10 shrink-0 place-items-center rounded-full border-2', className].join(' ')}>
      <Icon size={18} strokeWidth={2.6} aria-hidden="true" />
    </span>
  )
}

export function RequestStatusPill({ status }: { status: string }) {
  const tone = getStatusTone(status)
  const className =
    tone === 'success'
      ? 'border-emerald bg-emerald text-gold'
      : tone === 'error'
        ? 'border-crimson bg-white text-crimson'
        : 'border-gold bg-[#fff8df] text-emerald'

  return (
    <span className={['rounded-full border px-3 py-1 text-xs font-black uppercase', className].join(' ')}>
      {status}
    </span>
  )
}

export function ProfileField({ label, value }: { label: string; value?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-black uppercase text-sage">{label}</p>
      <p className="mt-2 break-words text-xl font-bold text-ink">{value}</p>
    </div>
  )
}

export function VerificationItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-black uppercase text-sage">{label}</dt>
      <dd className="mt-1 break-words text-base font-semibold leading-6 text-ink">{value}</dd>
    </div>
  )
}

export function StepScale({ complete }: { complete: boolean }) {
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

export function DragonSilhouette() {
  return (
    <div className="relative h-16 w-24 text-emerald" aria-hidden="true">
      <div className="absolute left-2 top-5 h-8 w-16 rounded-r-full border-2 border-current border-l-0" />
      <div className="absolute left-0 top-3 h-7 w-9 rounded-full border-2 border-current" />
      <div className="absolute left-1 top-0 h-5 w-4 rotate-45 border-l-2 border-t-2 border-current" />
      <div className="absolute right-4 top-8 h-3 w-8 rounded-full border-b-2 border-current" />
    </div>
  )
}

export function DocumentGoldDotIcon() {
  return (
    <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full border border-borderGold bg-[#fff8df] text-gold">
      <FileText size={16} aria-hidden="true" />
      <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
    </span>
  )
}

export function ScaleEnvelopeIcon() {
  return (
    <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full border border-borderGold bg-[#fff8df] text-gold">
      <Mail size={16} aria-hidden="true" />
      <span className="absolute bottom-1 left-1 h-1.5 w-1.5 rounded-full border border-gold" aria-hidden="true" />
      <span className="absolute bottom-1.5 left-2.5 h-1.5 w-1.5 rounded-full border border-gold" aria-hidden="true" />
    </span>
  )
}

export function DragonHeadOutlineIcon({ compact = false }: { compact?: boolean }) {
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

export function ProfileSealIcon() {
  return (
    <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full border border-borderGold bg-[#fff8df] text-gold">
      <UserCheck size={16} strokeWidth={2.4} aria-hidden="true" />
      <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-white bg-emerald" aria-hidden="true" />
    </span>
  )
}

export function DragonSealMark() {
  return <DragonLogo size="compact" />
}

export const inputClass =
  'min-h-12 w-full min-w-0 rounded-md border border-borderGold bg-white px-3 text-ink outline-none placeholder:text-sage/70 focus:border-brass focus:ring-2 focus:ring-emerald/20'
export const uploadZoneClass =
  'dragon-upload-zone grid min-w-0 gap-3 rounded-lg border border-dashed border-brass bg-[#fbf8ee] p-4'
export const fileInputClass =
  'dragon-file-input max-w-full min-w-0 text-sm font-semibold text-sage file:mr-4 file:min-h-12 file:rounded-md file:border file:border-borderGold file:bg-white file:px-4 file:font-bold file:text-ink'
export const authCtaButtonClass =
  'auth-dragon-cta inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md border border-emerald bg-emerald px-4 text-sm font-bold text-gold transition duration-200 hover:-translate-y-0.5 hover:border-brass focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass/70 focus-visible:ring-offset-2 focus-visible:ring-offset-parchment active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70'
export const secondaryButtonClass =
  'sayig-secondary-button inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-borderGold bg-white px-4 text-sm font-bold text-ink transition duration-200 hover:-translate-y-0.5 hover:border-brass hover:text-emerald focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:ring-offset-2 focus-visible:ring-offset-parchment active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70'
export const smallButtonClass =
  'sayig-secondary-button inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-borderGold bg-white px-3 text-sm font-bold text-ink transition duration-200 hover:-translate-y-0.5 hover:border-brass hover:text-emerald focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:ring-offset-2 focus-visible:ring-offset-parchment active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50'
export const iconButtonClass =
  'sayig-icon-button grid min-h-10 w-10 place-items-center rounded-md border border-borderGold bg-white text-gold transition duration-200 hover:-translate-y-0.5 hover:border-brass hover:bg-[#fff8df] hover:text-emerald focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:ring-offset-2 focus-visible:ring-offset-parchment active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50'
export const primarySegmentClass = 'min-h-12 rounded-md bg-emerald px-3 text-sm font-bold text-gold'
export const secondarySegmentClass = 'min-h-12 rounded-md px-3 text-sm font-bold text-sage transition hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass/60'
export const panelClass = 'min-w-0 rounded-lg border border-borderGold bg-parchment p-6'


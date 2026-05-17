import type { User } from '../types'
import { getDisplayName } from '../utils/format'
import { DragonLogo, DragonSilhouette, PanelHeading, ProfileField, StatusPill } from '../components/ui'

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
          <p className="mt-2 text-sm font-bold text-gold">NDI verified · Sayig signature enabled</p>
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



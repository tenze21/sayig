import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Bell, LogOut } from 'lucide-react'
import { useAuth } from '../store/useAuth'
import { CreateDocumentPage, CreatedDocumentsPage, ProfilePage, SignatureRequestsPage, VerifyDocumentPage } from '../pages'
import {
  DocumentGoldDotIcon,
  DragonLogo,
  DragonSealMark,
  ProfileSealIcon,
  ScaleEnvelopeIcon,
  StateMessage,
} from './ui'

export function DashboardLayout() {
  const { user, token, savedSignatureUrl, sessionStatus, setSessionStatus, clearSession } = useAuth()
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() =>
    typeof window === 'undefined'
      ? false
      : window.matchMedia('(min-width: 768px) and (max-width: 1023px)').matches,
  )
  const [isTabletHoveringSidebar, setIsTabletHoveringSidebar] = useState(false)
  const isEffectiveSidebarCollapsed = isSidebarCollapsed && !isTabletHoveringSidebar

  useEffect(() => {
    const tabletQuery = window.matchMedia('(min-width: 768px) and (max-width: 1023px)')
    const syncTabletDefault = () => setIsSidebarCollapsed(tabletQuery.matches)

    syncTabletDefault()
    tabletQuery.addEventListener('change', syncTabletDefault)
    return () => tabletQuery.removeEventListener('change', syncTabletDefault)
  }, [])

  useEffect(() => {
    if (!sessionStatus) return undefined

    const timeoutId = window.setTimeout(() => setSessionStatus(''), 3000)
    return () => window.clearTimeout(timeoutId)
  }, [sessionStatus, setSessionStatus])

  if (!user) return null

  return (
    <main className="min-h-svh bg-parchment pb-24 text-ink md:pb-0">
      <header className="sticky top-0 z-40 flex min-h-[65px] items-center justify-between gap-5 border-b border-brass bg-parchment px-5 py-3 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <DragonLogo size="compact" />
          <div className="hidden min-w-0 sm:block">
            <strong className="block font-dzongkha leading-tight text-ink">Sayig</strong>
            <span className="block truncate text-sm text-sage">{user.email}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="sayig-icon-button relative grid min-h-12 w-12 place-items-center rounded-md border border-transparent text-emerald transition duration-200 hover:-translate-y-0.5 hover:border-borderGold hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:ring-offset-2 focus-visible:ring-offset-parchment active:translate-y-0"
            aria-label="Notifications"
          >
            <Bell size={19} aria-hidden="true" />
            <span className="absolute right-3 top-3 h-2 w-2 rounded-full bg-gold" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="auth-dragon-cta inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-borderGold bg-transparent px-3 text-sm font-bold text-ink transition duration-200 hover:-translate-y-0.5 hover:border-emerald hover:bg-emerald hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:ring-offset-2 focus-visible:ring-offset-parchment active:translate-y-0 sm:px-4"
            onClick={clearSession}
          >
            <LogOut size={18} aria-hidden="true" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      <div
        className={[
          'grid min-h-[calc(100svh-65px)] grid-cols-1 transition-[grid-template-columns] duration-300 md:grid-cols-[280px_minmax(0,1fr)]',
          isEffectiveSidebarCollapsed ? 'md:grid-cols-[80px_minmax(0,1fr)]' : '',
        ].join(' ')}
      >
        <Sidebar
          collapsed={isEffectiveSidebarCollapsed}
          onHoverChange={setIsTabletHoveringSidebar}
        />
        <section className="mx-auto w-full max-w-[1440px] px-4 py-6 md:py-8 lg:px-5 xl:px-6">
          {sessionStatus && <StateMessage tone="success">{sessionStatus}</StateMessage>}
          <Routes>
            <Route path="/" element={<Navigate to="/create" replace />} />
            <Route path="/create" element={<CreateDocumentPage token={token} />} />
            <Route path="/documents" element={<CreatedDocumentsPage token={token} />} />
            <Route path="/requests" element={<SignatureRequestsPage token={token} />} />
            <Route path="/verify" element={<VerifyDocumentPage />} />
            <Route
              path="/profile"
              element={<ProfilePage user={user} savedSignatureUrl={savedSignatureUrl} />}
            />
            <Route path="*" element={<Navigate to="/create" replace />} />
          </Routes>
        </section>
      </div>
    </main>
  )
}

export function Sidebar({
  collapsed,
  onHoverChange,
}: {
  collapsed: boolean
  onHoverChange: (hovering: boolean) => void
}) {
  return (
    <motion.aside
      layout
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className={[
        'sidebar-scale-texture fixed inset-x-2 bottom-3 z-30 rounded-xl border border-borderGold border-l-4 border-l-emerald bg-parchment p-3 md:sticky md:inset-auto md:top-[65px] md:z-10 md:flex md:h-[calc(100svh-65px)] md:flex-col md:overflow-y-auto md:overscroll-contain md:rounded-none md:border-b-0 md:border-r md:p-4',
        collapsed ? 'md:px-3' : '',
      ].join(' ')}
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
    >
      <div className="hidden items-center gap-3 border-b border-borderGold pb-4 md:flex">
        <div className="flex min-w-0 items-center gap-3">
          <DragonLogo size="compact" />
          <motion.div
            className="min-w-0 overflow-hidden"
            animate={{ opacity: collapsed ? 0 : 1, width: collapsed ? 0 : 'auto' }}
            transition={{ duration: 0.22 }}
          >
            <strong className="block font-dzongkha leading-tight text-emerald">Sayig</strong>
            <span className="block text-sm text-sage">Document signing</span>
          </motion.div>
        </div>
      </div>

      {/* <div className="mt-5 hidden items-center gap-2 border-b border-borderGold pb-4 md:flex">
        <DragonLogo size="tiny" />
        <motion.div
          className="min-w-0 overflow-hidden"
          animate={{ opacity: collapsed ? 0 : 1, width: collapsed ? 0 : 'auto' }}
          transition={{ duration: 0.22 }}
        >
          <strong className="block truncate text-sm text-emerald">{getDisplayName(user.email)}</strong>
          <span className="block truncate text-xs text-emerald/75">{user.email}</span>
        </motion.div>
      </div> */}

      <nav className="grid grid-cols-5 gap-2 md:mt-5 md:grid-cols-1" aria-label="Main navigation">
        <NavItem collapsed={collapsed} to="/create" icon={<DocumentGoldDotIcon />} label="Create document" />
        <NavItem collapsed={collapsed} to="/documents" icon={<DocumentGoldDotIcon />} label="My documents" />
        <NavItem collapsed={collapsed} to="/requests" icon={<ScaleEnvelopeIcon />} label="Signature requests" />
        <NavItem collapsed={collapsed} to="/verify" icon={<DragonSealMark />} label="Verify document" />
        <NavItem collapsed={collapsed} to="/profile" icon={<ProfileSealIcon />} label="Profile" />
      </nav>

      <motion.p
        className="mt-6 hidden text-xs font-semibold text-sage md:block lg:mt-auto"
        animate={{ opacity: collapsed ? 0 : 1 }}
        transition={{ duration: 0.2 }}
      >
        Powered by NDI and the Ethereum Blockchain
      </motion.p>
    </motion.aside>
  )
}

function NavItem({
  to,
  icon,
  label,
  collapsed,
}: {
  to: string
  icon: ReactNode
  label: string
  collapsed: boolean
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        [
          'group relative flex min-h-12 items-center justify-center gap-3 rounded-md border border-transparent px-2 text-xs font-bold transition-colors hover:border-r-brass md:justify-start md:px-3 md:text-sm',
          collapsed ? 'md:justify-center md:px-0' : '',
          isActive
            ? 'bg-white text-gold before:absolute before:left-0 before:top-2 before:h-8 before:w-1 before:rounded-r-full before:bg-emerald'
            : 'text-sage hover:bg-white/60 hover:text-emerald',
        ].join(' ')
      }
      title={collapsed ? label : undefined}
    >
      {icon}
      <motion.span
        className="hidden overflow-hidden whitespace-nowrap md:inline-block"
        animate={{ opacity: collapsed ? 0 : 1, width: collapsed ? 0 : 'auto' }}
        transition={{ duration: 0.2 }}
      >
        {label}
      </motion.span>
    </NavLink>
  )
}

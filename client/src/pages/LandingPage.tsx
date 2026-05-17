import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Check, FileText, UserCheck } from 'lucide-react'
import { VerifyDocumentPage } from './VerifyDocumentPage'
import { authCtaButtonClass, DragonLogo, PanelHeading, smallButtonClass } from '../components/ui'

export function LandingPage() {
  return (
    <main className="min-h-svh bg-parchment text-ink">
      <header className="sticky top-0 z-40 border-b border-brass bg-parchment/95 px-5 py-3 backdrop-blur lg:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <DragonLogo size="avatar" />
            <div className="min-w-0">
              <strong className="block font-dzongkha leading-tight text-emerald">Sayig</strong>
              <span className="block truncate text-sm text-sage">Document signing</span>
            </div>
          </div>
          <nav className="flex items-center gap-2 text-sm font-bold">
            <a className="sayig-secondary-button rounded-md border border-transparent px-3 py-2 text-sage transition duration-200 hover:-translate-y-0.5 hover:border-borderGold hover:bg-white hover:text-emerald focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass/60" href="#verify">
              Verify
            </a>
            <Link
              className="sayig-secondary-button rounded-md border border-borderGold px-3 py-2 text-emerald transition duration-200 hover:-translate-y-0.5 hover:border-gold hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass/60"
              to="/auth"
            >
              Sign in
            </Link>
          </nav>
        </div>
      </header>

      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="auth-sanctuary relative grid min-h-[calc(100svh-65px)] place-items-center overflow-hidden bg-emerald px-6 py-14 text-center md:px-12"
      >
        <div className="relative z-10 grid max-w-3xl justify-items-center">
          <DragonLogo size="full" />
          <p className="mt-8 font-dzongkha text-2xl font-bold uppercase text-gold md:text-3xl">Sayig</p>
          <h1 className="mt-3 max-w-2xl text-4xl font-bold leading-tight text-[#fff8df] md:text-6xl">
            Trustless document signing for Bhutan.
          </h1>
          <p className="mt-5 max-w-2xl text-base font-medium leading-7 text-brass md:text-lg">
            Create encrypted signing requests, collect NDI wallet signatures, and verify sealed PDFs without a Sayig account.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link className={authCtaButtonClass + ' w-auto px-5'} to="/auth">
              Create or sign in
            </Link>
            <a
              className="sayig-dark-ghost-button inline-flex min-h-12 items-center justify-center rounded-md border border-brass bg-transparent px-5 text-sm font-bold text-[#fff8df] transition duration-200 hover:-translate-y-0.5 hover:border-gold hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass/70"
              href="#verify"
            >
              <span>Verify a document</span>
            </a>
          </div>
        </div>
      </motion.section>

      <section id="verify" className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
        <VerifyDocumentPage embedded />
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-14 lg:px-8">
        <section className="rounded-lg border border-borderGold bg-white p-6 md:p-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <PanelHeading eyebrow="Workspace" title="Create and manage signing requests" />
            <Link className={smallButtonClass + ' w-auto'} to="/auth">
              Sign in
            </Link>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-borderGold bg-[#fff8df] p-4">
              <FileText className="text-gold" size={24} aria-hidden="true" />
              <h3 className="mt-4 font-bold text-emerald">Encrypted documents</h3>
              <p className="mt-2 text-sm leading-6 text-sage">Your Documents never leave your device in plain text.</p>
            </div>
            <div className="rounded-lg border border-borderGold bg-[#fff8df] p-4">
              <UserCheck className="text-gold" size={24} aria-hidden="true" />
              <h3 className="mt-4 font-bold text-emerald">NDI signatures</h3>
              <p className="mt-2 text-sm leading-6 text-sage">Signers share their signature and identity from their wallet.</p>
            </div>
            <div className="rounded-lg border border-borderGold bg-[#fff8df] p-4">
              <Check className="text-gold" size={24} aria-hidden="true" />
              <h3 className="mt-4 font-bold text-emerald">Public verification</h3>
              <p className="mt-2 text-sm leading-6 text-sage">Anyone can validate the final PDF from the landing page.</p>
            </div>
          </div>
        </section>
      </section>

      <footer className="border-t border-brass px-5 py-6 text-center text-sm font-semibold text-sage lg:px-8">
        Built with &#10084;&#65039; by team Casper · Powered by NDI and Ethereum blockchain.
      </footer>
    </main>
  )
}



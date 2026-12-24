
'use client'

import { Suspense, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'

function LayoutContent({ children }: { children: ReactNode }) {
  const pathname = usePathname()

  const hideSiteLayout =
    pathname === '/dashboard' ||
    pathname.startsWith('/dashboard/') ||
    pathname === '/teacher' ||
    pathname.startsWith('/teacher/')

  return (
    <div className="flex min-h-screen flex-col">
      {!hideSiteLayout && <Navbar />}

      <main className="flex-1">
        {children}
      </main>

      {!hideSiteLayout && <Footer />}
    </div>
  )
}

export default function ConditionalSiteLayout({
  children,
}: {
  children: ReactNode
}) {
  return (
    <Suspense fallback={<main className="min-h-screen">{children}</main>}>
      <LayoutContent>{children}</LayoutContent>
    </Suspense>
  )
}

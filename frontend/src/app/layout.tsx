
import type { ReactNode } from 'react'
import type { Metadata } from 'next'
import {
  Plus_Jakarta_Sans,
  Space_Grotesk,
  JetBrains_Mono,
} from 'next/font/google'
import { AuthProvider } from '@/context/AuthProvider'
import ConditionalSiteLayout from '@/components/layout/ConditionalSiteLayout'
import './globals.css'

const plusJakarta = Plus_Jakarta_Sans({
  variable: '--font-sans',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
})

const spaceGrotesk = Space_Grotesk({
  variable: '--font-heading',
  subsets: ['latin'],
  weight: ['500', '600', '700'],
})

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-mono',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
})

export const metadata: Metadata = {
  title: 'LearnX Intelligence — Adaptive Learning & Knowledge Gap Detection',
  description:
    'Discover your knowledge gaps, strengthen your understanding, and follow a personalized adaptive learning journey.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen flex flex-col bg-background text-foreground selection:bg-teal-200 selection:text-teal-950"
      >
        <AuthProvider>
          <ConditionalSiteLayout>
            {children}
          </ConditionalSiteLayout>
        </AuthProvider>
      </body>
    </html>
  )
}

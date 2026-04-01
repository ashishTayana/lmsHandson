import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import dynamic from 'next/dynamic'
import './globals.css'
import { ThemeProvider } from '@/components/theme/theme-provider'
import { ThemeToaster } from '@/components/theme/theme-toaster'

// Dynamically import conditional AuthProvider to prevent SSR issues with MSAL
const ConditionalAuthProvider = dynamic(
  () => import('../components/conditional-auth-provider').then((mod) => mod.ConditionalAuthProvider),
  { 
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg">Loading authentication...</div>
      </div>
    )
  }
)

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Orion',
  description: 'A comprehensive learning management system by Tayana Academy',
  icons: {
    icon: '/favicon.png',
    shortcut: '/favicon.png',
    apple: '/favicon.png',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <ThemeProvider>
          <ConditionalAuthProvider>
            <main className="min-h-screen">
              {children}
            </main>
            <ThemeToaster />
          </ConditionalAuthProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
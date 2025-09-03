"use client"

import { ThemeProvider as NextThemeProvider } from "next-themes"
import { useEffect } from "react"
import { QueryProvider } from "./query-provider"
import { ThemeProvider as NotionThemeProvider } from "@/lib/theme-context"
import { EmailPreviewProvider } from "@/lib/email-preview-context"

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    console.log("Providers mounted")
  }, [])
  
  return (
    <QueryProvider>
      <NextThemeProvider 
        attribute="class" 
        defaultTheme="system" 
        enableSystem
        themes={["light", "dark", "notion-light", "notion-dark", "midnight", "forest", "autumn"]}
      >
        <NotionThemeProvider>
          <EmailPreviewProvider>
            {children}
          </EmailPreviewProvider>
        </NotionThemeProvider>
      </NextThemeProvider>
    </QueryProvider>
  )
} 
import React from "react"
import type { Metadata } from "next"
import { Nunito } from "next/font/google"
import { Sidebar } from "@/components/Sidebar"
import "./styles.css"

const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito" })

export const metadata: Metadata = {
  title: "NSolve - a web app dedicated to video game research",
  description: "A web app dedicated to video game research",
  icons: { icon: "/logo.png" },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${nunito.variable} min-h-screen font-sans antialiased`}>
        <div className="flex min-h-screen">
          <Sidebar />
          <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
        </div>
      </body>
    </html>
  )
}

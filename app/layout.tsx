import type { Metadata } from "next";
import "./globals.css";
import Link from "next/link";
import {Suspense} from "react";
import {Loading} from "@/app/util/components";
import {validateSession} from "@/app/util/session";

export const metadata: Metadata = {
  title: "Wrold app",
  description: "Translate your app in 5 minutes.",
  creator: "CCC Studio"
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full">
        <nav className="fixed inset-x-0 top-0 z-50 border-b border-foreground/10 bg-background/90 px-4 py-2 backdrop-blur">
            <div className="mx-auto flex max-w-7xl items-center justify-between">
                <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight text-foreground">
                    <svg aria-hidden="true" viewBox="0 0 32 32" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="16" cy="16" r="7" />
                        <ellipse cx="16" cy="16" rx="3" ry="7" />
                        <path d="M9 16h14M23.4 8.6l2.85-2.85M22.75 5.75h3.5v3.5M8.6 8.6 5.75 5.75M9.25 5.75h-3.5v3.5M23.4 23.4l2.85 2.85M22.75 26.25h3.5v-3.5M8.6 23.4l-2.85 2.85M9.25 26.25h-3.5v-3.5" />
                    </svg>
                    Wrold
                </Link>
                <ul className="flex items-center gap-2">
                    <li><Link href="/docs">Docs</Link></li>
                    <Suspense fallback={<li><Loading height={24} width={24} /></li>}>
                        <DashboardOrLogin />
                    </Suspense>
                </ul>
            </div>
        </nav>
        <main>{children}</main>
      </body>
    </html>
  );

  async function DashboardOrLogin() {
    const sessionValid = (await validateSession())[1];

    return sessionValid
      ? <li><Link href="/dashboard" className="button-strong">Dashboard</Link></li>
      : (
          <>
            <li><Link href="/auth/login" className="button-weak">Login</Link></li>
            <li><Link href="/auth/signin" className="button-strong">Sign in</Link></li>
          </>
        )
  }
}

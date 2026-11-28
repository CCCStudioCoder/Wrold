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
        <nav className="block fixed inset-x-0 top-0 z-50 h-auto p-2 bg-emph-bg border-b border-primary/20 shadow-sm">
            <div className="flex items-center justify-between">
                <Link href="/" className="block font-bold text-primary">Wrold</Link>
                <ul className="flex items-center gap-1 navbox">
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

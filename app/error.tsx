"use client";

import Link from "next/link";

export default function ErrorPage({error, reset}: {error: Error & {digest?: string}; reset: () => void}) {
    return (
        <section className="mx-auto max-w-lg rounded-2xl border border-red-600/30 bg-red-600/10 p-8 text-center">
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.16em] text-red-700 dark:text-red-300">Error</p>
            <h1 className="mb-3">Something went wrong</h1>
            <p className="mb-6 opacity-70">{error.message || "An unexpected error occurred."}</p>
            <div className="flex justify-center gap-3">
                <button type="button" className="button-strong" onClick={reset}>Try again</button>
                <Link href="/" className="button-weak">Return home</Link>
            </div>
        </section>
    );
}

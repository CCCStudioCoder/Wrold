"use client";

export default function GlobalError({error, reset}: {error: Error & {digest?: string}; reset: () => void}) {
    return (
        <html lang="en">
            <body className="min-h-screen bg-[#f4faf5] p-6 text-[#16331f] dark:bg-[#08130b] dark:text-[#dcece1]">
                <main className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-lg items-center">
                    <section className="w-full rounded-2xl border border-red-600/30 bg-red-600/10 p-8 text-center">
                        <p className="mb-2 text-sm font-semibold uppercase tracking-[0.16em] text-red-700">Error</p>
                        <h1 className="mb-3 text-3xl font-bold">Something went wrong</h1>
                        <p className="mb-6 opacity-70">{error.message || "An unexpected error occurred."}</p>
                        <button type="button" className="rounded-xl border-2 border-green-700 bg-green-700 px-4 py-2 font-semibold text-white" onClick={reset}>Try again</button>
                    </section>
                </main>
            </body>
        </html>
    );
}

import Link from "next/link";

export default function NotFound() {
    return (
        <section className="mx-auto max-w-lg rounded-2xl border border-primary/20 bg-emph-bg/40 p-8 text-center">
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.16em] text-primary">404</p>
            <h1 className="mb-3">Page not found</h1>
            <p className="mb-6 opacity-70">The page or documentation entry you requested does not exist.</p>
            <Link href="/" className="button-strong inline-flex">Return home</Link>
        </section>
    );
}
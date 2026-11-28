import type {Metadata} from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Wrold — Translation, in your workflow",
  description: "Manage translation projects connected to GitHub and bring every locale together.",
};

const steps = [
  {number: "01", title: "Connect a repository", description: "Start a project from a GitHub repository you have access to."},
  {number: "02", title: "Bring in your locales", description: "Organize translation files and language groups in one place."},
  {number: "03", title: "Ship together", description: "Work with your team, review changes, and send translations back to GitHub."},
];

export default function Home() {
  return (
    <div className="space-y-20 pb-12 sm:space-y-28">
      <section className="relative isolate overflow-hidden rounded-[2rem] border border-primary/15 bg-emph-bg/45 px-6 py-12 shadow-sm sm:px-10 sm:py-16 lg:px-16 lg:py-20">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-32 -z-10 h-96 w-96 rounded-full bg-primary/15 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-48 left-1/3 -z-10 h-96 w-96 rounded-full bg-primary-soft blur-3xl" />

        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-background/70 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              <span className="h-2 w-2 rounded-full bg-primary" />
              Built around your GitHub workflow
            </p>
            <h1 className="mb-5 max-w-2xl text-5xl font-bold leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl">
              Your words,
              <span className="block text-primary">working together.</span>
            </h1>
            <p className="mb-8 max-w-xl text-lg leading-8 opacity-75">
              Bring your translation projects, languages, and collaborators into one calm, connected workspace.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/projects/new" className="button-strong inline-flex items-center gap-2 px-5 py-3 text-sm">
                Start a project <span aria-hidden="true">→</span>
              </Link>
              <Link href="/docs" className="button-weak inline-flex items-center gap-2 px-5 py-3 text-sm">
                Explore the docs
              </Link>
            </div>
            <p className="mt-5 text-xs opacity-55">A focused home for every language your project speaks.</p>
          </div>

          <div className="relative mx-auto w-full max-w-lg">
            <div aria-hidden="true" className="absolute -inset-4 rounded-[2rem] bg-primary/10 blur-2xl" />
            <div className="relative rounded-3xl border border-primary/20 bg-background/90 p-4 shadow-2xl shadow-primary/10 backdrop-blur sm:p-6">
              <div className="mb-6 flex items-center justify-between border-b border-primary/10 pb-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-lg font-bold text-white">W</span>
                  <div>
                    <p className="mb-0 text-sm font-semibold">Your translation project</p>
                    <p className="mb-0 text-xs opacity-55">Connected workspace</p>
                  </div>
                </div>
                <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary">Ready</span>
              </div>

              <div className="mb-3 flex items-center justify-between">
                <h2 className="mb-0 text-sm font-semibold">Project languages</h2>
                <span className="text-xs opacity-50">Your team, in sync</span>
              </div>
              <div className="space-y-2">
                <LanguageRow code="EN" language="English" label="Source language" />
                <LanguageRow code="FR" language="French" label="Translation" />
                <LanguageRow code="JA" language="Japanese" label="Translation" />
              </div>

              <div className="mt-5 rounded-2xl border border-primary/15 bg-emph-bg/35 p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-background text-primary">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="2">
                      <path d="m5 12 4 4L19 6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <div>
                    <p className="mb-1 text-sm font-semibold">A smoother path to shipping</p>
                    <p className="mb-0 text-xs leading-5 opacity-65">Keep project access and translation work together, with GitHub at the center.</p>
                  </div>
                </div>
              </div>
            </div>
            <div aria-hidden="true" className="absolute -bottom-5 -left-5 hidden rounded-2xl border border-primary/15 bg-background px-4 py-3 shadow-lg sm:block">
              <p className="mb-0 text-xs font-semibold text-primary">Made for teams that build together</p>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="how-it-works">
        <div className="mb-8 max-w-2xl">
          <p className="mb-2 text-sm font-semibold uppercase tracking-[0.16em] text-primary">A simpler flow</p>
          <h2 id="how-it-works" className="mb-3 text-3xl font-bold tracking-tight sm:text-4xl">From repository to ready-to-ship.</h2>
          <p className="mb-0 leading-7 opacity-70">Wrold keeps the moving parts of translation work close, so your team can focus on the words.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {steps.map(step => (
            <article key={step.number} className="group rounded-2xl border border-primary/15 bg-emph-bg/25 p-6 transition duration-200 hover:-translate-y-1 hover:border-primary/40 hover:bg-emph-bg/45">
              <span className="mb-8 inline-flex rounded-xl bg-primary-soft px-3 py-1.5 text-sm font-bold text-primary">{step.number}</span>
              <h3 className="mb-2 text-lg font-semibold">{step.title}</h3>
              <p className="mb-0 text-sm leading-6 opacity-70">{step.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-primary/20 bg-primary px-6 py-9 text-white shadow-lg shadow-primary/15 sm:flex-row sm:items-center sm:px-10">
        <div>
          <p className="mb-2 text-sm font-semibold uppercase tracking-[0.14em] text-white/70">Ready when you are</p>
          <h2 className="mb-2 text-2xl font-bold sm:text-3xl">Give every locale a place to grow.</h2>
          <p className="mb-0 max-w-xl text-sm leading-6 text-white/75">Start with a repository, then bring your translation team along.</p>
        </div>
        <Link href="/projects/new" className="button-weak inline-flex shrink-0 items-center gap-2 border-white bg-white px-5 py-3 text-sm text-primary hover:text-primary">
          Create your project <span aria-hidden="true">→</span>
        </Link>
      </section>
    </div>
  );
}

function LanguageRow({code, language, label}: {code: string; language: string; label: string}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-primary/10 bg-emph-bg/20 p-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-background text-xs font-bold tracking-wide text-primary shadow-sm">{code}</span>
      <div className="min-w-0 flex-1">
        <p className="mb-0 text-sm font-semibold">{language}</p>
        <p className="mb-0 text-xs opacity-55">{label}</p>
      </div>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5 text-primary" stroke="currentColor" strokeWidth="2">
        <path d="m5 12 4 4L19 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

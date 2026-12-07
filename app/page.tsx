import type {Metadata} from "next";
import Link from "next/link";
import ElectricLogo from "@/app/components/ElectricLogo";
import NeonGlyphs from "@/app/components/NeonGlyphs";

export const metadata: Metadata = {
  title: "Wrold — Translation, in your workflow",
  description: "Manage translation projects connected to GitHub and bring every locale together.",
};

export default function Home() {
  return (
    <section className="relative isolate flex min-h-[min(700px,calc(100svh-8rem))] items-center overflow-hidden rounded-3xl bg-[#05080b] px-6 py-12 text-white sm:px-12 lg:px-20">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-55">
        <NeonGlyphs
          className="h-full w-full"
          colors={["#62e8dd", "#7d9fff", "#bd8cff"]}
          density={0.1}
          brightness={1}
          speed={0.12}
          mouseInteraction={false}
        />
      </div>
      <div className="relative z-10 grid w-full items-center gap-8 md:grid-cols-[1fr_auto] md:gap-16">
        <div className="max-w-2xl">
          <p className="mb-5 text-xs font-medium uppercase tracking-[0.2em] text-cyan-200/80">
            GitHub-native translation
          </p>
          <h1 className="mb-5 text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
            Ship every
            <span className="block text-white/65">language.</span>
          </h1>
          <p className="mb-8 max-w-lg text-base leading-7 text-white/65 sm:text-lg">
            Keep translation work close to the code. Connect a repository, work together, and send changes back to GitHub.
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/projects/new" className="button-strong inline-flex items-center gap-2 px-5 py-3 text-sm">
              Start a project <span aria-hidden="true">→</span>
            </Link>
            <Link href="/docs" className="text-sm font-medium text-white/75 hover:text-white">
              Read the docs
            </Link>
          </div>
        </div>
        <div className="mx-auto w-44 md:w-56">
          <ElectricLogo
            src="/logo.svg"
            className="h-44 w-44 md:h-56 md:w-56"
            strands={3}
            scale={0.65}
            flicker={0.5}
            cursorIntensity={0.55}
            intensity={0.75}
            crackle={0.7}
            speed={1.8}
            thickness={1.7}
            cursorRadius={185}
            bend={0.65}
            glow={1.15}
            arcs={1.05}
            fill={0.4}
            theme="dark"
          />
        </div>
      </div>
    </section>
  );
}

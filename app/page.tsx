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
    <section className="relative isolate flex min-h-[calc(100svh-8rem)] items-center overflow-hidden rounded-2xl border border-[#7aa58a]/20 bg-[#111512] px-6 py-12 text-[#e3e9e5] sm:px-12 lg:px-16">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-25">
        <NeonGlyphs
          className="h-full w-full"
          colors={["#75cbbd", "#829dd0", "#ae91c2"]}
          density={0.08}
          brightness={0.55}
          speed={0.1}
          mouseInteraction
        />
      </div>
      <div className="relative z-10 grid w-full place-items-center items-center gap-8 md:grid-cols-[1fr_auto] md:gap-16">
        <div className="max-w-2xl">
          <p className="mb-5 text-xs font-medium uppercase tracking-[0.18em] text-[#91c7a3]">
            GitHub-native translation
          </p>
          <h1 className="mb-5 text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
            Ship every <span className="text-[#91c7a3]">language.</span>
          </h1>
          <p className="mb-8 max-w-xl text-base leading-7 text-[#b7c0ba] sm:text-lg">
            Keep translation work close to the code. Connect a repository, work together, and send changes back to GitHub. For free.
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/projects/new" className="group inline-flex items-center gap-2 rounded-lg border border-[#91c7a3] bg-transparent px-5 py-3 text-sm font-medium text-[#b8d9c2] transition-colors duration-200 hover:bg-[#91c7a3] hover:text-[#172019]">
              Start a project <span aria-hidden="true">→</span>
            </Link>
            <Link href="/docs" className="text-sm font-medium text-[#c9d2cc] hover:text-[#e3e9e5]">
              Read the docs
            </Link>
          </div>
        </div>
        <div className="mx-auto w-36 md:w-48">
          <ElectricLogo
            src="/logo.svg"
            className="h-36 w-36 md:h-48 md:w-48"
            strands={3}
            scale={0.65}
            flicker={0.35}
            cursorIntensity={0.45}
            intensity={0.65}
            crackle={0.55}
            speed={1.5}
            thickness={1.5}
            cursorRadius={160}
            bend={0.55}
            glow={0.9}
            arcs={0.8}
            fill={0.35}
            theme="dark"
          />
        </div>
      </div>
    </section>
  );
}

import {Suspense} from "react";
import {notFound} from "next/navigation";
import {Loading} from "@/app/util/components";
import Sidebar from "@/docs/sidebar.json";
import DocsMenu from "@/app/docs/docs-menu";

const sidebar = Sidebar as {dirs: string[]};

async function DocsMenuWithPath({params}: {params: Promise<{path?: string[]}>}) {
    const urlPath = await params.then(p => p.path || []);
    const activePath = urlPath.length
        ? `/docs/${urlPath.map(segment => encodeURIComponent(segment.replace(/ /g, "_"))).join("/")}`
        : "/docs";

    return <DocsMenu pathname={activePath} />;
}

function fromUrlSegment(segment: string) {
    return decodeURIComponent(segment).replace(/_/g, " ");
}

export default function DocsHome({ params }: { params: Promise<{path?: string[]}> }) {
    return (
        <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
            <aside className="lg:sticky lg:top-20 lg:self-start">
                <div className="rounded-2xl border border-primary/20 bg-emph-bg/40 p-3">
                    <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-[0.14em] opacity-60">Documentation</p>
                    <Suspense fallback={<Loading width={220} height={180} />}>
                        <DocsMenuWithPath params={params} />
                    </Suspense>
                </div>
            </aside>
            <Suspense fallback={<Loading width={500} height={500} />}>
                <Content />
            </Suspense>
        </div>
    );

    async function Content() {
        const urlPath = await params.then(p => p.path || ["index"]);
        const path = urlPath.map(fromUrlSegment);
        if(sidebar.dirs.includes(path[path.length - 1])) {
            path.push("index");
        }

        const finalPath = `@/docs/${path.join("/")}.md`;

        try {
            const {default: Markdown} = await import(finalPath);
            return <article className="min-w-0 rounded-2xl border border-primary/20 bg-emph-bg/20 p-5 sm:p-8"><Markdown /></article>;
        } catch {
            notFound();
        }
    }
}
import {Suspense} from "react";
import Link from "next/link";
import {notFound} from "next/navigation";
import {Loading} from "@/app/util/components";
import Sidebar from "@/docs/sidebar.json";

type SidebarItem = string | {
    name: string;
    content: SidebarItem[];
};

const sidebar = Sidebar as {content: SidebarItem[]; dirs: string[]};

function toUrlSegment(name: string) {
    return encodeURIComponent(name.replace(/ /g, "_"));
}

function fromUrlSegment(segment: string) {
    return decodeURIComponent(segment).replace(/_/g, " ");
}

export default function DocsHome({ params }: { params: Promise<{path?: string[]}> }) {
    return (
        <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
            <aside className="lg:sticky lg:top-20 lg:self-start">
                <nav aria-label="Documentation" className="rounded-2xl border border-primary/20 bg-emph-bg/40 p-3">
                    <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-[0.14em] opacity-60">Documentation</p>
                    <SidebarNav items={sidebar.content} />
                </nav>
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

    function SidebarNav({items, parent = []}: {items: SidebarItem[]; parent?: string[]}) {
        return (
            <ul className="space-y-1">
                {items.map((item, index) => {
                    if(typeof item === "string") {
                        const segments = item === "index" && parent.length === 0
                            ? []
                            : [...parent, item];
                        const href = segments.length === 0
                            ? "/docs"
                            : `/docs/${segments.map(toUrlSegment).join("/")}`;

                        return (
                            <li key={`${href}-${index}`}>
                                <Link href={href} className="block rounded-lg px-2 py-1.5 text-sm">
                                    {item === "index" ? "Overview" : item}
                                </Link>
                            </li>
                        );
                    }

                    const segments = [...parent, item.name];
                    const href = `/docs/${segments.map(toUrlSegment).join("/")}`;

                    return (
                        <li key={`${href}-${index}`} className="pt-1">
                            <details open>
                                <summary className="cursor-pointer list-none rounded-lg px-2 py-1.5 font-semibold hover:bg-emphasis-soft">
                                    {item.name}
                                </summary>
                                <div className="ml-3 border-l border-primary/20 pl-2">
                                    <Link href={href} className="block rounded-lg px-2 py-1.5 text-sm">
                                        Open {item.name}
                                    </Link>
                                    {item.content.length > 0 && (
                                        <SidebarNav items={item.content} parent={segments} />
                                    )}
                                </div>
                            </details>
                        </li>
                    );
                })}
            </ul>
        );
    }
}
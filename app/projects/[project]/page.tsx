import {Suspense} from "react";
import Link from "next/link";
import {EditorToolbox, Loading} from "@/app/util/components";
import {languageText} from "@/app/util/i18n";
import {Metadata} from "next";
import {fromUser, projectMetadata} from "@/app/util/server";
import {notFound} from "next/navigation";

type ProjectSlug = {project: string};
export type SearchParams<T = Record<string, never>> = {
    params: Promise<T & ProjectSlug>
}

export async function generateMetadata(slug: SearchParams): Promise<Metadata> {
    return projectMetadata(slug)
}

export default function ProjectPage(slug: SearchParams) {
    return (
        <Suspense fallback={<Loading width={500} height={500} />}>
            <Content />
        </Suspense>
    );

    async function Content() {
        const { project: strId } = await slug.params;
        const id = Number(strId);

        if(!Number.isSafeInteger(id) || id < 1) notFound();

        const req = await fromUser(id);
        if("error" in req) {
            if (req.error === "Project not found") notFound();
            return <div role="alert" className="rounded-2xl border border-red-600/30 bg-red-600/10 p-6 text-sm font-medium text-red-700 dark:text-red-300">{req.error}</div>;
        }

        const project = req;
        const locales = [project.defaultLanguage, ...project.locales.filter(locale => locale !== project.defaultLanguage)];

        return (
            <div>
                <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <p className="mb-1 text-sm font-medium uppercase tracking-[0.16em] text-primary/70">Translation project</p>
                        <h1 className="mb-2">{project.name}</h1>
                        {project.description && <p className="mb-0 max-w-2xl text-sm opacity-70">{project.description}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/projects/${project.id}/members`} className="button-weak">Members</Link>
                        <EditorToolbox project={project} />
                    </div>
                </header>

                <section>
                    <div className="mb-4 flex items-end justify-between gap-3">
                        <div>
                            <p className="mb-1 text-sm opacity-60">Choose a locale</p>
                            <h2 className="mb-0 text-xl">Languages</h2>
                        </div>
                        <span className="rounded-full border border-primary/20 bg-emph-bg/50 px-3 py-1 text-xs font-semibold">{locales.length} languages</span>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {locales.map(locale => {
                            const isSource = locale === project.defaultLanguage;
                            return (
                                <Link
                                    key={locale}
                                    href={`/projects/${project.id}/${locale}`}
                                    className="group rounded-xl border border-primary/15 bg-emph-bg/35 p-5 text-foreground transition duration-200 hover:border-primary/35 hover:bg-emph-bg/50"
                                >
                                    <div className="mb-4 flex items-start justify-between gap-3">
                                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-sm font-bold uppercase text-background">{locale.slice(0, 2)}</span>
                                        {isSource && <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary">Source</span>}
                                    </div>
                                    <p className="mb-1 text-base font-semibold">{languageText(locale)}</p>
                                    <p className="mb-0 text-xs uppercase tracking-wider opacity-55">{locale}</p>
                                    <span className="mt-4 block text-sm font-semibold text-primary opacity-0 transition group-hover:opacity-100">Open editor →</span>
                                </Link>
                            );
                        })}
                    </div>

                </section>
            </div>
        );
    }
}
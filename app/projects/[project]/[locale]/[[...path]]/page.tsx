import {SearchParams} from "@/app/projects/[project]/page";
import {Suspense} from "react";
import {Loading} from "@/app/util/components";
import {Metadata} from "next";
import {projectMetadata} from "@/app/util/server";
import {EditorCapsule} from "@/app/util/client";
import {getGitHubContent, getProjectForRead} from "@/app/util/server";

type PathAndLocaleSlug = {locale: string, path?: string[]};

export async function generateMetadata(slug: SearchParams): Promise<Metadata> {
    return projectMetadata(slug)
}

export default function EditorPage(slug: SearchParams<PathAndLocaleSlug>) {
    return (
        <main>
            <Suspense fallback={<Loading width={500} height={500} />}>
                <Content/>
            </Suspense>
        </main>
    );

    async function Content() {
        const { project: id, locale, path } = await slug.params;

        const projectResult = await getProjectForRead(Number(id));
        if ("error" in projectResult) return <p role="alert" className="rounded-xl border border-red-600/30 bg-red-600/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300">{projectResult.error}</p>;

        const contentResult = path
            ? await getGitHubContent({project: Number(id), path: path[0], subpath: path.slice(1).join("/"), locale})
            : undefined;
        if (contentResult && "error" in contentResult) return <p role="alert" className="rounded-xl border border-red-600/30 bg-red-600/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300">{contentResult.error}</p>;

        return (
            <EditorCapsule
                path={path}
                project={projectResult}
                id={id}
                locale={locale}
                source={contentResult?.source}
                target={contentResult?.target}
                readonly={contentResult?.readonly ?? false}
            />
        );
    }
}
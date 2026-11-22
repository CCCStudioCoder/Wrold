import {Suspense} from "react";
import {EditorToolbox, Loading} from "@/app/util/components";
import {languageText} from "@/app/util/i18n";
import {Metadata} from "next";
import {fromUser, projectMetadata} from "@/app/util/server";
import NotFound from "@/app/not-found";

type ProjectSlug = {project: string};
export type SearchParams<T = {}> = {
    params: Promise<T & ProjectSlug>
}

export async function generateMetadata(slug: SearchParams): Promise<Metadata> {
    return projectMetadata(slug)
}

export default function ProjectPage(slug: SearchParams) {
    return (
        <div>
            <Suspense fallback={<Loading width={500} height={500} />}>
                <Content />
            </Suspense>
        </div>
    );

    async function Content() {
        const { project: strId } = await slug.params;
        const id = Number(strId);

        if(Number.isNaN(id)) return <NotFound />;

        const req = await fromUser(Number(id));
        if("error" in req) return <div>Error</div>;

        const project = req;

        return (
            <div>
                <div>
                    <p>{project.name}</p>
                    <EditorToolbox project={project} />
                </div>
                <ul>
                    {project.locale.map((loc, i) => (
                        <li key={i + 1}>{languageText(loc)}</li>
                    ))}
                    <li key={0}>{languageText(project.defaultLanguage)} (source)</li>
                </ul>
            </div>
        );
    }
}
import {Metadata} from "next";
import Link from "next/link";
import {Suspense} from "react";
import {SearchParams} from "@/app/projects/[project]/page";
import {getProjectMembers, projectMetadata} from "@/app/util/server";
import {Loading} from "@/app/util/components";
import MemberList from "./member-list";

export async function generateMetadata(slug: SearchParams): Promise<Metadata> {
    const metadata = await projectMetadata(slug);
    return {...metadata, title: metadata.title ? `${metadata.title} · Members` : "Project members"};
}

export default function ProjectMembersPage(slug: SearchParams) {
    return (
        <main>
            <Suspense fallback={<Loading width={500} height={300} />}>
                <Content />
            </Suspense>
        </main>
    );

    async function Content() {
        const {params} = slug;
    const {project: projectId} = await params;
    const id = Number(projectId);
    if (!Number.isSafeInteger(id) || id < 1) return <div role="alert" className="rounded-2xl border border-red-600/30 bg-red-600/10 p-6 text-sm font-medium text-red-700 dark:text-red-300">Project not found.</div>;

    const result = await getProjectMembers(id);
    if ("error" in result) return <div role="alert" className="rounded-2xl border border-red-600/30 bg-red-600/10 p-6 text-sm font-medium text-red-700 dark:text-red-300">{result.error}</div>;

    return (
        <>
            <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
                <div>
                    <p className="mb-1 text-sm opacity-65">Project directory</p>
                    <h1 className="mb-0">Members</h1>
                </div>
                <Link href={`/projects/${id}`} className="button-weak">Back to project</Link>
            </header>
            <MemberList members={result.members} canManage={result.canManage} projectId={id} />
        </>
    );
    }
}

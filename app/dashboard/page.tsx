'use client'

import {useAPI} from "@/app/util/client";
import {Suspense, useEffect, useRef, useState} from "react";
import {Loading} from "@/app/util/components";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {getCurrentUser, getProjectForRead, joinInviteToken} from "@/app/util/server";
import {roleIn, targetURL} from "@/app/util/shared";

export default function Dashboard() {
    const [UserProvider, user, refreshUserData] = useAPI("/", getCurrentUser);

    const [joinPopup, setJoinPopup] = useState(false);

    useEffect(() => {
        if(user) document.title = user.pseudo + "'s dashboard";
    }, [user]);

    return (
        <div>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <h1 className="mb-0">My projects</h1>
                <button
                    type="button"
                    className="button-weak transition-all duration-150 ease-out hover:-translate-y-0.5 active:translate-y-0"
                    onClick={refreshUserData}
                >Refresh</button>
            </div>

            <UserProvider width={500} height={500}>
                {user =>
                    <>
                        {user!.projects && user!.projects.length > 0 ? (
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {user!.projects.map((project, index) => (
                                    <Suspense key={index} fallback={<Loading height={200} width={1000}/>}>
                                        <ProjectDiv id={project} user={user.id} />
                                    </Suspense>
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-2xl border border-primary/20 bg-emph-bg/40 p-8 text-center">
                                <p className="mb-1 font-semibold">No projects yet</p>
                                <p className="text-sm opacity-70">Create a project or join one with an invite token.</p>
                            </div>
                        )}
                    </>
                }
            </UserProvider>

            <div className="mt-6 flex flex-wrap gap-2">
                <Link href="/projects/new" className="button-strong transition-all duration-150 ease-out hover:-translate-y-0.5 active:translate-y-0">Create a project</Link>
                <button type="button" className="button-weak transition-all duration-150 ease-out hover:-translate-y-0.5 active:translate-y-0" onClick={() => setJoinPopup(true)}>Join a project</button>
            </div>
            {joinPopup && <JoinPopup />}
        </div>
    );

    function ProjectDiv({ id, user }: {id: number, user: number}) {
        const [ProjectProvider] = useAPI("/dashboard", getProjectForRead, id);
        const router = useRouter();

        return (
                <ProjectProvider width={500} height={100}>
                    {project => (
                        <div onClick={() => router.replace("/projects/" + project.id)}
                             className="rounded-2xl border cursor-pointer border-primary/20 bg-emph-bg/40 p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/50">
                            <div className="mb-3 flex items-start justify-between gap-3">
                                <span className="text-lg font-semibold">{project.name}</span>
                                <span className="rounded-full bg-primary-soft px-2 py-1 text-xs opacity-80">#{project.id}</span>
                            </div>
                            <p className="mb-2 truncate text-sm opacity-75">{targetURL(project)}</p>
                            <p className="mb-0 text-sm font-medium text-primary">{roleIn(user, project)}</p>
                        </div>
                    )}
                </ProjectProvider>
        );
    }

    function JoinPopup()  {
        const tokenRef = useRef<HTMLInputElement>(null);
        const [error, setError] = useState("");
        const router = useRouter();

        return (
            <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
                <div className="w-full max-w-md rounded-2xl border border-primary/20 bg-background p-6 shadow-xl">
                <h2 className="mb-4 text-xl font-semibold">Join a project</h2>
                <label className="mb-2 block text-sm font-medium" htmlFor="invite-token">Invite token</label>
                <input id="invite-token" type="text" ref={tokenRef} />
                {error && <p role="alert" className="mt-3 rounded-lg border border-red-600/30 bg-red-600/10 px-3 py-2 text-sm font-medium text-red-700 dark:text-red-300">{error}</p>}
                <div className="mt-5 flex justify-end gap-2">
                <button type="button" className="button-weak transition-all duration-150 ease-out hover:-translate-y-0.5 active:translate-y-0" onClick={() => setJoinPopup(false)}>Cancel</button>
                <button type="button" className="button-strong transition-all duration-150 ease-out hover:-translate-y-0.5 active:translate-y-0" onClick={async () => {
                    const result = await joinInviteToken(tokenRef.current!.value);

                    if("error" in result) setError(result.error);
                    else {
                        router.replace("/projects/" + result.project);
                        router.refresh();
                    }
                }}>Join</button>
                </div>
                </div>
            </div>
        );
    }
}
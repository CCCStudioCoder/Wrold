'use client'

import {Suspense, useEffect, useRef, useState} from "react";
import {Loading} from "@/app/util/components";
import {useRouter} from "next/navigation";
import {GITHUB_APP_REDIRECT} from "@/app/util/shared";
import {AppRouterInstance} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {createProject, getGitHubRepos} from "@/app/util/server";

export default function NewProject() {
    const nameRef = useRef<HTMLInputElement>(null);
    const languageRef = useRef<HTMLInputElement>(null);
    const privateRef = useRef<HTMLInputElement>(null);

    const [selectedRepo, setSelectedRepo] = useState("");
    const [statusInfo, setStatusInfo] = useState("");

    const router = useRouter();

    useEffect(() => {
        document.title = "Wrold project creation";
    }, []);

    return (
        <div>
            <h1>New Project</h1>
            <label htmlFor="name">Project name (by default the name of the selected repository)</label>
            <input id="name" name="name" type="text" ref={nameRef} />
            <p>Select repository</p>
            <Suspense fallback={<Loading height={500} width={500} />}>
                <RepositoryDropdown selectedRepo={selectedRepo} setSelectedRepo={setSelectedRepo} setStatusInfo={setStatusInfo} router={router} />
            </Suspense>
            <label htmlFor="language">Project&apos;s default language (code)</label>
            <input id="language" name="language" type="text" defaultValue="en" ref={languageRef} />
            <label htmlFor="isPrivate">Make project private</label>
            <input id="isPrivate" name="isPrivate" type="checkbox" ref={privateRef} />
            {statusInfo && <p role="alert" className="my-3 rounded-xl border border-red-600/30 bg-red-600/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300">{statusInfo}</p>}
            <button type="button" onClick={submit}>Create project</button>
        </div>
    );

    async function submit() {
        const parts = selectedRepo.split("/");
        if (parts.length !== 2 || parts.some(part => !part)) {
            setStatusInfo("Select a repository before creating a project.");
            return;
        }
        const name = nameRef.current!.value.trim() || parts[1];
        const defaultLanguage = languageRef.current!.value;
        const isPrivate = privateRef.current!.checked;

        const result = await createProject({
            name,
            targetOwner: parts[0],
            targetRepo: parts[1],
            isPublic: !isPrivate,
            defaultLanguage,
        });

        if(typeof result !== "number") {
            setStatusInfo(result.error);
        } else {
            router.replace("/projects/" + result);
            router.refresh();
        }
    }
}

function RepositoryDropdown({selectedRepo, setSelectedRepo, setStatusInfo, router}: {
    selectedRepo: string;
    setSelectedRepo: (repo: string) => void;
    setStatusInfo: (status: string) => void;
    router: AppRouterInstance;
}) {
    const [repos, setRepos] = useState<string[]>([]);

    useEffect(() => {
        getGitHubRepos().then(data => {
                if("error" in data) {
                    if ("redirect" in data && data.redirect) {
                        router.replace(GITHUB_APP_REDIRECT);
                        router.refresh();
                    } else {
                        setStatusInfo(data.error);
                    }
                } else setRepos(data.repos);
            });
    }, [router, setStatusInfo]);

    return (
        <div role="group" aria-label="Available repositories">
            {repos.map(repo => (
                <button key={repo} type="button" aria-pressed={repo === selectedRepo} className={repo === selectedRepo ? "selected" : ""} onClick={() => setSelectedRepo(repo)}>
                    {repo.split("/")[1]}
                </button>
            ))}
        </div>
    );
}
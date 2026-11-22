'use client'

import {Suspense, useEffect, useRef, useState} from "react";
import {Loading} from "@/app/util/components";
import {useRouter} from "next/navigation";
import {GITHUB_APP_REDIRECT} from "@/app/util/misc";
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
        document.title = "Wrold project creation"
    }, []);

    return (
        <div>
            <h1>New Project</h1>
            <label htmlFor="name">Project name (by default the name of the selected repository</label>
            <input name="name" type="text" ref={nameRef} />
            <p>Select repository</p>
            <Suspense fallback={<Loading height={500} width={500} />}>
                <RepositoryDropdown selectedRepo={selectedRepo} setSelectedRepo={setSelectedRepo} router={router} />
            </Suspense>
            <label htmlFor="language">Project's default language (code)</label>
            <input name="language" type="text" defaultValue="en" ref={languageRef} />
            <label htmlFor="isPrivate">Make project private</label>
            <input name="isPrivate" type="checkbox" ref={privateRef} />
            <p>{statusInfo}</p>
            <button onClick={submit}>Create project</button>
        </div>
    );

    async function submit() {
        const parts = selectedRepo.split("/")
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
            router.replace("/projects/" + name);
            router.refresh();
        }
    }
}

function RepositoryDropdown({selectedRepo, setSelectedRepo, router}: {
    selectedRepo: string;
    setSelectedRepo: (repo: string) => void;
    router: AppRouterInstance;
}) {
    const [repos, setRepos] = useState<string[]>([]);

    useEffect(() => {
        getGitHubRepos().then(data => {
                if("error" in data) {
                    router.replace(GITHUB_APP_REDIRECT);
                    router.refresh();
                } else setRepos(data.repos);
            });
    }, []);

    return (
        <div>
            {repos.map((repo, i) => (
                <div key={i} className={`${repo == selectedRepo ? "selected" : ""}`} onClick={() => setSelectedRepo(repo)}>
                    {repo.split("/")[1]}
                </div>
            ))}
        </div>
    );
}
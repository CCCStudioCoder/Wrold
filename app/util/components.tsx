'use client'

import Link from "next/link";
import {Project} from "@/app/util/db";
import {hasPermissions} from "@/app/util/shared";
import {createContext, Fragment, ReactNode, useContext, useEffect, useState} from "react";
import {
    acceptDraftTranslations,
    createTranslationPullRequest,
    CurrentUser,
    getCurrentUser
} from "@/app/util/server";

export type DimensionProps = {width: number, height: number};

export function Loading({width, height}: DimensionProps) {
    return (
        <div style={{width, height, display: "flex", justifyContent: "center", alignItems: "center"}}></div>
    );
}

export function ErrorNotice({message, className = ""}: {message: string; className?: string}) {
    if(!message) return null;

    return (
        <p role="alert" className={`rounded-xl border border-red-600/30 bg-red-600/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300 ${className}`}>
            {message}
        </p>
    );
}

type ToolboxProps = { project: Project, path?: string[] };
type ToolProps = ToolboxProps & { perms: boolean; }

export const DEFAULT_TOOLBOX =
    (buttons: ((props: ToolProps) => ReactNode[]) = () => []) =>
    (props: ToolProps) => [
        ...buttons(props),
        <Link key="manage" href={props.perms ? `/projects/${props.project.id}/settings` : "#"} className="rounded-lg px-3 py-2 text-xs font-semibold opacity-80 transition hover:bg-primary-soft hover:opacity-100">Manage project</Link>,
        props.path && <Link key="back" href={`/projects/${props.project.id}`} className="rounded-lg px-3 py-2 text-xs font-semibold opacity-80 transition hover:bg-primary-soft hover:opacity-100">Go back</Link>,
        <Link key="projects" href="/dashboard" className="rounded-lg px-3 py-2 text-xs font-semibold opacity-80 transition hover:bg-primary-soft hover:opacity-100">My projects</Link>
    ];

export type ToolBoxConstructor = ReturnType<typeof DEFAULT_TOOLBOX>;

export const ToolboxProvider = createContext(DEFAULT_TOOLBOX());
export const ToolboxModifier = createContext<
    (buttons: (props: ToolProps) => ReactNode[]) => void
>(() => {});

export function EditorToolbox({ project, path }: ToolboxProps) {
    const [user, setUser] = useState<CurrentUser | null>(null);
    const [workflowStatus, setWorkflowStatus] = useState("");
    const [workflowUrl, setWorkflowUrl] = useState("");
    const [working, setWorking] = useState(false);
    const perms = user !== null && hasPermissions(user.id, project);

    const buttons = useContext(ToolboxProvider);

    useEffect(() => {
        getCurrentUser().then(data => {
            if (!("error" in data)) setUser(data);
        });
    }, []);

    const items = buttons({ project, path, perms });
    return (
        <div className="flex flex-wrap items-center justify-end gap-2">
            {perms && project.draftBranch && <button
                type="button"
                className="rounded-lg px-3 py-2 text-xs font-semibold opacity-80 transition hover:bg-primary-soft hover:opacity-100"
                disabled={working}
                onClick={() => runWorkflow(acceptDraftTranslations, "Draft translations accepted.")}
            >
                Accept draft translations
            </button>}
            {perms && project.translationBranch && <button
                type="button"
                className="rounded-lg px-3 py-2 text-xs font-semibold opacity-80 transition hover:bg-primary-soft hover:opacity-100"
                disabled={working}
                onClick={() => runWorkflow(createTranslationPullRequest, "Pull request ready.")}
            >
                Create pull request
            </button>}
            {items.map((element, i) => <Fragment key={i}>{element}</Fragment>)}
            {workflowStatus && <span role="status" className="w-full text-right text-xs">
                {workflowStatus} {workflowUrl && <a className="underline" href={workflowUrl} target="_blank" rel="noreferrer">View pull request</a>}
            </span>}
        </div>
    );

    async function runWorkflow(
        action: typeof acceptDraftTranslations | typeof createTranslationPullRequest,
        successMessage: string
    ) {
        setWorking(true);
        setWorkflowStatus("");
        setWorkflowUrl("");
        try {
            const result = await action(project.id);
            if ("error" in result) {
                setWorkflowStatus(result.error);
            } else if ("url" in result) {
                setWorkflowStatus(successMessage);
                setWorkflowUrl(result.url);
            } else {
                setWorkflowStatus(result.message || successMessage);
            }
        } catch (error) {
            setWorkflowStatus(error instanceof Error ? error.message : "The action failed.");
        } finally {
            setWorking(false);
        }
    }
}
'use client'

import {ReactNode, useEffect, useReducer, useState} from "react";
import {
    DEFAULT_TOOLBOX,
    DimensionProps,
    EditorToolbox,
    Loading,
    ToolboxModifier,
    ToolboxProvider
} from "@/app/util/components";
import {useRouter} from "next/navigation";
import {Project} from "@/app/util/db";
import Link from "next/link";
import {Editor} from "@/app/util/editor";
import {ApiResponse} from "@/app/util/server";

type Props<T> = {children: (value: T) => ReactNode};
export type APIProvider<T> = (params: Props<T> & DimensionProps) => ReactNode;

type Awaitable<T> = T | Promise<T>;
type AwaitableArgs<Args extends unknown[]> = {
    [K in keyof Args]: Awaitable<Args[K]>
};

function unwrap<T>(content: Awaitable<T>, then: (content: T) => void) {
    if(content instanceof Promise) {
        content.then(then);
    } else then(content as T);
}

/**
 * WARNING <br/>
 * There are two ways `result` can be null:
 * - The request is not done yet. Avoid using it in `useMemo` or `useEffect` without checking nullity.
 * - The request came to an error. <br/>
 * For both reasons checks are already done in `APIProvider`
 */
export function useAPI<Return extends object, Args extends unknown[]>(
    redirect: Awaitable<string> = "/",
    api: (...args: Args) => Promise<ApiResponse<Return>>,
    ...args: AwaitableArgs<Args>
): [APIProvider<Return>, Return|null, () => void] {
    const [event, refresh] = useReducer(x => x+1, 0);
    const [content, setContent] = useState<ApiResponse<Return>|null>(null);
    const router = useRouter();

    useEffect(() => {
        unwrap(Promise.all(args), res => api(...res).then(res => setContent(res)));
    }, [event]);

    const Error = () => {
        useEffect(() => {
            if(content && "error" in content) {
                console.error(content.error);
                unwrap(redirect, res => router.replace("/auth/login?url=" + res));
            }
        }, []);
        return <p role="alert" className="rounded-xl border border-red-600/30 bg-red-600/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300">{content && "error" in content ? content.error : ""}</p>
    };

    function Provider({ children, width, height }: Props<Return> & DimensionProps): ReactNode {
        return content
            ? ( "error" in content
                ? <Error />
                : children(content))
            : <Loading width={width} height={height} />;
    }

    const result: Return|null = content && "error" in content ? null : content;

    return [Provider, result, refresh];
}

type EditorCapsuleProps = {
    path?: string[];
    project: Project;
    id: string;
    locale: string;
    source?: string[] | string;
    target?: string[] | string;
    readonly: boolean;
};

export function EditorCapsule(
    { path, project, id, locale, target, source, readonly }: EditorCapsuleProps
) {
    const [toolbox, setToolbox] = useState(() => DEFAULT_TOOLBOX());


    const renderContentList = () => {
        if(!path) {
            const isSrc = project.defaultLanguage === locale;
            return (
                <div>
                    <div className="mb-4"><p className="mb-1 text-sm opacity-60">Available groups</p><h2 className="mb-0 text-xl">Choose a translation</h2></div>
                    {project.translationNames.length ? (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {project.translationNames.map((tr, i) => (
                                <Link key={tr} href={`/projects/${id}/${locale}/${tr}`} className="group rounded-2xl border border-primary/20 bg-emph-bg/35 p-5 text-foreground shadow-sm transition hover:-translate-y-0.5 hover:border-primary/50">
                                    <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-sm font-bold text-primary">{String(i + 1).padStart(2, "0")}</span>
                                    <p className="mb-1 font-semibold">{tr}</p><p className="mb-0 text-xs opacity-55">{isSrc ? project.translationSources[i] : project.translationTargets[i]}</p>
                                    <span className="mt-4 block text-sm font-semibold text-primary opacity-0 transition group-hover:opacity-100">Browse →</span>
                                </Link>
                            ))}
                        </div>
                    ) : <p className="rounded-2xl border border-dashed border-primary/30 p-6 opacity-70">No translation groups are configured.</p>}
                </div>
            );
        }
        if(Array.isArray(source)) {
            return (
                <div>
                    <div className="mb-4"><p className="mb-1 text-sm opacity-60">Repository files</p><h2 className="mb-0 text-xl">Choose a file</h2></div>
                    <div className="grid gap-2 sm:grid-cols-2">
                        {source.map((item, i) => (
                            <Link key={`${item}-${i}`} href={`/projects/${id}/${locale}/${(path ?? []).join("/")}/${item}`} className="flex items-center gap-3 rounded-xl border border-primary/15 bg-emph-bg/25 px-4 py-3 font-medium text-foreground transition hover:border-primary/40 hover:bg-emph-bg/50">
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-xs font-bold text-primary">{item.includes(".") ? item.split(".").pop()?.slice(0, 3).toUpperCase() : "DIR"}</span>
                                <span className="min-w-0 truncate">{item}</span>
                            </Link>
                        ))}
                    </div>
                </div>
            );
        }

        if (typeof source !== "string" || (target !== undefined && typeof target !== "string")) {
            return <p className="rounded-2xl border border-primary/20 bg-emph-bg/40 p-6">Translation content is unavailable.</p>;
        }
        if(readonly) return <p className="rounded-2xl border border-primary/20 bg-emph-bg/40 p-6">You are not allowed to edit this project.</p>;

        return (
            <ToolboxModifier value={buttons => setToolbox(() => DEFAULT_TOOLBOX(buttons))}>
                <Editor content={target || source} src={source} project={project} path={[locale, ...path]} />
            </ToolboxModifier>
        );
    }

    const breadcrumb = (path ?? []).filter(Boolean);

    return (
        <main>
            <header className="mb-5 rounded-2xl border border-primary/15 bg-emph-bg/30 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <nav className="flex min-w-0 flex-wrap items-center gap-1 text-sm" aria-label="Breadcrumb">
                        <Link href={`/projects/${id}/`} className="rounded-md px-2 py-1 hover:bg-primary-soft">{project.name}</Link>
                        <span className="opacity-35">/</span><Link href={`/projects/${id}/${locale}/`} className="rounded-md px-2 py-1 hover:bg-primary-soft">{locale}</Link>
                        {breadcrumb.map((item, i) => <span key={`${item}-${i}`} className="flex items-center gap-1"><span className="opacity-35">/</span><Link href={`/projects/${id}/${locale}/${breadcrumb.slice(0, i + 1).join("/")}`} className="max-w-40 truncate rounded-md px-2 py-1 hover:bg-primary-soft">{item}</Link></span>)}
                    </nav>
                    <ToolboxProvider value={toolbox}><EditorToolbox project={project} path={path} /></ToolboxProvider>
                </div>
            </header>
            {renderContentList()}
        </main>
    );
}
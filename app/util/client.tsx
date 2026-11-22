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
        unwrap(args as Args, res => api(...res).then(res => setContent(res)));
    }, [event]);

    const Error = () => {
        useEffect(() => {
            if(content && "error" in content) {
                router.replace("/auth/login?url=" + redirect);
            }
        }, []);
        return <p className="text-red-600">{content && "error" in content ? content.error : ""}</p>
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


    const ContentList = () => {
        if(!path) {
            const isSrc = project.defaultLanguage === locale;
            return project.translationNames.map((tr, i) => (
                <Link href={`/projects/${id}/${locale}/${
                    isSrc ? project.translationSources[i] : project.translationTargets[i]
                }`}>{tr}</Link>
            ));
        }
        if(Array.isArray(source)) {
            return (<ul>{source.map((item, i) => (
                <Link key={i} href={`/projects/${id}/${locale}/${(path ?? []).join("/")}/${item}`}>{item}</Link>
            ))}</ul>);
        }

        if (typeof source !== "string" || (target !== undefined && typeof target !== "string")) {
            return <p>Translation content is unavailable.</p>;
        }

        return readonly
            ? <p>Your are not allowed to view and edit this project.</p>
            : (
                <ToolboxModifier value={buttons => setToolbox(DEFAULT_TOOLBOX(buttons))}>
                    <Editor content={target || source} src={source} project={project} path={[locale, ...path!]} />
                </ToolboxModifier>
            );
    }

    return (
        <main>
            <div>
                <Link href={`/projects/${id}/`}>${id}</Link>
                /
                <Link href={`/projects/${id}/${locale}/`}>${locale}</Link>
                /
                {(path ?? []).map((item, i, array) => (
                    <Link href={`/projects/${id}/${locale}/${array.slice(0, i).join("/")}`}>${item}</Link>
                )).join("/")}
                <ToolboxProvider value={toolbox}>
                    <EditorToolbox project={project} path={path} />
                </ToolboxProvider>
            </div>

            <ContentList />
        </main>
    );
}
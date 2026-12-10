'use client'

import {useContext, useEffect, useMemo, useRef, useState} from "react";
import {Project} from "@/app/util/db";
import {ToolboxModifier} from "@/app/util/components";
import {getTranslationFileHistory, revokeTranslationModification, saveTranslation, FileModification} from "@/app/util/server";

type Entry = [string, string];

export function Editor({content, src, project, path, readonly = false}: {content: string; src: string; project: Project; path: string[]; readonly?: boolean}) {
    const isSrc = project.defaultLanguage === path[0];
    const parsed = useMemo(() => {
        try {
            const value = JSON.parse(content);
            if (value && typeof value === "object" && !Array.isArray(value)) {
                return {isMarkdown: false, entries: Object.entries(value).map(([key, item]) => [key, typeof item === "string" ? item : JSON.stringify(item)] as Entry)};
            }
        } catch {}
        return {isMarkdown: true, entries: [["", content] as Entry]};
    }, [content]);

    const [entries, setEntries] = useState<Entry[]>(parsed.entries);
    const [dirty, setDirty] = useState(false);
    const [savePopup, setSavePopup] = useState(false);
    const [history, setHistory] = useState<FileModification[]>([]);
    const [historyError, setHistoryError] = useState("");
    const [historyOpen, setHistoryOpen] = useState(false);
    const [revokeSha, setRevokeSha] = useState("");

    useEffect(() => setEntries(parsed.entries), [parsed.entries]);

    useEffect(() => {
        getTranslationFileHistory({id: project.id, locale: path[0], translation: path[1], path: path.slice(2).join("/")}).then(result => {
            if ("error" in result) setHistoryError(result.error);
            else setHistory(result.history);
        });
    }, [project.id, path.join("/")]);

    const addButtons = useContext(ToolboxModifier);
    useEffect(() => {
        addButtons(() => [
            <button key="history" type="button" className="button-weak" onClick={() => setHistoryOpen(true)}>Modification history</button>,
            !readonly && <button key="source" type="button" className="button-weak" onClick={() => fetchSource()}>Fetch source</button>,
            !readonly && <button key="save" type="button" className="button-strong" onClick={() => setSavePopup(true)}>Save changes</button>
        ]);
    }, [readonly, dirty]);

    return (
        <div className="grid min-h-124 gap-4 lg:grid-cols-[12rem_minmax(0,1fr)]">
            {savePopup && <SavePopup />}
            {historyOpen && <HistoryPopup />}
            {revokeSha && <RevokePopup sha={revokeSha} />}
            <aside className="rounded-2xl border border-primary/15 bg-emph-bg/30 p-3">
                <p className="mb-3 px-2 text-xs font-semibold uppercase tracking-[0.14em] opacity-55">
                    {parsed.isMarkdown ? (!isSrc ? "Source document" : "Document") : `${entries.length} strings`}
                </p>
                {parsed.isMarkdown
                    ? !isSrc && <pre className="max-h-[28rem] overflow-y-auto whitespace-pre-wrap break-words px-2 text-xs leading-5 opacity-70">{src}</pre>
                    : <div className="max-h-[28rem] space-y-1 overflow-y-auto">
                        {entries.map(([key], index) => <button key={`${key}-${index}`} type="button" onClick={() => document.getElementById(`string-${index}`)?.scrollIntoView({behavior: "smooth", block: "center"})} className="w-full truncate rounded-lg px-2 py-2 text-left text-xs opacity-70 hover:bg-primary-soft hover:opacity-100">{key || `String ${index + 1}`}</button>)}
                    </div>}
            </aside>

            <section className="min-w-0">
                <div className="mb-3 flex items-center justify-between gap-3">
                    <div><p className="mb-0 text-sm font-semibold">{parsed.isMarkdown ? "Document editor" : "Translation strings"}</p><p className="mb-0 mt-1 text-xs opacity-55">{dirty ? "Unsaved changes" : "All changes saved"}</p></div>
                    {dirty && <span className="h-2 w-2 rounded-full bg-primary shadow-[0_0_0_4px_var(--emphasis-soft)]" />}
                </div>
                <div className="space-y-3">
                    {entries.map(([key, value], index) => <article id={`string-${index}`} key={`${key}-${index}`} className="rounded-2xl border border-primary/15 bg-emph-bg/25 p-4 transition focus-within:border-primary/50 focus-within:bg-emph-bg/40">
                        {!isSrc && key && <div className="mb-3"><span className="rounded-md bg-primary-soft px-2 py-1 font-mono text-xs font-semibold text-primary">{key}</span></div>}
                        <textarea aria-label={key || "Document content"} value={value} disabled={readonly} onChange={({target}) => {setEntries(current => current.map((entry, i) => i === index ? [entry[0], target.value] : entry)); setDirty(true);}} className="min-h-28 w-full resize-y rounded-xl border border-primary/20 bg-background px-3.5 py-3 font-mono text-sm leading-6 text-foreground outline-none focus:border-primary disabled:cursor-not-allowed disabled:opacity-65" />
                        {!isSrc && !readonly && <button type="button" className="mt-3 text-xs font-semibold text-primary hover:opacity-70" onClick={() => fetchSource(index)}>Use source text</button>}
                    </article>)}
                </div>
            </section>
        </div>
    );

    function fetchSource(index?: number) {
        if (parsed.isMarkdown) {
            setEntries([["", src]]);
        } else {
            let sourceEntries: Entry[];
            try {
                const sourceValue = JSON.parse(src);
                sourceEntries = sourceValue && typeof sourceValue === "object" && !Array.isArray(sourceValue) ? Object.entries(sourceValue).map(([key, item]) => [key, typeof item === "string" ? item : JSON.stringify(item)] as Entry) : [["", src] as Entry];
            } catch { sourceEntries = [["", src] as Entry]; }

            if (typeof index === "number") {
                const key = entries[index]?.[0];
                const source = sourceEntries.find(([sourceKey]) => sourceKey === key)?.[1] ?? sourceEntries[index]?.[1] ?? "";
                setEntries(current => current.map((entry, i) => i === index ? [entry[0], source] : entry));
            } else {
                setEntries(current => current.map((entry, i) => [entry[0], sourceEntries.find(([key]) => key === entry[0])?.[1] ?? sourceEntries[i]?.[1] ?? ""]));
            }
        }
        setDirty(true);
    }

    function SavePopup() {
        const inputRef = useRef<HTMLInputElement>(null);
        const [processError, setError] = useState("");
        const [saving, setSaving] = useState(false);
        return <div className="fixed inset-0 z-[70] flex items-center justify-center bg-foreground/15 p-4 backdrop-blur-sm"><section className="w-full max-w-md rounded-2xl border border-primary/20 bg-background p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="save-title"><p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-primary">Commit translation</p><h2 id="save-title" className="mb-2 text-xl">Save changes</h2><p className="mb-4 text-sm opacity-65">Your translation will be committed to the project branch.</p><label className="mb-2 block text-sm font-medium" htmlFor="description">Change description <span className="opacity-50">(optional)</span></label><input type="text" ref={inputRef} id="description" placeholder="Improve navigation labels" />{processError && <p role="alert" className="mt-3 rounded-lg border border-red-600/30 bg-red-600/10 px-3 py-2 text-sm font-medium text-red-700 dark:text-red-300">{processError}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" className="button-weak" onClick={() => setSavePopup(false)}>Cancel</button><button type="button" className="button-strong" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save translation"}</button></div></section></div>;

        async function save() {
            setSaving(true); setError("");
            const output = parsed.isMarkdown ? entries[0]?.[1] ?? "" : JSON.stringify(Object.fromEntries(entries), null, 2);
            const result = await saveTranslation({id: project.id, locale: path[0], translation: path[1], path: path.slice(2).join("/"), message: inputRef.current?.value || "Update translation", content: output});
            setSaving(false);
            if ("error" in result) setError(result.error); else {setDirty(false); setSavePopup(false);}
        }
    }

    function HistoryPopup() {
        return (
            <div className="fixed inset-0 z-[70] flex items-center justify-center bg-foreground/15 p-4 backdrop-blur-sm">
                <section className="max-h-[80vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-primary/20 bg-background shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="history-title">
                    <header className="flex items-center justify-between border-b border-primary/15 px-5 py-4">
                        <div>
                            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-primary">Repository</p>
                            <h2 id="history-title" className="mb-0 text-xl">Modification history</h2>
                        </div>
                        <button type="button" className="button-weak" onClick={() => setHistoryOpen(false)}>Close</button>
                    </header>
                    <div className="max-h-[60vh] space-y-2 overflow-y-auto p-5">
                        {historyError && <p role="alert" className="rounded-lg border border-red-600/30 bg-red-600/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">{historyError}</p>}
                        {history.length === 0 && !historyError && <p className="text-sm opacity-60">No modifications found.</p>}
                        {history.map(item => (
                            <article key={item.sha} className="rounded-xl border border-primary/15 bg-emph-bg/25 p-4">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="mb-1 truncate font-semibold">{item.message}</p>
                                        <p className="mb-0 text-xs opacity-55">{item.author}{item.date ? ` · ${new Date(item.date).toLocaleString()}` : ""}</p>
                                    </div>
                                    <div className="flex shrink-0 gap-2">
                                        <a href={item.url} target="_blank" rel="noreferrer" className="button-weak">View</a>
                                        {!readonly &&
                                            <button type="button" className="button-weak" onClick={() => setRevokeSha(item.sha)}>Revoke from here</button>}
                                    </div>
                                </div>
                            </article>))}
                    </div>
                </section>
            </div>
        );
    }

    function RevokePopup({sha}: {sha: string}) {
        const [processError, setError] = useState("");
        const [revoking, setRevoking] = useState(false);
        return (
            <div className="fixed inset-0 z-[80] flex items-center justify-center bg-foreground/15 p-4 backdrop-blur-sm">
                <section className="w-full max-w-md rounded-2xl border border-primary/20 bg-background p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="revoke-title">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-primary">Revoke modification</p>
                    <h2 id="revoke-title" className="mb-2 text-xl">Revoke changes from this point?</h2>
                    <p className="mb-4 text-sm opacity-65">The file will be restored to its state immediately before this commit. This removes this commit and all later changes to this file, without affecting other files.</p>
                    {processError && <p role="alert" className="mt-3 rounded-lg border border-red-600/30 bg-red-600/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">{processError}</p>}
                    <div className="mt-5 flex justify-end gap-2">
                        <button type="button" className="button-weak" disabled={revoking}
                                onClick={() => setRevokeSha("")}>Cancel</button>
                        <button type="button" className="button-strong" disabled={revoking} onClick={revoke}>
                            {revoking ? "Revoking…" : "Revoke commit"}
                        </button>
                    </div>
                </section>
            </div>
        );

        async function revoke() {
            setRevoking(true); setError("");
            const result = await revokeTranslationModification({id: project.id, locale: path[0], translation: path[1], path: path.slice(2).join("/"), sha});
            setRevoking(false);
            if ("error" in result) setError(result.error);
            else window.location.reload();
        }
    }
}

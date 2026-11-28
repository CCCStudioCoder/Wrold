'use client'

import {useContext, useEffect, useMemo, useRef, useState} from "react";
import {Project} from "@/app/util/db";
import {ToolboxModifier} from "@/app/util/components";
import {saveTranslation} from "@/app/util/server";

type Entry = [string, string];

export function Editor({content, src, project, path}: {content: string; src: string; project: Project; path: string[]}) {
    const isSrc = content === src;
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

    useEffect(() => setEntries(parsed.entries), [parsed.entries]);

    const addButtons = useContext(ToolboxModifier);
    useEffect(() => {
        addButtons(() => [
            <button key="source" type="button" className="button-weak" onClick={() => fetchSource()}>Fetch source</button>,
            <button key="save" type="button" className="button-strong" onClick={() => setSavePopup(true)}>Save changes</button>
        ]);
    }, [ToolboxModifier]);

    return (
        <div className="grid min-h-124 gap-4 lg:grid-cols-[12rem_minmax(0,1fr)]">
            {savePopup && <SavePopup />}
            <aside className="rounded-2xl border border-primary/15 bg-emph-bg/30 p-3">
                <p className="mb-3 px-2 text-xs font-semibold uppercase tracking-[0.14em] opacity-55">
                    {parsed.isMarkdown ? "Document" : `${entries.length} strings`}
                </p>
                {!parsed.isMarkdown && <div className="max-h-[28rem] space-y-1 overflow-y-auto">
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
                        <textarea aria-label={key || "Document content"} value={value} onChange={({target}) => {setEntries(current => current.map((entry, i) => i === index ? [entry[0], target.value] : entry)); setDirty(true);}} className="min-h-28 w-full resize-y rounded-xl border border-primary/20 bg-background px-3.5 py-3 font-mono text-sm leading-6 text-foreground outline-none focus:border-primary" />
                        {!isSrc && <button type="button" className="mt-3 text-xs font-semibold text-primary hover:opacity-70" onClick={() => fetchSource(index)}>Use source text</button>}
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
        return <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"><section className="w-full max-w-md rounded-2xl border border-primary/20 bg-background p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="save-title"><p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-primary">Commit translation</p><h2 id="save-title" className="mb-2 text-xl">Save changes</h2><p className="mb-4 text-sm opacity-65">Your translation will be committed to the project branch.</p><label className="mb-2 block text-sm font-medium" htmlFor="description">Change description <span className="opacity-50">(optional)</span></label><input type="text" ref={inputRef} id="description" placeholder="Improve navigation labels" />{processError && <p role="alert" className="mt-3 rounded-lg border border-red-600/30 bg-red-600/10 px-3 py-2 text-sm font-medium text-red-700 dark:text-red-300">{processError}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" className="button-weak" onClick={() => setSavePopup(false)}>Cancel</button><button type="button" className="button-strong" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save translation"}</button></div></section></div>;

        async function save() {
            setSaving(true); setError("");
            const output = parsed.isMarkdown ? entries[0]?.[1] ?? "" : JSON.stringify(Object.fromEntries(entries), null, 2);
            const result = await saveTranslation({id: project.id, locale: path[0], translation: path[1], path: path.slice(2).join("/"), message: inputRef.current?.value || "Update translation", content: output});
            setSaving(false);
            if ("error" in result) setError(result.error); else {setDirty(false); setSavePopup(false);}
        }
    }
}

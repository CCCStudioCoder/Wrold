'use client'

import {useContext, useEffect, useMemo, useReducer, useRef, useState} from "react";
import {Project} from "@/app/util/db";
import {ToolboxModifier} from "@/app/util/components";
import {saveTranslation} from "@/app/util/server";

export function Editor(
    { content, src, project, path }:
    { content: string, src: string, project: Project, path: string[] }
) {
    const isSrc = content === src;
    const [isMd, setIsMd] = useState(false);

    const parts: [string, string][] = useMemo(() => {
        try {
            const json = JSON.parse(content);
            const entries: [string, string][] = [];
            for(const key of json) {
                entries.push([key, json[key]]);
            }
            return entries;
        } catch(e) {
            setIsMd(true);
            return [[isSrc ? "" : src, content]];
        }
    }, [content, src]);

    const [tempContent, updateContent] = useReducer(() => edited.current, parts);
    const edited = useRef(parts);
    const [savePopup, setSavePopup] = useState(false);

    const addButtons = useContext(ToolboxModifier);
    useEffect(() => {
        addButtons(() => [
            <button onClick={() => loadSource()}>Fetch source content</button>,
            <button onClick={() => setSavePopup(true)}>Save translations</button>
        ])
    });

    return (
        <div>
            {savePopup && <SavePopup />}
            <div>
                {tempContent.map(([key, value], index) => (
                    <div key={index}>
                        {!isSrc && <div>{key}</div> /*TODO add cursor for Markdown translation*/}
                        <textarea
                            onChange={({target}) => edited.current[index][1] = target.value}
                        >{value}</textarea>
                        <button onClick={() => loadSource(index)}>Fetch</button>
                    </div>
                ))}
            </div>
        </div>
    );

    function loadSource(index?: number) {
        if(isMd) {
            edited.current[0][1] = edited.current[0][1];
        } else {
            index
                ? edited.current[index][1] = src[index][1]
                : edited.current.map(([key, value], i) => [key, value || src[i][1]])
        }
        updateContent();
    }

    function SavePopup() {
        const inputRef = useRef<HTMLInputElement>(null);
        const [processError, setError] = useState("");
        return (
            <section>
                <label htmlFor="description">Enter changes description (optional)</label>
                <input type="text" ref={inputRef} name="description" />
                <p>{processError}</p>
                <button onClick={() => setSavePopup(false)}>Cancel</button>
                <button onClick={save}>Save</button>
            </section>
        );

        async function save() {
            const result = await saveTranslation({
                id: project.id,
                locale: path[0],
                translation: path[1],
                path: path.slice(2).join("/"),
                message: inputRef.current!.value,
                content: JSON.stringify(inputRef.current!.value),
            });

            if("error" in result) {
                setError(result.error);
            } else {
                setSavePopup(false);
            }
        }
    }
}
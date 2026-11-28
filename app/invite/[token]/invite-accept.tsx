'use client'

import {useState} from "react";
import {useRouter} from "next/navigation";
import {joinInviteToken} from "@/app/util/server";

export default function InviteAccept({token}: {token: string}) {
    const router = useRouter();
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    return (
        <>
            {error && <p role="alert" className="mb-4 rounded-xl border border-red-600/30 bg-red-600/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300">{error}</p>}
            <button type="button" className="button-strong" disabled={busy} onClick={accept}>
                {busy ? "Accepting…" : "Accept invitation"}
            </button>
        </>
    );

    async function accept() {
        setBusy(true);
        setError("");
        const result = await joinInviteToken(token);
        setBusy(false);
        if ("error" in result) {
            setError(result.error);
            return;
        }
        router.replace(`/projects/${result.project}`);
        router.refresh();
    }
}

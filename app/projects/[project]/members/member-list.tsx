'use client'

import {useState} from "react";
import {useRouter} from "next/navigation";
import {deleteProject} from "@/app/util/server";
import {ProjectMember} from "@/app/util/server";

export default function MemberList({members, canManage, projectId}: {
    members: ProjectMember[];
    canManage: boolean;
    projectId: number;
}) {
    const router = useRouter();
    const [deleteTarget, setDeleteTarget] = useState<ProjectMember | null>(null);
    const [warnTarget, setWarnTarget] = useState<ProjectMember | null>(null);
    const [status, setStatus] = useState("");
    const [busy, setBusy] = useState(false);

    return (
        <>
            <section className="overflow-hidden rounded-2xl border border-primary/20 bg-emph-bg/30">
                <div className="flex items-center justify-between border-b border-primary/15 px-5 py-4">
                    <div>
                        <h2 className="mb-1 text-lg">Project members</h2>
                        <p className="mb-0 text-sm opacity-65">{members.length} {members.length === 1 ? "member" : "members"}</p>
                    </div>
                </div>
                {members.length ? (
                    <ul className="divide-y divide-primary/10">
                        {members.map(member => (
                            <li key={member.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                                <div className="flex min-w-0 items-center gap-3">
                                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-soft font-semibold text-primary">
                                        {member.pseudo.slice(0, 1).toUpperCase()}
                                    </span>
                                    <div className="min-w-0">
                                        <p className="mb-1 truncate font-semibold">{member.pseudo}</p>
                                        <p className="mb-0 truncate text-sm opacity-60">
                                            {member.githubAccount ? `@${member.githubAccount}` : `User #${member.id}`}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">{member.role}</span>
                                    {canManage && member.role !== "Owner" && (
                                        <>
                                            <button type="button" className="button-weak" onClick={() => setWarnTarget(member)}>Warn</button>
                                            <button type="button" className="button-weak border-red-600 text-red-600" onClick={() => setDeleteTarget(member)}>Delete</button>
                                        </>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : <p className="px-5 py-6 text-sm opacity-65">No project members found.</p>}
            </section>

            {status && <p role="status" className="mt-4 rounded-xl border border-primary/20 bg-emph-bg/40 px-4 py-3 text-sm">{status}</p>}

            {deleteTarget && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-foreground/15 p-4 backdrop-blur-sm">
                    <section role="dialog" aria-modal="true" aria-labelledby="delete-member-title" className="w-full max-w-md rounded-2xl border border-primary/20 bg-background p-6 shadow-2xl">
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-red-600">Remove access</p>
                        <h2 id="delete-member-title" className="mb-2 text-xl">Delete {deleteTarget.pseudo}?</h2>
                        <p className="text-sm opacity-70">This will remove them from the project. This action cannot be undone.</p>
                        {status && <p role="alert" className="mt-3 rounded-lg border border-red-600/30 bg-red-600/10 px-3 py-2 text-sm font-medium text-red-700 dark:text-red-300">{status}</p>}
                        <div className="mt-5 flex justify-end gap-2">
                            <button type="button" className="button-weak" disabled={busy} onClick={() => {setDeleteTarget(null); setStatus("");}}>Cancel</button>
                            <button type="button" className="button-strong border-red-600 bg-red-600" disabled={busy} onClick={removeMember}>{busy ? "Removing…" : "Delete member"}</button>
                        </div>
                    </section>
                </div>
            )}

            {warnTarget && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-foreground/15 p-4 backdrop-blur-sm">
                    <section role="dialog" aria-modal="true" aria-labelledby="warn-member-title" className="w-full max-w-md rounded-2xl border border-primary/20 bg-background p-6 shadow-2xl">
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-primary">Member notice</p>
                        <h2 id="warn-member-title" className="mb-2 text-xl">Warn {warnTarget.pseudo}</h2>
                        <p className="mb-4 text-sm opacity-70">Write a message explaining the warning. Warning delivery is not available yet.</p>
                        <label className="mb-2 block text-sm font-medium" htmlFor="warning-message">Warning message</label>
                        <textarea id="warning-message" className="h-32 w-full resize-none rounded-xl border border-primary/25 bg-background px-3 py-2" placeholder="Enter a message for this member…" />
                        <div className="mt-5 flex justify-end gap-2">
                            <button type="button" className="button-weak" onClick={() => setWarnTarget(null)}>Cancel</button>
                            <button type="button" className="button-strong" disabled title="Warning delivery will be added later">Send warning</button>
                        </div>
                    </section>
                </div>
            )}
        </>
    );

    async function removeMember() {
        if (!deleteTarget) return;
        setBusy(true);
        setStatus("");
        const result = await deleteProject({id: projectId, user: deleteTarget.id});
        setBusy(false);
        if ("error" in result) {
            setStatus(result.error);
            return;
        }
        setDeleteTarget(null);
        setStatus(`${deleteTarget.pseudo} was removed from the project.`);
        router.refresh();
    }
}

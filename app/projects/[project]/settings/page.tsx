'use client'

import Link from "next/link";
import {ReactNode, useEffect, useRef, useState} from "react";
import {useRouter} from "next/navigation";
import {useAPI} from "@/app/util/client";
import {SearchParams} from "@/app/projects/[project]/page";
import {hasPermissions, roleIn} from "@/app/util/shared";
import {
    addTranslation,
    createInviteToken,
    deleteInviteToken,
    deleteProject,
    getCurrentUser,
    getProjectInviteTokens,
    getProjectForRead,
    removeTranslation,
    updateProject,
} from "@/app/util/server";
import {Project} from "@/app/util/db";

export default function ProjectSettings(slug: SearchParams) {
    const router = useRouter();
    const [status, setStatus] = useState("");
    const [deletePopup, setDeletePopup] = useState(false);
    const [ProjectProvider, project, refreshProject] = useAPI(
        slug.params.then(prm => `/projects/${prm.project}/settings`),
        getProjectForRead,
        slug.params.then(prm => Number(prm.project))
    );
    const [UserProvider] = useAPI("/auth/login", getCurrentUser);

    useEffect(() => {
        if(project) document.title = `${project.name} project settings`;
    }, [project]);

    return (
        <main>
            <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
                <div><p className="mb-1 text-sm opacity-70">Project management</p><h1 className="mb-0">Project settings</h1></div>
                {project && <Link href={`/projects/${project.id}`} className="button-weak">Back to project</Link>}
            </div>

            <ProjectProvider width={500} height={500}>
                {project => (
                    <UserProvider width={500} height={100}>
                        {user => {
                            const canManage = hasPermissions(user!.id, project);
                            const isOwner = roleIn(user!.id, project) === "Owner";
                            return (
                                <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
                                    <div className="space-y-5">
                                        {canManage ? <GeneralSettings key={`${project.id}:${project.locales.join(",")}`} project={project} setStatus={setStatus} refreshProject={refreshProject} /> : (
                                            <Card title="Read-only access"><p className="mb-0">You need Owner or Administrator permissions to change project settings.</p></Card>
                                        )}
                                        <TranslationsSettings project={project} canManage={canManage} setStatus={setStatus} refreshProject={refreshProject} />
                                    </div>
                                    <aside className="space-y-5">
                                        <ProjectDetails project={project} />
                                        {canManage && <InviteSettings projectId={project.id} setStatus={setStatus} />}
                                        {isOwner && <DeleteSettings projectId={project.id} deletePopup={deletePopup} setDeletePopup={setDeletePopup} setStatus={setStatus} router={router} />}
                                    </aside>
                                </div>
                            );
                        }}
                    </UserProvider>
                )}
            </ProjectProvider>
            {status && <p role={status.startsWith("Error:") ? "alert" : "status"} className={`mt-5 rounded-xl border px-4 py-3 text-sm font-medium ${status.startsWith("Error:") ? "border-red-600/30 bg-red-600/10 text-red-700 dark:text-red-300" : "border-primary/20 bg-emph-bg/40 text-primary"}`}>{status}</p>}
        </main>
    );
}

function Card({title, children}: {title: string; children: ReactNode}) {
    return <section className="rounded-2xl border border-primary/20 bg-emph-bg/40 p-5"><h2 className="mb-4 text-xl">{title}</h2>{children}</section>;
}

function Field({label, children}: {label: string; children: ReactNode}) {
    return <label className="block"><span className="mb-2 block text-sm font-medium">{label}</span>{children}</label>;
}

function GeneralSettings({project, setStatus, refreshProject}: {
    project: Project;
    setStatus: (status: string) => void;
    refreshProject: () => void;
}) {
    const nameRef = useRef<HTMLInputElement>(null);
    const descRef = useRef<HTMLTextAreaElement>(null);
    const repoRef = useRef<HTMLInputElement>(null);
    const publicRef = useRef<HTMLInputElement>(null);
    const languageRef = useRef<HTMLInputElement>(null);
    const branchRef = useRef<HTMLInputElement>(null);
    const draftBranchRef = useRef<HTMLInputElement>(null);
    const localeRef = useRef<HTMLInputElement>(null);
    const renameRef = useRef<HTMLInputElement>(null);
    const [locales, setLocales] = useState(project.locales);
    const [draftBranchEnabled, setDraftBranchEnabled] = useState(Boolean(project.draftBranch));

    return (
        <Card title="General">
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Project name"><input type="text" ref={nameRef} defaultValue={project.name} /></Field>
                <Field label="Default language code"><input type="text" ref={languageRef} defaultValue={project.defaultLanguage} /></Field>
                <Field label="Repository"><input type="text" ref={repoRef} defaultValue={project.targetRepo} /></Field>
                <Field label="Translation branch"><input type="text" ref={branchRef} defaultValue={project.translationBranch ?? ""} /></Field>
                <Field label="Draft branch">
                    <div className="flex gap-2">
                        <button
                            type="button"
                            aria-pressed={draftBranchEnabled}
                            className={draftBranchEnabled ? "button-strong shrink-0" : "button-weak shrink-0"}
                            onClick={() => setDraftBranchEnabled(enabled => !enabled)}
                        >
                            {draftBranchEnabled ? "Enabled" : "Enable"}
                        </button>
                        <input
                            type="text"
                            ref={draftBranchRef}
                            defaultValue={project.draftBranch ?? ""}
                            placeholder="translation-drafts"
                            disabled={!draftBranchEnabled}
                        />
                    </div>
                </Field>
                <div className="sm:col-span-2"><Field label="Description"><textarea ref={descRef} defaultValue={project.description ?? ""} className="h-24 min-h-0 w-full resize-none rounded-xl border border-primary/35 bg-background px-3 py-2" /></Field></div>
                <div className="sm:col-span-2">
                    <Field label="Locales">
                        <div className="rounded-xl border border-primary/20 bg-background p-3">
                            <div className="flex flex-wrap gap-2">
                                {locales.length ? locales.map(locale => (
                                    <span key={locale} className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-sm font-medium text-primary">
                                        {locale}
                                        <button type="button" aria-label={`Remove ${locale}`} className="font-bold opacity-60 hover:opacity-100" onClick={() => setLocales(current => current.filter(item => item !== locale))}>×</button>
                                    </span>
                                )) : <span className="text-sm opacity-60">No target locales configured.</span>}
                            </div>
                            <div className="mt-3 flex gap-2">
                                <input type="text" ref={localeRef} placeholder="fr-FR" aria-label="New locale code" />
                                <button type="button" className="button-weak shrink-0" onClick={addLocale}>Add locale</button>
                            </div>
                        </div>
                    </Field>
                </div>
            </div>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                <label className="flex items-center gap-2"><input ref={publicRef} type="checkbox" defaultChecked={project.isPublic} />Public project</label>
                <label className="flex items-center gap-2"><input ref={renameRef} type="checkbox" />Rename existing translation branch</label>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
                <button type="button" className="button-strong" onClick={save}>Save changes</button>
                <button type="button" className="button-weak" onClick={refreshProject}>Reset</button>
            </div>
        </Card>
    );

    async function save() {
        setStatus("");
        const name = nameRef.current!.value.trim();
        if(!name) { setStatus("Project name cannot be empty."); return; }
        const result = await updateProject({
            id: project.id,
            name,
            desc: descRef.current!.value,
            ghRepo: repoRef.current!.value.trim() || project.targetRepo,
            isPublic: publicRef.current!.checked,
            defaultLanguage: languageRef.current!.value.trim() || project.defaultLanguage,
            translationBranch: branchRef.current!.value.trim() || undefined,
            draftBranch: draftBranchEnabled ? draftBranchRef.current!.value.trim() || null : null,
            locales,
            renameBranch: renameRef.current!.checked,
        });
        if("error" in result) setStatus("Error: " + result.error);
        else { setStatus("Settings successfully updated."); refreshProject(); }
    }

    function addLocale() {
        const locale = localeRef.current?.value.trim();
        if(!locale) return;
        if(locale.toLowerCase() === project.defaultLanguage.toLowerCase()) {
            setStatus("The default language is the source locale and should not be added as a target locale.");
            return;
        }
        if(locales.some(existing => existing.toLowerCase() === locale.toLowerCase())) {
            setStatus(`Locale "${locale}" is already configured.`);
            return;
        }
        setLocales(current => [...current, locale]);
        if(localeRef.current) localeRef.current.value = "";
    }
}

function TranslationsSettings({project, canManage, setStatus, refreshProject}: {
    project: Project;
    canManage: boolean;
    setStatus: (status: string) => void;
    refreshProject: () => void;
}) {
    const nameRef = useRef<HTMLInputElement>(null);
    const sourceRef = useRef<HTMLInputElement>(null);
    const targetRef = useRef<HTMLInputElement>(null);

    return (
        <Card title="Translations">
            {project.translationNames.length === 0 ? <p className="opacity-70">No translation groups configured.</p> : (
                <div className="space-y-2">
                    {project.translationNames.map((name: string, index: number) => (
                        <div key={name} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/15 px-3 py-3">
                            <div><p className="mb-1 font-semibold">{name}</p><p className="mb-0 text-xs opacity-70">Source: {project.translationSources[index]} · Target: {project.translationTargets[index]}</p></div>
                            {canManage && <button type="button" className="button-weak" onClick={() => remove(name)}>Remove</button>}
                        </div>
                    ))}
                </div>
            )}
            {canManage && (
                <div className="mt-5 border-t border-primary/15 pt-5">
                    <h3 className="mb-3 font-semibold">Add translation group</h3>
                    <div className="grid gap-3 sm:grid-cols-3">
                        <Field label="Name"><input type="text" ref={nameRef} placeholder="UI" /></Field>
                        <Field label="Source path"><input type="text" ref={sourceRef} placeholder="content/source" /></Field>
                        <Field label="Target path"><input type="text" ref={targetRef} placeholder="content/locales" /></Field>
                    </div>
                    <button type="button" className="button-strong mt-4" onClick={add}>Add translation</button>
                </div>
            )}
        </Card>
    );

    async function add() {
        const name = nameRef.current!.value.trim();
        const source = sourceRef.current!.value.trim();
        const target = targetRef.current!.value.trim();
        if(!name || !source || !target) { setStatus("Name, source path, and target path are required."); return; }
        const result = await addTranslation({id: project.id, name, source, target});
        if("error" in result) setStatus("Error: " + result.error);
        else { nameRef.current!.value = ""; sourceRef.current!.value = ""; targetRef.current!.value = ""; setStatus("Translation group added."); refreshProject(); }
    }

    async function remove(name: string) {
        const result = await removeTranslation(project.id, name);
        if("error" in result) setStatus("Error: " + result.error);
        else { setStatus("Translation group removed."); refreshProject(); }
    }
}

function InviteSettings({projectId, setStatus}: {projectId: number; setStatus: (status: string) => void}) {
    const nameRef = useRef<HTMLInputElement>(null);
    const usesRef = useRef<HTMLInputElement>(null);
    const expiresRef = useRef<HTMLInputElement>(null);
    const adminRef = useRef<HTMLInputElement>(null);
    const [InvitesProvider, , refreshInvites] = useAPI(`/projects/${projectId}/settings`, getProjectInviteTokens, projectId);

    return (
        <>
            <Card title="Invite tokens">
                <InvitesProvider width={300} height={120}>
                    {invites => invites.length ? (
                        <div className="space-y-2">
                            {invites.map(invite => (
                                <div key={invite.id} className="rounded-xl border border-primary/15 p-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                                                            <p className="mb-1 truncate font-semibold">{invite.name}</p>
                                                                            <p className="mb-1 break-all font-mono text-xs opacity-70">{`/invite/${encodeURIComponent(invite.name)}`}</p>
                                            <p className="mb-0 text-xs opacity-60">{invite.admin ? "Administrator" : "Contributor"} · {invite.leftUses} uses left</p>
                                            <p className="mb-0 mt-1 text-xs opacity-60">Expires {new Date(invite.expireDate).toISOString()}</p>
                                        </div>
                                        <button type="button" className="button-weak shrink-0" onClick={() => remove(invite.id)}>Revoke</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : <p className="mb-0 text-sm opacity-65">No active invite tokens.</p>}
                </InvitesProvider>
            </Card>
            <Card title="Create invite">
                <div className="space-y-3">
                    <Field label="Token name"><input type="text" ref={nameRef} /></Field>
                    <Field label="Uses"><input type="number" ref={usesRef} defaultValue={1} min={1} /></Field>
                    <Field label="Expires"><input type="datetime-local" ref={expiresRef} /></Field>
                    <label className="flex items-center gap-2"><input type="checkbox" ref={adminRef} />Administrator invite</label>
                </div>
                <button type="button" className="button-strong mt-4" onClick={create}>Create invite</button>
            </Card>
        </>
    );

    async function create() {
        const name = nameRef.current!.value.trim();
        const leftUses = Number(usesRef.current!.value);
        const expireDate = expiresRef.current!.value ? Date.parse(expiresRef.current!.value) : Date.now() + 7 * 24 * 60 * 60 * 1000;
        if(!name || leftUses < 1) { setStatus("Invite name and a positive use count are required."); return; }
        const result = await createInviteToken({name, linksTo: projectId, admin: adminRef.current!.checked, expireDate, leftUses});
        if("error" in result) setStatus("Error: " + result.error);
        else {
            setStatus(`Invite "${name}" created.`);
            if(nameRef.current) nameRef.current.value = "";
            refreshInvites();
        }
    }

    async function remove(id: number) {
        const result = await deleteInviteToken(id, projectId);
        if("error" in result) setStatus("Error: " + result.error);
        else {
            setStatus("Invite token revoked.");
            refreshInvites();
        }
    }
}

function ProjectDetails({project}: {project: Project}) {
    return (
        <Card title="Project details">
            <dl className="space-y-3 text-sm">
                <Detail label="Project ID" value={`#${project.id}`} />
                <Detail label="Repository owner" value={project.targetOwner} />
                <Detail label="Owner user ID" value={`#${project.owner}`} />
                <Detail label="Draft branch" value={project.draftBranch || "Not set"} />
                <Detail label="Locales" value={project.locales.length ? project.locales.join(", ") : "None"} />
                <Detail label="Created" value={new Date(project.projectCreation).toLocaleString()} />
            </dl>
        </Card>
    );
}

function Detail({label, value}: {label: string; value: string}) {
    return <div><dt className="opacity-60">{label}</dt><dd className="mt-1 wrap-break-word font-medium">{value}</dd></div>;
}

function DeleteSettings({projectId, deletePopup, setDeletePopup, setStatus, router}: {
    projectId: number;
    deletePopup: boolean;
    setDeletePopup: (open: boolean) => void;
    setStatus: (status: string) => void;
    router: ReturnType<typeof useRouter>;
}) {
    const passwordRef = useRef<HTMLInputElement>(null);
    return (
        <Card title="Danger zone">
            <p className="text-sm opacity-70">Deleting this project permanently removes it.</p>
            <button type="button" className="button-weak border-red-600 text-red-600" onClick={() => setDeletePopup(true)}>Delete project</button>
            {deletePopup && (
                <div className="fixed inset-0 z-70 flex items-center justify-center bg-foreground/15 p-4">
                    <div className="w-full max-w-md rounded-2xl border border-primary/20 bg-background p-6 shadow-xl">
                        <h2 className="mb-3 text-xl">Delete project</h2>
                        <p className="text-sm opacity-75">Enter your password to confirm permanent deletion.</p>
                        <Field label="Password"><input type="password" ref={passwordRef} /></Field>
                        <div className="mt-5 flex justify-end gap-2">
                            <button type="button" className="button-weak" onClick={() => setDeletePopup(false)}>Cancel</button>
                            <button type="button" className="button-strong" onClick={confirmDelete}>Confirm deletion</button>
                        </div>
                    </div>
                </div>
            )}
        </Card>
    );

    async function confirmDelete() {
        const result = await deleteProject({id: projectId, password: passwordRef.current!.value});
        if("error" in result) { setStatus("Error: " + result.error); setDeletePopup(false); }
        else { router.replace("/dashboard"); router.refresh(); }
    }
}
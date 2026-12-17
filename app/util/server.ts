'use server';

import {Metadata} from "next";
import {Project, User} from "@/app/util/db";
import {SearchParams} from "@/app/projects/[project]/page";
import {validateSession} from "@/app/util/session";
import {
    hasPermissions,
    Role,
    roleColumn,
    roleIn,
    GITHUB_APP_REDIRECT, ROLES
} from "@/app/util/shared";
import {db} from "@/app/db";
import {inviteTokenTable, projectTable, userTable} from "@/app/db/schema";
import {and, eq, inArray, or, sql} from "drizzle-orm";
import {cookies, headers} from "next/headers";
import HttpStatusCode from "@/app/util/status-code";
import {hash, verify} from "argon2";
import github, {createBranchIfNotExists, resourceJSON} from "@/app/util/github";
import {checkExpire, createSession} from "@/app/util/session";

export async function getProject(id: number, user?: number, permissionsNeeded: Role = Role.ADMIN): Promise<ApiResponse<Project>> {
    const projectSearch = await db.select()
        .from(projectTable)
        .where(eq(projectTable.id, id))
        .limit(1);
    if(projectSearch.length === 0) {
        return { error: "Project not found" };
    }

    if(!projectSearch[0].isPublic) {
        if(!user) return { error: "Private project" };
        const role = roleIn(user, projectSearch[0]);
        if(ROLES.indexOf(role) >= ROLES.indexOf(permissionsNeeded)) {
            return { error: "Unauthorized" };
        }
    }

    return projectSearch[0];
}

export async function projectMetadata({ params }: SearchParams): Promise<Metadata> {
    const id = await params.then(p => Number(p.project));

    const req = await fromUser(id);
    if("error" in req) return {};

    const project = req;

    const owner = await db.select()
        .from(userTable)
        .where(eq(userTable.id, project.owner))
        .limit(1)
        .then(data => {return{
            name: data[0].pseudo as string,
            url: data[0].githubAccount ? "https://github.com/" + data[0].githubAccount : undefined
        }});

    const members = [...project.admins, ...project.contributors];
    const authors = await db.select()
        .from(userTable)
        .where(inArray(userTable.id, members))
        .limit(members.length)
        .then(req =>
            req.map(user => {
                return {
                    name: user.pseudo as string,
                    url: user.githubAccount ? "https://github.com/" + user.githubAccount : undefined
                }
            })
        );

    return {
        title: project.name + " project's home",
        description: project.description,
        authors: [owner, ...(await Promise.all(authors))],
        publisher: owner.name
    };
}

export async function fromUser(id: number): Promise<ApiResponse<Project>> {
    try {
        const [, sessionValid, user] = await validateSession();
        if(!sessionValid) { console.log("Invalid session"); return {error: "Invalid session"}; }

        const project = await getProject(id, user!.id, Role.NONE);
        if("error" in project) return {error: "Project not found"};

        return project;
    } catch(e) {
        console.error(e);
        return {error: "Failed to load project"};
    }
}

export type ApiResponse<T> = {
    error: string;
} | T;

type EmptyApiResponse = ApiResponse<Record<string, never>>;
export type CurrentUser = Pick<User, "id" | "pseudo" | "projects" | "githubAccount">;
type PublicUser = Pick<User, "pseudo" | "githubAccount" | "githubAppId"> & {info: string; projects: Project[]};

function apiError(error: unknown): {error: string} {
    return {error: "Database or internal error: " + error};
}

async function responseError(response: Response): Promise<{error: string}> {
    return response.json();
}

async function sessionUser(): Promise<User | {error: string}> {
    const [error, valid, user] = await validateSession();
    return valid ? user! : responseError(error);
}

export async function getCurrentUser(): Promise<ApiResponse<CurrentUser>> {
    try {
        const user = await sessionUser();
        if ("error" in user) return user;
        return {
            id: user.id,
            pseudo: user.pseudo,
            projects: user.projects,
            githubAccount: user.githubAccount,
        };
    } catch (error) {
        return apiError(error);
    }
}

export async function getPublicUser(id: number): Promise<ApiResponse<PublicUser>> {
    try {
        const [user] = await db.select()
            .from(userTable)
            .where(eq(userTable.id, id))
            .limit(1);
        if (!user) return {error: "No such user found"};

        const projects = await db.select()
            .from(projectTable)
            .where(and(inArray(projectTable.id, user.projects), eq(projectTable.isPublic, true)));

        return {
            info: "User not authenticated, giving only base information.",
            pseudo: user.pseudo,
            githubAccount: user.githubAccount,
            githubAppId: user.githubAppId,
            projects,
        };
    } catch (error) {
        return apiError(error);
    }
}

export async function updateUser(input: {
    pseudo?: string;
    oldPassword?: string;
    newPassword?: string;
    ghAppId?: number;
}): Promise<EmptyApiResponse> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;

        if (Boolean(input.oldPassword) !== Boolean(input.newPassword)) {
            return {error: "To change your password, please provide old and new password"};
        }

        const update: Partial<User> = {};
        if (input.oldPassword && input.newPassword) {
            if (!await verify(currentUser.password, input.oldPassword)) return {error: "Wrong password"};
            update.password = await hash(input.newPassword);
        }
        if (input.pseudo) update.pseudo = input.pseudo;
        if (input.ghAppId) update.githubAppId = input.ghAppId;

        await db.update(userTable).set(update).where(eq(userTable.id, currentUser.id));
        return {};
    } catch (error) {
        return apiError(error);
    }
}

export async function addProjectToUser(project: number): Promise<EmptyApiResponse> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;

        await db.update(userTable).set({
            projects: sql`array_append(${userTable.projects}, ${project})`
        }).where(eq(userTable.id, currentUser.id));
        return {};
    } catch (error) {
        return apiError(error);
    }
}

export async function deleteUser(input: {password: string} | {project: number}): Promise<EmptyApiResponse> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;

        if ("password" in input) {
            if (!await verify(currentUser.password, input.password)) return {error: "Wrong password"};
            await db.delete(userTable).where(eq(userTable.id, currentUser.id));
            const store = await cookies();
            store.delete("session");
            store.delete("user");
            return {};
        }

        await db.update(userTable).set({
            projects: sql`array_remove(${userTable.projects}, ${input.project})`
        }).where(eq(userTable.id, currentUser.id));
        return {};
    } catch (error) {
        return apiError(error);
    }
}

export async function getProjectForRead(id: number): Promise<ApiResponse<Project>> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;

        const project = await getProject(id, currentUser.id, Role.NONE);
        return "error" in project ? project : project;
    } catch (error) {
        return apiError(error);
    }
}

export type ProjectMember = {
    id: number;
    pseudo: string;
    githubAccount: string | null;
    role: Role;
};

export async function getProjectMembers(projectId: number): Promise<ApiResponse<{
    members: ProjectMember[];
    canManage: boolean;
}>> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;

        const project = await getProject(projectId, currentUser.id, Role.NONE);
        if ("error" in project) return project;

        const members = [
            {id: project.owner, role: Role.OWNER},
            ...project.admins.map(id => ({id, role: Role.ADMIN})),
            ...project.contributors.map(id => ({id, role: Role.CONTRIBUTOR})),
        ];
        const uniqueMembers = [...new Map(members.map(member => [member.id, member])).values()];
        const users = await db.select({
            id: userTable.id,
            pseudo: userTable.pseudo,
            githubAccount: userTable.githubAccount,
        }).from(userTable).where(inArray(userTable.id, uniqueMembers.map(member => member.id)));
        const usersById = new Map(users.map(user => [user.id, user]));

        const projectMembers = uniqueMembers.flatMap(member => {
            const user = usersById.get(member.id);
            return user ? [{...user, role: member.role}] : [];
        });
        return {members: projectMembers, canManage: hasPermissions(currentUser.id, project)};
    } catch (error) {
        return apiError(error);
    }
}

export async function createProject(input: {
    name: string;
    targetOwner: string;
    targetRepo: string;
    isPublic: boolean;
    defaultLanguage: string;
}): Promise<ApiResponse<number>> {
    try {
        if (input.name === "new") return {error: "Invalid project request"};

        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        if (currentUser.githubAccount !== input.targetOwner) return {error: "You do not have permission to manage this project"};

        const projectsOwned = await db.select().from(projectTable).where(eq(projectTable.owner, currentUser.id));
        if (projectsOwned.length > 9) return {error: "You may have up to 10 projects per user."};

        const projectWithName = await db.select().from(projectTable).where(eq(projectTable.name, input.name));
        if (projectWithName.length > 0) return {error: "There already exists a project with this name."};

        const [{id}] = await db.insert(projectTable).values({
            ...input,
            owner: currentUser.id,
            projectCreation: Date.now(),
        }).returning({id: projectTable.id});
        await db.update(userTable).set({
            projects: sql`array_append(${userTable.projects}, ${id})`
        }).where(eq(userTable.id, currentUser.id));

        return id;
    } catch (error) {
        return apiError(error);
    }
}

export async function updateProject(input: {
    id: number;
    name?: string;
    desc?: string;
    ghRepo?: string;
    isPublic?: boolean;
    defaultLanguage?: string;
    translationBranch?: string;
    draftBranch?: string | null;
    locales?: string[];
    renameBranch?: boolean;
}): Promise<EmptyApiResponse> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const project = await getProject(input.id, currentUser.id, Role.ADMIN);
        if ("error" in project) return project;
        const translationBranch = input.translationBranch || project.translationBranch;
        const draftBranch = input.draftBranch === undefined ? project.draftBranch : input.draftBranch;
        if (draftBranch && translationBranch === draftBranch) {
            return {error: "The draft branch must be different from the translation branch."};
        }

        const update: Partial<Project> = {};
        if (input.name) update.name = input.name;
        if (input.desc !== undefined) update.description = input.desc || null;
        if (input.ghRepo) update.targetRepo = input.ghRepo;
        if (input.isPublic !== undefined) update.isPublic = input.isPublic;
        if (input.defaultLanguage) update.defaultLanguage = input.defaultLanguage;
        if (input.locales) {
            update.locales = [...new Set(input.locales.map(locale => locale.trim()).filter(Boolean))]
                .filter(locale => locale.toLowerCase() !== (input.defaultLanguage ?? project.defaultLanguage).toLowerCase());
        }
        if (input.draftBranch !== undefined) update.draftBranch = input.draftBranch || null;
        if (input.translationBranch) {
            if (!currentUser.githubAppId) {
                return {error: "Cannot change default translation branch if the GitHub App is not configured"};
            }
            const octokit = await github.getInstallationOctokit(currentUser.githubAppId);
            const {targetOwner: owner, targetRepo: repo} = project;
            if (await createBranchIfNotExists(owner, repo, input.translationBranch, octokit)
                && project.translationBranch && input.renameBranch) {
                await octokit.rest.repos.renameBranch({
                    owner, repo, branch: project.translationBranch, new_name: input.translationBranch,
                });
            }
            update.translationBranch = input.translationBranch;
        }

        await db.update(projectTable).set(update).where(eq(projectTable.id, input.id));
        return {};
    } catch (error) {
        return apiError(error);
    }
}

export async function deleteProject(input: {
    id: number;
    password?: string;
    user?: number;
}): Promise<EmptyApiResponse> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const [project] = await db.select().from(projectTable).where(eq(projectTable.id, input.id)).limit(1);
        if (!project) return {error: "No project found."};

        const role = roleIn(currentUser.id, project);
        if (input.user !== undefined) {
            if (!hasPermissions(currentUser.id, project)) {
                return {error: "You do not have permission to manage this project"};
            }
            await db.update(userTable).set({
                projects: sql`array_remove(${userTable.projects}, ${input.id})`
            }).where(eq(userTable.id, input.user));
            const column = roleColumn(roleIn(input.user, project));
            if (column !== "owner") {
                await db.update(projectTable).set({
                    [column]: sql`array_remove(${projectTable[column]}, ${input.user})`
                }).where(eq(projectTable.id, input.id));
            }
            return {};
        }

        if (!input.password || !await verify(currentUser.password, input.password) || role !== Role.OWNER) {
            return {error: "You do not have permission to manage this project"};
        }
        await db.delete(projectTable).where(eq(projectTable.id, input.id));
        return {};
    } catch (error) {
        return apiError(error);
    }
}

export async function joinInviteToken(token: string): Promise<ApiResponse<{project: number}>> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const [invite] = await db.select().from(inviteTokenTable).where(eq(inviteTokenTable.name, token)).limit(1);
        if (!invite) return {error: "Token not found"};

        if(invite.expireDate < Date.now()) {
            await db.delete(inviteTokenTable).where(eq(inviteTokenTable.id, invite.id));
            return { error: "Token expired" };
        }

        const [project] = await db.update(projectTable).set({
            [invite.admin ? "admins" : "contributors"]: sql`array_append(${invite.admin ? projectTable.admins : projectTable.contributors}, ${currentUser.id})`
        }).where(eq(projectTable.id, invite.linksTo)).returning({id: projectTable.id});
        if (!project) return {error: "No project found."};

        if(!currentUser.projects.includes(project.id)) {
            const lefts = invite.leftUses - 1;

            if(lefts == 0) {
                await db.delete(inviteTokenTable).where(eq(inviteTokenTable.id, invite.id));
            } else {
                await db.update(inviteTokenTable).set({
                    leftUses: lefts,
                }).where(eq(inviteTokenTable.id, invite.id));
            }
            await db.update(userTable).set({
                projects: sql`array_append(${userTable.projects}, ${invite.linksTo})`
            }).where(eq(userTable.id, currentUser.id));
        }

        return {project: project.id};
    } catch (error) {
        return apiError(error);
    }
}

export async function createInviteToken(input: {
    name: string;
    linksTo: number;
    admin: boolean;
    expireDate: number;
    leftUses: number;
}): Promise<EmptyApiResponse> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const [project] = await db.select().from(projectTable).where(eq(projectTable.id, input.linksTo)).limit(1);
        if (!project) return {error: "No project found."};
        if (!hasPermissions(currentUser.id, project)) return {error: "You do not have permission to manage this project"};

        const existing = await db.select().from(inviteTokenTable).where(eq(inviteTokenTable.linksTo, input.linksTo)).limit(5);
        if (existing.length > 4) return {error: "There already exist 5 invite tokens for this project."};

        await db.insert(inviteTokenTable).values(input);
        return {};
    } catch (error) {
        return apiError(error);
    }
}

export async function getProjectInviteTokens(projectId: number): Promise<ApiResponse<Array<
    Pick<typeof inviteTokenTable.$inferSelect, "id" | "name" | "admin" | "expireDate" | "leftUses">
>>> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const [project] = await db.select().from(projectTable).where(eq(projectTable.id, projectId)).limit(1);
        if (!project) return {error: "No project found."};
        if (!hasPermissions(currentUser.id, project)) return {error: "You do not have permission to manage this project"};

        return await db.select({
            id: inviteTokenTable.id,
            name: inviteTokenTable.name,
            admin: inviteTokenTable.admin,
            expireDate: inviteTokenTable.expireDate,
            leftUses: inviteTokenTable.leftUses,
        }).from(inviteTokenTable).where(eq(inviteTokenTable.linksTo, projectId));
    } catch (error) {
        return apiError(error);
    }
}

export async function updateInviteToken(input: {
    id: number;
    project: number;
    name?: string;
    admin?: boolean;
    expireDate?: number;
    leftUses?: number;
}): Promise<EmptyApiResponse> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const [project] = await db.select().from(projectTable).where(eq(projectTable.id, input.project)).limit(1);
        if (!project) return {error: "No project found."};
        if (!hasPermissions(currentUser.id, project)) return {error: "You do not have permission to manage this project"};

        const update: Partial<typeof inviteTokenTable.$inferInsert> = {};
        if (input.name) update.name = input.name;
        if (input.admin !== undefined) update.admin = input.admin;
        if (input.expireDate !== undefined) update.expireDate = input.expireDate;
        if (input.leftUses !== undefined) update.leftUses = input.leftUses;
        const [updated] = await db.update(inviteTokenTable).set(update).where(and(
            eq(inviteTokenTable.id, input.id),
            eq(inviteTokenTable.linksTo, input.project)
        )).returning({id: inviteTokenTable.id});
        return updated ? {} : {error: "Token not found"};
    } catch (error) {
        return apiError(error);
    }
}

export async function deleteInviteToken(id: number, projectId: number): Promise<EmptyApiResponse> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const [project] = await db.select().from(projectTable).where(eq(projectTable.id, projectId)).limit(1);
        if (!project) return {error: "No project found."};
        if (!hasPermissions(currentUser.id, project)) return {error: "You do not have permission to manage this project"};

        const [deleted] = await db.delete(inviteTokenTable).where(and(
            eq(inviteTokenTable.id, id),
            eq(inviteTokenTable.linksTo, projectId)
        )).returning({id: inviteTokenTable.id});
        return deleted ? {} : {error: "Token not found"};
    } catch (error) {
        return apiError(error);
    }
}

export async function getGitHubContent(input: {
    project: number;
    path: string;
    subpath?: string;
    locale?: string;
}): Promise<ApiResponse<{readonly: boolean; source: string[] | string; target?: string[] | string}>> {
    try {
        const [project] = await db.select().from(projectTable).where(eq(projectTable.id, input.project)).limit(1);
        if (!project) return {error: "No project found."};

        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const canManage = roleIn(currentUser.id, project) !== Role.NONE;
        if (!project.isPublic && !canManage) return {error: "No project found."};
        if (!project.translationBranch) return {error: "Please provide a translation branch before updating it."};

        const translationIndex = project.translationNames.indexOf(input.path);
        if (translationIndex < 0) return {error: "Translation not found."};
        const sourcePath = project.translationSources[translationIndex];
        const targetPath = project.translationTargets[translationIndex];
        const isSource = input.locale === project.defaultLanguage || !input.locale;

        const ownerUser = await getPublicUser(project.owner);
        if("error" in ownerUser) return ownerUser;
        if(!ownerUser.githubAppId) return { error: "The project's owner hasn't any GitHub app id." };

        const octokit = await github.getInstallationOctokit(ownerUser.githubAppId);
        const sourceRoute = [sourcePath, input.subpath].filter(Boolean).join("/").replace(/\/+$/, "");
        const {data: srcContent} = await octokit.rest.repos.getContent({
            owner: project.targetOwner, repo: project.targetRepo, path: sourceRoute,
        });
        const source = resourceJSON(srcContent);
        if (source instanceof Response) return responseError(source);

        let target: string[] | string | undefined;
        if (!isSource) {
            const targetRoute = [targetPath, input.subpath].filter(Boolean).join("/").replace(/\/+$/, "");
            const {data: targetContent} = await octokit.rest.repos.getContent({
                owner: project.targetOwner, repo: project.targetRepo, path: targetRoute,
            });
            const targetResult = resourceJSON(targetContent);
            if (targetResult instanceof Response) return responseError(targetResult);
            target = targetResult;
        }
        return {readonly: !canManage, source, target};
    } catch (error) {
        if (error && typeof error === "object" && "status" in error && error.status === HttpStatusCode.NOT_FOUND) {
            return {error: "Translation content not found."};
        }
        return apiError(error);
    }
}

export async function addTranslation(input: {
    id: number;
    name: string;
    source: string;
    target: string;
}): Promise<EmptyApiResponse> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const project = await getProject(input.id, currentUser.id);
        if ("error" in project) return project;

        await db.update(projectTable).set({
            translationNames: sql`array_append(${projectTable.translationNames}, ${input.name})`,
            translationSources: sql`array_append(${projectTable.translationSources}, ${input.source})`,
            translationTargets: sql`array_append(${projectTable.translationTargets}, ${input.target})`,
        }).where(eq(projectTable.id, input.id));
        return {};
    } catch (error) {
        return apiError(error);
    }
}

export async function saveTranslation(input: {
    id: number;
    translation: string;
    locale: string;
    path: string;
    message: string;
    content: string;
}): Promise<EmptyApiResponse> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const project = await getProject(input.id, currentUser.id, Role.CONTRIBUTOR);
        if ("error" in project) return project;
        const role = roleIn(currentUser.id, project);
        if (role === Role.NONE) return {error: "You do not have permission to edit this project."};
        if (!project.translationBranch) return {error: "Please provide a translation branch before updating it."};

        const translationIndex = project.translationNames.indexOf(input.translation);
        if (translationIndex < 0) return {error: "Translation not found."};
        const [{appId}] = await db.select({appId: userTable.githubAppId})
            .from(userTable).where(eq(userTable.id, project.owner)).limit(1);
        if (!appId) return {error: "GitHub App is not configured"};

        const {targetOwner: owner, targetRepo: repo, translationBranch} = project;
        if (project.draftBranch === translationBranch) {
            return {error: "The draft branch must be different from the translation branch."};
        }
        const branch = role === Role.CONTRIBUTOR && project.draftBranch
            ? project.draftBranch
            : translationBranch;
        const octokit = await github.getInstallationOctokit(appId);
        await createBranchIfNotExists(
            owner,
            repo,
            branch,
            octokit,
            branch === project.draftBranch ? translationBranch : undefined
        );
        const basePath = input.locale === project.defaultLanguage
            ? project.translationSources[translationIndex]
            : [project.translationTargets[translationIndex], input.locale].filter(Boolean).join("/");
        const filePath = [basePath, input.path].filter(Boolean).join("/").replace(/\/+$/, "");
        let sha: string | undefined;
        try {
            const {data} = await octokit.rest.repos.getContent({
                owner, repo, path: filePath, ref: branch,
            });
            if (Array.isArray(data)) return {error: "The selected path is not a file."};
            sha = data.sha;
        } catch (error) {
            if (!(error && typeof error === "object" && "status" in error && error.status === 404)) {
                throw error;
            }
        }

        await octokit.rest.repos.createOrUpdateFileContents({
            owner, repo, branch, message: input.message,
            path: filePath,
            content: Buffer.from(input.content, "utf8").toString("base64"),
            ...(sha ? {sha} : {}),
        });
        return {};
    } catch (error) {
        return apiError(error);
    }
}

export type FileModification = {
    sha: string;
    message: string;
    author: string;
    date: string;
    url: string;
};

export async function getTranslationFileHistory(input: {
    id: number;
    translation: string;
    locale: string;
    path: string;
}): Promise<ApiResponse<{history: FileModification[]}>> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const project = await getProject(input.id, currentUser.id);
        if ("error" in project) return project;

        const translationIndex = project.translationNames.indexOf(input.translation);
        if (translationIndex < 0) return {error: "Translation not found."};
        const [{appId}] = await db.select({appId: userTable.githubAppId})
            .from(userTable).where(eq(userTable.id, project.owner)).limit(1);
        if (!appId) return {error: "GitHub App is not configured"};

        const basePath = input.locale === project.defaultLanguage
            ? project.translationSources[translationIndex]
            : [project.translationTargets[translationIndex], input.locale].filter(Boolean).join("/");
        const filePath = [basePath, input.path].filter(Boolean).join("/").replace(/\/+$/, "");
        const role = roleIn(currentUser.id, project);
        const branch = role !== Role.NONE && role === Role.CONTRIBUTOR && project.draftBranch
            ? project.draftBranch
            : project.translationBranch;
        if (!branch) return {error: "Please provide a translation branch."};

        const octokit = await github.getInstallationOctokit(appId);
        const {data} = await octokit.rest.repos.listCommits({
            owner: project.targetOwner,
            repo: project.targetRepo,
            sha: branch,
            path: filePath,
            per_page: 20,
        });
        return {history: data.map(commit => ({
            sha: commit.sha,
            message: commit.commit.message.split("\n")[0] || "File update",
            author: commit.commit.author?.name || commit.author?.login || "Unknown",
            date: commit.commit.author?.date || "",
            url: commit.html_url,
        }))};
    } catch (error) {
        return apiError(error);
    }
}

export async function revokeTranslationModification(input: {
    id: number;
    translation: string;
    locale: string;
    path: string;
    sha: string;
}): Promise<EmptyApiResponse> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const project = await getProject(input.id, currentUser.id, Role.CONTRIBUTOR);
        if ("error" in project) return project;
        const role = roleIn(currentUser.id, project);
        if (role === Role.NONE) return {error: "You do not have permission to edit this project."};
        if (!project.translationBranch) return {error: "Please provide a translation branch before reverting changes."};

        const branch = role === Role.CONTRIBUTOR && project.draftBranch
            ? project.draftBranch
            : project.translationBranch;
        const [{appId}] = await db.select({appId: userTable.githubAppId})
            .from(userTable).where(eq(userTable.id, project.owner)).limit(1);
        if (!appId) return {error: "GitHub App is not configured"};

        const octokit = await github.getInstallationOctokit(appId);
        const translationIndex = project.translationNames.indexOf(input.translation);
        if (translationIndex < 0) return {error: "Translation not found."};

        const basePath = input.locale === project.defaultLanguage
            ? project.translationSources[translationIndex]
            : [project.translationTargets[translationIndex], input.locale].filter(Boolean).join("/");
        const filePath = [basePath, input.path].filter(Boolean).join("/").replace(/\/+$/, "");
        const {data: history} = await octokit.rest.repos.listCommits({
            owner: project.targetOwner,
            repo: project.targetRepo,
            sha: branch,
            path: filePath,
            per_page: 20,
        });
        if (!history.some(commit => commit.sha === input.sha)) {
            return {error: "This modification is not in the file history for the active branch. Refresh the file history and try again."};
        }

        const {data: selectedCommit} = await octokit.rest.repos.getCommit({
            owner: project.targetOwner,
            repo: project.targetRepo,
            ref: input.sha,
        });
        const parentSha = selectedCommit.parents[0]?.sha;
        let previousContent: string | undefined;
        if (parentSha) {
            try {
                const {data: previousFile} = await octokit.rest.repos.getContent({
                    owner: project.targetOwner,
                    repo: project.targetRepo,
                    path: filePath,
                    ref: parentSha,
                });
                if (Array.isArray(previousFile) || previousFile.type !== "file") {
                    return {error: "The file did not exist at the selected point in its history."};
                }
                previousContent = Buffer.from(previousFile.content, previousFile.encoding as BufferEncoding).toString("utf8");
            } catch (error) {
                if (!(error && typeof error === "object" && "status" in error && error.status === 404)) {
                    throw error;
                }
            }
        }

        const {data: currentFile} = await octokit.rest.repos.getContent({
            owner: project.targetOwner,
            repo: project.targetRepo,
            path: filePath,
            ref: branch,
        });
        if (Array.isArray(currentFile) || currentFile.type !== "file") {
            return {error: "The selected path is not a file on the active branch."};
        }

        const message = `Revoke changes since ${input.sha.slice(0, 7)}`;
        if (previousContent === undefined) {
            await octokit.rest.repos.deleteFile({
                owner: project.targetOwner,
                repo: project.targetRepo,
                path: filePath,
                message,
                sha: currentFile.sha,
                branch,
            });
        } else {
            await octokit.rest.repos.createOrUpdateFileContents({
                owner: project.targetOwner,
                repo: project.targetRepo,
                path: filePath,
                message,
                content: Buffer.from(previousContent, "utf8").toString("base64"),
                sha: currentFile.sha,
                branch,
            });
        }
        return {};
    } catch (error) {
        return apiError(error);
    }
}

export async function acceptDraftTranslations(projectId: number): Promise<ApiResponse<{message: string}>> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const project = await getProject(projectId, currentUser.id, Role.ADMIN);
        if ("error" in project) return project;
        if (!hasPermissions(currentUser.id, project)) {
            return {error: "Only project owners and administrators can accept draft translations."};
        }
        if (!project.translationBranch || !project.draftBranch) {
            return {error: "Configure both translation and draft branches before accepting translations."};
        }
        if (project.translationBranch === project.draftBranch) {
            return {error: "The draft branch must be different from the translation branch."};
        }

        const [{appId}] = await db.select({appId: userTable.githubAppId})
            .from(userTable).where(eq(userTable.id, project.owner)).limit(1);
        if (!appId) return {error: "GitHub App is not configured"};

        const octokit = await github.getInstallationOctokit(appId);
        const draftExists = await createBranchIfNotExists(
            project.targetOwner,
            project.targetRepo,
            project.draftBranch,
            octokit,
            project.translationBranch
        );
        if (!draftExists) return {message: "The draft branch was initialized; there are no translations to accept yet."};
        await octokit.rest.repos.merge({
            owner: project.targetOwner,
            repo: project.targetRepo,
            base: project.translationBranch,
            head: project.draftBranch,
            commit_message: `Accept draft translations for ${project.name}`,
        });
        return {message: `Draft translations merged into ${project.translationBranch}.`};
    } catch (error) {
        return apiError(error);
    }
}

export async function createTranslationPullRequest(projectId: number): Promise<ApiResponse<{url: string}>> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const project = await getProject(projectId, currentUser.id, Role.ADMIN);
        if ("error" in project) return project;
        if (!hasPermissions(currentUser.id, project)) {
            return {error: "Only project owners and administrators can create a pull request."};
        }
        if (!project.translationBranch) return {error: "Please configure a translation branch first."};

        const [{appId}] = await db.select({appId: userTable.githubAppId})
            .from(userTable).where(eq(userTable.id, project.owner)).limit(1);
        if (!appId) return {error: "GitHub App is not configured"};

        const octokit = await github.getInstallationOctokit(appId);
        const {data: repository} = await octokit.rest.repos.get({
            owner: project.targetOwner,
            repo: project.targetRepo,
        });
        const base = repository.default_branch;
        if (base === project.translationBranch) {
            return {error: "The translation branch is already the repository's default branch."};
        }

        const {data: existingPullRequests} = await octokit.rest.pulls.list({
            owner: project.targetOwner,
            repo: project.targetRepo,
            state: "open",
            head: `${project.targetOwner}:${project.translationBranch}`,
            base,
        });
        if (existingPullRequests[0]) return {url: existingPullRequests[0].html_url};

        const {data: pullRequest} = await octokit.rest.pulls.create({
            owner: project.targetOwner,
            repo: project.targetRepo,
            head: project.translationBranch,
            base,
            title: `Translations for ${project.name}`,
            body: `Please review the translation changes on \`${project.translationBranch}\`.`,
        });
        return {url: pullRequest.html_url};
    } catch (error) {
        return apiError(error);
    }
}

export async function removeTranslation(id: number, name: string): Promise<EmptyApiResponse> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const project = await getProject(id, currentUser.id);
        if ("error" in project) return project;

        const index = project.translationNames.indexOf(name);
        if (index < 0) return {error: "Cannot find such translation name"};
        const source = project.translationSources[index];
        const target = project.translationTargets[index];
        await db.update(projectTable).set({
            translationNames: sql`array_remove(${projectTable.translationNames}, ${name})`,
            translationSources: sql`array_remove(${projectTable.translationSources}, ${source})`,
            translationTargets: sql`array_remove(${projectTable.translationTargets}, ${target})`,
        }).where(eq(projectTable.id, id));
        return {};
    } catch (error) {
        return apiError(error);
    }
}

export async function getGitHubRepos(): Promise<ApiResponse<{repos: string[]; redirect?: true}>> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        if (!currentUser.githubAppId) {
            return {error: "Please connect your account to GitHub to create a project.", redirect: true};
        }
        const octokit = await github.getInstallationOctokit(currentUser.githubAppId);
        const repos = await octokit.rest.apps.listReposAccessibleToInstallation().then(result => result.data);
        return {repos: repos.repositories.map(repo => repo.full_name)};
    } catch (error) {
        return apiError(error);
    }
}

export async function checkAuth(input: {user: string; password: string}): Promise<EmptyApiResponse> {
    try {
        await new Promise(r => setTimeout(r, 3000));

        const [user] = await db.select().from(userTable).where(eq(userTable.pseudo, input.user)).limit(1);
        if (!user) return {error: "Cannot find such user"};
        if (!await verify(user.password, input.password)) return {error: "Invalid password"};

        const session = !checkExpire(user.sessionKeyCreation) ? user.sessionKey : createSession();
        await db.update(userTable).set({sessionKey: session, sessionKeyCreation: Date.now()})
            .where(eq(userTable.pseudo, input.user));
        const store = await cookies();
        store.set("session", await hash(session), {httpOnly: true, maxAge: 60 * 60 * 24 * 30});
        store.set("user", String(user.id), {httpOnly: true, maxAge: 60 * 60 * 24 * 30, path: "/"});
        return {};
    } catch (error) {
        return apiError(error);
    }
}

export async function createUser(input: {username: string; password: string}): Promise<ApiResponse<{redirect: string}>> {
    try {
        if (input.username.length > 25 || input.username.length < 6
            || input.password.length > 25 || input.password.length < 6) {
            return {error: "Please provide username and password with between 6 and 25 characters."};
        }

        const forwardedFor = (await headers()).get("x-forwarded-for");
        if (!forwardedFor) return {error: "Cannot find user's IP"};
        const ip = forwardedFor.split(",")[0].trim();
        const [existing] = await db.select().from(userTable).where(or(
            eq(userTable.ip, ip), eq(userTable.pseudo, input.username)
        )).limit(1);
        if (existing) return {error: "IP or username already used"};

        const session = createSession();
        const [{id}] = await db.insert(userTable).values({
            pseudo: input.username,
            password: await hash(input.password),
            ip,
            sessionKey: session,
            sessionKeyCreation: Date.now(),
            accountCreation: Date.now(),
        }).returning({id: userTable.id});
        const store = await cookies();
        store.set("session", await hash(session), {httpOnly: true, maxAge: 60 * 60 * 24 * 30});
        store.set("user", String(id), {httpOnly: true, maxAge: 60 * 60 * 24 * 30, path: "/"});
        return {redirect: GITHUB_APP_REDIRECT};
    } catch (error) {
        return apiError(error);
    }
}

export async function updateSession(recreate: boolean): Promise<EmptyApiResponse> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;

        const session = recreate ? createSession() : "";
        await db.update(userTable).set({
            sessionKey: session,
            sessionKeyCreation: recreate ? Date.now() : -1,
        }).where(eq(userTable.id, currentUser.id));
        const store = await cookies();
        store.set("session", await hash(session), {httpOnly: true, maxAge: 60 * 60 * 24 * 30});
        if (recreate) {
            store.set("user", String(currentUser.id), {httpOnly: true, maxAge: 60 * 60 * 24 * 30, path: "/"});
        } else {
            store.delete("user");
        }
        return {};
    } catch (error) {
        return apiError(error);
    }
}

export async function installGitHubApp(installationId: number): Promise<ApiResponse<{redirect: string}>> {
    try {
        if (!Number.isSafeInteger(installationId) || installationId <= 0) {
            return {error: "Invalid GitHub installation"};
        }
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        let installation;
        try {
            installation = await github.octokit.rest.apps.getInstallation({installation_id: installationId})
                .then(result => result.data);
        } catch (error) {
            const status = typeof error === "object" && error !== null && "status" in error
                ? error.status
                : undefined;
            if (status === 404) {
                return {error: "GitHub could not find this installation for the configured App. Check GITHUB_APP_ID and GITHUB_APP_KEY."};
            }
            throw error;
        }
        const account = installation.account;
        if (!account || !("login" in account) || !account.login) {
            return {error: "Invalid GitHub installation"};
        }

        await db.update(userTable).set({
            githubAppId: installationId,
            githubAccount: account.login,
        }).where(eq(userTable.id, currentUser.id));
        return {redirect: "/dashboard"};
    } catch (error) {
        return apiError(error);
    }
}

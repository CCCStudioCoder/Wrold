'use server';

import {Metadata} from "next";
import {Project, User} from "@/app/util/db";
import {SearchParams} from "@/app/projects/[project]/page";
import {validateSession} from "@/app/util/session";
import {
    getProject,
    hasPermissions,
    Role,
    roleColumn,
    roleIn
} from "@/app/util/projects";
import {db} from "@/app/db";
import {inviteTokenTable, projectTable, userTable} from "@/app/db/schema";
import {and, eq, inArray, or, sql} from "drizzle-orm";
import {cookies, headers} from "next/headers";
import {hash, verify} from "argon2";
import github, {createBranchIfNotExists, resourceJSON} from "@/app/util/github";
import {checkExpire, createSession} from "@/app/util/session";
import {GITHUB_APP_REDIRECT} from "@/app/util/misc";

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
        if(project instanceof Response) { console.error(JSON.stringify(await project.json())); return {error: "Project not found"}; }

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
type PublicUser = Pick<User, "pseudo" | "githubAccount"> & {info: string; projects: Project[]};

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
        return project instanceof Response ? responseError(project) : project;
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
    renameBranch?: boolean;
}): Promise<EmptyApiResponse> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const project = await getProject(input.id, currentUser.id, Role.ADMIN);
        if (project instanceof Response) return responseError(project);

        const update: Partial<Project> = {};
        if (input.name) update.name = input.name;
        if (input.desc) update.description = input.desc;
        if (input.ghRepo) update.targetRepo = input.ghRepo;
        if (input.isPublic !== undefined) update.isPublic = input.isPublic;
        if (input.defaultLanguage) update.defaultLanguage = input.defaultLanguage;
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

        const [project] = await db.update(projectTable).set({
            [invite.admin ? "admins" : "contributors"]: sql`array_append(${invite.admin ? projectTable.admins : projectTable.contributors}, ${currentUser.id})`
        }).where(eq(projectTable.id, invite.linksTo)).returning({id: projectTable.id});
        if (!project) return {error: "No project found."};

        await db.update(inviteTokenTable).set({
            leftUses: sql`${inviteTokenTable.leftUses} - 1`,
        }).where(eq(inviteTokenTable.id, invite.id));
        await db.update(userTable).set({
            projects: sql`array_append(${userTable.projects}, ${invite.linksTo})`
        }).where(eq(userTable.id, currentUser.id));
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
        const octokit = await github.getInstallationOctokit(project.isPublic ? currentUser.id : project.owner);
        const {data: srcContent} = await octokit.rest.repos.getContent({
            owner: project.targetOwner, repo: project.targetRepo, path: sourcePath,
        });
        const source = resourceJSON(srcContent);
        if (source instanceof Response) return responseError(source);

        let target: string[] | string | undefined;
        if (!isSource) {
            const {data: targetContent} = await octokit.rest.repos.getContent({
                owner: project.targetOwner, repo: project.targetRepo, path: targetPath,
            });
            const targetResult = resourceJSON(targetContent);
            if (targetResult instanceof Response) return responseError(targetResult);
            target = targetResult;
        }
        return {readonly: canManage, source, target};
    } catch (error) {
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
        if (project instanceof Response) return responseError(project);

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
        if (project instanceof Response) return responseError(project);
        if (!project.translationBranch) return {error: "Please provide a translation branch before updating it."};

        const translationIndex = project.translationNames.indexOf(input.translation);
        if (translationIndex < 0) return {error: "Translation not found."};
        const [{appId}] = await db.select({appId: userTable.githubAppId})
            .from(userTable).where(eq(userTable.id, project.owner)).limit(1);
        if (!appId) return {error: "GitHub App is not configured"};

        const {targetOwner: owner, targetRepo: repo, translationBranch: branch} = project;
        const octokit = await github.getInstallationOctokit(appId);
        await createBranchIfNotExists(owner, repo, branch, octokit);
        const basePath = input.locale === project.defaultLanguage
            ? project.translationSources[translationIndex]
            : project.translationTargets[translationIndex];
        await octokit.rest.repos.createOrUpdateFileContents({
            owner, repo, branch, message: input.message,
            path: `${basePath}/${input.locale}/${input.path}`,
            content: Buffer.from(input.content, "utf8").toString("base64"),
        });
        return {};
    } catch (error) {
        return apiError(error);
    }
}

export async function removeTranslation(id: number, name: string): Promise<EmptyApiResponse> {
    try {
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const project = await getProject(id, currentUser.id);
        if (project instanceof Response) return responseError(project);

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
        const currentUser = await sessionUser();
        if ("error" in currentUser) return currentUser;
        const octokit = await github.getInstallationOctokit(installationId);
        const user = await octokit.rest.users.getAuthenticated().then(result => result.data);
        const trustedId = await octokit.rest.apps.getUserInstallation({username: user.login})
            .then(result => result.data.id);
        if (trustedId !== installationId) return {error: "Invalid GitHub installation"};

        await db.update(userTable).set({
            githubAppId: installationId,
            githubAccount: user.login,
        }).where(eq(userTable.id, currentUser.id));
        return {redirect: "/dashboard"};
    } catch (error) {
        return apiError(error);
    }
}
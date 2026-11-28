import {Project} from "@/app/util/db";

export const GITHUB_APP_REDIRECT = "https://github.com/apps/wrold-translate/installations/new/";

export function targetURL(project: Project) {
    return `https://github.com/${project.targetOwner}/${project.targetRepo}`;
}

export enum Role {
    OWNER = "Owner",
    ADMIN = "Administrator",
    CONTRIBUTOR = "Contributor",
    NONE = "None"
}

export const ROLES = [Role.OWNER, Role.ADMIN, Role.CONTRIBUTOR, Role.NONE];

export function roleColumn(role: Role) {
    return role === Role.ADMIN ? "admins" : (role === Role.CONTRIBUTOR ? "contributors" : "owner"); // Nice "vibecoded" func
}

export function roleIn(userId: number, project: Project): Role {
    if (project.owner === userId) return Role.OWNER;
    if (project.admins && project.admins.includes(userId)) return Role.ADMIN;
    if (project.contributors && project.contributors.includes(userId)) return Role.CONTRIBUTOR;
    return Role.NONE;
}

export function hasPermissions(userId: number, project: Project): boolean {
    const role = roleIn(userId, project);
    return [Role.OWNER, Role.ADMIN].includes(role);
}
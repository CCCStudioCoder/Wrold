import {NextRequest} from "next/server";
import {installGitHubApp} from "@/app/util/server";

export async function GET(request: NextRequest) {
    const installationId = Number(request.nextUrl.searchParams.get("installation_id"));
    if(!installationId) return Response.redirect("https://wrold.be/dashboard?github_error=No%20installation%20id%20specified")
    const result = await installGitHubApp(installationId);
    const destination = "error" in result
        ? `https://wrold.be/dashboard?github_error=${encodeURIComponent(result.error)}`
        : "https://wrold.be/projects/new";
    return Response.redirect(destination);
}
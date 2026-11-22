import {NextRequest} from "next/server";
import {installGitHubApp} from "@/app/util/server";

export async function GET(request: NextRequest) {
    const installationId = Number(request.nextUrl.searchParams.get("installation_id"));
    const result = await installGitHubApp(installationId);
    const destination = "error" in result
        ? `/dashboard?github_error=${encodeURIComponent(result.error)}`
        : result.redirect;
    return Response.redirect(new URL(destination, request.url));
}

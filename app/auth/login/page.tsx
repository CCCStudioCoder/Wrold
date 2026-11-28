'use client'

import {useEffect, useRef, useState} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {checkAuth} from "@/app/util/server";

export type AwaitingRedirect = {
    searchParams: Promise<{
        url?: string;
        error?: string;
    }>;
};

export default function Login({searchParams}: AwaitingRedirect) {
    const userRef = useRef<HTMLInputElement>(null);
    const passwordRef = useRef<HTMLInputElement>(null);

    const [statusInfo, setStatusInfo] = useState("");

    const router = useRouter();

    const [{url}, setParams] = useState<Awaited<AwaitingRedirect["searchParams"]>>({url: undefined});
    const redirect = url ?? "/";

    useEffect(() => {
        searchParams.then(res => setParams(res));
    }, [searchParams]);

    useEffect(() => {
        document.title = "Login to Wrold";
    }, []);

    return (
        <main>
            <h1>Logging in to Wrold</h1>
            <section>
                <label htmlFor="username">Username</label>
                <input id="username" type="text" ref={userRef} />
            </section>
            <section>
                <label htmlFor="password">Password</label>
                <input id="password" type="password" ref={passwordRef} />
            </section>
            {statusInfo && <p role="alert" className="my-3 rounded-xl border border-red-600/30 bg-red-600/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300">{statusInfo}</p>}
            <button onClick={submit}>Submit</button>
            <Link href={'./signin?url=' + redirect}>Create an account</Link>
        </main>
    );

    async function submit() {
        const user = userRef.current!.value;
        const pw = passwordRef.current!.value;

        const request = await checkAuth({user, password: pw});

        if("error" in request) {
            setStatusInfo(request.error);
        } else {
            router.replace(redirect);
            router.refresh();
        }
    }
}
'use client'

import {useEffect, useRef, useState} from "react";
import {AwaitingRedirect} from "@/app/auth/login/page";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {createUser} from "@/app/util/server";

export default function Signing({ searchParams }: AwaitingRedirect) {
    const userRef = useRef<HTMLInputElement>(null);
    const pwRef = useRef<HTMLInputElement>(null);
    const cfPwRef = useRef<HTMLInputElement>(null);
    const [{url, error}, setParams] = useState<Awaited<AwaitingRedirect["searchParams"]>>({url: undefined, error: undefined});

    useEffect(() => {
        searchParams.then(res => setParams(res));
    }, [searchParams]);

    useEffect(() => {
        document.title = "Create a Wrold account";
    }, []);

    const redirect = url ?? "/";

    const [statusInfo, setStatusInfo] = useState(error ?? "");

    const router = useRouter();

    return (
        <main>
            <h1>Create a Wrold account</h1>
            <section>
                <label htmlFor="username">Username</label>
                <input id="username" type="text" ref={userRef} />
            </section>
            <section>
                <label htmlFor="password">Password</label>
                <input id="password" type="password" ref={pwRef} />
            </section>
            <section>
                <label htmlFor="confirm-password">Confirm password</label>
                <input id="confirm-password" type="password" ref={cfPwRef} />
            </section>
            {statusInfo && <p role="alert" className="my-3 rounded-xl border border-red-600/30 bg-red-600/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300">{statusInfo}</p>}
            <button onClick={handle}>Submit</button>
            <Link href={"./login?url=" + redirect}>Log in</Link>
        </main>
    );

    function handle() {
        setTimeout(submit, 2000);
    }

    async function submit() {
        const user = userRef.current!.value;
        const pw = pwRef.current!.value;
        const cfPw = cfPwRef.current!.value;

        if(pw !== cfPw) {
            setStatusInfo("Passwords do not match.");
            return;
        }

        const request = await createUser({username: user, password: pw});

        if("error" in request) {
            setStatusInfo(request.error);
        } else {
            router.replace(request.redirect || redirect);
            router.refresh();
        }
    }
}
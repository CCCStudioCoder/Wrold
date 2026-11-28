'use client'

import {useEffect, useRef, useState} from "react";
import {useRouter} from "next/navigation";
import {useAPI} from "@/app/util/client";
import {GITHUB_APP_REDIRECT} from "@/app/util/shared";
import {deleteUser, getCurrentUser, updateSession, updateUser} from "@/app/util/server";

export default function Settings() {
    const userRef = useRef<HTMLInputElement>(null);
    const newPwRef = useRef<HTMLInputElement>(null);
    const oldPwRef = useRef<HTMLInputElement>(null);
    const cfPwRef = useRef<HTMLInputElement>(null);

    const router = useRouter();

    const [statusInfo, setStatusInfo] = useState("");
    const [deletePopup, setDeletePopup] = useState(false);

    const [UserProvider, user] = useAPI("/settings", getCurrentUser);

    useEffect(() => {
        if(user) document.title = user.pseudo + "'s settings";
    }, [user]);

    return (
        <div>
            <h1>Account settings</h1>
            <section>
                <h2>User name</h2>
                <UserProvider width={500} height={500}>
                    {user => <input type="text" ref={userRef} value={user!.pseudo}/>}
                </UserProvider>
            </section>
            <fieldset>
                <h2>Password</h2>
                <label htmlFor="oPw">Old password</label>
                <input type="password" name="oPw" ref={oldPwRef} />
                <label htmlFor="nPw">New password</label>
                <input type="password" name="nPw" ref={newPwRef} />
            </fieldset>
            {statusInfo && <p role="status" className={`my-3 rounded-xl border px-4 py-3 text-sm font-medium ${statusInfo.startsWith("Error:") ? "border-red-600/30 bg-red-600/10 text-red-700 dark:text-red-300" : "border-primary/20 bg-emph-bg/40 text-primary"}`}>{statusInfo}</p>}
            <fieldset>
                <a href={GITHUB_APP_REDIRECT}>Connect to GitHub app</a>
                <button onClick={updateSettings}>Save</button>
                <button onClick={router.refresh}>Abort</button>
            </fieldset>
            <fieldset>
                <button onClick={() => session(true)}>Reset session</button>
                <button onClick={() => session(false)}>Log out</button>
                <button onClick={() => setDeletePopup(true)}>Delete account</button>
            </fieldset>
            {deletePopup && (
                <div>
                    <p>Do you really want to delete your account? Enter your password to confirm.</p>
                    <input type="password" name="confirmPw" ref={cfPwRef} />
                    <button onClick={() => setDeletePopup(false)}>Cancel</button>
                    <button onClick={deleteAccount}>Confirm</button>
                </div>
            )}
        </div>
    );

    async function updateSettings() {
        const result = await updateUser({
            pseudo: userRef.current!.value,
            oldPassword: oldPwRef.current!.value || undefined,
            newPassword: newPwRef.current!.value || undefined,
        });

        if ("error" in result) {
            setStatusInfo("Error: " + result.error);
        } else {
            setStatusInfo("Settings successfully updated!");
        }
    }

    async function session(recreate: boolean) {
        const result = await updateSession(recreate);

        if ("error" in result) {
            setStatusInfo("Error: " + result.error);
        } else {
            router.refresh();
        }
    }

    async function deleteAccount() {
        const result = await deleteUser({password: cfPwRef.current!.value});

        if("error" in result) {
            setStatusInfo("Error: " + result.error);
            setDeletePopup(false);
        } else {
            router.replace("/");
            router.refresh();
        }
    }
}
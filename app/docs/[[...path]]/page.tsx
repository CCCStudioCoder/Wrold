import {Suspense} from "react";
import {Loading} from "@/app/util/components";

export default function DocsHome() {
    return (
        <Suspense fallback={<Loading width={500} height={500} />}>

        </Suspense>
    );
}
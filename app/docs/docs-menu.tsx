"use client";

import {useRouter} from "next/navigation";
import BranchedMenu, {type BranchedMenuChild, type BranchedMenuItem} from "@/app/components/BranchedMenu";
import Sidebar from "@/docs/sidebar.json";

type SidebarItem = string | {
    name: string;
    content: SidebarItem[];
};

const sidebar = Sidebar as {content: SidebarItem[]};

function toUrlSegment(name: string) {
    return encodeURIComponent(name.replace(/ /g, "_"));
}

function toHref(segments: string[]) {
    return segments.length
        ? `/docs/${segments.map(toUrlSegment).join("/")}`
        : "/docs";
}

function getChildren(items: SidebarItem[], parent: string[] = []): BranchedMenuChild[] {
    const children = items.flatMap(item => {
        if (typeof item === "string") {
            const segments = item === "index" ? parent : [...parent, item];
            const label = item === "index" ? "Overview" : item;
            return [{value: toHref(segments), label}];
        }

        const segments = [...parent, item.name];
        return item.content.length
            ? getChildren(item.content, segments)
            : [{value: toHref(segments), label: "Overview"}];
    });

    return children.length ? children : [{value: toHref(parent), label: "Overview"}];
}

const menuItems: BranchedMenuItem[] = [
    {label: "Overview", value: "/docs"},
    ...sidebar.content.flatMap(item => {
        if (typeof item === "string") return [];

        const segments = [item.name];
        return [{
            label: item.name,
            children: getChildren(item.content, segments)
        }];
    })
];

export default function DocsMenu({pathname}: {pathname: string}) {
    const router = useRouter();
    const activeSection = menuItems.findIndex(
        item => item.children?.some(child => child.value === pathname)
    );

    return (
        <BranchedMenu
            key={pathname}
            items={menuItems}
            defaultOpen={activeSection}
            defaultActive={pathname}
            onSelect={value => router.push(value)}
            color="var(--foreground)"
            accentColor="var(--emphasis)"
            lineColor="color-mix(in srgb, var(--foreground) 20%, transparent)"
            width={220}
        />
    );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Today" },
  { href: "/search", label: "Research" },
  { href: "/story", label: "Story" },
] as const;

export default function NavTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="flex rounded-full bg-raised/70 p-0.5">
      {TABS.map((t) => {
        const active = t.href === "/" ? path === "/" : path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`press rounded-full px-4 py-1.5 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-accent ${
              active ? "bg-card text-fg shadow-[0_1px_3px_rgb(0_0_0/0.12)] dark:bg-glass-thumb" : "text-fg-2 hover:text-fg"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

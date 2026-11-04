"use client";

import { Scissors, Shirt, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { TRYON_ENABLED } from "@/lib/tryon";

const LINKS = [
  { href: "/", label: "Coiffures", Icon: Scissors },
  ...(TRYON_ENABLED ? [{ href: "/essayage", label: "Essayage", Icon: Shirt }] : []),
  { href: "/a-propos", label: "À propos", Icon: UserRound },
];

export function SiteNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Sections" className="px-4 pb-3">
      <ul className="flex gap-1 rounded-full bg-ink-900 p-1 ring-1 ring-ink-800">
        {LINKS.map(({ href, label, Icon }) => {
          const current = pathname === href;
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className="tap flex h-9 items-center justify-center gap-1.5 rounded-full text-sm font-medium text-ink-400 hover:text-white aria-[current=page]:bg-ink-200 aria-[current=page]:text-ink-950"
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { LogoMark } from "@/components/ui/logo";
import { CompassIcon, HomeIcon, PieIcon, ProfileIcon } from "./nav-icons";

const tabs = [
  { href: "/home", label: "Home", Icon: HomeIcon },
  { href: "/explore", label: "Explore", Icon: CompassIcon },
  { href: "/ask", label: "Ask AI", Icon: null },
  { href: "/portfolio", label: "Portfolio", Icon: PieIcon },
  { href: "/profile", label: "Profile", Icon: ProfileIcon },
] as const;

/** Figma "Nav bar": five tabs with the raised Ask AI button in the middle. */
export function BottomNav() {
  const path = usePathname();
  if (path === "/notifications" || path === "/gift" || path === "/profile/reset-pin" || path === "/profile/set-pin" || path.startsWith("/funding/")) return null; // Figma: no nav bar on these
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:max-w-[430px]"
    >
      <ul className="grid grid-cols-5">
        {tabs.map(({ href, label, Icon }) => {
          const active = path === href || path.startsWith(`${href}/`) || (href === "/portfolio" && path === "/activity");
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "flex h-[68px] flex-col items-center justify-end gap-1 pb-2.5 text-[11.5px] font-semibold",
                  active ? "text-navy" : "text-ink-subtle",
                )}
              >
                {Icon ? (
                  <span className={clsx("grid size-9 place-items-center rounded-full", active && "bg-mint-100")}>
                    <Icon className="size-[22px]" />
                  </span>
                ) : (
                  <span className="-mt-6 grid size-[52px] place-items-center rounded-full bg-navy shadow-[0_6px_16px_rgba(3,25,61,0.25)] ring-4 ring-white">
                    <LogoMark className="size-7" />
                  </span>
                )}
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

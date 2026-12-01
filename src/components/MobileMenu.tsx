"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import ActiveNavLink from "./ActiveNavLink";
import { getActiveNavigationHref, type NavigationGroup } from "@/lib/navigation";

type Props = {
  navGroups: NavigationGroup[];
  accountContent: React.ReactNode;
  cta: React.ReactNode;
};

export default function MobileMenu({ navGroups, accountContent, cta }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeHref = getActiveNavigationHref(navGroups, pathname, searchParams.toString());

  // Đóng menu tự động khi chuyển trang (tránh việc nội dung không load vì onClick can thiệp đến next/link)
  useEffect(() => {
    setIsOpen(false);
    setOpenGroup(null);
  }, [pathname]);

  return (
    <div className="relative xl:hidden">
      <button
        type="button"
        className="btn-ghost btn-sm cursor-pointer list-none whitespace-nowrap rounded-full text-lg"
        aria-expanded={isOpen}
        aria-haspopup="true"
        onClick={() => {
          setIsOpen((prev) => !prev);
          setOpenGroup(null);
        }}
      >
        <span aria-hidden="true">☰</span> Menu
      </button>
      <div
        className={`absolute right-0 mt-3 flex w-72 flex-col gap-3 rounded-3xl border border-ink/5 bg-white p-5 shadow-[0_20px_50px_-20px_rgba(30,42,74,0.35)] transition-all duration-300 ease-out ${
          isOpen
            ? "visible z-50 translate-y-0 scale-100 opacity-100"
            : "invisible pointer-events-none translate-y-2 scale-95 opacity-0"
        }`}
      >
        {navGroups.map((group) => {
          const isGroupOpen = openGroup === group.label;
          const panelId = `mobile-menu-${group.label.toLowerCase().replace(/\s+/g, "-")}`;

          return (
            <div key={group.label} className="rounded-xl">
              <button
                type="button"
                aria-expanded={isGroupOpen}
                aria-controls={panelId}
                onClick={() => setOpenGroup((current) => current === group.label ? null : group.label)}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left font-display text-lg font-bold"
              >
                {group.label}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="none"
                  className={`h-4 w-4 transition-transform duration-200 ${isGroupOpen ? "rotate-180" : ""}`}
                >
                  <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <div
                id={panelId}
                aria-hidden={!isGroupOpen}
                inert={!isGroupOpen}
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                  isGroupOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="overflow-hidden">
                  <div className="ml-3 flex flex-col gap-1 border-l border-ink/10 pl-2">
                    {group.items.map((item) => (
                      <ActiveNavLink
                        key={item.href}
                        href={item.href}
                        activeOverride={activeHref === item.href}
                        onClick={() => {
                          setIsOpen(false);
                          setOpenGroup(null);
                        }}
                        className="rounded-lg px-3 py-2 text-sm font-bold"
                      >
                        {item.label}
                      </ActiveNavLink>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <hr className="border-ink/10" />
        <div className="flex flex-col gap-3">{accountContent}</div>
        {cta}
      </div>
    </div>
  );
}

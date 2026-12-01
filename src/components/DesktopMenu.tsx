"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import ActiveNavLink from "./ActiveNavLink";
import { getActiveNavigationHref, type NavigationGroup } from "@/lib/navigation";

export default function DesktopMenu({ navGroups }: { navGroups: NavigationGroup[] }) {
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeHref = getActiveNavigationHref(navGroups, pathname, searchParams.toString());

  useEffect(() => {
    function closeOnOutsideClick(event: PointerEvent) {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) {
        setOpenGroup(null);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      const openButton = menuRef.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]');
      setOpenGroup(null);
      openButton?.focus();
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <div ref={menuRef} className="flex items-center gap-1">
      {navGroups.map((group) => {
        const isOpen = openGroup === group.label;
        const panelId = `desktop-menu-${group.label.toLowerCase().replace(/\s+/g, "-")}`;

        return (
          <div key={group.label} className="relative">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpenGroup((current) => current === group.label ? null : group.label)}
              className="flex items-center gap-2 rounded-full px-3 py-2 font-display text-base font-bold text-ink transition-colors hover:bg-scratch-50 hover:text-scratch-700 2xl:px-4 2xl:text-lg"
            >
              {group.label}
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className={`h-3.5 w-3.5 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
              >
                <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <div
              id={panelId}
              aria-hidden={!isOpen}
              className={`absolute left-0 top-full z-50 mt-2 flex w-60 origin-top flex-col gap-1 rounded-2xl border border-ink/10 bg-white p-2 shadow-[0_20px_50px_-20px_rgba(30,42,74,0.35)] transition-[opacity,transform,visibility] duration-200 ease-out ${
                isOpen
                  ? "visible translate-y-0 opacity-100"
                  : "invisible -translate-y-1.5 opacity-0"
              }`}
            >
              {group.items.map((item) => (
                <ActiveNavLink
                  key={item.href}
                  href={item.href}
                  activeOverride={activeHref === item.href}
                  onClick={() => setOpenGroup(null)}
                  className="rounded-xl px-3 py-2 text-sm font-bold"
                >
                  {item.label}
                </ActiveNavLink>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

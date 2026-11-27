"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import ActiveNavLink from "./ActiveNavLink";

type NavItem = {
  href: string;
  label: string;
};

type Props = {
  navItems: NavItem[];
  accountContent: React.ReactNode;
  cta: React.ReactNode;
};

export default function MobileMenu({ navItems, accountContent, cta }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  // Đóng menu tự động khi chuyển trang (tránh việc nội dung không load vì onClick can thiệp đến next/link)
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  return (
    <div className="relative xl:hidden">
      <button
        type="button"
        className="btn-ghost btn-sm cursor-pointer list-none whitespace-nowrap rounded-full text-lg"
        aria-expanded={isOpen}
        aria-haspopup="true"
        onClick={() => setIsOpen((prev) => !prev)}
      >
        ☰ Menu
      </button>
      <div
        className={`absolute right-0 mt-3 flex w-72 flex-col gap-3 rounded-3xl border border-ink/5 bg-white p-5 shadow-[0_20px_50px_-20px_rgba(30,42,74,0.35)] transition-all duration-300 ease-out ${
          isOpen
            ? "opacity-100 scale-100 translate-y-0"
            : "opacity-0 scale-95 translate-y-2 pointer-events-none"
        }`}
      >
        {navItems.map((n) => (
          <ActiveNavLink
            key={n.href}
            href={n.href}
            className="whitespace-nowrap rounded-lg px-3 py-2 font-display text-lg font-bold"
          >
            {n.label}
          </ActiveNavLink>
        ))}
        <hr className="border-ink/10" />
        <div className="flex flex-col gap-3">{accountContent}</div>
        {cta}
      </div>
    </div>
  );
}

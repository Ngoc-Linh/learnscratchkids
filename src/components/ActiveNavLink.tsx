"use client";

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type Props = {
  href: string;
  children: ReactNode;
  className?: string;
  activeClassName?: string;
  inactiveClassName?: string;
  activeOverride?: boolean;
  onClick?: () => void;
};

export default function ActiveNavLink({
  href,
  children,
  className = "",
  activeClassName = "bg-scratch-50 text-scratch-700 ring-1 ring-scratch-200",
  inactiveClassName = "text-ink hover:text-scratch-700",
  activeOverride,
  onClick,
}: Props) {
  const pathname = usePathname();
  const hrefPath = href.split(/[?#]/, 1)[0];
  const active = activeOverride ?? (pathname === hrefPath || pathname.startsWith(`${hrefPath}/`));

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={`transition-colors duration-200 ${className} ${active ? activeClassName : inactiveClassName}`}
    >
      {children}
    </Link>
  );
}

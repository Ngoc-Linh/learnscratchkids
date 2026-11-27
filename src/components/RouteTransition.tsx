"use client";

import type { ReactNode } from "react";

export default function RouteTransition({ children }: { children: ReactNode }) {
  return <div className="route-transition">{children}</div>;
}

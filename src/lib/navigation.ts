export type NavigationLink = {
  href: string;
  label: string;
};

export type NavigationGroup = {
  href: string;
  label: string;
  items: NavigationLink[];
};

export const NAV_GROUPS: NavigationGroup[] = [
  {
    href: "/san-pham",
    label: "Scratch",
    items: [
      { href: "/san-pham", label: "Sản phẩm học viên" },
      { href: "/khoa-hoc?track=scratch#danh-sach-khoa-hoc", label: "Khóa học Scratch" },
    ],
  },
  {
    href: "/dau-truong",
    label: "Python",
    items: [
      { href: "/dau-truong", label: "Đấu trường" },
      { href: "/dau-truong?tab=bai-tap", label: "Bài tập" },
      { href: "/khoa-hoc?track=python#danh-sach-khoa-hoc", label: "Khóa học Python" },
      { href: "/dau-truong?tab=runner", label: "Trình chạy code" },
    ],
  },
  {
    href: "/de-thi",
    label: "Đề thi",
    items: [
      { href: "/de-thi", label: "Tin học trẻ" },
      { href: "/de-thi/on-thi", label: "Đề ôn thi Tin học trẻ" },
    ],
  },
];

export function getActiveNavigationHref(
  navGroups: NavigationGroup[],
  pathname: string,
  search: string,
): string | undefined {
  const searchParams = new URLSearchParams(search);
  const matches = navGroups.flatMap((group) =>
    group.items.flatMap((item) => {
      const target = new URL(item.href, "https://scratchkids.invalid");
      const pathMatches =
        pathname === target.pathname || pathname.startsWith(`${target.pathname}/`);
      const queryMatches = [...target.searchParams].every(
        ([key, value]) => searchParams.get(key) === value,
      );

      return pathMatches && queryMatches
        ? [{ href: item.href, pathLength: target.pathname.length, queryCount: target.searchParams.size }]
        : [];
    }),
  );

  return matches
    .sort((a, b) => b.pathLength - a.pathLength || b.queryCount - a.queryCount)[0]
    ?.href;
}

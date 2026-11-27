import { db, isDatabaseConfigured } from "@/lib/db";
import { handler, json } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  if (!isDatabaseConfigured()) return json({ leaderboard: [] });

  const totals = await db.pythonArenaSubmission.groupBy({
    by: ["userId"],
    _sum: { score: true, elapsedMs: true },
    _count: { _all: true },
  });
  const ranked = totals
    .filter((entry) => (entry._sum.score ?? 0) > 0)
    .sort((a, b) =>
      (b._sum.score ?? 0) - (a._sum.score ?? 0) ||
      (a._sum.elapsedMs ?? 0) - (b._sum.elapsedMs ?? 0),
    )
    .slice(0, 50);
  if (ranked.length === 0) return json({ leaderboard: [] });

  const users = await db.user.findMany({
    where: { id: { in: ranked.map((entry) => entry.userId) }, isActive: true },
    select: { id: true, name: true },
  });
  const names = new Map(users.map((user) => [user.id, user.name]));
  const activeRanked = ranked.filter((entry) => names.has(entry.userId));
  const leaderboard = activeRanked.map((entry, index) => ({
      rank: index + 1,
      name: names.get(entry.userId) ?? "Học viên",
      score: entry._sum.score ?? 0,
      elapsedMs: entry._sum.elapsedMs ?? 0,
      solvedCount: entry._count._all,
  }));

  return json({ leaderboard });
});

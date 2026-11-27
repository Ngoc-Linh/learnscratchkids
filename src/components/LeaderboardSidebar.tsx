"use client";

import Link from "next/link";

type LeaderboardEntry = {
  rank: number;
  name: string;
  score: number;
  elapsedMs: number;
  solvedCount: number;
};

type Props = {
  leaderboard: LeaderboardEntry[];
  loading: boolean;
  error: string;
};

const MEDALS = ["🥇", "🥈", "🥉"];

function formatDuration(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

export default function LeaderboardSidebar({ leaderboard, loading, error }: Props) {
  if (loading) {
    return (
      <aside className="card !p-4 sm:!p-6 space-y-4">
        <h2 className="text-xl font-display font-extrabold">Bảng xếp hạng</h2>
        <p className="py-4 text-center text-ink/60" role="status">
          Đang tải bảng xếp hạng...
        </p>
      </aside>
    );
  }

  if (error) {
    return (
      <aside className="card !p-4 sm:!p-6 space-y-4">
        <h2 className="text-xl font-display font-extrabold">Bảng xếp hạng</h2>
        <p className="alert-error" role="alert">
          {error}
        </p>
      </aside>
    );
  }

  if (leaderboard.length === 0) {
    return (
      <aside className="card !p-4 sm:!p-6 space-y-4">
        <h2 className="text-xl font-display font-extrabold">Bảng xếp hạng</h2>
        <p className="rounded-2xl bg-ink/5 p-6 text-center text-ink/60">
          Chưa có học sinh nào nộp bài đạt điểm.
        </p>
      </aside>
    );
  }

  return (
    <aside className="card !p-4 sm:!p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-amber-600">
            🏆 Thành tích
          </p>
          <h2 className="mt-1 text-xl font-display font-extrabold">Bảng xếp hạng</h2>
        </div>
        <Link
          href="/dau-truong?tab=leaderboard"
          className="text-xs font-bold text-scratch-700 underline"
        >
          Xem đầy đủ
        </Link>
      </div>

      <ol className="divide-y divide-ink/10">
        {leaderboard.map((entry) => {
          const isTop3 = entry.rank <= 3;
          const medal = MEDALS[entry.rank - 1];
          return (
            <li
              key={`${entry.rank}-${entry.name}`}
              className={`flex items-center gap-3 px-3 py-3 rounded-xl transition ${
                isTop3
                  ? entry.rank === 1
                    ? "bg-amber-50 border border-amber-100"
                    : entry.rank === 2
                    ? "bg-slate-50 border border-slate-200"
                    : "bg-orange-50 border border-orange-100"
                  : "hover:bg-white/50"
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-[5rem]">
                <span
                  className={`font-display font-extrabold ${
                    isTop3
                      ? entry.rank === 1
                        ? "text-amber-700"
                        : entry.rank === 2
                        ? "text-slate-700"
                        : "text-orange-700"
                      : "text-ink/60"
                  }`}
                >
                  {isTop3 ? medal : entry.rank}
                </span>
                <span className="font-display font-bold truncate">{entry.name}</span>
              </div>
              <div className="ml-auto flex flex-col items-end gap-1 text-right">
                <span className="font-extrabold text-ink">{entry.score} điểm</span>
                <span className="text-xs text-ink/50">
                  {entry.solvedCount} bài · {formatDuration(entry.elapsedMs / 1000)}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

import { formatDate } from "@/lib/client";

type Props = {
  needsMigration?: boolean;
  submissions: {
    id: string;
    createdAt: Date;
    type: "SCRATCH_LINK" | "PYTHON_FILE";
    scratchUrl: string | null;
    fileName: string | null;
    note: string | null;
    user: { name: string; phone: string | null };
    examFile: { title: string; board: string; year: number } | null;
    practiceExam: { title: string; sequence: number } | null;
  }[];
};

export default function AdminTeenExamSubmissions({ submissions, needsMigration = false }: Props) {
  return (
    <div className="space-y-3">
      {needsMigration && (
        <p role="alert" className="alert-error">
          Chưa có bảng lưu bài nộp trong cơ sở dữ liệu. Cấu hình <code>DIRECT_URL</code> rồi chạy <code>npx prisma migrate deploy</code>.
        </p>
      )}
      {submissions.length === 0 ? (
        <p className="card text-ink/60">Chưa có bài nộp đề thi.</p>
      ) : submissions.map((submission) => {
        const examTitle = submission.examFile
          ? `${submission.examFile.title} · Bảng ${submission.examFile.board} ${submission.examFile.year}`
          : `Đề số ${submission.practiceExam?.sequence ?? ""}: ${submission.practiceExam?.title ?? "Đề ôn thi"}`;

        return (
          <article key={submission.id} className="card !p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-ink/55">
                  {formatDate(submission.createdAt.toISOString())} · {submission.type === "SCRATCH_LINK" ? "Link Scratch" : "File Python"}
                </p>
                <h3 className="mt-1 text-lg">{examTitle}</h3>
                <p className="mt-1 text-sm">
                  Học viên: <b>{submission.user.name}</b>
                  {submission.user.phone ? ` · ${submission.user.phone}` : ""}
                </p>
              </div>
              {submission.type === "SCRATCH_LINK" && submission.scratchUrl ? (
                <a
                  href={submission.scratchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-scratch-700 underline"
                >
                  Mở dự án Scratch ↗
                </a>
              ) : (
                <a
                  href={`/api/admin/teen-exam-submissions/${submission.id}/file`}
                  className="font-bold text-scratch-700 underline"
                  download={submission.fileName ?? undefined}
                >
                  Tải {submission.fileName || "file .py"} ↓
                </a>
              )}
            </div>
            {submission.note && (
              <p className="mt-3 rounded-xl bg-ink/5 p-3 text-sm text-ink/75">
                Ghi chú: {submission.note}
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}

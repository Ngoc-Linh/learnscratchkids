import Link from "next/link";
import type { ExamFileRecord, PracticeExamRecord } from "@/lib/exam-file-types";
import { boardHref, TEEN_EXAM_BOARDS, type TeenExamBoard } from "@/lib/teen-exams";

type Props = {
  title: string;
  board: TeenExamBoard | null;
  files: ExamFileRecord[];
  mode?: "boards" | "practice";
  practiceExams?: PracticeExamRecord[];
  activePracticeExamId?: string | null;
  children: React.ReactNode;
};

export default function TeenExamLayout({
  title,
  board,
  files,
  mode = "boards",
  practiceExams = [],
  activePracticeExamId = null,
  children,
}: Props) {
  const isPracticeMode = mode === "practice";

  return (
    <div className="teen-exam-layout">
      <aside className="teen-exam-sidebar">
        <Link href={isPracticeMode ? "/de-thi/on-thi" : "/de-thi"} className="teen-exam-brand">
          {isPracticeMode ? "Đề ôn thi Tin học trẻ" : "Tin học trẻ"}
        </Link>
        <Link
          href={isPracticeMode ? "/de-thi/on-thi" : "/de-thi"}
          aria-current={isPracticeMode ? (!activePracticeExamId ? "page" : undefined) : (!board ? "page" : undefined)}
          className={`teen-exam-sidebar-link ${
            (isPracticeMode ? !activePracticeExamId : !board) ? "is-active" : ""
          }`}
        >
          <span aria-hidden="true">⌂</span> {isPracticeMode ? "Giới thiệu bộ đề" : "Giới thiệu"}
        </Link>
        {isPracticeMode ? (
          <>
            <p className="teen-exam-sidebar-caption">DANH SÁCH ĐỀ</p>
            <nav aria-label="Bộ đề ôn thi Tin học trẻ" className="teen-exam-board-list">
              {practiceExams.map((exam) => {
                const active = activePracticeExamId === exam.id;
                return (
                  <Link
                    key={exam.id}
                    href={`/de-thi/on-thi/${exam.id}`}
                    aria-current={active ? "page" : undefined}
                    className={`teen-exam-sidebar-link ${active ? "is-active" : ""}`}
                  >
                    <span aria-hidden="true">▤</span> Đề số {exam.sequence}
                  </Link>
                );
              })}
            </nav>
          </>
        ) : (
          <>
            <p className="teen-exam-sidebar-caption">ĐỀ THI THEO BẢNG</p>
            <nav aria-label="Các bảng thi Tin học trẻ" className="teen-exam-board-list">
              {TEEN_EXAM_BOARDS.map((item) => {
                const active = board?.id === item.id;
                const href = boardHref(item.id);
                const boardFiles = files.filter((file) => file.board === item.id);
                const years = Array.from(new Set(boardFiles.map((file) => file.year))).sort((a, b) => b - a);

                return (
                  <div key={item.id} className={active && years.length > 0 ? "teen-exam-board-item-expanded" : ""}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={`teen-exam-sidebar-link ${active ? "is-active" : ""}`}
                    >
                      <span aria-hidden="true">▤</span> Đề thi {item.title}
                      <span className="teen-exam-board-code">{item.id}</span>
                    </Link>
                    {active && years.length > 0 && (
                      <div className="teen-exam-year-list">
                        {years.map((year) => {
                          const yearFiles = boardFiles.filter((file) => file.year === year);
                          return (
                            <details key={year} open={year === years[0]}>
                              <summary>{year}</summary>
                              {yearFiles.map((file) => (
                                <Link key={file.id} href={`/de-thi/tai-lieu/${file.id}`} className="teen-exam-year-link">
                                  {file.province}
                                </Link>
                              ))}
                            </details>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
          </>
        )}
      </aside>

      <div className="teen-exam-main">
        <header className="teen-exam-page-heading">
          <div className="teen-exam-heading-inner">
            <p>{isPracticeMode ? "ĐỀ ÔN THI TIN HỌC TRẺ · SCRATCHKIDS" : "TIN HỌC TRẺ · SCRATCHKIDS"}</p>
            <h1>{title}</h1>
          </div>
        </header>
        <section className="teen-exam-page-body">
          <article className="teen-exam-paper">{children}</article>
        </section>
      </div>
    </div>
  );
}

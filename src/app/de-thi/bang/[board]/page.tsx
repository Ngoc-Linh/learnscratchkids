import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import TeenExamLayout from "@/components/TeenExamLayout";
import { listPublishedExamFiles } from "@/lib/exam-files";
import { boardHref, getTeenExamBoard } from "@/lib/teen-exams";

export const dynamic = "force-dynamic";
export const dynamicParams = true;

type Props = { params: Promise<{ board: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board: boardSlug } = await params;
  const board = getTeenExamBoard(boardSlug);
  if (!board) return { title: "Không tìm thấy bảng thi" };
  return {
    title: `Đề thi ${board.title} | Tin học trẻ ScratchKids`,
    description: board.summary,
    alternates: { canonical: boardHref(board.id) },
  };
}

export default async function TeenExamBoardPage({ params }: Props) {
  const { board: boardSlug } = await params;
  const board = getTeenExamBoard(boardSlug);
  if (!board) notFound();

  const files = (await listPublishedExamFiles()).filter((file) => file.board === board.id);

  return (
    <TeenExamLayout title={board.title} board={board} files={files}>
      <p className="teen-exam-lead">{board.summary}</p>

      <section className="teen-exam-section">
        <h2>Thông tin bảng thi</h2>
        <dl className="teen-exam-facts">
          <div><dt>Đối tượng</dt><dd>{board.audience}</dd></div>
          <div><dt>Nội dung</dt><dd>{board.category}</dd></div>
          <div><dt>Hình thức</dt><dd>{board.format}</dd></div>
        </dl>
        <p className="teen-exam-muted">
          Đây là thông tin khái quát để định hướng ôn tập. Hãy đối chiếu thể lệ và đề bài chính thức của từng năm trước khi dự thi.
        </p>
      </section>

      <section className="teen-exam-section">
        <div className="teen-exam-section-heading">
          <div>
            <h2>Đề thi đã đăng</h2>
            <p>Đề được quản trị viên công khai sẽ xuất hiện tại đây.</p>
          </div>
          <span className="teen-exam-count">{files.length} đề</span>
        </div>

        {files.length > 0 ? (
          <div className="teen-exam-paper-list">
            {files.map((file) => (
              <article key={file.id} className="teen-exam-paper-card">
                <div>
                  <p className="teen-exam-card-code">{file.year} · {file.province}</p>
                  <h3>{file.title}</h3>
                  <p>{file.fileName}</p>
                </div>
                <Link href={`/de-thi/tai-lieu/${file.id}`} className="teen-exam-read-link">Mở đề &amp; nộp bài →</Link>
              </article>
            ))}
          </div>
        ) : (
          <div className="teen-exam-empty">
            <span aria-hidden="true">📄</span>
            <h3>Chưa có đề thi được đăng cho bảng {board.id}</h3>
            <p>Khi quản trị viên tải lên và công khai file Word, đề thi sẽ xuất hiện tại đây.</p>
          </div>
        )}
      </section>

    </TeenExamLayout>
  );
}

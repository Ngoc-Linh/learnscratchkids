import type { Metadata } from "next";
import Link from "next/link";
import TeenExamLayout from "@/components/TeenExamLayout";
import { listPublishedPracticeExams } from "@/lib/exam-files";

export const metadata: Metadata = {
  title: "Đề ôn thi Tin học trẻ",
  description: "Giới thiệu bộ đề và danh sách đề ôn thi Tin học trẻ được ScratchKids cập nhật.",
  alternates: { canonical: "/de-thi/on-thi" },
};
export const dynamic = "force-dynamic";

export default async function ExamPracticePage() {
  const exams = await listPublishedPracticeExams();

  return (
    <TeenExamLayout title="Đề ôn thi Tin học trẻ" board={null} files={[]} mode="practice" practiceExams={exams}>
      <p className="teen-exam-lead">
        Bộ đề ôn thi giúp học sinh luyện cách đọc yêu cầu, phân tích bài toán và kiểm tra lời giải. Các đề được đánh số tự động theo thứ tự admin đăng tải.
      </p>

      <section className="teen-exam-section">
        <h2>Giới thiệu bộ đề</h2>
        <p>
          Chọn một đề trong danh sách để đọc nội dung trực tiếp trên trang hoặc tải file Word về luyện tập.
          Nội dung ôn tập không thay thế thể lệ và đề thi chính thức của ban tổ chức.
        </p>
      </section>

      <section className="teen-exam-section">
        <div className="teen-exam-section-heading">
          <div>
            <h2>Danh sách đề ôn thi</h2>
            <p>Các đề được admin công khai sẽ tự xuất hiện tại đây.</p>
          </div>
          <span className="teen-exam-count">{exams.length} đề</span>
        </div>

        {exams.length > 0 ? (
          <div className="teen-exam-paper-list">
            {exams.map((exam) => (
              <article key={exam.id} className="teen-exam-paper-card">
                <div>
                  <p className="teen-exam-card-code">ĐỀ SỐ {exam.sequence}</p>
                  <h3>{exam.title}</h3>
                  <p>{exam.fileName}</p>
                </div>
                <Link href={`/de-thi/on-thi/${exam.id}`} className="teen-exam-read-link">Mở đề &amp; nộp bài →</Link>
              </article>
            ))}
          </div>
        ) : (
          <div className="teen-exam-empty">
            <span aria-hidden="true">📄</span>
            <h3>Chưa có đề ôn thi được đăng</h3>
            <p>Khi admin tải file Word lên và công khai, đề sẽ xuất hiện trong danh sách này.</p>
          </div>
        )}
      </section>
    </TeenExamLayout>
  );
}

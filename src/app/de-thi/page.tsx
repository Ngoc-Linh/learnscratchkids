import type { Metadata } from "next";
import Link from "next/link";
import TeenExamLayout from "@/components/TeenExamLayout";
import { listPublishedExamFiles } from "@/lib/exam-files";
import { boardHref, TEEN_EXAM_BOARDS } from "@/lib/teen-exams";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Tin học trẻ - Thư viện đề thi theo bảng",
  description: "Tổng hợp thông tin và đề thi Tin học trẻ theo các bảng A, B, D1, M1 và M2.",
  alternates: { canonical: "/de-thi" },
};

export default async function TeenExamHomePage() {
  const files = await listPublishedExamFiles();

  return (
    <TeenExamLayout title="Tin học trẻ" board={null} files={files}>
      <p className="teen-exam-lead">
        Chuyên mục Tin học trẻ tổng hợp thông tin và đề thi theo từng bảng, giúp học sinh chọn đúng nội dung để luyện tập.
        Đề thi được đăng công khai sẽ có thể đọc trực tiếp trên website.
      </p>

      <section className="teen-exam-section">
        <h2>Hội thi Tin học trẻ</h2>
        <p>
          Các bảng thi có thể khác nhau về đối tượng, hình thức và yêu cầu sản phẩm. Thể lệ thay đổi theo từng năm,
          vì vậy hãy xem hướng dẫn chính thức của ban tổ chức trước khi dự thi.
        </p>
      </section>

      <section className="teen-exam-section">
        <h2>Các bảng thi</h2>
        <div className="teen-exam-table-wrap">
          <table className="teen-exam-table">
            <thead>
              <tr><th>Bảng</th><th>Đối tượng</th><th>Nội dung</th><th>Hình thức tham khảo</th></tr>
            </thead>
            <tbody>
              {TEEN_EXAM_BOARDS.map((board) => (
                <tr key={board.id}>
                  <td><Link href={boardHref(board.id)}><b>{board.id}</b></Link></td>
                  <td>{board.audience}</td>
                  <td>{board.category}</td>
                  <td>{board.format}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="teen-exam-section">
        <h2>Chọn bảng để xem đề</h2>
        <div className="teen-exam-board-cards">
          {TEEN_EXAM_BOARDS.map((board) => {
            const count = files.filter((file) => file.board === board.id).length;
            return (
              <Link key={board.id} href={boardHref(board.id)} className="teen-exam-board-card">
                <span className="teen-exam-card-code">BẢNG {board.id}</span>
                <h3>{board.title.replace(/^Bảng [A-Z0-9]+ - /, "")}</h3>
                <p>{board.summary}</p>
                <span className="teen-exam-card-count">{count} đề đã đăng · Xem bảng →</span>
              </Link>
            );
          })}
        </div>
      </section>

      <aside className="teen-exam-note">
        <b>Lưu ý:</b> Nội dung và thể thức cụ thể có thể thay đổi theo từng năm. Danh sách đề trên ScratchKids sẽ được cập nhật khi có tài liệu được công khai.
      </aside>
    </TeenExamLayout>
  );
}

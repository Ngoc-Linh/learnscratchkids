"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PracticeExamRecord } from "@/lib/exam-file-types";
import { formatExamFileSize } from "@/lib/exam-file-types";
import { sendJson } from "@/lib/client";

export default function AdminPracticeExams({ exams }: { exams: PracticeExamRecord[] }) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [updatingId, setUpdatingId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function uploadExam(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setUploading(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/practice-exams", {
        method: "POST",
        body: new FormData(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Không tải được đề ôn thi lên.");
      form.reset();
      setMessage("Đã tải đề ôn thi lên. Số đề được hệ thống tự tạo.");
      router.refresh();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Không tải được đề ôn thi lên.");
    } finally {
      setUploading(false);
    }
  }

  async function togglePublished(exam: PracticeExamRecord) {
    setUpdatingId(exam.id);
    setError("");
    setMessage("");
    try {
      const result = await sendJson(`/api/admin/practice-exams/${exam.id}`, "PATCH", {
        published: !exam.published,
      });
      if (!result.ok) {
        setError(result.data?.error ?? "Không cập nhật được trạng thái đề ôn thi.");
        return;
      }
      setMessage(exam.published ? "Đã chuyển đề sang bản nháp." : "Đã công khai đề ôn thi.");
      router.refresh();
    } catch {
      setError("Không thể kết nối để cập nhật đề ôn thi.");
    } finally {
      setUpdatingId("");
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={uploadExam} className="card grid gap-4 sm:grid-cols-2">
        <label>
          <span className="label">Tên đề ôn thi</span>
          <input name="title" required minLength={3} maxLength={180} className="input" placeholder="Ví dụ: Luyện tập vòng sơ khảo" />
        </label>
        <label>
          <span className="label">File Word .docx (tối đa 10 MB)</span>
          <input name="file" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required className="input text-base" />
        </label>
        <label className="flex items-center gap-2 self-end pb-3 text-sm font-bold">
          <input name="published" type="checkbox" value="true" defaultChecked className="h-4 w-4 accent-emerald-600" />
          Công khai ngay sau khi tải lên
        </label>
        <div className="sm:col-span-2">
          <button type="submit" disabled={uploading} className="btn-primary btn-sm">
            {uploading ? "Đang tải lên..." : "Tải đề ôn thi lên"}
          </button>
          {message && <p role="status" className="alert-ok mt-3">{message}</p>}
          {error && <p role="alert" className="alert-error mt-3">{error}</p>}
        </div>
      </form>

      <div className="card overflow-x-auto !p-0">
        <table className="w-full min-w-[46rem] text-left text-sm">
          <thead className="bg-ink/5">
            <tr>
              <th className="p-3">Số đề</th>
              <th className="p-3">Tên đề</th>
              <th className="p-3">File</th>
              <th className="p-3">Trạng thái</th>
              <th className="p-3">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {exams.length === 0 ? (
              <tr><td colSpan={5} className="p-4 text-center text-ink/60">Chưa có đề ôn thi tải lên.</td></tr>
            ) : exams.map((exam) => (
              <tr key={exam.id} className="border-t border-ink/10">
                <td className="p-3 font-bold">Đề số {exam.sequence}</td>
                <td className="p-3">{exam.title}</td>
                <td className="p-3">{exam.fileName}<br /><span className="text-xs text-ink/50">{formatExamFileSize(exam.fileSize)}</span></td>
                <td className="p-3">{exam.published ? "Công khai" : "Bản nháp"}</td>
                <td className="p-3">
                  <button
                    type="button"
                    disabled={updatingId === exam.id}
                    onClick={() => togglePublished(exam)}
                    className="font-bold text-scratch-700 underline disabled:opacity-50"
                  >
                    {updatingId === exam.id ? "Đang cập nhật..." : exam.published ? "Ẩn đề" : "Công khai"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import type { ExamFileRecord } from "@/lib/exam-file-types";
import { formatExamFileSize } from "@/lib/exam-file-types";
import { sendJson } from "@/lib/client";

type Props = { files: ExamFileRecord[] };

export default function AdminExamFiles({ files }: Props) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [updatingId, setUpdatingId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function uploadFile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setUploading(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/exam-files", {
        method: "POST",
        body: new FormData(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Không tải được file lên.");
      form.reset();
      setMessage("Đã tải đề thi lên.");
      router.refresh();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Không tải được file lên.");
    } finally {
      setUploading(false);
    }
  }

  async function togglePublished(file: ExamFileRecord) {
    setUpdatingId(file.id);
    setError("");
    setMessage("");
    const result = await sendJson(`/api/admin/exam-files/${file.id}`, "PATCH", {
      published: !file.published,
    });
    setUpdatingId("");
    if (!result.ok) {
      setError(result.data?.error ?? "Không cập nhật được trạng thái đề thi.");
      return;
    }
    setMessage(file.published ? "Đã chuyển đề sang bản nháp." : "Đã công khai đề thi.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={uploadFile} className="card grid gap-4 sm:grid-cols-2">
        <label>
          <span className="label">Tên đề thi</span>
          <input name="title" required minLength={3} maxLength={180} className="input" placeholder="Ví dụ: Vòng sơ khảo quốc gia" />
        </label>
        <label>
          <span className="label">File Word .docx (tối đa 10 MB)</span>
          <input name="file" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required className="input text-base" />
        </label>
        <label>
          <span className="label">Năm</span>
          <input name="year" type="number" min="2000" max="2100" defaultValue={new Date().getFullYear()} required className="input" />
        </label>
        <label>
          <span className="label">Bảng thi</span>
          <select name="board" defaultValue="B" className="input">
            <option value="A">Bảng A</option>
            <option value="B">Bảng B</option>
            <option value="D1">Bảng D1</option>
            <option value="M1">Bảng M1</option>
            <option value="M2">Bảng M2</option>
          </select>
        </label>
        <label>
          <span className="label">Tỉnh / thành phố</span>
          <input name="province" required minLength={2} maxLength={100} defaultValue="Toàn quốc" className="input" />
        </label>
        <label className="flex items-center gap-2 self-end pb-3 text-sm font-bold">
          <input name="published" type="checkbox" value="true" defaultChecked className="h-4 w-4 accent-emerald-600" />
          Công khai ngay sau khi tải lên
        </label>
        <div className="sm:col-span-2">
          <button type="submit" disabled={uploading} className="btn-primary btn-sm">
            {uploading ? "Đang tải lên..." : "Tải đề thi lên"}
          </button>
          {message && <p role="status" className="alert-ok mt-3">{message}</p>}
          {error && <p role="alert" className="alert-error mt-3">{error}</p>}
        </div>
      </form>

      <div className="card overflow-x-auto !p-0">
        <table className="w-full min-w-[54rem] text-left text-sm">
          <thead className="bg-ink/5">
            <tr>
              <th className="p-3">Đề thi</th>
              <th className="p-3">Bảng / Năm</th>
              <th className="p-3">File</th>
              <th className="p-3">Trạng thái</th>
              <th className="p-3">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {files.length === 0 ? (
              <tr><td colSpan={5} className="p-4 text-center text-ink/60">Chưa có đề thi tải lên.</td></tr>
            ) : files.map((file) => (
              <tr key={file.id} className="border-t border-ink/10">
                <td className="p-3"><b>{file.title}</b><br /><span className="text-ink/55">{file.province}</span></td>
                <td className="p-3">{file.board} · {file.year}</td>
                <td className="p-3">{file.fileName}<br /><span className="text-xs text-ink/50">{formatExamFileSize(file.fileSize)}</span></td>
                <td className="p-3">{file.published ? "Công khai" : "Bản nháp"}</td>
                <td className="p-3">
                  <button
                    type="button"
                    disabled={updatingId === file.id}
                    onClick={() => togglePublished(file)}
                    className="font-bold text-scratch-700 underline disabled:opacity-50"
                  >
                    {updatingId === file.id ? "Đang cập nhật..." : file.published ? "Ẩn đề" : "Công khai"}
                  </button>
                  {file.published && (
                    <Link href={`/de-thi/tai-lieu/${file.id}`} target="_blank" className="ml-3 font-bold text-scratch-700 underline">
                      Xem
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

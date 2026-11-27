"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type ExerciseGroupSummary = {
  id: string;
  title: string;
  sourceFile: string | null;
  createdAt: string;
  problemsCount: number;
};

type ImportResponse = {
  error?: string;
  group?: {
    title: string;
    problemsCount: number;
    problemsWithoutTestCases?: number;
  };
};

export default function PythonArenaImporter({ groups }: { groups: ExerciseGroupSummary[] }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [groupName, setGroupName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function importFile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!file) {
      setError("Vui lòng chọn file Word .docx.");
      return;
    }

    setUploading(true);
    setError("");
    setMessage("");
    const formData = new FormData();
    formData.set("file", file);
    formData.set("groupName", groupName);
    try {
      const response = await fetch("/api/admin/python-arena/import", { method: "POST", body: formData });
      const result = await response.json() as ImportResponse;
      if (!response.ok || !result.group) {
        setError(result.error ?? "Không thể nhập bài tập từ file Word.");
        return;
      }
      const missingCases = result.group.problemsWithoutTestCases ?? 0;
      setMessage(
        `Đã nhập nhóm “${result.group.title}” gồm ${result.group.problemsCount} bài.` +
        (missingCases ? ` ${missingCases} bài chưa có bảng testcase.` : ""),
      );
      setFile(null);
      setGroupName("");
      form.reset();
      router.refresh();
    } catch {
      setError("Không kết nối được máy chủ để nhập file Word.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={importFile} className="card space-y-4">
        <div>
          <h3 className="font-display text-2xl font-extrabold">Nhập bài tập từ Word</h3>
          <p className="mt-1 text-sm text-ink/60">
            Tải file .docx có tiêu đề dạng “Bài 1. ...”. Các bảng “Khi chạy đúng” sẽ được dùng làm testcase.
          </p>
        </div>
        <label className="block space-y-1 text-sm font-bold">
          Tên nhóm bài tập (không bắt buộc)
          <input
            value={groupName}
            onChange={(event) => setGroupName(event.target.value)}
            maxLength={120}
            className="input !text-base"
            placeholder="Mặc định lấy tên trong tài liệu"
          />
        </label>
        <label className="block space-y-1 text-sm font-bold">
          File bài tập Word (.docx, tối đa 5 MB)
          <input
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            disabled={uploading}
            className="input !text-base"
          />
        </label>
        {file && <p className="text-sm text-ink/60">Đã chọn: {file.name}</p>}
        {error && <p className="alert-error" role="alert">{error}</p>}
        {message && <p className="alert-ok" role="status">{message}</p>}
        <button type="submit" disabled={uploading || !file} className="btn-primary">
          {uploading ? "Đang đọc và nhập đề..." : "⬆ Nhập nhóm bài tập"}
        </button>
      </form>

      <div>
        <h3 className="mb-3 font-display text-2xl font-extrabold">Nhóm đã nhập ({groups.length})</h3>
        {groups.length === 0 ? (
          <p className="card text-ink/60">Chưa có nhóm bài tập Word nào.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {groups.map((group) => (
              <li key={group.id} className="card !p-4">
                <h4 className="font-display text-lg font-extrabold">{group.title}</h4>
                <p className="mt-1 text-sm text-ink/60">
                  {group.problemsCount} bài · {group.sourceFile ?? "File Word"} · {new Date(group.createdAt).toLocaleDateString("vi-VN")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

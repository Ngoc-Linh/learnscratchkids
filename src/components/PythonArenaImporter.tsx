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
  const [deletingGroupId, setDeletingGroupId] = useState<string | null>(null);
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

  async function removeGroup(id: string, title: string) {
    if (!window.confirm(`Bạn có chắc muốn xóa nhóm “${title}”? Tất cả bài trong nhóm sẽ bị xóa theo.`)) return;
    setDeletingGroupId(id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/python-arena/groups/${id}`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Không xóa được nhóm.");
      setMessage(`Đã xóa nhóm “${title}”.`);
      router.refresh();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Không xóa được nhóm.");
    } finally {
      setDeletingGroupId(null);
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
        <div className="bg-scratch-50 border border-scratch-200 rounded-xl p-4">
          <p className="text-sm font-bold text-scratch-700 mb-2">💡 Gợi ý định dạng file Word</p>
          <ul className="text-sm text-ink/65 space-y-1 list-disc pl-4">
            <li>Mỗi bài bắt đầu bằng tiêu đề: <b>Bài 1. Tên bài</b></li>
            <li>Nội dung đề bài viết bình thường sau tiêu đề.</li>
            <li>Gợi ý (nếu có) bắt đầu bằng dòng <b>Gợi ý:</b> và sẽ hiển thị cùng đề bài.</li>
            <li>Bảng “Khi chạy đúng” (cột Input / Output mong đợi) sẽ được chuyển thành testcase tự động.</li>
            <li>Tên nhóm mặc định lấy từ tiêu đề tài liệu, hoặc bạn có thể điền tên nhóm ở trên.</li>
          </ul>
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
          <section className="card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink/60">
                Tổng <b>{groups.length}</b> nhóm ·{" "}
                <b>{groups.reduce((sum, g) => sum + g.problemsCount, 0)}</b> bài
              </p>
              <button
                type="button"
                className="text-xs font-bold underline underline-offset-4 text-scratch-700 hover:text-scratch-900"
                onClick={() => router.refresh()}
              >
                Làm mới
              </button>
            </div>
            <ul className="divide-y divide-ink/10">
              {groups.map((group) => (
                <li key={group.id} className="py-4 flex flex-wrap items-center justify-between gap-3 sm:flex-nowrap">
                  <div>
                    <h4 className="font-display text-lg font-extrabold text-ink">{group.title}</h4>
                    <p className="text-sm text-ink/60">
                      {group.problemsCount} bài · {group.sourceFile ?? "File Word"} ·
                      {new Date(group.createdAt).toLocaleDateString("vi-VN")}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="btn-ghost btn-sm text-scratch-700 hover:text-scratch-900"
                      onClick={() => router.push(`/admin#python-arena-import`)}
                    >
                      Quản lý bài
                    </button>
                    <button
                      type="button"
                      disabled={deletingGroupId === group.id}
                      className="btn-ghost btn-sm !text-rose-700 hover:bg-rose-50"
                      onClick={() => removeGroup(group.id, group.title)}
                    >
                      {deletingGroupId === group.id ? "Đang xóa..." : "Xóa nhóm"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

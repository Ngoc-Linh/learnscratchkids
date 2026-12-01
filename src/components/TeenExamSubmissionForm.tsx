"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  examFileId?: string;
  practiceExamId?: string;
  returnTo: string;
  loggedIn: boolean;
};

type SubmissionType = "SCRATCH_LINK" | "PYTHON_FILE";

export default function TeenExamSubmissionForm({
  examFileId,
  practiceExamId,
  returnTo,
  loggedIn,
}: Props) {
  const router = useRouter();
  const [type, setType] = useState<SubmissionType>("SCRATCH_LINK");
  const [scratchUrl, setScratchUrl] = useState("");
  const [pythonFileName, setPythonFileName] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSubmitting(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/de-thi/submissions", {
        method: "POST",
        body: new FormData(form),
      });
      let result: { error?: string; message?: string };
      try {
        result = await response.json();
      } catch {
        throw new Error("Máy chủ chưa trả được kết quả nộp bài. Vui lòng thử lại.");
      }
      if (!response.ok) throw new Error(result.error ?? "Không thể nộp bài.");

      setMessage(result.message ?? "Đã nộp bài thành công.");
      setScratchUrl("");
      setPythonFileName("");
      setNote("");
      form.reset();
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Không thể nộp bài.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="teen-exam-section mt-8">
      <h2>Nộp bài dự thi</h2>
      <p>Đăng nhập để gửi bài làm gắn với tài khoản của con. Giáo viên sẽ xem bài trong trang quản trị.</p>

      {loggedIn ? (
        <form onSubmit={submit} className="mt-5 space-y-4">
          {examFileId && <input type="hidden" name="examFileId" value={examFileId} />}
          {practiceExamId && <input type="hidden" name="practiceExamId" value={practiceExamId} />}
          <input type="hidden" name="type" value={type} />

          <fieldset>
            <legend className="label">Cách nộp bài</legend>
            <div className="mt-2 flex flex-wrap gap-3">
              <label className={`flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-3 font-bold transition-colors ${type === "SCRATCH_LINK" ? "border-scratch-400 bg-scratch-50 text-scratch-800" : "border-ink/10 bg-white"}`}>
                <input
                  type="radio"
                  name="submissionMode"
                  checked={type === "SCRATCH_LINK"}
                  onChange={() => setType("SCRATCH_LINK")}
                />
                Chia sẻ link Scratch
              </label>
              <label className={`flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-3 font-bold transition-colors ${type === "PYTHON_FILE" ? "border-scratch-400 bg-scratch-50 text-scratch-800" : "border-ink/10 bg-white"}`}>
                <input
                  type="radio"
                  name="submissionMode"
                  checked={type === "PYTHON_FILE"}
                  onChange={() => setType("PYTHON_FILE")}
                />
                Tải file Python .py
              </label>
            </div>
          </fieldset>

          {type === "SCRATCH_LINK" ? (
            <label className="block">
              <span className="label">Link dự án Scratch</span>
              <input
                type="url"
                name="scratchUrl"
                value={scratchUrl}
                onChange={(event) => setScratchUrl(event.target.value)}
                required
                maxLength={500}
                className="input"
                placeholder="https://scratch.mit.edu/projects/..."
              />
              <span className="mt-1 block text-sm text-ink/55">Đặt dự án ở chế độ chia sẻ để giáo viên có thể xem.</span>
            </label>
          ) : (
            <label className="block">
              <span className="label">File bài làm Python (tối đa 1 MB)</span>
              <input
                type="file"
                name="file"
                accept=".py,text/x-python,text/plain"
                required
                disabled={type !== "PYTHON_FILE"}
                onChange={(event) => setPythonFileName(event.target.files?.[0]?.name ?? "")}
                className="input text-base"
              />
              {pythonFileName && <span className="mt-1 block text-sm text-ink/55">{pythonFileName}</span>}
            </label>
          )}

          <label className="block">
            <span className="label">Ghi chú cho giáo viên (không bắt buộc)</span>
            <textarea
              name="note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={500}
              rows={3}
              className="input"
              placeholder="Con muốn chia sẻ thêm điều gì về bài làm?"
            />
          </label>

          {error && <p role="alert" className="alert-error">{error}</p>}
          {message && <p role="status" className="alert-ok">{message}</p>}
          <button type="submit" disabled={submitting} className="btn-primary btn-sm">
            {submitting ? "Đang nộp bài..." : "Nộp bài"}
          </button>
        </form>
      ) : (
        <div className="mt-4 rounded-2xl bg-scratch-50 p-4">
          <p>Vui lòng đăng nhập để lưu bài nộp vào tài khoản học viên.</p>
          <Link
            href={`/dang-nhap?next=${encodeURIComponent(returnTo)}`}
            className="btn-primary btn-sm mt-3"
          >
            Đăng nhập để nộp bài
          </Link>
        </div>
      )}
    </section>
  );
}

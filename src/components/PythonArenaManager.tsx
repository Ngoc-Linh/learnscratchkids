"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PythonProblem, PythonTestCase } from "@/lib/python-arena";

type ManagedGroup = {
  id: string;
  title: string;
  problems: PythonProblem[];
};

type ManagedExam = {
  id: string;
  code: string;
  title: string;
  category: string;
  durationMinutes: number;
  problemIds: string[];
  description: string;
};

type ProblemForm = {
  code: string;
  title: string;
  category: string;
  difficulty: PythonProblem["difficulty"];
  points: string;
  description: string;
  hint: string;
  examples: string;
  starterCode: string;
  testCases: string;
  groupId: string;
};

type ExamForm = {
  code: string;
  title: string;
  category: string;
  durationMinutes: string;
  problemIds: string[];
  description: string;
};

// Nhóm bài tập (article) dùng cùng cấu trúc với kỳ thi.
type ManagedArticle = ManagedExam;
type ArticleForm = ExamForm;

const emptyProblem = (groupId: string): ProblemForm => ({
  code: "",
  title: "",
  category: "",
  difficulty: "Dễ",
  points: "10",
  description: "",
  hint: "",
  examples: "",
  starterCode: "",
  testCases: '[\n  { "input": "", "expected": "" }\n]',
  groupId,
});

const emptyExam = (): ExamForm => ({
  code: "",
  title: "",
  category: "",
  durationMinutes: "30",
  problemIds: [],
  description: "",
});

const emptyArticle = (): ArticleForm => emptyExam();

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export default function PythonArenaManager({
  groups,
  exams,
  articles,
}: {
  groups: ManagedGroup[];
  exams: ManagedExam[];
  articles: ManagedArticle[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"problems" | "exams" | "articles">("problems");
  const [problemId, setProblemId] = useState<string | null>(null);
  const [problemForm, setProblemForm] = useState<ProblemForm>(() => emptyProblem(groups[0]?.id ?? ""));
  const [examId, setExamId] = useState<string | null>(null);
  const [examForm, setExamForm] = useState<ExamForm>(emptyExam);
  const [articleId, setArticleId] = useState<string | null>(null);
  const [articleForm, setArticleForm] = useState<ArticleForm>(emptyArticle);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const problems = groups.flatMap((group) => group.problems);

  function editProblem(problem: PythonProblem, groupId: string) {
    setTab("problems");
    setProblemId(problem.id);
    setProblemForm({
      code: problem.code,
      title: problem.title,
      category: problem.category,
      difficulty: problem.difficulty,
      points: String(problem.points),
      description: problem.description,
      hint: problem.hint ?? "",
      examples: problem.examples.join("\n"),
      starterCode: problem.starterCode,
      testCases: JSON.stringify(problem.testCases, null, 2),
      groupId,
    });
    setError("");
    setMessage("");
  }

  function editExam(exam: ManagedExam) {
    setTab("exams");
    setExamId(exam.id);
    setExamForm({
      code: exam.code,
      title: exam.title,
      category: exam.category,
      durationMinutes: String(exam.durationMinutes),
      problemIds: exam.problemIds,
      description: exam.description,
    });
    setError("");
    setMessage("");
  }

  function editArticle(article: ManagedArticle) {
    setTab("articles");
    setArticleId(article.id);
    setArticleForm({
      code: article.code,
      title: article.title,
      category: article.category,
      durationMinutes: String(article.durationMinutes),
      problemIds: article.problemIds,
      description: article.description,
    });
    setError("");
    setMessage("");
  }

  async function saveProblem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      let testCases: PythonTestCase[];
      try {
        const parsed: unknown = JSON.parse(problemForm.testCases);
        if (!Array.isArray(parsed) || parsed.some((item) =>
          !item || typeof item !== "object" ||
          typeof item.input !== "string" || typeof item.expected !== "string",
        )) {
          throw new Error("Testcase cần là mảng JSON gồm các trường input và expected dạng chuỗi.");
        }
        testCases = parsed as PythonTestCase[];
      } catch (parseError) {
        throw new Error(getErrorMessage(parseError, "Testcase không phải JSON hợp lệ."));
      }
      const body = {
        ...problemForm,
        points: Number(problemForm.points),
        examples: problemForm.examples.split("\n").map((example) => example.trim()).filter(Boolean),
        testCases,
      };
      const response = await fetch(
        problemId ? `/api/admin/python-arena/problems/${problemId}` : "/api/admin/python-arena/problems",
        {
          method: problemId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Không lưu được bài tập.");
      setProblemId(null);
      setProblemForm(emptyProblem(groups[0]?.id ?? ""));
      setMessage(problemId ? "Đã cập nhật bài tập." : "Đã tạo bài tập.");
      router.refresh();
    } catch (saveError) {
      setError(getErrorMessage(saveError, "Không lưu được bài tập."));
    } finally {
      setBusy(false);
    }
  }

  async function saveExam(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const body = { ...examForm, durationMinutes: Number(examForm.durationMinutes) };
      const response = await fetch(
        examId ? `/api/admin/python-arena/exams/${examId}` : "/api/admin/python-arena/exams",
        {
          method: examId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Không lưu được kỳ thi.");
      setExamId(null);
      setExamForm(emptyExam());
      setMessage(examId ? "Đã cập nhật kỳ thi." : "Đã tạo kỳ thi.");
      router.refresh();
    } catch (saveError) {
      setError(getErrorMessage(saveError, "Không lưu được kỳ thi."));
    } finally {
      setBusy(false);
    }
  }

  async function saveArticle(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const body = { ...articleForm, durationMinutes: Number(articleForm.durationMinutes) };
      const response = await fetch(
        articleId ? `/api/admin/python-arena/articles/${articleId}` : "/api/admin/python-arena/articles",
        {
          method: articleId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Không lưu được nhóm bài tập.");
      setArticleId(null);
      setArticleForm(emptyArticle());
      setMessage(articleId ? "Đã cập nhật nhóm bài tập." : "Đã tạo nhóm bài tập.");
      router.refresh();
    } catch (saveError) {
      setError(getErrorMessage(saveError, "Không lưu được nhóm bài tập."));
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(kind: "problems" | "exams" | "articles", id: string, label: string) {
    if (!window.confirm(`Bạn có chắc muốn xóa ${label}?`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/python-arena/${kind}/${id}`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Không xóa được nội dung.");
      if (kind === "problems" && problemId === id) {
        setProblemId(null);
        setProblemForm(emptyProblem(groups[0]?.id ?? ""));
      }
      if (kind === "exams" && examId === id) {
        setExamId(null);
        setExamForm(emptyExam());
      }
      if (kind === "articles" && articleId === id) {
        setArticleId(null);
        setArticleForm(emptyArticle());
      }
      setMessage(`Đã xóa ${label}.`);
      router.refresh();
    } catch (deleteError) {
      setError(getErrorMessage(deleteError, "Không xóa được nội dung."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Quản lý nội dung Python">
        {([
          { id: "problems" as const, label: `Bài tập (${problems.length})` },
          { id: "articles" as const, label: `Nhóm bài tập (${articles.length})` },
          { id: "exams" as const, label: `Kỳ thi (${exams.length})` },
        ]).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => {
              setTab(item.id);
              setError("");
              setMessage("");
            }}
            className={tab === item.id ? "btn-primary btn-sm" : "btn-ghost btn-sm"}
          >
            {item.label}
          </button>
        ))}
      </div>
      {error && <p className="alert-error" role="alert">{error}</p>}
      {message && <p className="alert-ok" role="status">{message}</p>}

      {tab === "problems" ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(20rem,0.7fr)]">
          <div className="space-y-3">
            {problems.length === 0 ? (
              <p className="card text-ink/60">Chưa có bài tập. Hãy tạo bài mới hoặc nhập nhóm từ Word.</p>
            ) : groups.map((group) => (
              group.problems.length > 0 && (
                <section key={group.id} className="card !p-4">
                  <h3 className="mb-3 font-display text-xl font-extrabold">{group.title}</h3>
                  <ul className="space-y-2">
                    {group.problems.map((problem) => (
                      <li key={problem.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-3">
                        <div>
                          <p className="font-bold">{problem.code} · {problem.title}</p>
                          <p className="text-sm text-ink/60">{problem.category} · {problem.points} điểm · {problem.testCases.length} testcase</p>
                        </div>
                        <div className="flex gap-2">
                          <button type="button" className="btn-ghost btn-sm" onClick={() => editProblem(problem, group.id)}>Sửa</button>
                          <button type="button" className="btn-ghost btn-sm !text-rose-700" disabled={busy} onClick={() => removeItem("problems", problem.id, `bài “${problem.title}”`)}>Xóa</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            ))}
          </div>

          <form onSubmit={saveProblem} className="card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xl font-extrabold">{problemId ? "Sửa bài tập" : "Thêm bài tập"}</h3>
              {problemId && <button type="button" className="text-sm font-bold text-scratch-700 underline" onClick={() => { setProblemId(null); setProblemForm(emptyProblem(groups[0]?.id ?? "")); }}>Hủy sửa</button>}
            </div>
            <label className="block text-sm font-bold">Mã bài<input required value={problemForm.code} onChange={(event) => setProblemForm({ ...problemForm, code: event.target.value })} className="input !text-base" /></label>
            <label className="block text-sm font-bold">Tên bài<input required value={problemForm.title} onChange={(event) => setProblemForm({ ...problemForm, title: event.target.value })} className="input !text-base" /></label>
            <label className="block text-sm font-bold">Nhóm bài<select required value={problemForm.groupId} onChange={(event) => setProblemForm({ ...problemForm, groupId: event.target.value })} className="input !text-base">{groups.map((group) => <option key={group.id} value={group.id}>{group.title}</option>)}</select></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-bold">Chủ đề<input required value={problemForm.category} onChange={(event) => setProblemForm({ ...problemForm, category: event.target.value })} className="input !text-base" /></label>
              <label className="block text-sm font-bold">Độ khó<select value={problemForm.difficulty} onChange={(event) => setProblemForm({ ...problemForm, difficulty: event.target.value as ProblemForm["difficulty"] })} className="input !text-base"><option>Dễ</option><option>Trung bình</option><option>Khá</option></select></label>
            </div>
            <label className="block text-sm font-bold">Điểm<input required type="number" min="1" max="1000" value={problemForm.points} onChange={(event) => setProblemForm({ ...problemForm, points: event.target.value })} className="input !text-base" /></label>
            <label className="block text-sm font-bold">Nội dung đề<textarea required rows={4} value={problemForm.description} onChange={(event) => setProblemForm({ ...problemForm, description: event.target.value })} className="input !text-base" /></label>
            <label className="block text-sm font-bold">Gợi ý làm bài (hiển thị cho học viên khi làm bài)<textarea rows={3} value={problemForm.hint} onChange={(event) => setProblemForm({ ...problemForm, hint: event.target.value })} className="input !text-base" /></label>
            <label className="block text-sm font-bold">Ví dụ (mỗi dòng một ví dụ)<textarea rows={3} value={problemForm.examples} onChange={(event) => setProblemForm({ ...problemForm, examples: event.target.value })} className="input !text-base" /></label>
            <label className="block text-sm font-bold">Mã khởi đầu<textarea rows={5} value={problemForm.starterCode} onChange={(event) => setProblemForm({ ...problemForm, starterCode: event.target.value })} className="input !text-base font-mono" /></label>
            <label className="block text-sm font-bold">Testcase (JSON: mảng input/expected)<textarea required rows={7} value={problemForm.testCases} onChange={(event) => setProblemForm({ ...problemForm, testCases: event.target.value })} className="input !text-base font-mono" /></label>
            <button type="submit" disabled={busy || groups.length === 0} className="btn-primary">{busy ? "Đang lưu..." : problemId ? "Lưu thay đổi" : "Tạo bài tập"}</button>
          </form>
        </div>
      ) : tab === "exams" ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(20rem,0.7fr)]">
          <div className="space-y-3">
            {exams.length === 0 ? <p className="card text-ink/60">Chưa có kỳ thi nào.</p> : exams.map((exam) => (
              <article key={exam.id} className="card !p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-xl font-extrabold">{exam.code} · {exam.title}</h3>
                    <p className="mt-1 text-sm text-ink/60">{exam.category} · {exam.durationMinutes} phút · {exam.problemIds.length} bài</p>
                    <p className="mt-2 text-sm">{exam.description}</p>
                    <p className="mt-2 text-xs text-ink/55">{exam.problemIds.map((id) => problems.find((problem) => problem.id === id)?.title ?? "Bài đã xóa").join(" · ")}</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" className="btn-ghost btn-sm" onClick={() => editExam(exam)}>Sửa</button>
                    <button type="button" className="btn-ghost btn-sm !text-rose-700" disabled={busy} onClick={() => removeItem("exams", exam.id, `kỳ thi “${exam.title}”`)}>Xóa</button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <form onSubmit={saveExam} className="card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xl font-extrabold">{examId ? "Sửa kỳ thi" : "Thêm kỳ thi"}</h3>
              {examId && <button type="button" className="text-sm font-bold text-scratch-700 underline" onClick={() => { setExamId(null); setExamForm(emptyExam()); }}>Hủy sửa</button>}
            </div>
            <label className="block text-sm font-bold">Mã kỳ thi<input required disabled={!!examId} value={examForm.code} onChange={(event) => setExamForm({ ...examForm, code: event.target.value })} className="input !text-base" /></label>
            <label className="block text-sm font-bold">Tên kỳ thi<input required value={examForm.title} onChange={(event) => setExamForm({ ...examForm, title: event.target.value })} className="input !text-base" /></label>
            <label className="block text-sm font-bold">Chủ đề<input required value={examForm.category} onChange={(event) => setExamForm({ ...examForm, category: event.target.value })} className="input !text-base" /></label>
            <label className="block text-sm font-bold">Thời lượng (phút)<input required type="number" min="1" max="360" value={examForm.durationMinutes} onChange={(event) => setExamForm({ ...examForm, durationMinutes: event.target.value })} className="input !text-base" /></label>
            <label className="block text-sm font-bold">Mô tả<textarea required rows={3} value={examForm.description} onChange={(event) => setExamForm({ ...examForm, description: event.target.value })} className="input !text-base" /></label>
            <fieldset className="space-y-2">
              <legend className="text-sm font-bold">Bài tập trong kỳ thi (chọn ít nhất một)</legend>
              {problems.map((problem) => (
                <label key={problem.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={examForm.problemIds.includes(problem.id)}
                    onChange={(event) => setExamForm({
                      ...examForm,
                      problemIds: event.target.checked
                        ? [...examForm.problemIds, problem.id]
                        : examForm.problemIds.filter((id) => id !== problem.id),
                    })}
                  />
                  <span>{problem.code} · {problem.title}</span>
                </label>
              ))}
            </fieldset>
            <button type="submit" disabled={busy || problems.length === 0} className="btn-primary">{busy ? "Đang lưu..." : examId ? "Lưu thay đổi" : "Tạo kỳ thi"}</button>
          </form>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(20rem,0.7fr)]">
          <div className="space-y-3">
            {articles.length === 0
              ? <p className="card text-ink/60">Chưa có nhóm bài tập nào. Tạo nhóm để học viên làm theo từng đề như kỳ thi.</p>
              : articles.map((article) => (
                <article key={article.id} className="card !p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-xl font-extrabold">{article.code} · {article.title}</h3>
                      <p className="mt-1 text-sm text-ink/60">{article.category} · {article.durationMinutes} phút · {article.problemIds.length} bài</p>
                      <p className="mt-2 text-sm">{article.description}</p>
                      <p className="mt-2 text-xs text-ink/55">{article.problemIds.map((id) => problems.find((problem) => problem.id === id)?.title ?? "Bài đã xóa").join(" · ")}</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" className="btn-ghost btn-sm" onClick={() => editArticle(article)}>Sửa</button>
                      <button type="button" className="btn-ghost btn-sm !text-rose-700" disabled={busy} onClick={() => removeItem("articles", article.id, `nhóm bài tập “${article.title}”`)}>Xóa</button>
                    </div>
                  </div>
                </article>
              ))}
          </div>

          <form onSubmit={saveArticle} className="card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xl font-extrabold">{articleId ? "Sửa nhóm bài tập" : "Thêm nhóm bài tập"}</h3>
              {articleId && <button type="button" className="text-sm font-bold text-scratch-700 underline" onClick={() => { setArticleId(null); setArticleForm(emptyArticle()); }}>Hủy sửa</button>}
            </div>
            <label className="block text-sm font-bold">Mã nhóm<input required disabled={!!articleId} value={articleForm.code} onChange={(event) => setArticleForm({ ...articleForm, code: event.target.value })} className="input !text-base" /></label>
            <label className="block text-sm font-bold">Tên nhóm bài tập<input required value={articleForm.title} onChange={(event) => setArticleForm({ ...articleForm, title: event.target.value })} className="input !text-base" /></label>
            <label className="block text-sm font-bold">Chủ đề<input required value={articleForm.category} onChange={(event) => setArticleForm({ ...articleForm, category: event.target.value })} className="input !text-base" /></label>
            <label className="block text-sm font-bold">Thời lượng (phút)<input required type="number" min="1" max="360" value={articleForm.durationMinutes} onChange={(event) => setArticleForm({ ...articleForm, durationMinutes: event.target.value })} className="input !text-base" /></label>
            <label className="block text-sm font-bold">Mô tả<textarea required rows={3} value={articleForm.description} onChange={(event) => setArticleForm({ ...articleForm, description: event.target.value })} className="input !text-base" /></label>
            <fieldset className="space-y-2">
              <legend className="text-sm font-bold">Bài tập trong nhóm (chọn ít nhất một)</legend>
              {problems.map((problem) => (
                <label key={problem.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={articleForm.problemIds.includes(problem.id)}
                    onChange={(event) => setArticleForm({
                      ...articleForm,
                      problemIds: event.target.checked
                        ? [...articleForm.problemIds, problem.id]
                        : articleForm.problemIds.filter((id) => id !== problem.id),
                    })}
                  />
                  <span>{problem.code} · {problem.title}</span>
                </label>
              ))}
            </fieldset>
            <button type="submit" disabled={busy || problems.length === 0} className="btn-primary">{busy ? "Đang lưu..." : articleId ? "Lưu thay đổi" : "Tạo nhóm bài tập"}</button>
          </form>
        </div>
      )}
    </div>
  );
}

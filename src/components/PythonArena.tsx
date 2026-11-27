"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { sendJson } from "@/lib/client";
import type { PythonExam, PythonPracticeArticle, PythonProblem } from "@/lib/python-arena";
import LeaderboardSidebar from "./LeaderboardSidebar";

type TestResult = {
  output: string;
  error?: string;
};

// Lưu riêng lời giải và kết quả testcase của từng bài để chuyển bài không mất code,
// và có thể nộp cả nhóm article cùng lúc.
type ProblemAttempt = {
  code: string;
  results: Record<number, TestResult>;
};

type ArenaSection = "problems" | "exams";
type ResultTab = "terminal" | "problems" | "testcases";

type LeaderboardEntry = {
  rank: number;
  name: string;
  score: number;
  elapsedMs: number;
  solvedCount: number;
};

type SavedArticleAnswer = {
  problemCode: string;
  title?: string;
  code: string;
  score: number;
  maxScore: number;
  passedCount: number;
  testCount: number;
};

type SavedArticleResult = {
  totalScore: number;
  maxScore: number;
  elapsedMs: number;
  updatedAt?: string;
  answers: SavedArticleAnswer[];
};

function formatDuration(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`
    : `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function normalizeOutput(value: string) {
  return value.replace(/\r\n/g, "\n").trimEnd();
}

export default function PythonArena({
  problems,
  exams,
  articles = [],
  loggedIn,
  userName,
}: {
  problems: PythonProblem[];
  exams: PythonExam[];
  articles?: PythonPracticeArticle[];
  loggedIn: boolean;
  userName?: string;
}) {
  const [section, setSection] = useState<ArenaSection>("problems");
  const [selectedId, setSelectedId] = useState(problems[0]?.id ?? "");
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [examStartedAt, setExamStartedAt] = useState<number | null>(null);
  const [articleStartedAt, setArticleStartedAt] = useState<number | null>(null);
  const [practiceStartedAt, setPracticeStartedAt] = useState<number | null>(null);
  const [practiceProblemOpened, setPracticeProblemOpened] = useState(false);
  const [code, setCode] = useState(problems[0]?.starterCode ?? "");
  const [attempts, setAttempts] = useState<Record<string, ProblemAttempt>>({});
  const [resultTab, setResultTab] = useState<ResultTab>("testcases");
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [runError, setRunError] = useState("");
  const [submissionMessage, setSubmissionMessage] = useState("");
  const [groupSubmissionMessage, setGroupSubmissionMessage] = useState("");
  const [groupSubmitting, setGroupSubmitting] = useState(false);
  const [savedArticleResult, setSavedArticleResult] = useState<SavedArticleResult | null>(null);
  const [now, setNow] = useState(0);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState("");
  const workerRef = useRef<Worker | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const lineCount = code.split("\n").length;
  const problem = problems.find(({ id }) => id === selectedId) ?? problems[0];
  const selectedExam = exams.find(({ id }) => id === selectedExamId);
  const selectedArticle = articles.find(({ id }) => id === selectedArticleId);
  const activeCollection = selectedExam ?? selectedArticle;
  const collectionLabel = selectedExam ? "Kỳ thi" : selectedArticle ? "Bài tập" : "";
  const sessionStartedAt = activeCollection
    ? selectedExam ? examStartedAt : articleStartedAt
    : loggedIn ? practiceStartedAt : null;
  const elapsedMs = sessionStartedAt ? Math.max(0, now - sessionStartedAt) : 0;
  const remainingSeconds = activeCollection && sessionStartedAt
    ? Math.max(0, activeCollection.durationMinutes * 60 - Math.floor((now - sessionStartedAt) / 1000))
    : null;
  const sessionExpired = !!activeCollection && remainingSeconds === 0 && sessionStartedAt !== null;
  const canRun = !running && (!activeCollection || (sessionStartedAt !== null && !sessionExpired));
  const results = problem ? attempts[problem.id]?.results ?? {} : {};
  const hasCompleteFor = (item?: PythonProblem) => !!item &&
    item.testCases.length > 0 &&
    (attempts[item.id]?.code.trim() ?? "") !== "" &&
    item.testCases.every((_testCase, index) => attempts[item.id]?.results[index] !== undefined);
  const collectionProblems = activeCollection
    ? activeCollection.problemIds
        .map((id) => problems.find((item) => item.id === id))
        .filter((item): item is PythonProblem => !!item)
    : [];
  const allCollectionComplete = !!activeCollection &&
    collectionProblems.length === activeCollection.problemIds.length &&
    collectionProblems.every((item) => hasCompleteFor(item)) &&
    sessionStartedAt !== null && !sessionExpired;
  const hasCompleteTestRun = hasCompleteFor(problem);
  const passedCount = problem
    ? problem.testCases.reduce((count, testCase, index) => {
        const result = results[index];
        return count + (result && !result.error && normalizeOutput(result.output) === normalizeOutput(testCase.expected) ? 1 : 0);
      }, 0)
    : 0;
  const executionProblemCount = Object.values(results).filter((result) => !!result.error).length + (runError ? 1 : 0);
  const groupedProblems: Record<string, { groupName: string; items: PythonProblem[] }> = {};
  for (const item of problems) {
    const groupId = item.groupId ?? item.groupName;
    if (!groupedProblems[groupId]) groupedProblems[groupId] = { groupName: item.groupName, items: [] };
    groupedProblems[groupId].items.push(item);
  }

  useEffect(() => {
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearInterval(interval);
      workerRef.current?.terminate();
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (!sessionExpired || !running) return;
    stopWorker();
    setRunning(false);
    setRunError(`Đã hết giờ ${collectionLabel.toLowerCase()}. Các testcase đang chạy đã được dừng.`);
    setResultTab("problems");
  }, [sessionExpired, running, collectionLabel]);

  const loadSavedArticleResult = useCallback(async (articleId: string, signal?: AbortSignal) => {
    if (!loggedIn) {
      setSavedArticleResult(null);
      return;
    }
    const response = await fetch(`/api/python-arena/article-submissions?articleId=${encodeURIComponent(articleId)}`, { signal });
    const payload = await response.json() as { submission?: SavedArticleResult | null; error?: string };
    if (!response.ok) throw new Error(payload.error ?? "Không tải được kết quả đã lưu.");
    const submission = payload.submission ?? null;
    if (!signal?.aborted) {
      setSavedArticleResult(submission && Array.isArray(submission.answers) ? submission : null);
    }
  }, [loggedIn]);

  useEffect(() => {
    if (!selectedArticleId || !loggedIn) {
      setSavedArticleResult(null);
      return;
    }
    const controller = new AbortController();
    void loadSavedArticleResult(selectedArticleId, controller.signal).catch(() => {
      if (!controller.signal.aborted) setSavedArticleResult(null);
    });
    return () => controller.abort();
  }, [selectedArticleId, loggedIn, loadSavedArticleResult]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLeaderboardLoading(true);
    setLeaderboardError("");
    fetch("/api/python-arena/leaderboard", { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json() as { leaderboard?: LeaderboardEntry[]; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Không tải được bảng xếp hạng.");
        if (active) setLeaderboard(payload.leaderboard ?? []);
      })
      .catch((error: unknown) => {
        if (!active || (error instanceof Error && error.name === "AbortError")) return;
        setLeaderboardError(error instanceof Error ? error.message : "Không tải được bảng xếp hạng.");
      })
      .finally(() => {
        if (active) setLeaderboardLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [section]);

  function stopWorker() {
    workerRef.current?.terminate();
    workerRef.current = null;
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }

  function setResultsFor(problemId: string, next: Record<number, TestResult> | ((current: Record<number, TestResult>) => Record<number, TestResult>)) {
    setAttempts((current) => {
      const attempt = current[problemId] ?? {
        code: problems.find((item) => item.id === problemId)?.starterCode ?? "",
        results: {},
      };
      return {
        ...current,
        [problemId]: {
          ...attempt,
          results: typeof next === "function" ? next(attempt.results) : next,
        },
      };
    });
  }

  function setAttemptCode(problemId: string, value: string) {
    setAttempts((current) => ({
      ...current,
      [problemId]: {
        // Sửa code thì kết quả testcase cũ không còn phù hợp; bắt đầu chạy lại.
        code: value,
        results: {},
      },
    }));
  }

  function resetAttempts(problemIds: string[]) {
    setAttempts({});
    for (const problemId of problemIds) {
      setResultsFor(problemId, {});
    }
  }

  function selectProblem(id: string, isCollectionProblem = !!activeCollection) {
    stopWorker();
    const nextProblem = problems.find(({ id: problemId }) => problemId === id);
    if (!nextProblem) return;
    setSelectedId(id);
    setCode(attempts[id]?.code ?? nextProblem.starterCode);
    setResultTab("testcases");
    setRunError("");
    setSubmissionMessage("");
    setGroupSubmissionMessage("");
    setRunning(false);
    if (!isCollectionProblem) {
      setPracticeProblemOpened(true);
      if (loggedIn) {
        const openedAt = Date.now();
        setPracticeStartedAt((startedAt) => startedAt ?? openedAt);
        setNow(openedAt);
      }
    }
  }

  function openCollection(kind: "exam" | "article", id: string) {
    const collection = kind === "exam"
      ? exams.find((item) => item.id === id)
      : articles.find((item) => item.id === id);
    if (!collection) return;
    if (kind === "exam") {
      setSelectedExamId(id);
      setSelectedArticleId(null);
      setExamStartedAt(null);
    } else {
      setSelectedArticleId(id);
      setSelectedExamId(null);
      setArticleStartedAt(null);
    }
    setPracticeProblemOpened(false);
    setGroupSubmissionMessage("");
    selectProblem(collection.problemIds[0], true);
  }

  function startSession() {
    if (!activeCollection) return;
    stopWorker();
    resetAttempts(activeCollection.problemIds);
    setCode(problems.find((item) => item.id === selectedId)?.starterCode ?? "");
    setResultTab("testcases");
    setRunError("");
    setSubmissionMessage("");
    setGroupSubmissionMessage("");
    if (selectedExam) setExamStartedAt(Date.now());
    else setArticleStartedAt(Date.now());
    setNow(Date.now());
  }

  function runTests() {
    if (!problem || !canRun || problem.testCases.length === 0) return;
    const activeProblemId = problem.id;
    stopWorker();
    setResultsFor(activeProblemId, {});
    setResultTab("testcases");
    setRunError("");
    setSubmissionMessage("");
    setRunning(true);

    let worker: Worker;
    try {
      worker = new Worker("/python-worker.js");
    } catch {
      setRunning(false);
      setRunError("Trình duyệt không hỗ trợ Web Worker nên không thể chạy Python.");
      setResultTab("problems");
      return;
    }

    workerRef.current = worker;
    timeoutRef.current = window.setTimeout(() => {
      stopWorker();
      setRunning(false);
      setRunError("Đã dừng bài chạy vì quá thời gian. Hãy kiểm tra vòng lặp trong chương trình.");
      setResultTab("problems");
    }, 30000);

    worker.onmessage = (event: MessageEvent<{ type: string; index?: number; output?: string; error?: string; text?: string }>) => {
      if (event.data.type === "test-result" && event.data.index !== undefined) {
        const resultIndex = event.data.index;
        setResultsFor(activeProblemId, (current) => ({
          ...current,
          [resultIndex]: {
            output: event.data.output ?? "",
            error: event.data.error,
          },
        }));
        if (event.data.error) setResultTab("problems");
      } else if (event.data.type === "test-done") {
        stopWorker();
        setRunning(false);
      } else if (event.data.type === "problem") {
        stopWorker();
        setRunning(false);
        setRunError(event.data.text ?? "Không thể chạy chương trình Python.");
        setResultTab("problems");
      }
    };

    worker.onerror = () => {
      stopWorker();
      setRunning(false);
      setRunError("Không thể tải trình chạy Python. Hãy kiểm tra kết nối mạng rồi thử lại.");
      setResultTab("problems");
    };

    worker.postMessage({
      type: "run-tests",
      code,
      testCases: problem.testCases.map(({ input }) => ({ input })),
    });
  }

  function stopTests() {
    stopWorker();
    setRunning(false);
    setRunError("Đã dừng lượt chạy testcase.");
    setResultTab("problems");
  }

  async function submitAnswer() {
    if (!problem || !loggedIn || !hasCompleteTestRun || !canRun) return;
    if (sessionExpired) {
      setRunError(`Đã hết giờ ${collectionLabel.toLowerCase()}. Không thể nộp thêm bài.`);
      setResultTab("problems");
      return;
    }
    setSubmitting(true);
    setRunError("");
    setSubmissionMessage("");
    const elapsed = Math.max(0, Date.now() - (activeCollection ? sessionStartedAt ?? Date.now() : practiceStartedAt ?? Date.now()));
    const response = await sendJson("/api/python-arena/submissions", "POST", {
      problemCode: problem.code,
      code,
      elapsedMs: elapsed,
      testResults: problem.testCases.map((_testCase, index) => ({
        output: results[index]?.output ?? "",
        error: results[index]?.error,
      })),
    });
    setSubmitting(false);
    if (!response.ok) {
      setRunError(response.data?.error ?? "Không thể nộp bài. Vui lòng thử lại.");
      setResultTab("problems");
      return;
    }
    const score = typeof response.data?.score === "number" ? response.data.score : 0;
    const maxScore = typeof response.data?.maxScore === "number" ? response.data.maxScore : problem.points;
    setSubmissionMessage(
      response.data?.recordUpdated
        ? `Đã nộp bài thành công: ${score}/${maxScore} điểm.`
        : `Bài đã được ghi nhận (${score}/${maxScore}); kỷ lục hiện tại của bạn tốt hơn.`,
    );
  }

  async function submitArticle() {
    if (!selectedArticle || !loggedIn || !sessionStartedAt || sessionExpired || !allCollectionComplete || groupSubmitting) return;
    setGroupSubmitting(true);
    setRunError("");
    setGroupSubmissionMessage("");
    const answers = collectionProblems.map((item) => ({
      problemCode: item.code,
      code: attempts[item.id]?.code ?? "",
      testResults: item.testCases.map((_testCase, index) => ({
        output: attempts[item.id]?.results[index]?.output ?? "",
        error: attempts[item.id]?.results[index]?.error,
      })),
    }));
    const response = await sendJson("/api/python-arena/article-submissions", "POST", {
      articleId: selectedArticle.id,
      elapsedMs: Math.max(0, Date.now() - sessionStartedAt),
      answers,
    });
    setGroupSubmitting(false);
    if (!response.ok) {
      setRunError(response.data?.error ?? "Không thể nộp nhóm bài. Vui lòng thử lại.");
      setResultTab("problems");
      return;
    }
    const totalScore = typeof response.data?.totalScore === "number" ? response.data.totalScore : 0;
    const maxScore = typeof response.data?.maxScore === "number" ? response.data.maxScore : 0;
    const resultCount = Array.isArray(response.data?.results) ? response.data.results.length : answers.length;
    setGroupSubmissionMessage(
      response.data?.recordUpdated
        ? `Đã lưu ${resultCount} bài: ${totalScore}/${maxScore} điểm nhóm, kèm code từng bài.`
        : `Nhóm đã được ghi nhận (${totalScore}/${maxScore}); kỷ lục hiện tại của bạn tốt hơn.`,
    );
    void loadSavedArticleResult(selectedArticle.id).catch(() => {
      // Bỏ qua lỗi tải lại; kết quả nộp vẫn đã được lưu.
    });
  }

  function editIndentation(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      runTests();
      return;
    }
    if (event.key === "Tab") {
      event.preventDefault();
      const textarea = event.currentTarget;
      textarea.setRangeText("    ", textarea.selectionStart, textarea.selectionEnd, "end");
      setCode(textarea.value);
      setAttemptCode(problem.id, textarea.value);
    }
  }

  const tabs: { id: ArenaSection; label: string; count?: number }[] = [
    { id: "problems", label: "Bài tập", count: problems.length },
    { id: "exams", label: "Kỳ thi", count: exams.length },
  ];

  return (
    <div className="container-page py-8 sm:py-12">
      <section className="overflow-hidden rounded-[2rem] bg-[#111a31] text-white shadow-[0_24px_70px_-35px_rgba(17,26,49,0.75)]">
        <div className="relative px-6 py-8 sm:px-10 sm:py-10">
          <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full bg-scratch-500/20 blur-3xl" aria-hidden="true" />
          <p className="relative text-sm font-extrabold uppercase tracking-[0.18em] text-orange-300">🐍 ScratchKids · Python</p>
          <h1 className="relative mt-3 text-4xl sm:text-5xl">Đấu trường Python</h1>
          <p className="relative mt-3 max-w-2xl text-base text-white/70 sm:text-lg">
            Luyện giải bài tập theo nhóm, thi có tính giờ và xem thứ hạng học viên.
          </p>
          <div className="relative mt-6 flex flex-wrap gap-2 text-sm font-bold">
            <span className="rounded-full bg-white/10 px-4 py-2">⚡ Chấm testcase tự động</span>
            <span className="rounded-full bg-white/10 px-4 py-2">⏱ Tính thời gian làm bài</span>
            <span className="rounded-full bg-white/10 px-4 py-2">🎯 {problems.length} bài tập</span>
          </div>
        </div>
      </section>

      <div className="mt-7 border-b border-ink/10">
        <nav className="flex flex-wrap gap-2" aria-label="Danh mục đấu trường" role="tablist">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              id={`arena-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={section === tab.id}
              aria-controls="arena-tabpanel"
              onClick={() => {
                setSection(tab.id);
                if (tab.id === "problems") {
                  setSelectedExamId(null);
                  setExamStartedAt(null);
                } else {
                  setSelectedArticleId(null);
                  setArticleStartedAt(null);
                }
              }}
              className={`rounded-t-2xl px-5 py-3 font-display font-bold transition ${
                section === tab.id
                  ? "bg-white text-scratch-700 shadow-[0_-2px_0_0_currentColor_inset]"
                  : "text-ink/60 hover:bg-white/70 hover:text-ink"
              }`}
            >
              {tab.label}{tab.count !== undefined && <span className="ml-1 text-sm opacity-60">{tab.count}</span>}
            </button>
          ))}
        </nav>
      </div>

      <div id="arena-tabpanel" role="tabpanel" aria-labelledby={`arena-tab-${section}`}>
        <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-8">
            {section === "problems" && (
              <section className="mt-5 space-y-4" aria-labelledby="problem-list-title">
            {articles.length > 0 ? (
              <>
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 id="problem-list-title" className="text-2xl">Bài tập theo nhóm</h2>
                    <p className="text-sm text-ink/60">
                      Mỗi nhóm gồm nhiều bài như một đề thi. Nhấn “Bắt đầu” để chạy đồng hồ, làm từng bài rồi nộp cả nhóm để lưu điểm và code.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {loggedIn && userName && <span className="chip bg-emerald-50 text-emerald-800">Đã đăng nhập: {userName}</span>}
                  </div>
                </div>
                {problems.length === 0 && <p className="card text-center text-ink/60">Chưa có bài tập nào được đăng.</p>}
                <div className="grid gap-4 md:grid-cols-2">
                  {articles.map((article) => {
                    const isSelected = selectedArticleId === article.id;
                    return (
                      <article key={article.id} className={`card !p-5 ${isSelected ? "ring-2 ring-scratch-300" : ""}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-extrabold uppercase tracking-widest text-scratch-600">{article.code} · {article.category}</p>
                            <h3 className="mt-1 text-2xl">{article.title}</h3>
                          </div>
                          <span className="chip shrink-0 bg-scratch-50 text-scratch-700">Bài tập</span>
                        </div>
                        <p className="mt-3 text-sm text-ink/65">{article.description}</p>
                        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink/65">
                          <span>⏱ {article.durationMinutes} phút</span>
                          <span>📝 {article.problemIds.length} bài</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openCollection("article", article.id)}
                          className={`mt-5 ${isSelected ? "btn-ghost btn-sm" : "btn-primary btn-sm"}`}
                        >
                          {isSelected ? "Đang xem đề" : "Xem bài tập →"}
                        </button>
                      </article>
                    );
                  })}
                </div>
                {selectedArticle && (
                  <section className="card !p-4 sm:!p-6" aria-labelledby="article-problems-title">
                    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <p className="text-sm font-extrabold uppercase tracking-widest text-scratch-600">{selectedArticle.code} · {selectedArticle.durationMinutes} phút</p>
                        <h3 id="article-problems-title" className="mt-1 text-2xl">{selectedArticle.title} — Danh sách đề</h3>
                      </div>
                      {sessionStartedAt ? (
                        <span className={`chip ${sessionExpired ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`} aria-live="polite">
                          {sessionExpired ? "Hết giờ" : `⏱ Còn ${formatDuration(remainingSeconds ?? 0)}`}
                        </span>
                      ) : (
                        <button type="button" onClick={startSession} className="btn-primary btn-sm">Bắt đầu làm bài</button>
                      )}
                    </div>
                    <ol className="divide-y divide-ink/10">
                      {selectedArticle.problemIds.map((problemId, index) => {
                        const articleProblem = problems.find(({ id }) => id === problemId);
                        if (!articleProblem) return null;
                        return (
                          <li key={problemId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                            <div>
                              <p className="font-display font-bold">{index + 1}. {articleProblem.title}</p>
                              <p className="text-sm text-ink/55">
                                {articleProblem.code} · {articleProblem.category} · {articleProblem.points} điểm
                                {hasCompleteFor(articleProblem) && <span className="ml-2 font-bold text-emerald-700">· Đã chạy xong testcase</span>}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => selectProblem(problemId, true)}
                              aria-pressed={selectedId === problemId}
                              className={selectedId === problemId ? "btn-secondary btn-sm" : "btn-ghost btn-sm"}
                            >
                              {selectedId === problemId ? "Đang mở đề" : "Mở đề bài"}
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                    {savedArticleResult && (
                      <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-display font-extrabold text-emerald-900">
                            Kết quả đã lưu: {savedArticleResult.totalScore}/{savedArticleResult.maxScore} điểm
                          </p>
                          <span className="text-sm text-emerald-800">
                            ⏱ {formatDuration(savedArticleResult.elapsedMs / 1000)}
                            {savedArticleResult.updatedAt && ` · ${new Date(savedArticleResult.updatedAt).toLocaleString("vi-VN")}`}
                          </span>
                        </div>
                        <details className="mt-3">
                          <summary className="cursor-pointer text-sm font-bold text-emerald-900">Xem code và điểm từng bài đã nộp</summary>
                          <ol className="mt-3 space-y-3">
                            {savedArticleResult.answers.map((answer, index) => (
                              <li key={`${answer.problemCode}-${index}`} className="rounded-xl bg-white/80 p-3">
                                <p className="text-sm font-bold text-ink">
                                  {answer.title ?? answer.problemCode} · {answer.score}/{answer.maxScore} điểm
                                  {" "}· {answer.passedCount}/{answer.testCount} testcase đạt
                                </p>
                                <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-3 font-mono text-xs text-emerald-100">
                                  {answer.code}
                                </pre>
                              </li>
                            ))}
                          </ol>
                        </details>
                      </div>
                    )}
                  </section>
                )}
              </>
            ) : (
              <>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 id="problem-list-title" className="text-2xl">Danh sách bài tập</h2>
                <p className="text-sm text-ink/60">
                  {loggedIn
                    ? "Mở một đề để bắt đầu đồng hồ chung; thời gian tiếp tục cộng dồn khi chuyển bài."
                    : "Chọn một bài để xem đề và chạy thử testcase."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {loggedIn && practiceStartedAt !== null && (
                  <span className="chip bg-scratch-50 text-scratch-800" aria-live="polite">
                    ⏱ Tổng thời gian: {formatDuration(elapsedMs / 1000)}
                  </span>
                )}
                {loggedIn && userName && <span className="chip bg-emerald-50 text-emerald-800">Đã đăng nhập: {userName}</span>}
              </div>
            </div>
            {problems.length === 0 && <p className="card text-center text-ink/60">Chưa có bài tập nào được đăng.</p>}
            {Object.entries(groupedProblems).map(([, { groupName, items }]) => (
              <article key={groupName} className="card !p-5" aria-label={`Nhóm ${groupName}`}>
                <header className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-2xl font-extrabold">{groupName}</h3>
                  <span className="chip bg-scratch-50 text-scratch-700">{items.length} bài</span>
                </header>
                <ol className="mt-3 divide-y divide-ink/10">
                  {items.map((item, index) => {
                    const isSelected = selectedId === item.id;
                    const hasResults = isSelected && Object.keys(results).length > 0 && !running;
                    return (
                      <li key={item.id} className={`flex flex-wrap items-center justify-between gap-3 py-4 ${isSelected ? "rounded-xl bg-scratch-50 px-3" : ""}`}>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-extrabold uppercase tracking-widest text-scratch-600">
                            Bài {index + 1} · {item.code} · {item.category} · {item.difficulty}
                          </p>
                          <h4 className="mt-1 font-display text-xl font-extrabold">{item.title}</h4>
                          <p className="mt-1 line-clamp-2 text-sm text-ink/65">{item.description}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-ink/60">
                            <span>⭐ {item.points} điểm</span>
                            <span>🧪 {item.testCases.length} testcase</span>
                            {hasResults && (
                              <span className={passedCount === item.testCases.length ? "font-bold text-emerald-700" : "font-bold text-amber-700"}>
                                {passedCount}/{item.testCases.length} đạt
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => selectProblem(item.id)}
                          aria-label={`Xem đề ${item.title}`}
                          aria-pressed={isSelected}
                          className={isSelected ? "btn-ghost btn-sm" : "btn-primary btn-sm"}
                        >
                          {isSelected && practiceProblemOpened ? "Đang xem đề" : "Xem đề →"}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </article>
            ))}
              </>
            )}
          </section>
        )}

        {section === "exams" && (
          <section className="mt-5 space-y-5" aria-labelledby="exam-list-title">
            <div>
              <h2 id="exam-list-title" className="text-2xl">Kỳ thi thử</h2>
              <p className="text-sm text-ink/60">Bắt đầu thi để chạy đồng hồ đếm ngược. Bài nộp sau khi hết giờ sẽ bị khóa.</p>
            </div>
            {exams.length === 0 && <p className="card text-center text-ink/60">Chưa có kỳ thi nào được đăng.</p>}
            <div className="grid gap-4 md:grid-cols-2">
              {exams.map((exam) => {
                const isSelected = selectedExamId === exam.id;
                return (
                  <article key={exam.id} className={`card !p-5 ${isSelected ? "ring-2 ring-scratch-300" : ""}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-extrabold uppercase tracking-widest text-scratch-600">{exam.code} · {exam.category}</p>
                        <h3 className="mt-1 text-2xl">{exam.title}</h3>
                      </div>
                      <span className="chip shrink-0 bg-emerald-50 text-emerald-700">Thi thử</span>
                    </div>
                    <p className="mt-3 text-sm text-ink/65">{exam.description}</p>
                    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink/65">
                      <span>⏱ {exam.durationMinutes} phút</span>
                      <span>📝 {exam.problemIds.length} bài</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCollection("exam", exam.id)}
                      className={`mt-5 ${isSelected ? "btn-ghost btn-sm" : "btn-primary btn-sm"}`}
                    >
                      {isSelected ? "Đang xem đề" : "Xem đề thi →"}
                    </button>
                  </article>
                );
              })}
            </div>
            {selectedExam && (
              <section className="card !p-4 sm:!p-6" aria-labelledby="exam-problems-title">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-sm font-extrabold uppercase tracking-widest text-scratch-600">{selectedExam.code} · {selectedExam.durationMinutes} phút</p>
                    <h3 id="exam-problems-title" className="mt-1 text-2xl">{selectedExam.title} — Danh sách đề</h3>
                  </div>
                  {sessionStartedAt ? (
                    <span className={`chip ${sessionExpired ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`} aria-live="polite">
                      {sessionExpired ? "Hết giờ" : `⏱ Còn ${formatDuration(remainingSeconds ?? 0)}`}
                    </span>
                  ) : (
                    <button type="button" onClick={startSession} className="btn-primary btn-sm">Bắt đầu thi</button>
                  )}
                </div>
                <ol className="divide-y divide-ink/10">
                  {selectedExam.problemIds.map((problemId, index) => {
                    const examProblem = problems.find(({ id }) => id === problemId);
                    if (!examProblem) return null;
                    return (
                      <li key={problemId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div>
                          <p className="font-display font-bold">{index + 1}. {examProblem.title}</p>
                          <p className="text-sm text-ink/55">{examProblem.code} · {examProblem.category} · {examProblem.points} điểm</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => selectProblem(problemId, true)}
                          aria-pressed={selectedId === problemId}
                          className={selectedId === problemId ? "btn-secondary btn-sm" : "btn-ghost btn-sm"}
                        >
                          {selectedId === problemId ? "Đang mở đề" : "Mở đề bài"}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}
          </section>
        )}
      </div>
      <div className="lg:col-span-4">
        <LeaderboardSidebar leaderboard={leaderboard} loading={leaderboardLoading} error={leaderboardError} />
      </div>
    </div>
  </div>

      {problem && (
        !!activeCollection ||
        (section === "problems" && practiceProblemOpened && !selectedExam && !selectedArticle)
      ) && (
        <section className="mt-6 space-y-6" aria-labelledby="selected-problem-title">
          {activeCollection && !sessionStartedAt && (
            <p className="alert-ok" role="status">
              Đọc đề trước rồi nhấn “Bắt đầu {selectedExam ? "thi" : "làm bài"}” để mở phần làm bài và đồng hồ đếm ngược.
            </p>
          )}
          {activeCollection && sessionExpired && (
            <p className="alert-error" role="alert">{collectionLabel} đã kết thúc. Không thể chạy hoặc nộp thêm bài.</p>
          )}
          <article className="card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-extrabold uppercase tracking-widest text-scratch-600">
                  {activeCollection ? `${activeCollection.title} · ${problem.code}` : `${problem.groupName} · ${problem.code} · ${problem.difficulty}`}
                </p>
                <h2 id="selected-problem-title" className="mt-1 text-3xl">{problem.title}</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="chip bg-amber-100 text-amber-800">⭐ {problem.points} điểm</span>
                <span className="chip bg-scratch-50 text-scratch-800" aria-live="polite">
                  {activeCollection
                    ? `⏱ ${formatDuration(elapsedMs / 1000)}`
                    : `⏱ Tổng thời gian: ${formatDuration(elapsedMs / 1000)}`}
                </span>
              </div>
            </div>
            <p className="mt-4 whitespace-pre-line text-ink/75">{problem.description}</p>
            {problem.hint && (
              <div className="mt-4 rounded-2xl bg-amber-50 p-4 border border-amber-100">
                <h3 className="font-display text-base text-amber-800 flex items-center gap-2">💡 Gợi ý</h3>
                <p className="mt-1 text-sm text-amber-700 whitespace-pre-line">{problem.hint}</p>
              </div>
            )}
            {problem.examples.length > 0 && (
              <div className="mt-4 rounded-2xl bg-brand-50 p-4">
                <h3 className="font-display text-base">Ví dụ</h3>
                <ul className="mt-1 space-y-1 text-sm text-ink/70">
                  {problem.examples.map((example) => <li key={example}>{example}</li>)}
                </ul>
              </div>
            )}
          </article>

          <section className="card !p-4 sm:!p-6" aria-labelledby="python-workspace-title">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="python-workspace-title" className="text-2xl">Bài làm của bạn</h2>
                <p className="text-sm text-ink/60">Nhấn Tab để thụt lề · Ctrl + Enter để chạy testcase</p>
              </div>
              <div className="flex gap-2">
                {running ? (
                  <button type="button" onClick={stopTests} className="btn-ghost btn-sm !border-rose-200 !text-rose-700 hover:!border-rose-400">
                    ■ Dừng
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={runTests}
                    disabled={!canRun || problem.testCases.length === 0}
                    className="btn-secondary btn-sm"
                  >
                    ▶ Chạy testcase
                  </button>
                )}
              </div>
            </div>
            <label htmlFor="arena-python-code" className="sr-only">Mã Python</label>
            <div className="flex min-h-72 overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 focus-within:border-scratch-400 focus-within:ring-4 focus-within:ring-scratch-400/30">
              <div
                ref={gutterRef}
                aria-hidden="true"
                className="w-12 shrink-0 overflow-hidden border-r border-white/10 py-4 pr-3 text-right font-mono text-sm leading-6 text-slate-500"
              >
                {Array.from({ length: lineCount }, (_, index) => <div key={index}>{index + 1}</div>)}
              </div>
              <textarea
                id="arena-python-code"
                value={code}
                onChange={(event) => {
                  setCode(event.target.value);
                  setAttemptCode(problem.id, event.target.value);
                }}
                onKeyDown={editIndentation}
                onScroll={(event) => {
                  if (gutterRef.current) gutterRef.current.scrollTop = event.currentTarget.scrollTop;
                }}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                maxLength={20000}
                wrap="off"
                disabled={!!activeCollection && (sessionStartedAt === null || sessionExpired)}
                className="min-h-72 min-w-0 flex-1 resize-y overflow-auto bg-transparent p-4 font-mono text-sm leading-6 text-emerald-100 caret-amber-300 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>
            <p className="mt-1 text-right text-xs text-ink/50">{code.length}/20.000 ký tự</p>
            {submissionMessage && <p className="alert-ok mt-3" role="status">{submissionMessage}</p>}
            {groupSubmissionMessage && <p className="alert-ok mt-3" role="status">{groupSubmissionMessage}</p>}
            {loggedIn && (
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={submitAnswer}
                    disabled={submitting || !hasCompleteTestRun || !canRun}
                    className="btn-primary btn-sm"
                  >
                    {submitting ? "Đang nộp..." : "Nộp bài và lưu điểm"}
                  </button>
                  {hasCompleteTestRun && <span className="text-sm text-ink/60">Tạm tính: {Math.floor(problem.points * passedCount / problem.testCases.length)}/{problem.points} điểm</span>}
                  {!hasCompleteTestRun && <span className="text-sm text-ink/60">Chạy hết testcase để bật nút nộp bài.</span>}
                </div>
                {selectedArticle && (
                  <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-scratch-50 p-4">
                    <button
                      type="button"
                      onClick={submitArticle}
                      disabled={groupSubmitting || !allCollectionComplete}
                      className="btn-secondary btn-sm"
                    >
                      {groupSubmitting ? "Đang lưu nhóm bài..." : "Nộp cả nhóm (lưu điểm & code)"}
                    </button>
                    <span className="text-sm text-ink/60">
                      {collectionProblems.filter((item) => hasCompleteFor(item)).length}/{collectionProblems.length} bài đã chạy xong testcase.
                      {" "}Mỗi bài được lưu điểm và code riêng, nhóm được lưu tổng điểm.
                    </span>
                  </div>
                )}
              </div>
            )}

            <section className="mt-6 overflow-hidden rounded-2xl bg-slate-900 text-slate-100" aria-label="Kết quả chạy Python">
              <div className="flex flex-wrap border-b border-white/10" role="tablist" aria-label="Terminal, Problems và Testcase">
                {([
                  { id: "terminal", label: "Terminal" },
                  { id: "problems", label: "Problems", count: executionProblemCount },
                  { id: "testcases", label: "Testcase", count: problem.testCases.length },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    id={`arena-result-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={resultTab === tab.id}
                    aria-controls="arena-result-panel"
                    onClick={() => setResultTab(tab.id)}
                    className={`px-4 py-3 text-sm font-bold transition ${
                      resultTab === tab.id ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    {tab.label}{"count" in tab ? ` (${tab.count})` : ""}
                  </button>
                ))}
                {running && <span className="ml-auto self-center px-4 text-xs text-emerald-300" role="status">Đang chạy testcase...</span>}
              </div>

              <div
                id="arena-result-panel"
                role="tabpanel"
                aria-labelledby={`arena-result-tab-${resultTab}`}
                className="min-h-32 p-4 sm:p-5"
              >
                {resultTab === "terminal" && (
                  <div className="space-y-4">
                    {problem.testCases.map((testCase, index) => {
                      const result = results[index];
                      if (!result) return null;
                      return (
                        <div key={`${problem.id}-terminal-${index}`}>
                          <p className="mb-1 text-xs font-bold text-emerald-300">Testcase {index + 1} · Input: {testCase.input || "(không có)"}</p>
                          <pre className="whitespace-pre-wrap break-words font-mono text-sm">
                            {result.error ? `Lỗi: ${result.error}` : result.output.trimEnd() || "(Chương trình không in kết quả.)"}
                          </pre>
                        </div>
                      );
                    })}
                    {Object.keys(results).length === 0 && (
                      <p className="font-mono text-sm text-white/55">
                        {running ? "Đang chạy testcase..." : "Nhấn “Chạy testcase” để xem output."}
                      </p>
                    )}
                  </div>
                )}

                {resultTab === "problems" && (
                  <div className="space-y-3" aria-live="polite">
                    {runError && <p className="whitespace-pre-wrap text-sm text-rose-300">{runError}</p>}
                    {problem.testCases.map((_testCase, index) => {
                      const error = results[index]?.error;
                      return error ? (
                        <p key={`${problem.id}-problem-${index}`} className="whitespace-pre-wrap text-sm text-rose-300">
                          Testcase {index + 1}: {error}
                        </p>
                      ) : null;
                    })}
                    {!runError && executionProblemCount === 0 && (
                      <p className="text-sm text-white/60">
                        {Object.keys(results).length === 0
                          ? "Chưa có lỗi nào được ghi nhận."
                          : passedCount === problem.testCases.length
                            ? "Không phát hiện vấn đề nào."
                            : `${problem.testCases.length - passedCount} testcase chưa khớp output mong đợi. Xem chi tiết trong tab Testcase.`}
                      </p>
                    )}
                  </div>
                )}

                {resultTab === "testcases" && (
                  <div>
                    {problem.testCases.length === 0 ? (
                      <p className="text-sm text-amber-200">Bài này chưa có testcase tự động. Quản trị viên cần bổ sung bảng “Khi chạy đúng” trong tài liệu Word.</p>
                    ) : (
                      <>
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm text-white/60">Các bộ kiểm tra và output mong đợi của đề bài.</p>
                          {Object.keys(results).length > 0 && !running && (
                            <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                              passedCount === problem.testCases.length ? "bg-emerald-400/15 text-emerald-200" : "bg-amber-400/15 text-amber-200"
                            }`}>
                              {passedCount}/{problem.testCases.length} đạt
                            </span>
                          )}
                        </div>
                        <ol className="grid gap-3 md:grid-cols-2">
                          {problem.testCases.map((testCase, index) => {
                            const result = results[index];
                            const passed = !!result && !result.error && normalizeOutput(result.output) === normalizeOutput(testCase.expected);
                            return (
                              <li key={`${problem.id}-${index}`} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                                <div className="flex items-center justify-between gap-2">
                                  <h3 className="font-display text-base">Testcase {index + 1}</h3>
                                  {result ? (
                                    <span className={`text-sm font-extrabold ${passed ? "text-emerald-300" : "text-rose-300"}`}>
                                      {passed ? "✓ Đạt" : "✗ Chưa đạt"}
                                    </span>
                                  ) : <span className="text-xs text-white/45">{running ? "Đang chạy..." : "Chưa chạy"}</span>}
                                </div>
                                <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                                  <div>
                                    <p className="font-bold text-white/60">Input</p>
                                    <pre className="mt-1 min-h-10 whitespace-pre-wrap rounded-lg bg-black/20 p-2 font-mono">{testCase.input || "(không có)"}</pre>
                                  </div>
                                  <div>
                                    <p className="font-bold text-white/60">Output mong đợi</p>
                                    <pre className="mt-1 min-h-10 whitespace-pre-wrap rounded-lg bg-black/20 p-2 font-mono">{testCase.expected.trimEnd()}</pre>
                                  </div>


                                </div>
                                {result && (
                                  <div className="mt-3 text-sm">
                                    <p className="font-bold text-white/60">Output của bạn</p>
                                    <pre className={`mt-1 whitespace-pre-wrap rounded-lg p-2 font-mono ${
                                      passed ? "bg-emerald-400/10 text-emerald-200" : "bg-rose-400/10 text-rose-200"
                                    }`}>
                                      {result.error ?? (result.output.trimEnd() || "(không có output)")}
                                    </pre>
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ol>
                        {!loggedIn && (
                          <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row sm:items-center border border-scratch-200 rounded-2xl bg-scratch-50 p-4 text-center sm:text-left">
                            <p className="text-sm text-ink/65 leading-relaxed">
                              Bạn vẫn có thể chạy thử testcase;{" "}
                              <span className="font-bold text-scratch-700">đăng nhập</span>{" "}
                              để lưu điểm và lên bảng xếp hạng.
                            </p>
                            <div className="flex items-center gap-2 sm:justify-end">
                              <button
                                onClick={() => (window.location.href = "/dang-nhap?next=%2Fdau-truong")}
                                className="btn-primary btn-sm rounded-full"
                              >
                                Đăng nhập
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </section>
          </section>
        </section>
      )}
    </div>
  );
}

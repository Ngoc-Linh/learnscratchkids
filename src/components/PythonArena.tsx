"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { sendJson } from "@/lib/client";
import type { PythonExam, PythonPracticeArticle, PythonProblem } from "@/lib/python-arena";
import LeaderboardSidebar from "./LeaderboardSidebar";
import StringPlayground from "./StringPlayground";
import BeePlayground from "./BeePlayground";

type TestResult = {
  output: string;
  error?: string;
};

type SavedCodeInput = {
  problemCode?: string | null;
  code?: string | null;
};

// Lưu riêng lời giải và kết quả testcase của từng bài để chuyển bài không mất code,
// và có thể nộp cả nhóm article cùng lúc.
type ProblemAttempt = {
  code: string;
  results: Record<number, TestResult>;
};

type ArenaSection = "problems" | "playground" | "bee" | "exams";
type ResultTab = "terminal" | "problems" | "testcases";
type PythonArenaView = "arena" | "practice";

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

type SavedProblemDraft = {
  problemCode: string;
  code: string;
  updatedAt?: string;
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

// Đề bài nhập từ Word thường là văn bản thuần nhiều dòng. Tách thành đoạn,
// danh sách và nhãn Input/Output để học viên quét nhanh thay vì đọc một khối dài.
function InlineCode({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`)/g).map((part, index) =>
        part.startsWith("`") && part.endsWith("`") && part.length > 1 ? (
          <code key={index} className="arena-statement-code">{part.slice(1, -1)}</code>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}

function renderStatement(text: string): ReactNode[] {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = () => {
    if (listItems.length === 0) return;
    const items = listItems;
    listItems = [];
    blocks.push(
      <ul key={`list-${blocks.length}`} className="ml-5 list-disc space-y-1">
        {items.map((item, index) => <li key={index}><InlineCode text={item} /></li>)}
      </ul>,
    );
  };

  for (const [index, line] of lines.entries()) {
    const bullet = /^(?:[-•*]|\d+[.)])\s+(.*)$/.exec(line);
    if (bullet) {
      listItems.push(bullet[1]);
      continue;
    }
    flushList();

    const labeled = /^(Ví dụ|Input|Output|Đầu vào|Đầu ra)\s*:?\s*(.*)$/i.exec(line);
    if (labeled) {
      blocks.push(
        <div key={index} className="flex flex-wrap items-start gap-2">
          <span className="arena-statement-label">{labeled[1]}</span>
          {labeled[2] && (
            <pre className="min-w-0 flex-1 whitespace-pre-wrap rounded-xl bg-ink/5 px-3 py-2 font-mono text-sm text-ink/80">
              <InlineCode text={labeled[2]} />
            </pre>
          )}
        </div>,
      );
      continue;
    }

    blocks.push(<p key={index}><InlineCode text={line} /></p>);
  }
  flushList();
  return blocks;
}

const DONE_LABEL_CLASS =
  "ml-2 inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 align-middle text-xs font-extrabold text-emerald-800";

export default function PythonArena({
  problems,
  exams,
  articles = [],
  loggedIn,
  userName,
  hideIntro = false,
  view = "arena",
}: {
  problems: PythonProblem[];
  exams: PythonExam[];
  articles?: PythonPracticeArticle[];
  loggedIn: boolean;
  userName?: string;
  hideIntro?: boolean;
  view?: PythonArenaView;
}) {
  const [section, setSection] = useState<ArenaSection>(view === "arena" ? "bee" : "problems");
  const [selectedId, setSelectedId] = useState(problems[0]?.id ?? "");
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [examStartedAt, setExamStartedAt] = useState<number | null>(null);
  const [articleStartedAt, setArticleStartedAt] = useState<number | null>(null);
  const [sessionEndedAt, setSessionEndedAt] = useState<number | null>(null);
  const [practiceStartedAt, setPracticeStartedAt] = useState<number | null>(null);
  const [practiceProblemOpened, setPracticeProblemOpened] = useState(false);
  const [attempts, setAttempts] = useState<Record<string, ProblemAttempt>>({});
  const [resultTab, setResultTab] = useState<ResultTab>("testcases");
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [runError, setRunError] = useState("");
  const [submissionMessage, setSubmissionMessage] = useState("");
  const [groupSubmissionMessage, setGroupSubmissionMessage] = useState("");
  const [groupSubmitting, setGroupSubmitting] = useState(false);
  const [savedArticleResult, setSavedArticleResult] = useState<SavedArticleResult | null>(null);
  const [savedCodes, setSavedCodes] = useState<Set<string>>(new Set());
  const [now, setNow] = useState(0);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState("");
  const [leaderboardRefreshKey, setLeaderboardRefreshKey] = useState(0);
  const [runMode, setRunMode] = useState<"none" | "tests" | "interactive">("none");
  const [interactiveCaseIndex, setInteractiveCaseIndex] = useState(0);
  const [interactiveOutput, setInteractiveOutput] = useState("");
  const [interactiveCheck, setInteractiveCheck] = useState<{
    index: number;
    passed: boolean;
    input: string;
    expected: string;
    actual: string;
  } | null>(null);
  const [inputPrompt, setInputPrompt] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState("");
  const workerRef = useRef<Worker | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const problemListRef = useRef<HTMLElement | null>(null);
  const workspaceRef = useRef<HTMLElement | null>(null);
  const [workspaceScrollKey, setWorkspaceScrollKey] = useState(0);
  const interactiveOutputRef = useRef("");
  const interactiveProgramOutputRef = useRef("");
  const interactiveInputLinesRef = useRef<string[]>([]);
  const interactiveInputIndexRef = useRef(0);
  const interactiveUsedInputsRef = useRef<string[]>([]);
  const problem = problems.find(({ id }) => id === selectedId) ?? problems[0];

  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab");
    setSection(tab === "bai-tap" ? "problems" : view === "arena" ? "bee" : "problems");
  }, [view]);

  // Code hiển thị luôn lấy từ attempt đã lưu (hoặc draft nạp từ server) của bài đang mở.
  const code = problem ? attempts[problem.id]?.code ?? problem.starterCode : "";
  const lineCount = code.split("\n").length;
  const selectedExam = exams.find(({ id }) => id === selectedExamId);
  const selectedArticle = articles.find(({ id }) => id === selectedArticleId);
  const activeCollection = selectedExam ?? selectedArticle;
  const collectionLabel = selectedExam ? "Kỳ thi" : selectedArticle ? "Bài tập" : "";
  const sessionStartedAt = activeCollection
    ? selectedExam ? examStartedAt : articleStartedAt
    : loggedIn ? practiceStartedAt : null;
  const sessionEnded = sessionEndedAt !== null;
  const clockNow = sessionEndedAt ?? now;
  const elapsedMs = sessionStartedAt ? Math.max(0, clockNow - sessionStartedAt) : 0;
  const remainingSeconds = activeCollection && sessionStartedAt
    ? Math.max(0, activeCollection.durationMinutes * 60 - Math.floor((clockNow - sessionStartedAt) / 1000))
    : null;
  const sessionExpired = !!activeCollection && remainingSeconds === 0 && sessionStartedAt !== null;
  const canRun = !running && !sessionEnded && (!activeCollection || (sessionStartedAt !== null && !sessionExpired));
  const results = problem ? attempts[problem.id]?.results ?? {} : {};
  const isDone = (item?: PythonProblem) => !!item && savedCodes.has(item.code);
  const hasCompleteFor = (item?: PythonProblem) => !!item &&
    item.testCases.length > 0 &&
    (attempts[item.id]?.code.trim() ?? "") !== "" &&
    item.testCases.every((_testCase, index) => attempts[item.id]?.results[index] !== undefined);
  const collectionProblems = activeCollection
    ? activeCollection.problemIds
        .map((id) => problems.find((item) => item.id === id))
        .filter((item): item is PythonProblem => !!item)
    : [];
  const problemIndex = problem ? collectionProblems.findIndex((item) => item.id === problem.id) : -1;
  const completedInCollection = collectionProblems.filter((item) => hasCompleteFor(item)).length;
  const allCollectionComplete = !!activeCollection &&
    collectionProblems.length === activeCollection.problemIds.length &&
    collectionProblems.every((item) => hasCompleteFor(item)) &&
    sessionStartedAt !== null && !sessionExpired && !sessionEnded;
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
    clearInteractiveState();
    setRunError(`Đã hết giờ ${collectionLabel.toLowerCase()}. Các testcase đang chạy đã được dừng.`);
    setResultTab("problems");
  }, [sessionExpired, running, collectionLabel]);

  // Chỉ đánh dấu “Đã làm” khi có code đã nộp thành công, không đánh dấu bản lưu đang soạn.
  const markSavedCodes = useCallback((items: SavedCodeInput[]) => {
    const valid = items
      .filter((item) => !!item.problemCode && !!item.code?.trim())
      .map((item) => item.problemCode as string);
    if (valid.length === 0) return;
    setSavedCodes((current) => {
      if (valid.every((code) => current.has(code))) return current;
      const next = new Set(current);
      for (const code of valid) next.add(code);
      return next;
    });
  }, []);

  const loadSubmittedCodes = useCallback(async (signal?: AbortSignal) => {
    if (!loggedIn) {
      setSavedCodes(new Set());
      return;
    }
    const response = await fetch("/api/python-arena/submissions", { signal });
    const payload = await response.json() as { submissions?: SavedCodeInput[]; error?: string };
    if (!response.ok) throw new Error(payload.error ?? "Không tải được bài đã nộp.");
    if (signal?.aborted) return;
    markSavedCodes(payload.submissions ?? []);
  }, [loggedIn, markSavedCodes]);

  useEffect(() => {
    if (!loggedIn) {
      setSavedCodes(new Set());
      return;
    }
    const controller = new AbortController();
    void loadSubmittedCodes(controller.signal).catch(() => {
      // Không chặn học viên làm bài nếu không tải được danh sách bài đã nộp.
    });
    return () => controller.abort();
  }, [loggedIn, loadSubmittedCodes]);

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
      const valid = submission && Array.isArray(submission.answers) ? submission : null;
      setSavedArticleResult(valid);
      if (valid) markSavedCodes(valid.answers);
    }
  }, [loggedIn, markSavedCodes]);

  const loadDrafts = useCallback(async (problemCodes: string[], signal?: AbortSignal) => {
    if (!loggedIn || problemCodes.length === 0) return;
    const uniqueCodes = [...new Set(problemCodes)].slice(0, 100);
    const response = await fetch(`/api/python-arena/drafts?problemCodes=${encodeURIComponent(uniqueCodes.join(","))}`, { signal });
    const payload = await response.json() as { drafts?: SavedProblemDraft[]; error?: string };
    if (!response.ok) throw new Error(payload.error ?? "Không tải được bài đã lưu.");
    if (signal?.aborted || !Array.isArray(payload.drafts)) return;
    const draftByCode = new Map(payload.drafts.map((draft) => [draft.problemCode, draft.code]));
    setAttempts((current) => {
      const next = { ...current };
      for (const item of problems) {
        const savedCode = draftByCode.get(item.code);
        if (!savedCode) continue;
        const existing = next[item.id];
        // Không ghi đè code người dùng đang soạn; chỉ nạp khi bài chưa có code hoặc còn code khởi đầu.
        if (!existing || !existing.code || existing.code === item.starterCode) {
          next[item.id] = { code: savedCode, results: existing?.results ?? {} };
        }
      }
      return next;
    });
  }, [loggedIn, problems]);

  const saveDrafts = useCallback(async (items: { problemCode: string; code: string }[]) => {
    if (!loggedIn || items.length === 0) return;
    const byCode = new Map<string, string>();
    for (const item of items) {
      if (item.code.trim()) byCode.set(item.problemCode, item.code);
    }
    const payload = [...byCode].map(([problemCode, code]) => ({ problemCode, code }));
    if (payload.length === 0) return;
    const response = await sendJson("/api/python-arena/drafts", "POST", { items: payload });
    if (!response.ok) {
      throw new Error(response.data?.error ?? "Không lưu được bài đã làm.");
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
    if (problems.length === 0) return;
    void loadDrafts(problems.map((item) => item.code)).catch(() => {
      // Không chặn học viên làm bài nếu không tải được bản lưu cũ.
    });
  }, [problems, loadDrafts]);

  useEffect(() => {
    if (!selectedArticleId) return;
    const article = articles.find((item) => item.id === selectedArticleId);
    if (!article) return;
    const codes = article.problemIds
      .map((id) => problems.find((item) => item.id === id)?.code)
      .filter((code): code is string => !!code);
    void loadDrafts(codes).catch(() => {
      // Giữ nguyên code đang soạn nếu không tải được bản lưu.
    });
  }, [selectedArticleId, articles, problems, loadDrafts]);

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
  }, [section, leaderboardRefreshKey]);

  useEffect(() => {
    if (workspaceScrollKey === 0) return;
    workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [workspaceScrollKey]);

  function stopWorker() {
    workerRef.current?.terminate();
    workerRef.current = null;
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }

  function clearInteractiveState() {
    setRunMode("none");
    setInputPrompt(null);
    setInputValue("");
    setInteractiveOutput("");
    setInteractiveCheck(null);
    interactiveOutputRef.current = "";
    interactiveProgramOutputRef.current = "";
    interactiveInputLinesRef.current = [];
    interactiveInputIndexRef.current = 0;
    interactiveUsedInputsRef.current = [];
  }

  function appendInteractiveOutput(text: string, isEcho = false) {
    const remaining = 20000 - interactiveOutputRef.current.length;
    if (remaining <= 0) return;
    const chunk = text.slice(0, remaining);
    const next = interactiveOutputRef.current + chunk;
    interactiveOutputRef.current = next;
    // Input được echoes lên terminal cho dễ đọc, nhưng không tính vào output chấm điểm.
    if (!isEcho) interactiveProgramOutputRef.current += chunk;
    setInteractiveOutput(next);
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

  function selectProblem(id: string, isCollectionProblem = !!activeCollection, shouldScroll = true) {
    stopWorker();
    const nextProblem = problems.find(({ id: problemId }) => problemId === id);
    if (!nextProblem) return;
    setSelectedId(id);
    setResultTab("testcases");
    setInteractiveCaseIndex(0);
    clearInteractiveState();
    setRunError("");
    setSubmissionMessage("");
    setGroupSubmissionMessage("");
    setRunning(false);
    if (!isCollectionProblem) {
      setSessionEndedAt(null);
      setPracticeProblemOpened(true);
      if (loggedIn) {
        const openedAt = Date.now();
        setPracticeStartedAt((startedAt) => startedAt ?? openedAt);
        setNow(openedAt);
      }
    }
    if (shouldScroll) setWorkspaceScrollKey((key) => key + 1);
  }

  function goToProblem(offset: number) {
    const next = collectionProblems[problemIndex + offset];
    if (next) selectProblem(next.id, true);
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
    setSessionEndedAt(null);
    selectProblem(collection.problemIds[0], true, false);
    const codes = collection.problemIds
      .map((id) => problems.find((item) => item.id === id)?.code)
      .filter((code): code is string => !!code);
    void loadDrafts(codes).catch(() => {
      // Vẫn cho làm bài mới nếu không tải được code đã lưu.
    });
  }

  function startSession() {
    if (!activeCollection) return;
    stopWorker();
    resetAttempts(activeCollection.problemIds);
    setSessionEndedAt(null);
    setResultTab("testcases");
    setRunError("");
    setSubmissionMessage("");
    setGroupSubmissionMessage("");
    if (selectedExam) setExamStartedAt(Date.now());
    else setArticleStartedAt(Date.now());
    setNow(Date.now());
    const codes = activeCollection.problemIds
      .map((id) => problems.find((item) => item.id === id)?.code)
      .filter((code): code is string => !!code);
    void loadDrafts(codes).catch(() => {
      // Bài mới vẫn dùng code khởi đầu nếu không tải được bản lưu.
    });
  }

  function runTests() {
    if (!problem || !canRun || problem.testCases.length === 0) return;
    const activeProblemId = problem.id;
    stopWorker();
    clearInteractiveState();
    setRunMode("tests");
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
      setRunMode("none");
      setRunError("Trình duyệt không hỗ trợ Web Worker nên không thể chạy Python.");
      setResultTab("problems");
      return;
    }

    workerRef.current = worker;
    timeoutRef.current = window.setTimeout(() => {
      stopWorker();
      setRunning(false);
      setRunMode("none");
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
        setRunMode("none");
      } else if (event.data.type === "problem") {
        stopWorker();
        setRunning(false);
        setRunMode("none");
        setRunError(event.data.text ?? "Không thể chạy chương trình Python.");
        setResultTab("problems");
      }
    };

    worker.onerror = () => {
      stopWorker();
      setRunning(false);
      setRunMode("none");
      setRunError("Không thể tải trình chạy Python. Hãy kiểm tra kết nối mạng rồi thử lại.");
      setResultTab("problems");
    };

    worker.postMessage({
      type: "run-tests",
      code,
      testCases: problem.testCases.map(({ input }) => ({ input })),
    });
  }

  // Chạy như trang /san-pham#python: input() chờ người dùng nhập,
  // output chương trình sau đó được đối chiếu với testcase đã chọn.
  function runInteractive() {
    if (!problem || !canRun) return;
    if (problem.testCases.length === 0) {
      setRunError("Bài này chưa có testcase để đối chiếu output.");
      setResultTab("problems");
      return;
    }
    const caseIndex = Math.min(Math.max(interactiveCaseIndex, 0), problem.testCases.length - 1);
    const selectedCase = problem.testCases[caseIndex];
    stopWorker();
    clearInteractiveState();
    setRunMode("interactive");
    setInteractiveCaseIndex(caseIndex);
    setResultTab("terminal");
    setRunError("");
    setSubmissionMessage("");
    interactiveInputLinesRef.current = selectedCase.input.split(/\r?\n/);
    interactiveInputIndexRef.current = 0;
    setRunning(true);

    let worker: Worker;
    try {
      worker = new Worker("/python-worker.js");
    } catch {
      setRunning(false);
      setRunMode("none");
      setRunError("Trình duyệt không hỗ trợ Web Worker nên không thể chạy Python.");
      setResultTab("problems");
      return;
    }
    workerRef.current = worker;
    timeoutRef.current = window.setTimeout(() => {
      stopWorker();
      setRunning(false);
      setRunMode("none");
      setInputPrompt(null);
      setRunError("Đã dừng chương trình vì chạy quá lâu. Kiểm tra vòng lặp trong code.");
      setResultTab("problems");
    }, 30000);

    worker.onmessage = (event: MessageEvent<{ type: string; text?: string; prompt?: string }>) => {
      if (event.data.type === "output") {
        appendInteractiveOutput(event.data.text ?? "");
        return;
      }
      if (event.data.type === "input") {
        const lines = interactiveInputLinesRef.current;
        const lineIndex = interactiveInputIndexRef.current;
        interactiveInputIndexRef.current += 1;
        setInputPrompt(event.data.prompt ?? "");
        setInputValue(lines[lineIndex] ?? "");
        return;
      }
      if (event.data.type === "done") {
        stopWorker();
        setRunning(false);
        setRunMode("none");
        setInputPrompt(null);
        const actual = interactiveProgramOutputRef.current;
        setInteractiveCheck({
          index: caseIndex,
          passed: normalizeOutput(actual) === normalizeOutput(selectedCase.expected),
          input: interactiveUsedInputsRef.current.join("\n"),
          expected: selectedCase.expected,
          actual,
        });
        return;
      }
      if (event.data.type === "problem") {
        stopWorker();
        setRunning(false);
        setRunMode("none");
        setInputPrompt(null);
        setRunError(event.data.text ?? "Không thể chạy chương trình Python.");
        setResultTab("problems");
      }
    };
    worker.onerror = () => {
      stopWorker();
      setRunning(false);
      setRunMode("none");
      setInputPrompt(null);
      setRunError("Không thể tải trình chạy Python. Hãy kiểm tra kết nối mạng rồi thử lại.");
      setResultTab("problems");
    };
    worker.postMessage({ type: "run", code });
  }

  function sendInteractiveInput(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inputPrompt === null || !workerRef.current) return;
    appendInteractiveOutput(`${inputPrompt}${inputValue}\n`, true);
    interactiveUsedInputsRef.current.push(inputValue);
    workerRef.current.postMessage({ type: "stdin", value: inputValue });
    setInputPrompt(null);
    setInputValue("");
  }

  function stopTests() {
    stopWorker();
    setRunning(false);
    setRunMode("none");
    setInputPrompt(null);
    if (runMode === "interactive") {
      appendInteractiveOutput("\n[Đã dừng chương trình]", true);
      return;
    }
    setRunError("Đã dừng lượt chạy testcase.");
    setResultTab("problems");
  }

  async function submitOne(
    item: PythonProblem,
    itemCode: string,
    itemResults: Record<number, TestResult>,
    elapsed: number,
  ) {
    const response = await sendJson("/api/python-arena/submissions", "POST", {
      problemCode: item.code,
      code: itemCode,
      elapsedMs: elapsed,
      testResults: item.testCases.map((_testCase, index) => ({
        output: itemResults[index]?.output ?? "",
        error: itemResults[index]?.error,
      })),
    });
    if (!response.ok) {
      throw new Error(response.data?.error ?? `Không thể nộp bài “${item.title}”.`);
    }
    const score = typeof response.data?.score === "number" ? response.data.score : 0;
    const maxScore = typeof response.data?.maxScore === "number" ? response.data.maxScore : item.points;
    markSavedCodes([{ problemCode: item.code, code: itemCode }]);
    return { score, maxScore, recordUpdated: !!response.data?.recordUpdated };
  }

  async function submitArticleAnswers(items: PythonProblem[], elapsed: number, early = false) {
    if (!selectedArticle || !loggedIn || groupSubmitting || items.length === 0) return;
    setGroupSubmitting(true);
    setRunError("");
    setGroupSubmissionMessage("");
    const answers = items.map((item) => ({
      problemCode: item.code,
      code: attempts[item.id]?.code ?? "",
      testResults: item.testCases.map((_testCase, index) => ({
        output: attempts[item.id]?.results[index]?.output ?? "",
        error: attempts[item.id]?.results[index]?.error,
      })),
    }));
    try {
      const response = await sendJson("/api/python-arena/article-submissions", "POST", {
        articleId: selectedArticle.id,
        elapsedMs: elapsed,
        answers,
      });
      if (!response.ok) {
        throw new Error(response.data?.error ?? "Không thể nộp nhóm bài. Vui lòng thử lại.");
      }
      const totalScore = typeof response.data?.totalScore === "number" ? response.data.totalScore : 0;
      const maxScore = typeof response.data?.maxScore === "number" ? response.data.maxScore : 0;
      const prefix = early ? "Đã nộp sớm" : "Đã nộp";
      markSavedCodes(answers);
      setGroupSubmissionMessage(
        response.data?.recordUpdated
          ? `${prefix} ${answers.length} bài: ${totalScore}/${maxScore} điểm nhóm, kèm code từng bài.`
          : `Nhóm đã được ghi nhận (${totalScore}/${maxScore}); kỷ lục hiện tại của bạn tốt hơn.`,
      );
      void loadSavedArticleResult(selectedArticle.id).catch(() => {
        // Bỏ qua lỗi tải lại; kết quả nộp vẫn đã được lưu.
      });
    } catch (error) {
      setRunError(error instanceof Error ? error.message : "Không thể nộp nhóm bài.");
      setResultTab("problems");
    } finally {
      setGroupSubmitting(false);
    }
  }

  async function submitAnswer() {
    if (!problem || !loggedIn || !hasCompleteTestRun || !canRun || sessionEnded) return;
    if (sessionExpired) {
      setRunError(`Đã hết giờ ${collectionLabel.toLowerCase()}. Không thể nộp thêm bài.`);
      setResultTab("problems");
      return;
    }
    setSubmitting(true);
    setRunError("");
    setSubmissionMessage("");
    const elapsed = Math.max(0, Date.now() - (activeCollection ? sessionStartedAt ?? Date.now() : practiceStartedAt ?? Date.now()));
    try {
      const result = await submitOne(problem, code, results, elapsed);
      setSubmissionMessage(
        result.recordUpdated
          ? `Đã nộp bài thành công: ${result.score}/${result.maxScore} điểm. Code đã được lưu lại.`
          : `Bài đã được ghi nhận (${result.score}/${result.maxScore}); kỷ lục hiện tại của bạn tốt hơn. Code đã được lưu lại.`,
      );
    } catch (error) {
      setRunError(error instanceof Error ? error.message : "Không thể nộp bài. Vui lòng thử lại.");
      setResultTab("problems");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitArticle() {
    if (!selectedArticle || !loggedIn || !sessionStartedAt || sessionExpired || !allCollectionComplete || groupSubmitting || sessionEnded) return;
    await submitArticleAnswers(collectionProblems, Math.max(0, Date.now() - sessionStartedAt));
  }

  // Kết thúc sớm: lưu toàn bộ code đã làm, nộp các bài đã chạy xong testcase rồi khóa bài.
  async function finishSession() {
    if (!loggedIn || !sessionStartedAt || sessionEnded || submitting || groupSubmitting) return;
    stopWorker();
    setRunning(false);
    clearInteractiveState();
    const endedAt = Date.now();
    setSessionEndedAt(endedAt);
    setRunError("");
    setSubmissionMessage("");
    setGroupSubmissionMessage("");

    const workItems = activeCollection ? collectionProblems : problem ? [problem] : [];
    const drafts = workItems
      .map((item) => ({ problemCode: item.code, code: attempts[item.id]?.code ?? "" }))
      .filter((item) => item.code.trim());
    let savedCode = true;
    try {
      await saveDrafts(drafts);
    } catch {
      savedCode = false;
    }
    const elapsed = Math.max(0, endedAt - sessionStartedAt);
    const completed = workItems.filter((item) => hasCompleteFor(item));

    try {
      if (selectedArticle) {
        if (completed.length > 0) await submitArticleAnswers(completed, elapsed, true);
        else setGroupSubmissionMessage("Đã lưu bài làm. Chưa có bài nào chạy xong testcase để chấm điểm.");
      } else if (selectedExam) {
        if (completed.length > 0) {
          setSubmitting(true);
          let score = 0;
          let maxScore = 0;
          for (const item of completed) {
            const result = await submitOne(item, attempts[item.id]?.code ?? "", attempts[item.id]?.results ?? {}, elapsed);
            score += result.score;
            maxScore += result.maxScore;
          }
          setSubmitting(false);
          setSubmissionMessage(`Đã nộp sớm ${completed.length} bài: ${score}/${maxScore} điểm; code đã được lưu lại.`);
        } else {
          setSubmissionMessage("Đã lưu bài làm. Chưa có bài nào chạy xong testcase để chấm điểm.");
        }
      } else if (problem && hasCompleteFor(problem)) {
        const result = await submitOne(problem, code, results, elapsed);
        setSubmissionMessage(`Đã nộp sớm bài này: ${result.score}/${result.maxScore} điểm. Code đã được lưu lại.`);
      } else {
        setSubmissionMessage("Đã lưu bài làm. Chưa chạy xong testcase để chấm điểm.");
      }
    } catch (error) {
      setSubmitting(false);
      setRunError(error instanceof Error ? error.message : "Không thể nộp bài sớm. Vui lòng thử lại.");
      setResultTab("problems");
    }
    if (!savedCode) {
      setRunError("Bài đã nộp nhưng không lưu được code. Hãy kiểm tra kết nối rồi thử lại.");
      setResultTab("problems");
    }
  }

  function restartSession() {
    if (!sessionEnded) return;
    const startedAt = Date.now();
    setSessionEndedAt(null);
    clearInteractiveState();
    if (selectedExam) setExamStartedAt(startedAt);
    else if (selectedArticle) setArticleStartedAt(startedAt);
    else setPracticeStartedAt(startedAt);
    setNow(startedAt);
    setRunError("");
    setSubmissionMessage("");
    setGroupSubmissionMessage("");
    void loadDrafts(workItemCodes()).catch(() => {
      // Giữ code hiện tại nếu không tải được bản lưu.
    });
  }

  function workItemCodes() {
    const items = activeCollection ? collectionProblems : problem ? [problem] : [];
    return items.map((item) => item.code);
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
      setAttemptCode(problem.id, textarea.value);
    }
  }

  const tabs: { id: ArenaSection; label: string; count?: number }[] = view === "arena"
    ? [
        { id: "bee", label: "Ong tìm chữ và số" },
        { id: "playground", label: "Sân chơi" },
      ]
    : [
        { id: "problems", label: "Bài tập theo nhóm", count: articles.length },
        { id: "exams", label: "Kỳ thi", count: exams.length },
      ];

  return (
    <div className="container-page py-8 sm:py-12">
      {!hideIntro && (
        <section className="overflow-hidden rounded-[2rem] bg-[#111a31] text-white shadow-[0_24px_70px_-35px_rgba(17,26,49,0.75)]">
          <div className="relative px-6 py-8 sm:px-10 sm:py-10">
            <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full bg-scratch-500/20 blur-3xl" aria-hidden="true" />
            <p className="relative text-sm font-extrabold uppercase tracking-[0.18em] text-orange-300">🐍 ScratchKids · Python</p>
            <h1 className="relative mt-3 text-4xl sm:text-5xl">
              {view === "arena" ? "Đấu trường Python" : "Bài tập Python"}
            </h1>
            <p className="relative mt-3 max-w-2xl text-base text-white/70 sm:text-lg">
              {view === "arena"
                ? "Khám phá thử thách Ong tìm chữ và số, hoặc rèn kỹ năng qua Sân chơi Python."
                : "Luyện tập theo nhóm và thử sức với các kỳ thi Python có tính giờ."}
            </p>
            <div className="relative mt-6 flex flex-wrap gap-2 text-sm font-bold">
              {view === "arena" ? (
                <>
                  <span className="rounded-full bg-white/10 px-4 py-2">🐝 Ong tìm chữ và số</span>
                  <span className="rounded-full bg-white/10 px-4 py-2">🎮 Sân chơi Python</span>
                </>
              ) : (
                <>
                  <span className="rounded-full bg-white/10 px-4 py-2">⚡ Chấm testcase tự động</span>
                  <span className="rounded-full bg-white/10 px-4 py-2">⏱ Tính thời gian làm bài</span>
                  <span className="rounded-full bg-white/10 px-4 py-2">🎯 {problems.length} bài tập</span>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {hideIntro && (
        <div id="python-arena" className="arena-home mb-8 scroll-mt-24">
          <div className="arena-home-glow" aria-hidden="true" />
          <div className="relative mx-auto max-w-3xl text-center">
            <span className="arena-home-eyebrow">🐍 SCRATCHKIDS · PYTHON</span>
            <h2 className="section-title mt-4">
              Đấu trường <span className="arena-home-accent">Python</span>
            </h2>
            <p className="arena-home-desc mx-auto mt-3 max-w-2xl">
              Luyện giải bài tập theo nhóm, chơi Sân chơi chuỗi hạt và thi thử có tính giờ để lên bảng xếp hạng.
            </p>
            <div className="arena-home-features mt-6 flex flex-wrap justify-center gap-2">
              <span>⚡ Chấm testcase tự động</span>
              <span>🎮 Sân chơi chuỗi hạt</span>
              <span>🏆 Lên bảng xếp hạng</span>
            </div>
          </div>
        </div>
      )}

      <div className={hideIntro ? "arena-home-tabs" : "mt-7 border-b border-ink/10"}>
        <nav
          className="flex flex-wrap gap-2"
          aria-label={view === "arena" ? "Danh mục đấu trường" : "Danh mục bài tập Python"}
          role="tablist"
        >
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
                setSessionEndedAt(null);
                clearInteractiveState();
                if (tab.id === "problems") {
                  setSelectedExamId(null);
                  setExamStartedAt(null);
                } else if (tab.id === "playground" || tab.id === "bee") {
                  setSelectedExamId(null);
                  setExamStartedAt(null);
                  setSelectedArticleId(null);
                  setArticleStartedAt(null);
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
          <div className="min-w-0 lg:col-span-8">
            {section === "problems" && (
              <section ref={problemListRef} className="mt-5 scroll-mt-28 space-y-4" aria-labelledby="problem-list-title">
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
                          {isSelected ? "Đang xem đề" : "Mở bài tập →"}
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
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`chip ${sessionExpired || sessionEnded ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`} aria-live="polite">
                            {sessionEnded ? "Đã kết thúc" : sessionExpired ? "Hết giờ" : `⏱ Còn ${formatDuration(remainingSeconds ?? 0)}`}
                          </span>
                          {!sessionEnded && !sessionExpired && (
                            <button type="button" onClick={finishSession} className="btn-ghost btn-sm" disabled={submitting || groupSubmitting}>
                              Kết thúc bài
                            </button>
                          )}
                        </div>
                      ) : (
                        <button type="button" onClick={startSession} className="btn-primary btn-sm">Bắt đầu làm bài</button>
                      )}
                    </div>
                    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-ink/[0.03] px-4 py-3">
                      <div className="h-2 min-w-24 flex-1 overflow-hidden rounded-full bg-ink/10">
                        <div
                          className="arena-progress-fill h-full rounded-full"
                          style={{ width: `${collectionProblems.length ? (completedInCollection / collectionProblems.length) * 100 : 0}%` }}
                        />
                      </div>
                      <span className="text-xs font-extrabold text-ink/60">
                        {completedInCollection}/{collectionProblems.length} bài đã chạy xong testcase
                      </span>
                    </div>
                    <ol className="divide-y divide-ink/10">
                      {selectedArticle.problemIds.map((problemId, index) => {
                        const articleProblem = problems.find(({ id }) => id === problemId);
                        if (!articleProblem) return null;
                        return (
                          <li key={problemId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                            <div>
                              <p className="font-display font-bold">
                                {index + 1}. {articleProblem.title}
                                {isDone(articleProblem) && <span className={DONE_LABEL_CLASS}>Đã làm</span>}
                              </p>
                              <p className="text-sm text-ink/55">
                                {articleProblem.code} · {articleProblem.category} · {articleProblem.points} điểm
                              </p>
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                {hasCompleteFor(articleProblem) ? (
                                  <span className="chip bg-emerald-100 text-emerald-800">✓ Sẵn sàng nộp</span>
                                ) : (
                                  <span className="chip bg-ink/5 text-ink/50">Chưa chạy testcase</span>
                                )}
                              </div>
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
                          <h4 className="mt-1 font-display text-xl font-extrabold">
                            {item.title}
                            {isDone(item) && <span className={DONE_LABEL_CLASS}>Đã làm</span>}
                          </h4>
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

        {section === "playground" && (
          <StringPlayground
            loggedIn={loggedIn}
            onScoreSaved={() => setLeaderboardRefreshKey((key) => key + 1)}
          />
        )}

        {section === "bee" && (
          <BeePlayground
            loggedIn={loggedIn}
            userName={userName}
            onScoreSaved={() => setLeaderboardRefreshKey((key) => key + 1)}
          />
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
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`chip ${sessionExpired || sessionEnded ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`} aria-live="polite">
                        {sessionEnded ? "Đã kết thúc" : sessionExpired ? "Hết giờ" : `⏱ Còn ${formatDuration(remainingSeconds ?? 0)}`}
                      </span>
                      {!sessionEnded && !sessionExpired && (
                        <button type="button" onClick={finishSession} className="btn-ghost btn-sm" disabled={submitting || groupSubmitting}>
                          Kết thúc bài
                        </button>
                      )}
                    </div>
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
                          <p className="font-display font-bold">
                            {index + 1}. {examProblem.title}
                            {isDone(examProblem) && <span className={DONE_LABEL_CLASS}>Đã làm</span>}
                          </p>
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
      <div className="min-w-0 lg:col-span-4">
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
            <div className="arena-statement mt-4 space-y-2 text-[15px] leading-7 text-ink/75">
              {renderStatement(problem.description)}
            </div>
            {problem.hint && (
              <div className="mt-4 rounded-2xl border border-amber-100 bg-amber-50 p-4">
                <h3 className="flex items-center gap-2 font-display text-base text-amber-800">💡 Gợi ý</h3>
                <div className="arena-statement mt-1 space-y-1 text-sm leading-6 text-amber-700">
                  {renderStatement(problem.hint)}
                </div>
              </div>
            )}
            {problem.examples.length > 0 && (
              <div className="mt-4 rounded-2xl bg-brand-50 p-4">
                <h3 className="font-display text-base">Ví dụ</h3>
                <ul className="mt-2 space-y-2 text-sm text-ink/70">
                  {problem.examples.map((example) => (
                    <li key={example} className="rounded-xl bg-white/70 px-3 py-2">
                      <InlineCode text={example} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>

          <section ref={workspaceRef} className="card scroll-mt-32 !p-4 sm:!p-6" aria-labelledby="python-workspace-title">
            <div className="arena-workspace-bar sticky top-[76px] z-30 -mx-4 -mt-4 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-t-3xl border-b border-ink/10 bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:-mt-6 sm:px-6">
              <div className="flex min-w-0 items-center gap-2">
                <span className="hidden shrink-0 rounded-lg bg-scratch-50 px-2 py-1 text-xs font-extrabold text-scratch-700 sm:inline">Bài làm</span>
                <span className="shrink-0 text-xs font-extrabold text-ink/45">
                  {problemIndex >= 0 ? `${problemIndex + 1}/${collectionProblems.length}` : "Luyện tập"}
                </span>
                <span className="truncate font-display text-sm font-extrabold text-ink/80 sm:text-base">{problem?.title}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {problemIndex >= 0 && (
                  <>
                    <button type="button" onClick={() => goToProblem(-1)} disabled={problemIndex === 0} className="arena-nav-btn">← Trước</button>
                    <button type="button" onClick={() => goToProblem(1)} disabled={problemIndex === collectionProblems.length - 1} className="arena-nav-btn">Sau →</button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => problemListRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
                  className="arena-nav-btn"
                >
                  Danh sách đề
                </button>
                {running ? (
                  <button type="button" onClick={stopTests} className="arena-nav-btn !border-rose-200 !text-rose-700">■ Dừng</button>
                ) : (
                  <button
                    type="button"
                    onClick={runTests}
                    disabled={!canRun || problem.testCases.length === 0}
                    className="arena-nav-btn !border-scratch-300 !bg-scratch-500 !text-white disabled:!bg-scratch-200"
                  >
                    ▶ Chạy
                  </button>
                )}
              </div>
            </div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="python-workspace-title" className="text-2xl">Bài làm của bạn</h2>
                <p className="text-sm text-ink/60">
                  Tab để thụt lề · Ctrl + Enter chạy testcase · “Chạy thử” cho phép nhập input như trang Python
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-sm text-ink/60">
                  Đối chiếu
                  <select
                    aria-label="Testcase để đối chiếu khi chạy thử"
                    value={interactiveCaseIndex}
                    onChange={(event) => setInteractiveCaseIndex(Number(event.target.value))}
                    disabled={running || problem.testCases.length === 0}
                    className="input !w-auto !py-2 !text-sm"
                  >
                    {problem.testCases.length === 0
                      ? <option value={0}>Không có testcase</option>
                      : problem.testCases.map((_testCase, index) => (
                        <option key={index} value={index}>Testcase {index + 1}</option>
                      ))}
                  </select>
                </label>
                {running ? (
                  <button type="button" onClick={stopTests} className="btn-ghost btn-sm !border-rose-200 !text-rose-700 hover:!border-rose-400">
                    ■ Dừng
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={runTests}
                      disabled={!canRun || problem.testCases.length === 0}
                      className="btn-secondary btn-sm"
                    >
                      ▶ Chạy testcase
                    </button>
                    <button
                      type="button"
                      onClick={runInteractive}
                      disabled={!canRun || problem.testCases.length === 0}
                      className="btn-ghost btn-sm"
                    >
                      ▶ Chạy thử
                    </button>
                  </>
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
                onChange={(event) => setAttemptCode(problem.id, event.target.value)}
                onKeyDown={editIndentation}
                onScroll={(event) => {
                  if (gutterRef.current) gutterRef.current.scrollTop = event.currentTarget.scrollTop;
                }}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                maxLength={20000}
                wrap="off"
                disabled={sessionEnded || (!!activeCollection && (sessionStartedAt === null || sessionExpired))}
                className="min-h-72 min-w-0 flex-1 resize-y overflow-auto bg-transparent p-4 font-mono text-sm leading-6 text-emerald-100 caret-amber-300 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>
            <p className="mt-1 text-right text-xs text-ink/50">{code.length}/20.000 ký tự</p>
            {submissionMessage && <p className="alert-ok mt-3" role="status">{submissionMessage}</p>}
            {groupSubmissionMessage && <p className="alert-ok mt-3" role="status">{groupSubmissionMessage}</p>}
            {loggedIn && (
              <div className="mt-4 space-y-3">
                {sessionEnded && (
                  <div className="alert-ok flex flex-wrap items-center justify-between gap-3">
                    <span>Đã kết thúc bài. Code và điểm đã được lưu lại.</span>
                    <button type="button" onClick={restartSession} className="btn-ghost btn-sm">Làm lại</button>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={submitAnswer}
                    disabled={submitting || !hasCompleteTestRun || !canRun}
                    className="btn-primary btn-sm"
                  >
                    {submitting ? "Đang nộp..." : "Nộp bài và lưu điểm"}
                  </button>
                  {sessionStartedAt && !sessionEnded && (
                    <button
                      type="button"
                      onClick={finishSession}
                      disabled={submitting || groupSubmitting}
                      className="btn-ghost btn-sm !border-rose-200 !text-rose-700 hover:!border-rose-400"
                    >
                      Kết thúc bài (nộp sớm)
                    </button>
                  )}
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
              <div className="flex overflow-x-auto border-b border-white/10" role="tablist" aria-label="Terminal, Problems và Testcase">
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
                    className={`whitespace-nowrap px-4 py-3 text-sm font-bold transition ${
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
                    {(runMode === "interactive" || !!interactiveOutput || !!interactiveCheck) && (
                      <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold text-emerald-300">
                            Chạy thử · đối chiếu Testcase {(interactiveCheck?.index ?? interactiveCaseIndex) + 1}
                          </p>
                          {interactiveCheck && (
                            <span className={`text-sm font-extrabold ${
                              interactiveCheck.passed ? "text-emerald-300" : "text-rose-300"
                            }`}>
                              {interactiveCheck.passed ? "✓ Output khớp testcase" : "✗ Output chưa khớp"}
                            </span>
                          )}
                        </div>
                        <pre className="mt-2 min-h-20 whitespace-pre-wrap break-words font-mono text-sm" aria-live="polite">
                          {interactiveOutput || (running ? "Đang khởi tạo trình chạy Python..." : "Kết quả sẽ hiển thị tại đây.")}
                        </pre>
                        {inputPrompt !== null && (
                          <form onSubmit={sendInteractiveInput} className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-4">
                            <label htmlFor="arena-python-stdin" className="w-full text-xs font-bold text-emerald-300">
                              {inputPrompt || "Chương trình đang chờ input()"}
                            </label>
                            <input
                              id="arena-python-stdin"
                              autoFocus
                              value={inputValue}
                              onChange={(event) => setInputValue(event.target.value)}
                              className="min-w-0 flex-1 rounded-xl border border-white/15 bg-slate-950 p-3 font-mono text-sm text-white placeholder:text-white/35 focus:border-scratch-400 focus:outline-none"
                              placeholder="Nhập dữ liệu rồi nhấn Enter (đã sẵn input của testcase)"
                            />
                            <button type="submit" className="btn-secondary btn-sm">Gửi</button>
                          </form>
                        )}
                        {interactiveCheck && (
                          <div className="mt-3 border-t border-white/10 pt-3">
                            <p className="text-xs font-bold text-emerald-300">
                              Input đã dùng:{" "}
                              <span className="font-mono font-normal text-white/80">
                                {interactiveCheck.input.replace(/\n/g, " ↵ ") || "(không có)"}
                              </span>
                            </p>
                            <div className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                              <div>
                                <p className="font-bold text-white/60">Output mong đợi</p>
                                <pre className="mt-1 whitespace-pre-wrap rounded-lg bg-black/25 p-2 font-mono">
                                  {normalizeOutput(interactiveCheck.expected).trimEnd() || "(không có)"}
                                </pre>
                              </div>
                              <div>
                                <p className="font-bold text-white/60">Output của bạn</p>
                                <pre className={`mt-1 whitespace-pre-wrap rounded-lg p-2 font-mono ${
                                  interactiveCheck.passed
                                    ? "bg-emerald-400/10 text-emerald-200"
                                    : "bg-rose-400/10 text-rose-200"
                                }`}>
                                  {normalizeOutput(interactiveCheck.actual).trimEnd() || "(không có output)"}
                                </pre>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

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
                    {Object.keys(results).length === 0 && !interactiveOutput && !interactiveCheck && (
                      <p className="font-mono text-sm text-white/55">
                        {running ? "Đang chạy testcase..." : "Nhấn “Chạy testcase” để chạy tự động hoặc “Chạy thử” để nhập input."}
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

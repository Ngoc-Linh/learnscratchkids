import { ApiError, handler, json, requireAdmin } from "@/lib/api";
import { db, isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

type StudentRecord = {
  userId: string;
  name: string;
  phone: string | null;
  solvedCount: number;
  totalScore: number;
  articleCount: number;
  draftCount: number;
  lastActivityAt: string;
  submissions: {
    problemCode: string;
    title: string;
    score: number;
    maxScore: number;
    elapsedMs: number;
    code: string;
    submittedAt: string;
  }[];
  articles: {
    articleId: string;
    articleCode: string;
    title: string;
    totalScore: number;
    maxScore: number;
    elapsedMs: number;
    updatedAt: string;
    answers: unknown;
  }[];
  drafts: {
    problemCode: string;
    title: string;
    code: string;
    updatedAt: string;
  }[];
};

export const GET = handler(async () => {
  await requireAdmin();
  if (!isDatabaseConfigured()) throw new ApiError("Chưa cấu hình lưu trữ bài nộp", 503);

  const [submissions, articleSubmissions, drafts, problems] = await Promise.all([
    db.pythonArenaSubmission.findMany({
      orderBy: { createdAt: "desc" },
      include: { user: { select: { name: true, phone: true } } },
    }),
    db.pythonArticleSubmission.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        user: { select: { name: true, phone: true } },
        article: { select: { code: true, title: true } },
      },
    }),
    db.pythonProblemDraft.findMany({
      orderBy: { updatedAt: "desc" },
      include: { user: { select: { name: true, phone: true } } },
    }),
    db.pythonArenaProblem.findMany({ select: { code: true, title: true, points: true } }),
  ]);

  const problemMeta = new Map(problems.map((problem) => [problem.code, problem]));
  const titleOf = (code: string) => problemMeta.get(code)?.title ?? code;
  const maxScoreOf = (code: string) => problemMeta.get(code)?.points ?? 0;

  const students = new Map<string, StudentRecord>();
  const ensureStudent = (userId: string, name: string, phone: string | null) => {
    let student = students.get(userId);
    if (!student) {
      student = {
        userId,
        name,
        phone,
        solvedCount: 0,
        totalScore: 0,
        articleCount: 0,
        draftCount: 0,
        lastActivityAt: "",
        submissions: [],
        articles: [],
        drafts: [],
      };
      students.set(userId, student);
    }
    return student;
  };
  const touch = (student: StudentRecord, iso: string) => {
    if (iso > student.lastActivityAt) student.lastActivityAt = iso;
  };

  for (const item of submissions) {
    const student = ensureStudent(item.userId, item.user.name, item.user.phone);
    const submittedAt = item.createdAt.toISOString();
    student.submissions.push({
      problemCode: item.problemCode,
      title: titleOf(item.problemCode),
      score: item.score,
      maxScore: maxScoreOf(item.problemCode),
      elapsedMs: item.elapsedMs,
      code: item.submittedCode,
      submittedAt,
    });
    student.solvedCount += 1;
    student.totalScore += item.score;
    touch(student, submittedAt);
  }

  for (const item of articleSubmissions) {
    const student = ensureStudent(item.userId, item.user.name, item.user.phone);
    const updatedAt = item.updatedAt.toISOString();
    student.articles.push({
      articleId: item.articleId,
      articleCode: item.article.code,
      title: item.article.title,
      totalScore: item.totalScore,
      maxScore: item.maxScore,
      elapsedMs: item.elapsedMs,
      updatedAt,
      answers: item.answers,
    });
    student.articleCount += 1;
    touch(student, updatedAt);
  }

  for (const item of drafts) {
    const student = ensureStudent(item.userId, item.user.name, item.user.phone);
    const updatedAt = item.updatedAt.toISOString();
    student.drafts.push({
      problemCode: item.problemCode,
      title: titleOf(item.problemCode),
      code: item.code,
      updatedAt,
    });
    student.draftCount += 1;
    touch(student, updatedAt);
  }

  const result = [...students.values()].sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
  return json({ students: result, problemCount: problems.length });
});

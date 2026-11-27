import { z } from "zod";
import { ApiError, handler, json, readBody, requireAdmin } from "@/lib/api";
import { db, isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

// Admin chỉ xóa bài nộp/code của học viên, không xóa tài khoản hay nội dung gốc.
const deleteSchema = z.discriminatedUnion("scope", [
  z.object({
    scope: z.literal("all"),
    userId: z.string().min(1),
  }),
  z.object({
    scope: z.literal("submission"),
    userId: z.string().min(1),
    problemCode: z.string().trim().min(1).max(40),
  }),
  z.object({
    scope: z.literal("article"),
    userId: z.string().min(1),
    articleId: z.string().min(1),
  }),
  z.object({
    scope: z.literal("draft"),
    userId: z.string().min(1),
    problemCode: z.string().trim().min(1).max(40),
  }),
]);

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

// Xóa bài nộp / bản lưu của một học viên. requireAdmin() đảm bảo chỉ admin được thao tác.
export const DELETE = handler(async (req) => {
  await requireAdmin();
  if (!isDatabaseConfigured()) throw new ApiError("Chưa cấu hình lưu trữ bài nộp", 503);
  const body = await readBody(req, deleteSchema);

  if (body.scope === "all") {
    await db.$transaction([
      db.pythonArenaSubmission.deleteMany({ where: { userId: body.userId } }),
      db.pythonArticleSubmission.deleteMany({ where: { userId: body.userId } }),
      db.pythonProblemDraft.deleteMany({ where: { userId: body.userId } }),
    ]);
    return json({ ok: true, scope: body.scope });
  }

  if (body.scope === "article") {
    const deleted = await db.pythonArticleSubmission.deleteMany({
      where: { userId: body.userId, articleId: body.articleId },
    });
    return json({ ok: true, scope: body.scope, deleted: deleted.count });
  }

  const where = { userId: body.userId, problemCode: body.problemCode };
  const deleted = body.scope === "submission"
    ? await db.pythonArenaSubmission.deleteMany({ where })
    : await db.pythonProblemDraft.deleteMany({ where });
  return json({ ok: true, scope: body.scope, deleted: deleted.count });
});

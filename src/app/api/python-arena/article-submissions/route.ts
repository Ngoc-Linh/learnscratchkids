import { z } from "zod";
import { ApiError, handler, json, readBody, requireUser } from "@/lib/api";
import { db, isDatabaseConfigured } from "@/lib/db";
import { gradePythonProblem, saveProblemDraft, upsertProblemSubmission, type PythonTestResult } from "@/lib/python-arena-grading";
import { parsePythonProblemIds, parsePythonExamples, parsePythonTestCases } from "@/lib/python-arena";

export const dynamic = "force-dynamic";

const schema = z.object({
  articleId: z.string().min(1),
  elapsedMs: z.number().int().min(0).max(6 * 60 * 60 * 1000),
  answers: z.array(z.object({
    problemCode: z.string().trim().min(1).max(40),
    code: z.string().trim().min(1, "Vui lòng nhập lời giải cho mỗi bài").max(20000, "Mã Python tối đa 20.000 ký tự"),
    testResults: z.array(z.object({
      output: z.string().max(20000),
      error: z.string().max(2000).optional(),
    })).max(100),
  })).min(1).max(100),
});

// Xem lại kết quả tốt nhất đã lưu của nhóm bài, kèm code từng bài.
export const GET = handler(async (req) => {
  const user = await requireUser();
  const articleId = new URL(req.url).searchParams.get("articleId")?.trim();
  if (!articleId) throw new ApiError("Thiếu mã nhóm bài tập", 400);
  const submission = await db.pythonArticleSubmission.findUnique({
    where: { userId_articleId: { userId: user.id, articleId } },
    select: { totalScore: true, maxScore: true, elapsedMs: true, answers: true, updatedAt: true },
  });
  return json({ submission: submission ? {
    ...submission,
    updatedAt: submission.updatedAt.toISOString(),
  } : null });
});

// Nộp cả article: lưu từng bài (điểm + code) và tổng hợp theo nhóm trong cùng transaction.
export const POST = handler(async (req) => {
  const user = await requireUser();
  if (!isDatabaseConfigured()) throw new ApiError("Chưa cấu hình lưu trữ bài nộp", 503);
  const body = await readBody(req, schema);

  const article = await db.pythonPracticeArticle.findUnique({ where: { id: body.articleId } });
  if (!article) throw new ApiError("Không tìm thấy nhóm bài tập này", 404);

  const problemIds = parsePythonProblemIds(article.problemIds);
  const problems = problemIds.length > 0
    ? await db.pythonArenaProblem.findMany({ where: { id: { in: problemIds } } })
    : [];
  if (problems.length !== problemIds.length || problems.length === 0) {
    throw new ApiError("Nhóm bài tập chưa có bài hợp lệ để chấm", 409);
  }
  if (new Set(problems.map((problem) => problem.code)).size !== problems.length) {
    throw new ApiError("Một số bài trong nhóm trùng mã, không thể lưu kết quả", 409);
  }
  // Nộp sớm được phép nộp một phần bài đã chạy xong testcase.
  if (body.answers.length > problems.length) {
    throw new ApiError("Số bài nộp vượt quá số bài trong nhóm", 422);
  }

  const problemByCode = new Map(problems.map((problem) => [problem.code, problem]));
  const submittedCodes = body.answers.map((answer) => answer.problemCode);
  if (new Set(submittedCodes).size !== submittedCodes.length) {
    throw new ApiError("Mỗi bài chỉ được nộp một lời giải", 422);
  }

  const graded = body.answers.map((answer) => {
    const stored = problemByCode.get(answer.problemCode);
    if (!stored) throw new ApiError(`Bài “${answer.problemCode}” không thuộc nhóm này`, 422);
    const problem = {
      id: stored.id,
      code: stored.code,
      title: stored.title,
      category: stored.category,
      groupName: "",
      difficulty: (stored.difficulty === "Khá" || stored.difficulty === "Trung bình"
        ? stored.difficulty
        : "Dễ") as "Dễ" | "Trung bình" | "Khá",
      points: stored.points,
      description: stored.description,
      hint: stored.hint ?? undefined,
      examples: parsePythonExamples(stored.examples),
      starterCode: stored.starterCode,
      testCases: parsePythonTestCases(stored.testCases),
    };
    if (problem.testCases.length === 0) {
      throw new ApiError(`Bài “${problem.title}” chưa có testcase để chấm`, 409);
    }
    if (answer.testResults.length !== problem.testCases.length) {
      throw new ApiError(`Hãy chạy đầy đủ testcase cho bài “${problem.title}”`, 422);
    }
    return {
      problem,
      code: answer.code,
      testResults: answer.testResults as PythonTestResult[],
      grade: gradePythonProblem(problem, answer.testResults as PythonTestResult[]),
    };
  });

  const totalScore = graded.reduce((sum, item) => sum + item.grade.score, 0);
  // Luôn dùng tổng điểm của cả nhóm để kết quả nộp sớm vẫn hiển thị đúng thang điểm.
  const maxScore = problems.reduce((sum, problem) => sum + problem.points, 0);

  const result = await db.$transaction(async (tx) => {
    for (const item of graded) {
      await upsertProblemSubmission(tx, {
        userId: user.id,
        problem: item.problem,
        code: item.code,
        elapsedMs: body.elapsedMs,
        score: item.grade.score,
      });
      await saveProblemDraft(tx, {
        userId: user.id,
        problemCode: item.problem.code,
        code: item.code,
      });
    }

    const where = { userId_articleId: { userId: user.id, articleId: article.id } };
    const existing = await tx.pythonArticleSubmission.findUnique({
      where,
      select: { totalScore: true, elapsedMs: true },
    });
    const recordUpdated = !existing ||
      totalScore > existing.totalScore ||
      (totalScore === existing.totalScore && body.elapsedMs < existing.elapsedMs);
    if (recordUpdated) {
      const data = {
        totalScore,
        maxScore,
        elapsedMs: body.elapsedMs,
        answers: graded.map((item) => ({
          problemCode: item.problem.code,
          title: item.problem.title,
          code: item.code,
          score: item.grade.score,
          maxScore: item.grade.maxScore,
          passedCount: item.grade.passedCount,
          testCount: item.grade.testCount,
        })),
      };
      if (existing) {
        await tx.pythonArticleSubmission.update({ where, data });
      } else {
        await tx.pythonArticleSubmission.create({
          data: { userId: user.id, articleId: article.id, ...data },
        });
      }
    }
    return recordUpdated;
  });

  return json({
    totalScore,
    maxScore,
    recordUpdated: result,
    answeredCount: graded.length,
    totalProblemCount: problems.length,
    results: graded.map((item) => ({ problemCode: item.problem.code, ...item.grade })),
  }, result ? 201 : 200);
});

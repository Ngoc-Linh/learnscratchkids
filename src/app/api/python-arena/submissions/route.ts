import { z } from "zod";
import { ApiError, handler, json, readBody, requireUser } from "@/lib/api";
import { db, isDatabaseConfigured } from "@/lib/db";
import { gradePythonProblem, saveProblemDraft, upsertProblemSubmission } from "@/lib/python-arena-grading";
import { findPythonProblemByCode } from "@/lib/python-arena-server";

export const dynamic = "force-dynamic";

const schema = z.object({
  problemCode: z.string().regex(/^[A-Z0-9-]{2,40}$/),
  code: z.string().trim().min(1, "Vui lòng nhập lời giải").max(20000, "Mã Python tối đa 20.000 ký tự"),
  elapsedMs: z.number().int().min(0).max(6 * 60 * 60 * 1000),
  testResults: z.array(z.object({
    output: z.string().max(20000),
    error: z.string().max(2000).optional(),
  })).max(100),
});

// Danh sách bài đã nộp của chính học viên, dùng để hiển thị nhãn “Đã làm”.
export const GET = handler(async () => {
  const user = await requireUser();
  if (!isDatabaseConfigured()) return json({ submissions: [] });
  const submissions = await db.pythonArenaSubmission.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: { problemCode: true, submittedCode: true, score: true, createdAt: true },
  });
  return json({
    submissions: submissions.map((item) => ({
      problemCode: item.problemCode,
      code: item.submittedCode,
      score: item.score,
      submittedAt: item.createdAt.toISOString(),
    })),
  });
});

export const POST = handler(async (req) => {
  const user = await requireUser();
  if (!isDatabaseConfigured()) throw new ApiError("Chưa cấu hình lưu trữ bài nộp", 503);
  const body = await readBody(req, schema);
  const problem = await findPythonProblemByCode(body.problemCode);
  if (!problem) throw new ApiError("Không tìm thấy bài tập này", 404);
  if (problem.testCases.length === 0) {
    throw new ApiError("Bài tập chưa có testcase để chấm", 409);
  }
  if (body.testResults.length !== problem.testCases.length) {
    throw new ApiError("Hãy chạy đầy đủ testcase trước khi nộp bài", 422);
  }

  const grade = gradePythonProblem(problem, body.testResults);
  const recordUpdated = await db.$transaction(async (tx) => {
    const updated = await upsertProblemSubmission(tx, {
      userId: user.id,
      problem,
      code: body.code,
      elapsedMs: body.elapsedMs,
      score: grade.score,
    });
    await saveProblemDraft(tx, { userId: user.id, problemCode: problem.code, code: body.code });
    return updated;
  });

  return json({
    ...grade,
    recordUpdated,
  }, recordUpdated ? 201 : 200);
});

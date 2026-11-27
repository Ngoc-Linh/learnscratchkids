import { z } from "zod";
import { ApiError, handler, json, readBody, requireUser } from "@/lib/api";
import { db, isDatabaseConfigured } from "@/lib/db";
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

function normalizeOutput(value: string) {
  return value.replace(/\r\n/g, "\n").trimEnd();
}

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

  const passedCount = problem.testCases.reduce((count, testCase, index) => {
    const result = body.testResults[index];
    return count + (result && !result.error && normalizeOutput(result.output) === normalizeOutput(testCase.expected) ? 1 : 0);
  }, 0);
  const score = Math.floor(problem.points * passedCount / problem.testCases.length);
  const key = { userId_problemCode: { userId: user.id, problemCode: problem.code } };
  const existing = await db.pythonArenaSubmission.findUnique({ where: key });
  const shouldUpdate = !existing ||
    score > existing.score ||
    (score === existing.score && body.elapsedMs < existing.elapsedMs);

  if (shouldUpdate) {
    if (existing) {
      await db.pythonArenaSubmission.update({
        where: key,
        data: { score, elapsedMs: body.elapsedMs, submittedCode: body.code },
      });
    } else {
      await db.pythonArenaSubmission.create({
        data: {
          userId: user.id,
          problemCode: problem.code,
          score,
          elapsedMs: body.elapsedMs,
          submittedCode: body.code,
        },
      });
    }
  }

  return json({
    score,
    maxScore: problem.points,
    passedCount,
    testCount: problem.testCases.length,
    recordUpdated: shouldUpdate,
  }, shouldUpdate ? 201 : 200);
});

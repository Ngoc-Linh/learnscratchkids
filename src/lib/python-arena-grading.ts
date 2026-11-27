import type { Prisma } from "@prisma/client";
import type { PythonProblem } from "@/lib/python-arena";

export type PythonTestResult = {
  output: string;
  error?: string;
};

export function normalizePythonOutput(value: string) {
  return value.replace(/\r\n/g, "\n").trimEnd();
}

export function gradePythonProblem(problem: PythonProblem, testResults: PythonTestResult[]) {
  const passedCount = problem.testCases.reduce((count, testCase, index) => {
    const result = testResults[index];
    return count + (
      result && !result.error && normalizePythonOutput(result.output) === normalizePythonOutput(testCase.expected)
        ? 1
        : 0
    );
  }, 0);
  return {
    score: Math.floor(problem.points * passedCount / problem.testCases.length),
    maxScore: problem.points,
    passedCount,
    testCount: problem.testCases.length,
  };
}

// Lưu kết quả tốt nhất theo từng bài (điểm cao hơn, hoặc bằng điểm nhưng nhanh hơn).
// Dùng chung cho nộp lẻ và nộp cả article.
export async function upsertProblemSubmission(
  tx: Prisma.TransactionClient,
  input: {
    userId: string;
    problem: PythonProblem;
    code: string;
    elapsedMs: number;
    score: number;
  },
) {
  const { userId, problem, code, elapsedMs, score } = input;
  const where = { userId_problemCode: { userId, problemCode: problem.code } };
  const existing = await tx.pythonArenaSubmission.findUnique({
    where,
    select: { score: true, elapsedMs: true },
  });
  const recordUpdated = !existing ||
    score > existing.score ||
    (score === existing.score && elapsedMs < existing.elapsedMs);

  if (recordUpdated) {
    const data = { score, elapsedMs, submittedCode: code };
    if (existing) {
      await tx.pythonArenaSubmission.update({ where, data });
    } else {
      await tx.pythonArenaSubmission.create({
        data: { userId, problemCode: problem.code, ...data },
      });
    }
  }
  return recordUpdated;
}

// Lưu lại phần code người dùng đã làm, tách riêng với điểm tốt nhất trên bảng xếp hạng.
export async function saveProblemDraft(
  tx: Prisma.TransactionClient,
  input: { userId: string; problemCode: string; code: string },
) {
  await tx.pythonProblemDraft.upsert({
    where: {
      userId_problemCode: { userId: input.userId, problemCode: input.problemCode },
    },
    update: { code: input.code },
    create: {
      userId: input.userId,
      problemCode: input.problemCode,
      code: input.code,
    },
  });
}

import { ApiError, handler, json, readBody, requireAdmin } from "@/lib/api";
import { db } from "@/lib/db";
import { updatePythonProblemSchema } from "@/lib/python-arena-validation";

export const PATCH = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const body = await readBody(req, updatePythonProblemSchema);
  const [existing, group] = await Promise.all([
    db.pythonArenaProblem.findUnique({ where: { id }, select: { id: true, code: true } }),
    body.groupId ? db.pythonExerciseGroup.findUnique({ where: { id: body.groupId }, select: { id: true } }) : null,
  ]);
  if (!existing) throw new ApiError("Không tìm thấy bài tập", 404);
  if (body.groupId && !group) throw new ApiError("Không tìm thấy nhóm bài tập", 404);
  if (body.code && body.code !== existing.code) {
    const duplicate = await db.pythonArenaProblem.findUnique({ where: { code: body.code }, select: { id: true } });
    if (duplicate) throw new ApiError("Mã bài tập đã được sử dụng", 409);

    const [oldSubmissions, newCodeSubmissions] = await Promise.all([
      db.pythonArenaSubmission.findMany({ where: { problemCode: existing.code }, select: { userId: true } }),
      db.pythonArenaSubmission.findMany({ where: { problemCode: body.code }, select: { userId: true } }),
    ]);
    const targetUsers = new Set(newCodeSubmissions.map(({ userId }) => userId));
    if (oldSubmissions.some(({ userId }) => targetUsers.has(userId))) {
      throw new ApiError("Không thể đổi mã: đã có học viên nộp bài với mã mới này", 409);
    }
  }

  const problem = await db.$transaction(async (tx) => {
    const updated = await tx.pythonArenaProblem.update({ where: { id }, data: body });
    if (body.code && body.code !== existing.code) {
      await tx.pythonArenaSubmission.updateMany({
        where: { problemCode: existing.code },
        data: { problemCode: body.code },
      });
    }
    return updated;
  });
  return json({ problem });
});

export const DELETE = handler(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const existing = await db.pythonArenaProblem.findUnique({ where: { id }, select: { id: true, code: true } });
  if (!existing) throw new ApiError("Không tìm thấy bài tập", 404);
  const exams = await db.pythonArenaExam.findMany({ select: { title: true, problemIds: true } });
  const dependentExam = exams.find((exam) =>
    Array.isArray(exam.problemIds) && exam.problemIds.some((problemId) => problemId === id),
  );
  if (dependentExam) {
    throw new ApiError(`Không thể xóa bài đang được sử dụng trong kỳ thi “${dependentExam.title}”`, 409);
  }
  const articles = await db.pythonPracticeArticle.findMany({ select: { title: true, problemIds: true } });
  const dependentArticle = articles.find((article) =>
    Array.isArray(article.problemIds) && article.problemIds.some((problemId) => problemId === id),
  );
  if (dependentArticle) {
    throw new ApiError(`Không thể xóa bài đang được sử dụng trong nhóm bài tập “${dependentArticle.title}”`, 409);
  }
  const submissionCount = await db.pythonArenaSubmission.count({ where: { problemCode: existing.code } });
  if (submissionCount > 0) {
    throw new ApiError("Không thể xóa bài đã có kết quả nộp; hãy giữ lại bài để bảo toàn bảng xếp hạng", 409);
  }
  await db.pythonArenaProblem.delete({ where: { id } });
  return json({ ok: true });
});

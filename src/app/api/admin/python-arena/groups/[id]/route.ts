import { ApiError, handler, json, requireAdmin } from "@/lib/api";
import { db } from "@/lib/db";

export const DELETE = handler(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const existing = await db.pythonExerciseGroup.findUnique({
    where: { id },
    select: { id: true, problems: { select: { id: true, code: true } } },
  });
  if (!existing) throw new ApiError("Không tìm thấy nhóm bài tập", 404);
  const problemIds = existing.problems.map(({ id: problemId }) => problemId);
  const exam = (await db.pythonArenaExam.findMany({ select: { title: true, problemIds: true } }))
    .find((item) => Array.isArray(item.problemIds) && item.problemIds.some((problemId) => problemIds.includes(String(problemId))));
  if (exam) {
    throw new ApiError(`Không thể xóa nhóm vì có bài đang được dùng trong kỳ thi “${exam.title}”`, 409);
  }
  const article = (await db.pythonPracticeArticle.findMany({ select: { title: true, problemIds: true } }))
    .find((item) => Array.isArray(item.problemIds) && item.problemIds.some((problemId) => problemIds.includes(String(problemId))));
  if (article) {
    throw new ApiError(`Không thể xóa nhóm vì có bài đang được dùng trong nhóm bài tập “${article.title}”`, 409);
  }
  const problemCodes = existing.problems.map(({ code }) => code);
  if (problemCodes.length > 0) {
    const submission = await db.pythonArenaSubmission.findFirst({
      where: { problemCode: { in: problemCodes } },
      select: { id: true },
    });
    if (submission) {
      throw new ApiError("Không thể xóa nhóm đã có bài nộp; hãy giữ lại nhóm để bảo toàn kết quả học viên", 409);
    }
  }
  await db.pythonExerciseGroup.delete({ where: { id } });
  return json({ ok: true });
});

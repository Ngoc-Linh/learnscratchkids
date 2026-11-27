import { ApiError, handler, json, readBody, requireAdmin } from "@/lib/api";
import { db } from "@/lib/db";
import { updatePythonPracticeArticleSchema } from "@/lib/python-arena-validation";

export const PATCH = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const body = await readBody(req, updatePythonPracticeArticleSchema);
  const existing = await db.pythonPracticeArticle.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new ApiError("Không tìm thấy nhóm bài tập", 404);
  if (body.problemIds) {
    const problems = await db.pythonArenaProblem.findMany({
      where: { id: { in: body.problemIds } },
      select: { id: true },
    });
    if (problems.length !== body.problemIds.length) {
      throw new ApiError("Một hoặc nhiều bài tập trong nhóm không còn tồn tại", 422);
    }
  }
  const article = await db.pythonPracticeArticle.update({ where: { id }, data: body });
  return json({ article });
});

export const DELETE = handler(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const existing = await db.pythonPracticeArticle.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new ApiError("Không tìm thấy nhóm bài tập", 404);
  await db.pythonPracticeArticle.delete({ where: { id } });
  return json({ ok: true });
});

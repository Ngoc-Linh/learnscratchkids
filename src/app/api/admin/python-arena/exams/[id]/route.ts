import { ApiError, handler, json, readBody, requireAdmin } from "@/lib/api";
import { db } from "@/lib/db";
import { updatePythonExamSchema } from "@/lib/python-arena-validation";

export const PATCH = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const body = await readBody(req, updatePythonExamSchema);
  const existing = await db.pythonArenaExam.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new ApiError("Không tìm thấy kỳ thi", 404);
  if (body.problemIds) {
    const problems = await db.pythonArenaProblem.findMany({
      where: { id: { in: body.problemIds } },
      select: { id: true },
    });
    if (problems.length !== body.problemIds.length) {
      throw new ApiError("Một hoặc nhiều bài tập trong kỳ thi không còn tồn tại", 422);
    }
  }
  const exam = await db.pythonArenaExam.update({ where: { id }, data: body });
  return json({ exam });
});

export const DELETE = handler(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  const existing = await db.pythonArenaExam.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new ApiError("Không tìm thấy kỳ thi", 404);
  await db.pythonArenaExam.delete({ where: { id } });
  return json({ ok: true });
});

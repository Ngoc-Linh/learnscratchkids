import { ApiError, handler, json, readBody, requireAdmin } from "@/lib/api";
import { db } from "@/lib/db";
import { pythonPracticeArticleSchema } from "@/lib/python-arena-validation";

export const POST = handler(async (req) => {
  await requireAdmin();
  const body = await readBody(req, pythonPracticeArticleSchema);
  const [duplicate, problems] = await Promise.all([
    db.pythonPracticeArticle.findUnique({ where: { code: body.code }, select: { id: true } }),
    db.pythonArenaProblem.findMany({
      where: { id: { in: body.problemIds } },
      select: { id: true },
    }),
  ]);
  if (duplicate) throw new ApiError("Mã nhóm bài tập đã được sử dụng", 409);
  if (problems.length !== body.problemIds.length) {
    throw new ApiError("Một hoặc nhiều bài tập trong nhóm không còn tồn tại", 422);
  }
  const article = await db.pythonPracticeArticle.create({ data: body });
  return json({ article }, 201);
});

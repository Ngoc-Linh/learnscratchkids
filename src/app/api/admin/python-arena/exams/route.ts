import { ApiError, handler, json, readBody, requireAdmin } from "@/lib/api";
import { db } from "@/lib/db";
import { pythonExamSchema } from "@/lib/python-arena-validation";

export const POST = handler(async (req) => {
  await requireAdmin();
  const body = await readBody(req, pythonExamSchema);
  const [duplicate, problems] = await Promise.all([
    db.pythonArenaExam.findUnique({ where: { code: body.code }, select: { id: true } }),
    db.pythonArenaProblem.findMany({
      where: { id: { in: body.problemIds } },
      select: { id: true },
    }),
  ]);
  if (duplicate) throw new ApiError("Mã kỳ thi đã được sử dụng", 409);
  if (problems.length !== body.problemIds.length) {
    throw new ApiError("Một hoặc nhiều bài tập trong kỳ thi không còn tồn tại", 422);
  }
  const exam = await db.pythonArenaExam.create({ data: body });
  return json({ exam }, 201);
});

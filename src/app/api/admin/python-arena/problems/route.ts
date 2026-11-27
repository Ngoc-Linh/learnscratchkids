import { z } from "zod";
import { ApiError, handler, json, readBody, requireAdmin } from "@/lib/api";
import { db } from "@/lib/db";
import { pythonProblemSchema } from "@/lib/python-arena-validation";

export const POST = handler(async (req) => {
  await requireAdmin();
  const body = await readBody(req, pythonProblemSchema);
  const [duplicate, group] = await Promise.all([
    db.pythonArenaProblem.findUnique({ where: { code: body.code }, select: { id: true } }),
    db.pythonExerciseGroup.findUnique({ where: { id: body.groupId }, select: { id: true } }),
  ]);
  if (duplicate) throw new ApiError("Mã bài tập đã được sử dụng", 409);
  if (!group) throw new ApiError("Không tìm thấy nhóm bài tập", 404);
  const { groupId, ...problem } = body;
  const created = await db.pythonArenaProblem.create({ data: { ...problem, groupId } });
  return json({ problem: created }, 201);
});

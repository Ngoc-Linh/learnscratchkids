import { z } from "zod";
import { ApiError, handler, json, readBody, requireAdmin } from "@/lib/api";
import { db } from "@/lib/db";

const publishedSchema = z.object({ published: z.boolean() });

export const PATCH = handler<{ params: Promise<{ id: string }> }>(async (req, context) => {
  await requireAdmin();
  const { id } = await context.params;
  const body = await readBody(req, publishedSchema);
  const current = await db.practiceExam.findUnique({ where: { id }, select: { id: true } });
  if (!current) throw new ApiError("Không tìm thấy đề ôn thi", 404);
  const practiceExam = await db.practiceExam.update({ where: { id }, data: body });
  return json({ practiceExam });
});

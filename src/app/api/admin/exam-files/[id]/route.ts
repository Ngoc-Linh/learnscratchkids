import { z } from "zod";
import { ApiError, handler, json, readBody, requireAdmin } from "@/lib/api";
import { db } from "@/lib/db";

const publishedSchema = z.object({ published: z.boolean() });

export const PATCH = handler<{ params: Promise<{ id: string }> }>(async (req, context) => {
  await requireAdmin();
  const { id } = await context.params;
  const body = await readBody(req, publishedSchema);
  const current = await db.examFile.findUnique({ where: { id }, select: { id: true } });
  if (!current) throw new ApiError("Không tìm thấy đề thi", 404);
  const examFile = await db.examFile.update({ where: { id }, data: body });
  return json({ examFile });
});

import { ApiError, handler, requireAdmin } from "@/lib/api";
import { db } from "@/lib/db";

export const GET = handler<{ params: Promise<{ id: string }> }>(async (_req, context) => {
  await requireAdmin();
  const { id } = await context.params;
  const submission = await db.teenExamSubmission.findUnique({
    where: { id },
    select: { type: true, pythonCode: true, fileName: true },
  });
  if (!submission || submission.type !== "PYTHON_FILE" || !submission.pythonCode) {
    throw new ApiError("Không tìm thấy file Python của bài nộp.", 404);
  }

  const fileName = (submission.fileName || `bai-nop-${id}.py`).replace(/[^a-zA-Z0-9._-]/g, "_");
  return new Response(submission.pythonCode, {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Content-Type": "text/x-python; charset=utf-8",
    },
  });
});

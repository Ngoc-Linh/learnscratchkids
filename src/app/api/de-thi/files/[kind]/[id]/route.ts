import { ApiError, handler } from "@/lib/api";
import { getExamDocument } from "@/lib/exam-files";

export const runtime = "nodejs";

export const GET = handler<{ params: Promise<{ kind: string; id: string }> }>(
  async (_req, context) => {
    const { kind, id } = await context.params;
    if (kind !== "exam" && kind !== "practice") {
      throw new ApiError("Không tìm thấy tệp đề thi.", 404);
    }

    const document = await getExamDocument(kind, id);
    if (!document) throw new ApiError("Không tìm thấy tệp đề thi.", 404);

    return new Response(document.bytes, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(document.fileName)}`,
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
);

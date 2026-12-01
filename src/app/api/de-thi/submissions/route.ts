import { z } from "zod";
import { ApiError, handler, json, requireUser } from "@/lib/api";
import { db, isDatabaseConfigured } from "@/lib/db";

const MAX_PYTHON_FILE_SIZE = 1024 * 1024;
const submissionSchema = z.object({
  examFileId: z.string().uuid().optional(),
  practiceExamId: z.string().uuid().optional(),
  type: z.enum(["SCRATCH_LINK", "PYTHON_FILE"]),
  scratchUrl: z.string().trim().optional(),
  note: z.string().trim().max(500).optional(),
}).refine((data) => Boolean(data.examFileId) !== Boolean(data.practiceExamId), {
  message: "Vui lòng chọn đúng đề cần nộp bài.",
});

function formString(formData: FormData, name: string): string | undefined {
  const value = formData.get(name);
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function isMissingSubmissionSchema(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error.code === "P2021" || error.code === "P2022")
  );
}

export const POST = handler(async (req) => {
  const user = await requireUser();
  if (!isDatabaseConfigured()) {
    throw new ApiError("Chưa cấu hình lưu trữ bài nộp. Vui lòng liên hệ quản trị viên.", 503);
  }

  const formData = await req.formData();
  const values = submissionSchema.safeParse({
    examFileId: formString(formData, "examFileId"),
    practiceExamId: formString(formData, "practiceExamId"),
    type: formString(formData, "type"),
    scratchUrl: formString(formData, "scratchUrl"),
    note: formString(formData, "note"),
  });
  if (!values.success) {
    throw new ApiError(values.error.issues[0]?.message ?? "Thông tin bài nộp không hợp lệ.", 422);
  }

  if (values.data.examFileId) {
    const exam = await db.examFile.findFirst({
      where: { id: values.data.examFileId, published: true },
      select: { id: true },
    });
    if (!exam) throw new ApiError("Không tìm thấy đề thi đang công khai.", 404);
  } else if (values.data.practiceExamId) {
    const exam = await db.practiceExam.findFirst({
      where: { id: values.data.practiceExamId, published: true },
      select: { id: true },
    });
    if (!exam) throw new ApiError("Không tìm thấy đề ôn thi đang công khai.", 404);
  }

  let scratchUrl: string | null = null;
  let pythonCode: string | null = null;
  let fileName: string | null = null;

  if (values.data.type === "SCRATCH_LINK") {
    if (formData.get("file")) {
      throw new ApiError("Chọn link Scratch hoặc file Python, không gửi cả hai.", 422);
    }
    const parsedUrl = z.string().url().max(500).safeParse(values.data.scratchUrl);
    if (!parsedUrl.success) {
      throw new ApiError("Vui lòng nhập link dự án Scratch hợp lệ.", 422);
    }
    const url = new URL(parsedUrl.data);
    if (
      url.protocol !== "https:" ||
      !["scratch.mit.edu", "www.scratch.mit.edu"].includes(url.hostname) ||
      !/^\/projects\/\d+\/?$/.test(url.pathname)
    ) {
      throw new ApiError("Link phải có dạng https://scratch.mit.edu/projects/ma-du-an.", 422);
    }
    scratchUrl = url.toString();
  } else {
    if (values.data.scratchUrl) {
      throw new ApiError("Chọn link Scratch hoặc file Python, không gửi cả hai.", 422);
    }
    const file = formData.get("file");
    if (!(file instanceof File) || !file.name) {
      throw new ApiError("Vui lòng chọn file Python .py để nộp.", 422);
    }
    if (!file.name.toLowerCase().endsWith(".py")) {
      throw new ApiError("Chỉ chấp nhận file Python có đuôi .py.", 422);
    }
    if (file.size === 0 || file.size > MAX_PYTHON_FILE_SIZE) {
      throw new ApiError("File .py phải có dung lượng từ 1 byte đến 1 MB.", 422);
    }

    try {
      pythonCode = new TextDecoder("utf-8", { fatal: true }).decode(
        new Uint8Array(await file.arrayBuffer()),
      );
    } catch {
      throw new ApiError("File Python phải là văn bản UTF-8 hợp lệ.", 422);
    }
    if (!pythonCode.trim()) throw new ApiError("File Python đang trống.", 422);
    fileName = file.name.replace(/[\\/]/g, "_").slice(0, 255);
  }

  let submission: { id: string };
  try {
    submission = await db.teenExamSubmission.create({
      data: {
        userId: user.id,
        examFileId: values.data.examFileId,
        practiceExamId: values.data.practiceExamId,
        type: values.data.type,
        scratchUrl,
        pythonCode,
        fileName,
        note: values.data.note,
      },
      select: { id: true },
    });
  } catch (error) {
    if (isMissingSubmissionSchema(error)) {
      console.error("[teen-exam-submissions] database migration is missing:", error);
      throw new ApiError(
        "Hệ thống chưa cập nhật bảng lưu bài nộp. Quản trị viên cần chạy `npx prisma migrate deploy`.",
        503,
      );
    }
    throw error;
  }

  return json({ id: submission.id, message: "Đã nộp bài thành công." }, 201);
});

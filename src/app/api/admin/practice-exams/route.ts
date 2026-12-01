import { randomUUID } from "node:crypto";
import { z } from "zod";
import { ApiError, handler, json, requireAdmin } from "@/lib/api";
import { db } from "@/lib/db";
import { storeExamDocx } from "@/lib/exam-files";

const practiceExamSchema = z.object({
  title: z.string().trim().min(3).max(180),
  published: z.boolean(),
});

export const POST = handler(async (req) => {
  await requireAdmin();
  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) throw new ApiError("Vui lòng chọn tệp Word .docx", 422);

  const values = practiceExamSchema.safeParse({
    title: formData.get("title"),
    published: formData.get("published") === "true",
  });
  if (!values.success) {
    throw new ApiError(values.error.issues[0]?.message ?? "Thông tin đề ôn thi không hợp lệ", 422);
  }

  const document = await storeExamDocx(file);
  const id = randomUUID();
  try {
    const practiceExam = await db.practiceExam.create({
      data: {
        id,
        ...values.data,
        ...document,
        fileUrl: `/api/de-thi/files/practice/${id}`,
      },
    });
    return json({ practiceExam }, 201);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error.code === "P2021" || error.code === "P2022")
    ) {
      console.error("[admin/practice-exams] database schema is missing the required exam-file fields:", error);
      throw new ApiError(
        "Cơ sở dữ liệu chưa được cập nhật cấu trúc đề ôn thi. Vui lòng chạy `npx prisma migrate deploy`, sau đó thử lại.",
        503,
      );
    }
    throw error;
  }
});

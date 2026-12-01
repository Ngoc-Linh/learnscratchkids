import { z } from "zod";
import { ApiError, handler, json, requireAdmin } from "@/lib/api";
import { db } from "@/lib/db";
import { deleteStoredExamDocx, storeExamDocx } from "@/lib/exam-files";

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
  try {
    const practiceExam = await db.practiceExam.create({
      data: { ...values.data, ...document },
    });
    return json({ practiceExam }, 201);
  } catch (error) {
    try {
      await deleteStoredExamDocx(document.fileUrl);
    } catch (cleanupError) {
      console.error("[admin/practice-exams] failed to remove an unregistered upload:", cleanupError);
    }
    throw error;
  }
});

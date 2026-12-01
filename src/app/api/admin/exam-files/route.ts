import { z } from "zod";
import { ApiError, handler, json, requireAdmin } from "@/lib/api";
import { db } from "@/lib/db";
import { deleteStoredExamDocx, storeExamDocx } from "@/lib/exam-files";

const fileInfoSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  board: z.enum(["A", "B", "D1", "M1", "M2"]),
  province: z.string().trim().min(2).max(100),
  title: z.string().trim().min(3).max(180),
  published: z.boolean(),
});

export const POST = handler(async (req) => {
  await requireAdmin();
  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) throw new ApiError("Vui lòng chọn tệp Word .docx", 422);

  const values = fileInfoSchema.safeParse({
    year: Number(formData.get("year")),
    board: formData.get("board"),
    province: formData.get("province"),
    title: formData.get("title"),
    published: formData.get("published") === "true",
  });
  if (!values.success) {
    throw new ApiError(values.error.issues[0]?.message ?? "Thông tin đề thi không hợp lệ", 422);
  }

  const document = await storeExamDocx(file);

  try {
    const examFile = await db.examFile.create({
      data: {
        ...values.data,
        ...document,
      },
    });
    return json({ examFile }, 201);
  } catch (error) {
    try {
      await deleteStoredExamDocx(document.fileUrl);
    } catch (cleanupError) {
      console.error("[admin/exam-files] failed to remove an unregistered upload:", cleanupError);
    }
    throw error;
  }
});

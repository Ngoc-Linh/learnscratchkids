import { randomUUID } from "node:crypto";
import { ApiError, handler, json, requireAdmin } from "@/lib/api";
import { db } from "@/lib/db";
import { importPythonExercises } from "@/lib/python-arena-import";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

export const POST = handler(async (req) => {
  await requireAdmin();

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    throw new ApiError("Không đọc được dữ liệu tải lên", 400);
  }
  const file = formData.get("file");
  if (!(file instanceof File)) throw new ApiError("Vui lòng chọn file Word .docx", 422);
  if (!file.name.toLowerCase().endsWith(".docx")) {
    throw new ApiError("Chỉ chấp nhận file Word định dạng .docx", 415);
  }
  if (file.size === 0 || file.size > MAX_FILE_SIZE) {
    throw new ApiError("File Word phải có dung lượng từ 1 byte đến 5 MB", 413);
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new ApiError("Nội dung file không phải định dạng DOCX hợp lệ", 415);
  }

  const requestedName = formData.get("groupName");
  if (requestedName !== null && typeof requestedName !== "string") {
    throw new ApiError("Tên nhóm bài tập không hợp lệ", 422);
  }
  const safeFileName = file.name.replace(/[\\/]/g, "").slice(0, 255);
  let imported;
  try {
    imported = await importPythonExercises(bytes, safeFileName, requestedName ?? "");
  } catch (error) {
    throw new ApiError(error instanceof Error ? error.message : "Không thể đọc nội dung file Word", 422);
  }

  const codePrefix = `DOC-${randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;
  const group = await db.pythonExerciseGroup.create({
    data: {
      title: imported.title,
      sourceFile: imported.sourceFile,
      problems: {
        create: imported.problems.map((problem, index) => ({
          ...problem,
          code: `${codePrefix}-${String(index + 1).padStart(2, "0")}`,
        })),
      },
    },
    include: { problems: { select: { testCases: true } } },
  });

  return json({
    group: {
      id: group.id,
      title: group.title,
      sourceFile: group.sourceFile,
      problemsCount: group.problems.length,
      problemsWithoutTestCases: group.problems.filter(
        (problem) => !Array.isArray(problem.testCases) || problem.testCases.length === 0,
      ).length,
    },
  }, 201);
});

import { z } from "zod";

export const pythonProblemSchema = z.object({
  code: z.string().trim().min(2).max(32).regex(/^[A-Za-z0-9_-]+$/, "Mã bài chỉ gồm chữ, số, gạch ngang hoặc gạch dưới"),
  title: z.string().trim().min(2).max(120),
  category: z.string().trim().min(1).max(80),
  difficulty: z.enum(["Dễ", "Trung bình", "Khá"]),
  points: z.number().int().min(1).max(1000),
  description: z.string().trim().min(1).max(5000),
  hint: z.string().trim().max(1000).optional(),
  examples: z.array(z.string().trim().min(1).max(1000)).max(30),
  starterCode: z.string().max(20000),
  testCases: z.array(z.object({
    input: z.string().max(5000),
    expected: z.string().max(5000),
  })).max(100),
  groupId: z.string().min(1),
});

export const updatePythonProblemSchema = pythonProblemSchema.partial()
  .refine((body) => Object.keys(body).length > 0, "Không có thông tin cần cập nhật");

export const pythonExamSchema = z.object({
  code: z.string().trim().min(2).max(32).regex(/^[A-Za-z0-9_-]+$/, "Mã kỳ thi chỉ gồm chữ, số, gạch ngang hoặc gạch dưới"),
  title: z.string().trim().min(2).max(120),
  category: z.string().trim().min(1).max(80),
  durationMinutes: z.number().int().min(1).max(360),
  problemIds: z.array(z.string().min(1)).min(1).max(100)
    .refine((ids) => new Set(ids).size === ids.length, "Không thể chọn trùng bài tập"),
  description: z.string().trim().min(1).max(2000),
});

export const updatePythonExamSchema = pythonExamSchema.omit({ code: true }).partial()
  .refine((body) => Object.keys(body).length > 0, "Không có thông tin cần cập nhật");

// Article nhóm bài tập dùng chung quy tắc với kỳ thi.
export const pythonPracticeArticleSchema = pythonExamSchema;
export const updatePythonPracticeArticleSchema = updatePythonExamSchema;

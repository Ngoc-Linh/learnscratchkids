import { z } from "zod";
import { ApiError, handler, json, readBody, requireUser } from "@/lib/api";
import { db, isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

const saveSchema = z.object({
  items: z.array(z.object({
    problemCode: z.string().trim().min(1).max(40),
    code: z.string().trim().min(1).max(20000),
  })).min(1).max(100),
});

export const GET = handler(async (req) => {
  const user = await requireUser();
  if (!isDatabaseConfigured()) throw new ApiError("Chưa cấu hình lưu trữ bài nộp", 503);
  const rawCodes = new URL(req.url).searchParams.get("problemCodes") ?? "";
  const problemCodes = rawCodes.split(",").map((code) => code.trim()).filter(Boolean).slice(0, 100);
  const drafts = problemCodes.length > 0
    ? await db.pythonProblemDraft.findMany({
        where: { userId: user.id, problemCode: { in: problemCodes } },
        select: { problemCode: true, code: true, updatedAt: true },
      })
    : [];
  return json({
    drafts: drafts.map((draft) => ({
      ...draft,
      updatedAt: draft.updatedAt.toISOString(),
    })),
  });
});

// Lưu code đang làm (kể cả khi chưa chạy xong testcase hoặc nộp sớm).
export const POST = handler(async (req) => {
  const user = await requireUser();
  if (!isDatabaseConfigured()) throw new ApiError("Chưa cấu hình lưu trữ bài nộp", 503);
  const body = await readBody(req, saveSchema);
  const codes = [...new Set(body.items.map((item) => item.problemCode))];
  const problems = await db.pythonArenaProblem.findMany({
    where: { code: { in: codes } },
    select: { code: true },
  });
  if (problems.length !== codes.length) {
    throw new ApiError("Một hoặc nhiều bài tập không còn tồn tại", 422);
  }
  await db.$transaction(async (tx) => {
    for (const item of body.items) {
      await tx.pythonProblemDraft.upsert({
        where: { userId_problemCode: { userId: user.id, problemCode: item.problemCode } },
        update: { code: item.code },
        create: { userId: user.id, problemCode: item.problemCode, code: item.code },
      });
    }
  });
  return json({ ok: true });
});

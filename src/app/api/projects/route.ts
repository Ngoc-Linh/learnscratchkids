import { z } from "zod";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { ApiError, handler, json, readBody } from "@/lib/api";
import { listProjects } from "@/lib/queries";

export const dynamic = "force-dynamic";

const schema = z.object({
  title: z.string().trim().min(3, "Tên dự án tối thiểu 3 ký tự").max(80, "Tên dự án tối đa 80 ký tự"),
  description: z.string().trim().max(300, "Mô tả tối đa 300 ký tự").optional(),
  authorName: z.string().trim().max(60, "Tên hiển thị tối đa 60 ký tự").optional(),
  scratchUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => {
      try {
        return new URL(v).protocol === "https:";
      } catch {
        return false;
      }
    }, "Vui lòng dán đường link bắt đầu bằng https://"),
});

const listQuerySchema = z.object({
  skip: z.coerce.number().int().min(0).max(100000).default(0),
  take: z.coerce.number().int().min(1).max(30).default(30),
});

export const GET = handler(async (req) => {
  const user = await getUser();
  const params = new URL(req.url).searchParams;
  const query = listQuerySchema.safeParse({
    skip: params.get("skip") ?? undefined,
    take: params.get("take") ?? undefined,
  });
  if (!query.success) throw new ApiError("Thông tin phân trang không hợp lệ", 422);

  const { skip, take } = query.data;
  const projects = await listProjects({ userId: user?.id, skip, take: take + 1 });
  return json({ projects: projects.slice(0, take), hasMore: projects.length > take });
});

export const POST = handler(async (req) => {
  const user = await getUser();
  const body = await readBody(req, schema);
  const project = await db.project.create({
    data: {
      title: body.title,
      description: body.description || null,
      scratchUrl: body.scratchUrl,
      authorName: user?.name ?? body.authorName ?? "Khách",
      userId: user?.id ?? null,
    },
    select: { id: true },
  });
  return json({ ok: true, id: project.id }, 201);
});

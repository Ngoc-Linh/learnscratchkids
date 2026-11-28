import { z } from "zod";
import { ApiError, handler, json, readBody, requireUser } from "@/lib/api";
import { db, isDatabaseConfigured } from "@/lib/db";
import {
  PLAYGROUND_MAX_STARS,
  PLAYGROUND_STATIONS,
  PLAYGROUND_STATION_IDS,
} from "@/lib/string-playground-data";

export const dynamic = "force-dynamic";

const schema = z.object({
  stationId: z.enum(PLAYGROUND_STATION_IDS),
  stars: z.number().int().min(0).max(PLAYGROUND_MAX_STARS),
  elapsedMs: z.number().int().min(0).max(6 * 60 * 60 * 1000),
});

type PlaygroundResult = {
  stationId: string;
  stars: number;
  elapsedMs: number;
  updatedAt: string;
};

function stationCode(stationId: string) {
  const station = PLAYGROUND_STATIONS.find((item) => item.id === stationId);
  if (!station) throw new ApiError("Không tìm thấy trạm chơi này", 404);
  return station;
}

// Kết quả Sân chơi lưu chung với bài đấu trường nên tự động góp vào bảng xếp hạng.
export const GET = handler(async () => {
  const user = await requireUser();
  if (!isDatabaseConfigured()) return json({ results: [] as PlaygroundResult[] });

  const rows = await db.pythonArenaSubmission.findMany({
    where: { userId: user.id, problemCode: { in: PLAYGROUND_STATIONS.map((item) => item.code) } },
    orderBy: { createdAt: "desc" },
    select: { problemCode: true, score: true, elapsedMs: true, createdAt: true },
  });

  const results: PlaygroundResult[] = rows.flatMap((row) => {
    const station = PLAYGROUND_STATIONS.find((item) => item.code === row.problemCode);
    if (!station) return [];
    return [{
      stationId: station.id,
      stars: row.score,
      elapsedMs: row.elapsedMs,
      updatedAt: row.createdAt.toISOString(),
    }];
  });
  return json({ results });
});

export const POST = handler(async (req) => {
  const user = await requireUser();
  if (!isDatabaseConfigured()) throw new ApiError("Chưa cấu hình lưu trữ kết quả", 503);
  const body = await readBody(req, schema);
  const station = stationCode(body.stationId);

  const where = {
    userId_problemCode: { userId: user.id, problemCode: station.code },
  };
  const existing = await db.pythonArenaSubmission.findUnique({
    where,
    select: { score: true, elapsedMs: true },
  });
  // Giống bài tập: sao cao hơn thắng, bằng sao thì thời gian ngắn hơn thắng.
  const recordUpdated = !existing ||
    body.stars > existing.score ||
    (body.stars === existing.score && body.elapsedMs < existing.elapsedMs);

  if (recordUpdated) {
    const data = {
      score: body.stars,
      elapsedMs: body.elapsedMs,
      submittedCode: `Sân chơi · ${station.title} — ${body.stars}/${PLAYGROUND_MAX_STARS} sao`,
    };
    if (existing) {
      await db.pythonArenaSubmission.update({ where, data });
    } else {
      await db.pythonArenaSubmission.create({
        data: { userId: user.id, problemCode: station.code, ...data },
      });
    }
  }

  return json({ recordUpdated, score: body.stars }, recordUpdated ? 201 : 200);
});

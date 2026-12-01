import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import mammoth from "mammoth";
import sanitizeHtml from "sanitize-html";
import { ApiError } from "@/lib/api";
import { isDatabaseConfigured, safe } from "@/lib/db";
import type { TeenExamBoardId } from "@/lib/teen-exams";
import type { ExamFileRecord, PracticeExamRecord } from "@/lib/exam-file-types";

export type { ExamFileRecord, PracticeExamRecord } from "@/lib/exam-file-types";

type UploadedDocument = {
  fileUrl: string;
  fileName: string;
  fileSize: number;
};

function mapRecord(file: {
  id: string;
  year: number;
  board: string;
  province: string;
  title: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  published: boolean;
  createdAt: Date;
}): ExamFileRecord {
  return {
    ...file,
    board: file.board as TeenExamBoardId,
    createdAt: file.createdAt.toISOString(),
  };
}

export async function listPublishedExamFiles(): Promise<ExamFileRecord[]> {
  if (!isDatabaseConfigured()) return [];
  const { db } = await import("@/lib/db");
  const files = await safe(
    () => db.examFile.findMany({
      where: { published: true },
      orderBy: [{ year: "desc" }, { province: "asc" }, { createdAt: "desc" }],
    }),
    [],
  );
  return files.map(mapRecord);
}

export async function listAllExamFiles(): Promise<ExamFileRecord[]> {
  if (!isDatabaseConfigured()) return [];
  const { db } = await import("@/lib/db");
  const files = await safe(
    () => db.examFile.findMany({ orderBy: [{ year: "desc" }, { createdAt: "desc" }] }),
    [],
  );
  return files.map(mapRecord);
}

function mapPracticeExam(file: {
  id: string;
  sequence: number;
  title: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  published: boolean;
  createdAt: Date;
}): PracticeExamRecord {
  return { ...file, createdAt: file.createdAt.toISOString() };
}

export async function listPublishedPracticeExams(): Promise<PracticeExamRecord[]> {
  if (!isDatabaseConfigured()) return [];
  const { db } = await import("@/lib/db");
  const files = await safe(
    () => db.practiceExam.findMany({
      where: { published: true },
      orderBy: { sequence: "asc" },
    }),
    [],
  );
  return files.map(mapPracticeExam);
}

export async function listAllPracticeExams(): Promise<PracticeExamRecord[]> {
  if (!isDatabaseConfigured()) return [];
  const { db } = await import("@/lib/db");
  const files = await safe(
    () => db.practiceExam.findMany({ orderBy: { sequence: "asc" } }),
    [],
  );
  return files.map(mapPracticeExam);
}

export async function getPublishedExamFile(id: string): Promise<ExamFileRecord | null> {
  if (!isDatabaseConfigured()) return null;
  const { db } = await import("@/lib/db");
  const file = await safe(
    () => db.examFile.findFirst({ where: { id, published: true } }),
    null,
  );
  return file ? mapRecord(file) : null;
}

export async function getPublishedPracticeExam(id: string): Promise<PracticeExamRecord | null> {
  if (!isDatabaseConfigured()) return null;
  const { db } = await import("@/lib/db");
  const file = await safe(
    () => db.practiceExam.findFirst({ where: { id, published: true } }),
    null,
  );
  return file ? mapPracticeExam(file) : null;
}

export async function storeExamDocx(file: File): Promise<UploadedDocument> {
  if (file.size === 0 || file.size > 10 * 1024 * 1024) {
    throw new ApiError("Tệp Word phải có dung lượng từ 1 byte đến 10 MB", 422);
  }
  if (!file.name.toLowerCase().endsWith(".docx")) {
    throw new ApiError("Chỉ chấp nhận tệp Word định dạng .docx", 422);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new ApiError("Nội dung tệp không đúng định dạng Word .docx", 422);
  }
  try {
    await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
  } catch {
    throw new ApiError("Không đọc được nội dung Word. Vui lòng kiểm tra lại file .docx.", 422);
  }

  const filename = `${randomUUID()}.docx`;
  const directory = path.join(process.cwd(), "public", "uploads", "exam-files");
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, filename), bytes, { flag: "wx" });
  return {
    fileUrl: `/uploads/exam-files/${filename}`,
    fileName: file.name.slice(0, 255),
    fileSize: file.size,
  };
}

export async function deleteStoredExamDocx(fileUrl: string): Promise<void> {
  const prefix = "/uploads/exam-files/";
  const filename = fileUrl.startsWith(prefix) ? fileUrl.slice(prefix.length) : "";
  if (!filename || path.basename(filename) !== filename || !filename.toLowerCase().endsWith(".docx")) {
    throw new Error("Đường dẫn file đề thi không hợp lệ");
  }
  await unlink(path.join(process.cwd(), "public", "uploads", "exam-files", filename));
}

export async function renderExamFile(file: Pick<ExamFileRecord, "id" | "fileUrl">): Promise<string> {
  const prefix = "/uploads/exam-files/";
  const filename = file.fileUrl.startsWith(prefix) ? file.fileUrl.slice(prefix.length) : "";
  if (!filename || path.basename(filename) !== filename || !filename.toLowerCase().endsWith(".docx")) {
    throw new Error(`Đường dẫn file đề thi không hợp lệ: ${file.id}`);
  }

  const filePath = path.join(process.cwd(), "public", "uploads", "exam-files", filename);
  const buffer = await readFile(filePath);
  const converted = await mammoth.convertToHtml(
    { buffer },
    { externalFileAccess: false },
  );

  return sanitizeHtml(converted.value, {
    allowedTags: [
      "h1", "h2", "h3", "h4", "h5", "h6", "p", "br", "strong", "b", "em", "i",
      "u", "s", "sub", "sup", "ul", "ol", "li", "blockquote", "pre", "code",
      "table", "thead", "tbody", "tfoot", "tr", "th", "td", "a", "img",
    ],
    allowedAttributes: {
      a: ["href", "title"],
      img: ["src", "alt", "width", "height"],
      th: ["colspan", "rowspan"],
      td: ["colspan", "rowspan"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["data"] },
  });
}


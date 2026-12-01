import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import mammoth from "mammoth";
import sanitizeHtml from "sanitize-html";
import { ApiError } from "@/lib/api";
import { db, isDatabaseConfigured, safe } from "@/lib/db";
import type { TeenExamBoardId } from "@/lib/teen-exams";
import type { ExamFileRecord, PracticeExamRecord } from "@/lib/exam-file-types";

export type { ExamFileRecord, PracticeExamRecord } from "@/lib/exam-file-types";

type FileBytes = Uint8Array<ArrayBuffer>;

const MAX_EXAM_FILE_SIZE = 4 * 1024 * 1024;
const examFileSelect = {
  id: true,
  year: true,
  board: true,
  province: true,
  title: true,
  fileUrl: true,
  fileName: true,
  fileSize: true,
  published: true,
  createdAt: true,
} as const;
const practiceExamSelect = {
  id: true,
  sequence: true,
  title: true,
  fileUrl: true,
  fileName: true,
  fileSize: true,
  published: true,
  createdAt: true,
} as const;

type UploadedDocument = {
  fileContent: FileBytes;
  fileName: string;
  fileSize: number;
};

export type ExamDocumentKind = "exam" | "practice";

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
  const files = await safe(
    () => db.examFile.findMany({
      where: { published: true },
      orderBy: [{ year: "desc" }, { province: "asc" }, { createdAt: "desc" }],
      select: examFileSelect,
    }),
    [],
  );
  return files.map(mapRecord);
}

export async function listAllExamFiles(): Promise<ExamFileRecord[]> {
  if (!isDatabaseConfigured()) return [];
  const files = await safe(
    () => db.examFile.findMany({
      orderBy: [{ year: "desc" }, { createdAt: "desc" }],
      select: examFileSelect,
    }),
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
  const files = await safe(
    () => db.practiceExam.findMany({
      where: { published: true },
      orderBy: { sequence: "asc" },
      select: practiceExamSelect,
    }),
    [],
  );
  return files.map(mapPracticeExam);
}

export async function listAllPracticeExams(): Promise<PracticeExamRecord[]> {
  if (!isDatabaseConfigured()) return [];
  const files = await safe(
    () => db.practiceExam.findMany({
      orderBy: { sequence: "asc" },
      select: practiceExamSelect,
    }),
    [],
  );
  return files.map(mapPracticeExam);
}

export async function getPublishedExamFile(id: string): Promise<ExamFileRecord | null> {
  if (!isDatabaseConfigured()) return null;
  const file = await safe(
    () => db.examFile.findFirst({
      where: { id, published: true },
      select: examFileSelect,
    }),
    null,
  );
  return file ? mapRecord(file) : null;
}

export async function getPublishedPracticeExam(id: string): Promise<PracticeExamRecord | null> {
  if (!isDatabaseConfigured()) return null;
  const file = await safe(
    () => db.practiceExam.findFirst({
      where: { id, published: true },
      select: practiceExamSelect,
    }),
    null,
  );
  return file ? mapPracticeExam(file) : null;
}

export async function storeExamDocx(file: File): Promise<UploadedDocument> {
  if (file.size === 0 || file.size > MAX_EXAM_FILE_SIZE) {
    throw new ApiError("Tệp Word phải có dung lượng từ 1 byte đến 4 MB", 422);
  }
  if (!file.name.toLowerCase().endsWith(".docx")) {
    throw new ApiError("Chỉ chấp nhận tệp Word định dạng .docx", 422);
  }

  const bytes: FileBytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new ApiError("Nội dung tệp không đúng định dạng Word .docx", 422);
  }
  try {
    await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
  } catch {
    throw new ApiError("Không đọc được nội dung Word. Vui lòng kiểm tra lại file .docx.", 422);
  }

  return {
    fileContent: bytes,
    fileName: file.name.slice(0, 255),
    fileSize: file.size,
  };
}

export async function getExamDocument(
  kind: ExamDocumentKind,
  id: string,
): Promise<{ bytes: FileBytes; fileName: string } | null> {
  const file = kind === "exam"
    ? await db.examFile.findFirst({
        where: { id, published: true },
        select: { fileContent: true, fileName: true, fileUrl: true },
      })
    : await db.practiceExam.findFirst({
        where: { id, published: true },
        select: { fileContent: true, fileName: true, fileUrl: true },
      });

  if (!file) return null;
  if (file.fileContent) {
    return { bytes: file.fileContent, fileName: file.fileName };
  }

  const prefix = "/uploads/exam-files/";
  const filename = file.fileUrl.startsWith(prefix) ? file.fileUrl.slice(prefix.length) : "";
  if (!filename || path.basename(filename) !== filename || !filename.toLowerCase().endsWith(".docx")) {
    return null;
  }

  try {
    const storedBytes = await readFile(path.join(process.cwd(), "public", "uploads", "exam-files", filename));
    const bytes: FileBytes = new Uint8Array(new ArrayBuffer(storedBytes.byteLength));
    bytes.set(storedBytes);
    return { bytes, fileName: file.fileName };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}

export async function renderExamFile(kind: ExamDocumentKind, id: string): Promise<string> {
  const file = await getExamDocument(kind, id);
  if (!file) throw new ApiError("Không tìm thấy nội dung đề thi.", 404);
  const converted = await mammoth.convertToHtml(
    { buffer: Buffer.from(file.bytes) },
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


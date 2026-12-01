import type { TeenExamBoardId } from "@/lib/teen-exams";

export type ExamFileRecord = {
  id: string;
  year: number;
  board: TeenExamBoardId;
  province: string;
  title: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  published: boolean;
  createdAt: string;
};

export type PracticeExamRecord = {
  id: string;
  sequence: number;
  title: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  published: boolean;
  createdAt: string;
};

export function formatExamFileSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${(bytes / 1024).toFixed(1)} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import TeenExamLayout from "@/components/TeenExamLayout";
import TeenExamSubmissionForm from "@/components/TeenExamSubmissionForm";
import { getUser } from "@/lib/auth";
import { getPublishedExamFile, listPublishedExamFiles, renderExamFile } from "@/lib/exam-files";
import { getTeenExamBoard } from "@/lib/teen-exams";

export const dynamic = "force-dynamic";
export const dynamicParams = true;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const file = await getPublishedExamFile(slug);
  if (!file) return { title: "Không tìm thấy đề thi" };
  return {
    title: `${file.title} · Bảng ${file.board} ${file.year} | Tin học trẻ ScratchKids`,
    description: `Đề thi ${file.province}, Bảng ${file.board} năm ${file.year}, đọc miễn phí trên ScratchKids.`,
    alternates: { canonical: `/de-thi/tai-lieu/${file.id}` },
  };
}

export default async function UploadedExamPage({ params }: Props) {
  const { slug } = await params;
  const file = await getPublishedExamFile(slug);
  if (!file) notFound();
  const board = getTeenExamBoard(file.board);
  if (!board) notFound();

  const [files, content, user] = await Promise.all([
    listPublishedExamFiles(),
    renderExamFile("exam", file.id),
    getUser(),
  ]);

  return (
    <TeenExamLayout title={`Bảng ${file.board} ${file.year} - ${file.province}`} board={board} files={files}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="teen-exam-card-code">{file.year} · Bảng {file.board} · {file.province}</p>
          <h2 className="mt-2 text-2xl">{file.title}</h2>
        </div>
        <a href={file.fileUrl} download={file.fileName} className="btn-ghost btn-sm">Tải file Word</a>
      </div>
      <div className="teen-exam-word-content" dangerouslySetInnerHTML={{ __html: content }} />
      <TeenExamSubmissionForm
        examFileId={file.id}
        returnTo={`/de-thi/tai-lieu/${file.id}`}
        loggedIn={!!user}
      />
      <div className="mt-8 border-t border-ink/10 pt-5">
        <Link href={`/de-thi/bang/${file.board.toLowerCase()}`} className="font-display font-bold text-scratch-700 hover:underline">
          ← Trở về {board.title}
        </Link>
      </div>
    </TeenExamLayout>
  );
}

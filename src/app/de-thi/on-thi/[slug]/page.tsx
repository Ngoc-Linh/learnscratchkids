import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import TeenExamLayout from "@/components/TeenExamLayout";
import TeenExamSubmissionForm from "@/components/TeenExamSubmissionForm";
import { getUser } from "@/lib/auth";
import {
  getPublishedPracticeExam,
  listPublishedPracticeExams,
  renderExamFile,
} from "@/lib/exam-files";

export const dynamic = "force-dynamic";
export const dynamicParams = true;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const exam = await getPublishedPracticeExam(slug);
  if (!exam) return { title: "Không tìm thấy đề ôn thi" };
  return {
    title: `Đề số ${exam.sequence}: ${exam.title} | Đề ôn thi Tin học trẻ`,
    description: `Đọc đề ôn thi Tin học trẻ số ${exam.sequence} trên ScratchKids.`,
    alternates: { canonical: `/de-thi/on-thi/${exam.id}` },
  };
}

export default async function PracticeExamPage({ params }: Props) {
  const { slug } = await params;
  const exam = await getPublishedPracticeExam(slug);
  if (!exam) notFound();

  const [exams, content, user] = await Promise.all([
    listPublishedPracticeExams(),
    renderExamFile("practice", exam.id),
    getUser(),
  ]);

  return (
    <TeenExamLayout
      title={`Đề số ${exam.sequence} — ${exam.title}`}
      board={null}
      files={[]}
      mode="practice"
      practiceExams={exams}
      activePracticeExamId={exam.id}
    >
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="teen-exam-card-code">ĐỀ SỐ {exam.sequence}</p>
          <h2 className="mt-2 text-2xl">{exam.title}</h2>
        </div>
        <a href={exam.fileUrl} download={exam.fileName} className="btn-ghost btn-sm">Tải file Word</a>
      </div>
      <div className="teen-exam-word-content" dangerouslySetInnerHTML={{ __html: content }} />
      <TeenExamSubmissionForm
        practiceExamId={exam.id}
        returnTo={`/de-thi/on-thi/${exam.id}`}
        loggedIn={!!user}
      />
      <div className="mt-8 border-t border-ink/10 pt-5">
        <Link href="/de-thi/on-thi" className="font-display font-bold text-scratch-700 hover:underline">
          ← Trở về bộ đề ôn thi
        </Link>
      </div>
    </TeenExamLayout>
  );
}

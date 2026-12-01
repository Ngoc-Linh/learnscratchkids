import type { Metadata } from "next";
import PythonSubmission from "@/components/PythonSubmission";
import PythonArena from "@/components/PythonArena";
import { getUser } from "@/lib/auth";
import { db, isDatabaseConfigured, safe } from "@/lib/db";
import { PYTHON_COURSE_SLUG, PYTHON_ENROLLMENT_COURSE_SLUG, PYTHON_LESSON_NO } from "@/lib/courses";
import { PYTHON_EXAMS, PYTHON_PRACTICE_ARTICLES, PYTHON_PROBLEMS } from "@/lib/python-arena";
import { listPythonArenaContent } from "@/lib/python-arena-server";

type Props = { searchParams: Promise<{ tab?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { tab } = await searchParams;
  const title = tab === "runner"
    ? "Trình chạy code Python"
    : tab === "bai-tap"
      ? "Bài tập Python"
      : "Đấu trường Python";
  return {
    title,
    description: "Luyện tập Python với công cụ chạy mã và các thử thách trên ScratchKids.",
    alternates: { canonical: "/dau-truong" },
  };
}

export default async function PythonArenaPage({ searchParams }: Props) {
  const [{ tab }, user] = await Promise.all([searchParams, getUser()]);

  if (tab === "runner") {
    const enrollment = user && isDatabaseConfigured()
      ? await safe(
          () => db.enrollment.findFirst({
            where: {
              userId: user.id,
              courseSlug: PYTHON_ENROLLMENT_COURSE_SLUG,
              status: "ENROLLED",
            },
            select: { id: true },
          }),
          null,
        )
      : null;
    const submission = user && enrollment
      ? await safe(
          () => db.submission.findUnique({
            where: {
              userId_courseSlug_lessonNo: {
                userId: user.id,
                courseSlug: PYTHON_COURSE_SLUG,
                lessonNo: PYTHON_LESSON_NO,
              },
            },
            select: { pythonCode: true, note: true },
          }),
          null,
        )
      : null;

    return (
      <div className="container-page py-10 sm:py-12">
        <header className="mb-6">
          <p className="text-sm font-extrabold uppercase tracking-widest text-scratch-600">LẬP TRÌNH PYTHON</p>
          <h1 className="mt-2 text-4xl sm:text-5xl">Trình chạy code Python</h1>
          <p className="mt-3 max-w-2xl text-base text-ink/70">
            Viết và chạy Python ngay trên trình duyệt. Đăng nhập và tham gia khóa học để lưu bài làm cho giáo viên.
          </p>
        </header>
        <PythonSubmission
          loggedIn={!!user}
          userName={user?.name}
          canSubmit={!!enrollment}
          initialCode={submission?.pythonCode ?? ""}
          initialNote={submission?.note ?? ""}
        />
      </div>
    );
  }

  const content = isDatabaseConfigured()
    ? await safe(listPythonArenaContent, { problems: [], exams: [], articles: [] })
    : { problems: PYTHON_PROBLEMS, exams: PYTHON_EXAMS, articles: PYTHON_PRACTICE_ARTICLES };

  return (
    <PythonArena
      key={tab === "bai-tap" ? "python-practice" : "python-arena"}
      problems={content.problems}
      exams={content.exams}
      articles={content.articles}
      loggedIn={!!user}
      userName={user?.name}
      view={tab === "bai-tap" ? "practice" : "arena"}
    />
  );
}

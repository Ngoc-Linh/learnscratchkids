import type { Metadata } from "next";
import PythonArena from "@/components/PythonArena";
import { getUser } from "@/lib/auth";
import { isDatabaseConfigured, safe } from "@/lib/db";
import { PYTHON_EXAMS, PYTHON_PRACTICE_ARTICLES, PYTHON_PROBLEMS } from "@/lib/python-arena";
import { listPythonArenaContent } from "@/lib/python-arena-server";

export const metadata: Metadata = {
  title: "Đấu trường Python",
  description: "Luyện tập Python với thử thách và testcase được chấm tự động ngay trên trình duyệt.",
  alternates: { canonical: "/dau-truong" },
};

export default async function PythonArenaPage() {
  const [user, content] = await Promise.all([
    getUser(),
    isDatabaseConfigured()
      ? safe(listPythonArenaContent, { problems: [], exams: [], articles: [] })
      : Promise.resolve({ problems: PYTHON_PROBLEMS, exams: PYTHON_EXAMS, articles: PYTHON_PRACTICE_ARTICLES }),
  ]);

  return (
    <PythonArena
      problems={content.problems}
      exams={content.exams}
      articles={content.articles}
      loggedIn={!!user}
      userName={user?.name}
    />
  );
}

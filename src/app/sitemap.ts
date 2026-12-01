import type { MetadataRoute } from "next";
import { COURSES } from "@/lib/courses";
import { listPublishedGuideArticles } from "@/lib/guide-articles";
import { SITE } from "@/lib/site";
import { listPublishedExamFiles, listPublishedPracticeExams } from "@/lib/exam-files";
import { boardHref, TEEN_EXAM_BOARDS } from "@/lib/teen-exams";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = SITE.url.replace(/\/$/, "");
  const fixed = ["/dau-truong", "/khoa-hoc", "/huong-dan-giai-de", "/san-pham", "/de-thi", "/de-thi/on-thi"].map((path) => ({
    url: `${base}${path}`,
  }));
  const examBoards = TEEN_EXAM_BOARDS.map((board) => ({ url: `${base}${boardHref(board.id)}` }));
  const courses = COURSES.map((course) => ({
    url: `${base}/khoa-hoc/${course.slug}`,
  }));
  const guideArticles = await listPublishedGuideArticles();
  const guides = guideArticles.map((article) => ({
    url: `${base}/huong-dan-giai-de/${article.slug}`,
    lastModified: article.updatedAt,
  }));
  const examFiles = (await listPublishedExamFiles()).map((file) => ({
    url: `${base}/de-thi/tai-lieu/${file.id}`,
    lastModified: new Date(file.createdAt),
  }));
  const practiceExams = (await listPublishedPracticeExams()).map((exam) => ({
    url: `${base}/de-thi/on-thi/${exam.id}`,
    lastModified: new Date(exam.createdAt),
  }));
  return [...fixed, ...examBoards, ...courses, ...guides, ...examFiles, ...practiceExams];
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getUser } from "@/lib/auth";
import { db, safe } from "@/lib/db";
import {
  COURSES,
  getCourse,
  PYTHON_COURSE_SLUG,
  PYTHON_ENROLLMENT_COURSE_SLUG,
  PYTHON_LESSON_TITLE,
  STARS_PER_LESSON,
} from "@/lib/courses";
import { formatDate } from "@/lib/client";
import PythonSubmission from "@/components/PythonSubmission";
import SubmitForm from "@/components/SubmitForm";
import RewardList from "@/components/RewardList";
import LogoutButton from "@/components/LogoutButton";

export const metadata: Metadata = { title: "Tài khoản của tôi", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function StatCard({ label, value, icon }: { label: string; value: React.ReactNode; icon: string }) {
  return (
    <div className="card p-5 sm:p-6 flex flex-col items-center text-center">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-white ring-1 ring-ink/10 text-2xl">
        <span>{icon}</span>
      </div>
      <p className="text-sm font-extrabold text-ink">{value}</p>
      <p className="mt-1 text-xs text-ink/50 uppercase tracking-wider">{label}</p>
    </div>
  );
}

export default async function AccountPage() {
  const user = await getUser();
  if (!user) redirect("/dang-nhap?next=/tai-khoan");

  const enrollments = await safe(
    () => db.enrollment.findMany({
      where: { userId: user.id, status: "ENROLLED" },
      select: { courseSlug: true },
    }),
    [],
  );
  const enrolledSlugs = new Set(enrollments.map((enrollment) => enrollment.courseSlug));
  const enrolledCourses = COURSES.filter((course) => enrolledSlugs.has(course.slug));
  const hasPythonEnrollment = enrolledSlugs.has(PYTHON_ENROLLMENT_COURSE_SLUG);
  const submissionSlugs = [
    ...enrolledCourses.map((course) => course.slug),
    ...(hasPythonEnrollment ? [PYTHON_COURSE_SLUG] : []),
  ];

  const [submissions, redemptions] = await Promise.all([
    safe(
      () => db.submission.findMany({
        where: { userId: user.id, courseSlug: { in: submissionSlugs } },
        orderBy: { updatedAt: "desc" },
      }),
      [],
    ),
    safe(
      () => db.redemption.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 10 }),
      [],
    ),
  ]);

  const done = new Set(submissions.map((s) => {
    const slug = s.courseSlug === PYTHON_COURSE_SLUG ? PYTHON_ENROLLMENT_COURSE_SLUG : s.courseSlug;
    return `${slug}:${s.lessonNo}`;
  }));
  const pythonSubmission = submissions.find((submission) => submission.courseSlug === PYTHON_COURSE_SLUG);
  const linkCourses = enrolledCourses.filter((course) => course.slug !== PYTHON_ENROLLMENT_COURSE_SLUG);

  return (
    <div className="container-page py-12 sm:py-16 space-y-12">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-scratch-400 to-scratch-600 p-8 sm:p-12 text-white shadow-[0_20px_40px_-12px_rgba(234,179,8,0.35)]">
        <div className="absolute -right-8 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-col sm:flex-row sm:items-end gap-6">
          <div className="flex-shrink-0 grid h-20 w-20 place-items-center rounded-[2rem] bg-white text-4xl text-scratch-700 shadow-pop">
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-scratch-100">Xin chào</p>
            <h1 className="mt-1 text-3xl sm:text-4xl font-display font-extrabold">{user.name}</h1>
            <p className="mt-1 text-sm text-scratch-100/90">{user.phone ?? "Chưa cập nhật số điện thoại"}</p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <p className="text-xs font-bold uppercase tracking-wider text-scratch-100/80">Số sao của bạn</p>
            <p className="text-4xl sm:text-5xl font-display font-extrabold">⭐ {user.stars}</p>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Tổng sao" value={user.stars} icon="⭐" />
        <StatCard label="Khóa học" value={enrolledCourses.length} icon="📚" />
        <StatCard label="Bài đã nộp" value={submissions.length} icon="📝" />
        <StatCard label="Đã đổi quà" value={redemptions.length} icon="🎁" />
      </section>

      {/* Tiến độ */}
      <section>
        <div className="mb-6 flex items-center justify-between gap-3">
          <h2 className="section-title">Tiến độ học tập</h2>
          <Link href="/khoa-hoc" className="btn-ghost btn-sm text-scratch-700 hover:text-scratch-900">Xem tất cả khóa</Link>
        </div>
        {enrolledCourses.length === 0 ? (
          <div className="card flex items-center justify-between p-6 text-center sm:text-left">
            <div>
              <p className="font-display font-bold text-ink">Chưa có khóa học nào</p>
              <p className="mt-1 text-sm text-ink/60">Tiến độ sẽ hiển thị sau khi đăng ký được xác nhận.</p>
            </div>
            <Link href="/khoa-hoc" className="btn-primary btn-sm">Khám phá khóa học</Link>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {enrolledCourses.map((c) => {
              const n = c.lessons.filter((l) => done.has(`${c.slug}:${l.no}`)).length;
              const pct = Math.round((n / c.lessons.length) * 100);
              const completed = pct === 100;
              return (
                <div key={c.slug} className={`card p-5 sm:p-6 transition group ${completed ? "ring-1 ring-scratch-300 bg-scratch-50" : ""}`}>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{c.emoji}</span>
                      <h3 className="font-display font-bold text-ink group-hover:text-scratch-700">{c.title}</h3>
                    </div>
                    <span className="font-display font-extrabold text-scratch-700">{n}/{c.lessons.length}</span>
                  </div>
                  <div className="mb-2 h-2.5 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                    <div className={`h-full rounded-full transition-all duration-700 ${completed ? "bg-emerald-500" : "bg-scratch-500"}`} style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-xs text-ink/50 uppercase tracking-wider">{pct}% hoàn thành</p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bài nộp + Python */}
      <section className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {linkCourses.length > 0 && <SubmitForm courses={linkCourses} />}
          {hasPythonEnrollment && (
            <PythonSubmission
              loggedIn
              canSubmit
              userName={user.name}
              initialCode={pythonSubmission?.pythonCode ?? ""}
              initialNote={pythonSubmission?.note ?? ""}
            />
          )}
        </div>
        <div className="lg:col-span-1">
          <div className="card p-5 sm:p-6 space-y-5">
            <h2 className="font-display text-xl font-extrabold text-ink">Bài đã nộp</h2>
            {submissions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <span className="text-4xl mb-2">📝</span>
                <p className="text-sm font-bold text-ink">Chưa có bài nộp nào</p>
                <p className="mt-1 text-xs text-ink/50">Mỗi bài nộp lần đầu nhận {STARS_PER_LESSON} ⭐.</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {submissions.map((s) => {
                  const course = getCourse(s.courseSlug);
                  const lesson = course?.lessons.find((l) => l.no === s.lessonNo);
                  const isPythonSubmission = s.courseSlug === PYTHON_COURSE_SLUG;
                  return (
                    <li key={s.id} className="rounded-xl border border-ink/5 bg-white p-4">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <p className="font-display font-bold text-sm text-ink">
                          {isPythonSubmission ? PYTHON_LESSON_TITLE : `${course?.title ?? s.courseSlug} - Bài ${s.lessonNo}: ${lesson?.title ?? ""}`}
                        </p>
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${completedStatus(s)}`}>
                          {statusText(s)}
                        </span>
                      </div>
                      {s.link && (
                        <a href={s.link} target="_blank" rel="noopener noreferrer" className="text-xs text-scratch-700 underline hover:text-scratch-900">{s.link}</a>
                      )}
                      {s.pythonCode && (
                        <details className="mt-2.5">
                          <summary className="cursor-pointer text-xs font-bold text-scratch-700">Xem mã Python</summary>
                          <pre className="mt-1.5 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-950 p-2.5 text-xs text-emerald-100">{s.pythonCode}</pre>
                        </details>
                      )}
                      {s.note && <p className="mt-1.5 text-xs text-ink/60">Ghi chú: {s.note}</p>}
                      <p className="text-[10px] text-ink/40 mt-1.5">Nộp {formatDate(s.updatedAt.toISOString())}</p>
                      {s.feedback ? (
                        <p className="mt-1.5 rounded-xl bg-emerald-50 p-2 text-xs text-emerald-800">👩‍🏫 {s.feedback}</p>
                      ) : (
                        <p className="mt-1.5 text-[10px] text-ink/40">Đang chờ giáo viên nhận xét</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Đổi quà */}
      <section>
        <div className="mb-6 flex items-center justify-between gap-3">
          <h2 className="section-title">Đổi quà</h2>
          {user.stars > 0 && <Link href="/san-pham" className="btn-ghost btn-sm text-scratch-700 hover:text-scratch-900">Xem showroom</Link>}
        </div>
        <RewardList stars={user.stars} />
        {redemptions.length > 0 && (
          <div className="card mt-6 p-5 sm:p-6">
            <h3 className="font-display text-lg font-extrabold text-ink mb-3">Lịch sử đổi quà</h3>
            <ul className="space-y-2">
              {redemptions.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-ink/3">
                  <div>
                    <p className="text-sm font-bold text-ink">{r.rewardName}</p>
                    <p className="text-[10px] text-ink/40">{formatDate(r.createdAt.toISOString())}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-scratch-700">-{r.cost} ⭐</p>
                    <span className={`text-[10px] font-bold uppercase ${r.status === "PENDING" ? "text-amber-600" : "text-emerald-600"}`}>
                      {r.status === "PENDING" ? "Đang xử lý" : "Hoàn thành"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Footer action */}
      <section className="flex justify-end">
        <div className="text-left">
          <LogoutButton />
        </div>
      </section>
    </div>
  );
}

function completedStatus(s: { courseSlug: string; link?: string | null; pythonCode?: string | null; note?: string | null; feedback?: string | null }) {
  if (s.feedback) return "bg-emerald-50 text-emerald-700";
  if (s.link || s.pythonCode) return "bg-scratch-50 text-scratch-700";
  return "bg-ink/5 text-ink/60";
}

function statusText(s: { feedback?: string | null; link?: string | null; pythonCode?: string | null }) {
  if (s.feedback) return "Đã chấm";
  if (s.link || s.pythonCode) return "Đã nộp";
  return "Mới";
}

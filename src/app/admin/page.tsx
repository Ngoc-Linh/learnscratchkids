import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  getCourse,
  LEARN_MODES,
  PYTHON_COURSE_SLUG,
  PYTHON_LESSON_TITLE,
} from "@/lib/courses";
import { formatDate } from "@/lib/client";
import { AccountManager, CreateAccountForm, EnrollmentStatus, ReviewForm } from "@/components/AdminPanel";
import AdminGuideArticles from "@/components/AdminGuideArticles";
import AdminExamFiles from "@/components/AdminExamFiles";
import AdminPracticeExams from "@/components/AdminPracticeExams";
import AdminTeenExamSubmissions from "@/components/AdminTeenExamSubmissions";
import PythonArenaImporter from "@/components/PythonArenaImporter";
import PythonArenaManager from "@/components/PythonArenaManager";
import ManagementDashboard from "@/components/ManagementDashboard";
import LogoutButton from "@/components/LogoutButton";
import { parsePythonExamples, parsePythonProblemIds, parsePythonTestCases } from "@/lib/python-arena";
import { listAllExamFiles, listAllPracticeExams } from "@/lib/exam-files";

export const metadata: Metadata = { title: "Quản trị", robots: { index: false } };
export const dynamic = "force-dynamic";

async function loadTeenExamSubmissions() {
  try {
    const submissions = await db.teenExamSubmission.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        createdAt: true,
        type: true,
        scratchUrl: true,
        fileName: true,
        note: true,
        user: { select: { name: true, phone: true } },
        examFile: { select: { title: true, board: true, year: true } },
        practiceExam: { select: { title: true, sequence: true } },
      },
    });
    return { submissions, migrationMissing: false };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error.code === "P2021" || error.code === "P2022")
    ) {
      console.error("[admin] teen exam submission migration is missing:", error);
      return { submissions: [], migrationMissing: true };
    }
    throw error;
  }
}

export default async function AdminPage() {
  const user = await getUser();
  if (!user) redirect("/dang-nhap?next=/admin");
  if (user.role !== "ADMIN") notFound();

  const [enrollments, submissions, redemptions, users, guideArticles, examFiles, practiceExams, teenExamSubmissionData, pythonGroups, pythonExams, pythonArticles, enrollmentCount, trialCount, newTrialCount] = await Promise.all([
    db.enrollment.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    db.submission.findMany({
      orderBy: [{ reviewedAt: { sort: "asc", nulls: "first" } }, { updatedAt: "desc" }],
      take: 50,
      include: { user: { select: { name: true, phone: true } } },
    }),
    db.redemption.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { user: { select: { name: true, phone: true } } },
    }),
    db.user.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, phone: true, role: true, isActive: true, stars: true, createdAt: true },
    }),
    db.guideArticle.findMany({ orderBy: { updatedAt: "desc" } }),
    listAllExamFiles(),
    listAllPracticeExams(),
    loadTeenExamSubmissions(),
    db.pythonExerciseGroup.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { problems: true } },
        problems: { orderBy: { createdAt: "asc" } },
      },
    }),
    db.pythonArenaExam.findMany({ orderBy: { createdAt: "asc" } }),
    db.pythonPracticeArticle.findMany({ orderBy: { createdAt: "asc" } }),
    db.enrollment.count(),
    db.enrollment.count({ where: { isTrial: true } }),
    db.enrollment.count({ where: { isTrial: true, status: "NEW" } }),
  ]);

  const modeLabel = (v: string) => LEARN_MODES.find((m) => m.value === v)?.title ?? v;
  const activeUsers = users.filter((account) => account.isActive).length;
  const pendingEnrollments = enrollments.filter((enrollment) => enrollment.status === "NEW").length;

  return (
    <div className="admin-dashboard-shell">
      <aside className="admin-sidebar">
        <Link href="/admin" className="admin-brand">
          <span className="admin-brand-mark">S</span>
          <span>Scratch<span className="admin-brand-accent">Kids</span><small>ADMIN CONSOLE</small></span>
        </Link>
        <p className="admin-nav-caption">QUẢN LÝ TRUNG TÂM</p>
        <nav aria-label="Quản lý trung tâm" className="admin-sidebar-nav">
          {[
            ["#financial-dashboard", "Tổng quan tài chính", "▦"],
            ["#student-list", "Học viên", "♙"],
            ["#class-schedule", "Lớp & lịch học", "▤"],
            ["#tuition-invoices", "Phiếu thu", "▧"],
          ].map(([href, label, icon]) => (
            <a key={href} href={href} className="admin-sidebar-link">
              <span aria-hidden="true" className="admin-sidebar-icon">{icon}</span>{label}
            </a>
          ))}
        </nav>
        <p className="admin-nav-caption">HỆ THỐNG</p>
        <nav aria-label="Công cụ quản trị" className="admin-sidebar-nav">
          {[
            ["#tong-quan", "Tổng quan đăng ký", "◷"],
            ["#tai-khoan", "Tài khoản", "♙"],
            ["#bai-huong-dan", "Bài hướng dẫn", "▤"],
            ["#de-thi-files", "Đề thi Tin học trẻ", "▧"],
            ["#de-thi-practice-files", "Bộ đề ôn thi", "▧"],
            ["#de-thi-submissions", "Bài nộp đề thi", "⌁"],
            ["#python-arena-import", "Đấu trường Python", "⌘"],
            ["#dang-ky-hoc", "Đăng ký học", "＋"],
            ["#bai-nop", "Bài nộp", "⌁"],
            ["#doi-qua", "Đổi quà", "☆"],
          ].map(([href, label, icon]) => (
            <a key={href} href={href} className="admin-sidebar-link">
              <span aria-hidden="true" className="admin-sidebar-icon">{icon}</span>{label}
            </a>
          ))}
        </nav>
        <div className="admin-sidebar-profile">
          <span className="admin-profile-avatar">{user.name.slice(0, 1).toUpperCase()}</span>
          <span><b>{user.name}</b><small>Quản trị viên</small></span>
        </div>
      </aside>

      <div className="admin-main-area">
        <header className="admin-topbar">
          <div>
            <p className="admin-breadcrumb">ScratchKids <span>/</span> Quản trị</p>
            <h1>Bảng điều khiển</h1>
          </div>
          <div className="admin-topbar-user">
            <span className="admin-profile-avatar">{user.name.slice(0, 1).toUpperCase()}</span>
            <span className="admin-topbar-name">{user.name}</span>
            <LogoutButton />
          </div>
        </header>

        <div className="admin-content space-y-10">
          <div className="admin-page-intro">
            <div>
              <p className="admin-page-kicker">TỔNG QUAN</p>
              <h2>Chào {user.name}, đây là tình hình hôm nay</h2>
              <p>Theo dõi tài chính, học viên và lịch học tại một nơi.</p>
            </div>
            <div className="admin-date-card"><span>HÔM NAY</span><b>{formatDate(new Date().toISOString())}</b></div>
          </div>

          <ManagementDashboard />

      <section id="tong-quan" className="grid scroll-mt-28 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card relative overflow-hidden border-l-4 border-l-scratch-400 !p-5">
          <p className="text-sm font-bold uppercase tracking-wide text-ink/50">Tổng tài khoản</p>
          <p className="mt-2 font-display text-4xl font-extrabold">{users.length}</p>
          <p className="mt-1 text-sm text-ink/55">{activeUsers} tài khoản đang hoạt động</p>
        </div>
        <div className="card border-l-4 border-l-brand-400 !p-5">
          <p className="text-sm font-bold uppercase tracking-wide text-ink/50">Đăng ký học thử</p>
          <p className="mt-2 font-display text-4xl font-extrabold">{trialCount}</p>
          <p className="mt-1 text-sm text-ink/55">Tất cả thời điểm</p>
        </div>
        <div className="card border-l-4 border-l-amber-400 !p-5">
          <p className="text-sm font-bold uppercase tracking-wide text-ink/50">Cần liên hệ</p>
          <p className="mt-2 font-display text-4xl font-extrabold">{newTrialCount}</p>
          <p className="mt-1 text-sm text-ink/55">Yêu cầu học thử mới</p>
        </div>
        <div className="card border-l-4 border-l-violet-400 !p-5">
          <p className="text-sm font-bold uppercase tracking-wide text-ink/50">Đăng ký chờ xử lý</p>
          <p className="mt-2 font-display text-4xl font-extrabold">{pendingEnrollments}</p>
          <p className="mt-1 text-sm text-ink/55">Trên {enrollmentCount} lượt đăng ký</p>
        </div>
      </section>

      <section id="tai-khoan" className="scroll-mt-28">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold uppercase tracking-widest text-scratch-600">Quản lý người dùng</p>
            <h2 className="mt-1 text-3xl">Tài khoản <span className="text-ink/45">({users.length})</span></h2>
          </div>
          <p className="text-sm text-ink/60">Chỉnh sửa thông tin, vai trò, trạng thái hoặc xóa tài khoản.</p>
        </div>
        <div className="card overflow-x-auto !p-0">
          <CreateAccountForm />
          <table className="w-full min-w-[70rem] text-left text-sm">
            <thead className="bg-ink/5 font-display">
              <tr>
                <th className="p-3">Ngày tạo</th>
                <th className="p-3">Thông tin tài khoản / chỉnh sửa</th>
                <th className="p-3">Sao</th>
                <th className="p-3">Trạng thái / thao tác</th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 && (
                <tr><td colSpan={4} className="p-4 text-center text-ink/60">Chưa có tài khoản nào.</td></tr>
              )}
              {users.map((account) => (
                <AccountManager
                  key={account.id}
                  user={{ ...account, createdAt: account.createdAt.toISOString() }}
                  currentUserId={user.id}
                />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="bai-huong-dan" className="scroll-mt-28">
        <div className="mb-4">
          <p className="text-sm font-extrabold uppercase tracking-widest text-indigo-600">Nội dung học tập</p>
          <h2 className="mt-1 text-3xl">Quản lý bài hướng dẫn giải đề</h2>
          <p className="mt-2 max-w-3xl text-ink/60">
            Tạo bài trong mục Luyện tập hoặc Đề thi, tải hình minh họa, chỉnh sửa nội dung và bật/tắt công khai.
          </p>
        </div>
        <AdminGuideArticles articles={guideArticles} />
      </section>

      <section id="de-thi-files" className="scroll-mt-28">
        <div className="mb-4">
          <p className="text-sm font-extrabold uppercase tracking-widest text-scratch-600">Thư viện đề thi</p>
          <h2 className="mt-1 text-3xl">Quản lý đề thi Tin học trẻ</h2>
          <p className="mt-2 max-w-3xl text-ink/60">
            Tải file Word .docx lên, chọn bảng thi và năm. Đề được công khai sẽ tự xuất hiện trong mục Tin học trẻ.
          </p>
        </div>
        <AdminExamFiles files={examFiles} />
      </section>

      <section id="de-thi-practice-files" className="scroll-mt-28">
        <div className="mb-4">
          <p className="text-sm font-extrabold uppercase tracking-widest text-scratch-600">Bộ đề luyện tập</p>
          <h2 className="mt-1 text-3xl">Quản lý đề ôn thi Tin học trẻ</h2>
          <p className="mt-2 max-w-3xl text-ink/60">
            Tải từng file Word .docx lên. Hệ thống tự đánh số đề theo thứ tự tải lên; đề công khai sẽ xuất hiện trong bộ đề ôn thi.
          </p>
        </div>
        <AdminPracticeExams exams={practiceExams} />
      </section>

      <section id="de-thi-submissions" className="scroll-mt-28">
        <div className="mb-4">
          <p className="text-sm font-extrabold uppercase tracking-widest text-scratch-600">Bài làm học viên</p>
          <h2 className="mt-1 text-3xl">Bài nộp đề thi <span className="text-ink/45">({teenExamSubmissionData.submissions.length})</span></h2>
          <p className="mt-2 max-w-3xl text-ink/60">
            Xem link dự án Scratch hoặc tải file Python học viên gửi cho các đề Tin học trẻ và đề ôn thi.
          </p>
        </div>
        <AdminTeenExamSubmissions
          submissions={teenExamSubmissionData.submissions}
          needsMigration={teenExamSubmissionData.migrationMissing}
        />
      </section>

      <section id="python-arena-import" className="scroll-mt-28">
        <div className="mb-4">
          <p className="text-sm font-extrabold uppercase tracking-widest text-scratch-600">Đấu trường</p>
          <h2 className="mt-1 text-3xl">Quản lý bài tập và kỳ thi Python</h2>
          <p className="mt-2 max-w-3xl text-ink/60">
            Nhập đề từ Word, thêm/sửa/xóa bài tập, gộp bài thành nhóm bài tập (article), quản lý kỳ thi và xem danh sách bài nộp và chi tiết bài làm của học viên.
          </p>
        </div>
        <PythonArenaImporter
          groups={pythonGroups.map((group) => ({
            id: group.id,
            title: group.title,
            sourceFile: group.sourceFile,
            createdAt: group.createdAt.toISOString(),
            problemsCount: group._count.problems,
          }))}
        />
        <div className="mt-6">
          <PythonArenaManager
            groups={pythonGroups.map((group) => ({
              id: group.id,
              title: group.title,
              problems: group.problems.map((problem) => ({
                id: problem.id,
                code: problem.code,
                title: problem.title,
                category: problem.category,
                difficulty: problem.difficulty === "Khá" || problem.difficulty === "Trung bình"
                  ? problem.difficulty
                  : "Dễ",
                groupName: group.title,
                points: problem.points,
                description: problem.description,
                hint: problem.hint ?? "",
                examples: parsePythonExamples(problem.examples),
                starterCode: problem.starterCode,
                testCases: parsePythonTestCases(problem.testCases),
              })),
            }))}
            exams={pythonExams.map((exam) => ({
              id: exam.id,
              code: exam.code,
              title: exam.title,
              category: exam.category,
              durationMinutes: exam.durationMinutes,
              problemIds: parsePythonProblemIds(exam.problemIds),
              description: exam.description,
            }))}
            articles={pythonArticles.map((article) => ({
              id: article.id,
              code: article.code,
              title: article.title,
              category: article.category,
              durationMinutes: article.durationMinutes,
              problemIds: parsePythonProblemIds(article.problemIds),
              description: article.description,
            }))}
          />
        </div>
      </section>

      <section id="dang-ky-hoc" className="scroll-mt-28">
        <div className="mb-4">
          <p className="text-sm font-extrabold uppercase tracking-widest text-brand-600">Tuyển sinh</p>
          <h2 className="mt-1 text-3xl">Đăng ký học <span className="text-ink/45">({enrollmentCount})</span></h2>
        </div>
        <div className="card overflow-x-auto !p-0">
          <table className="w-full min-w-[56rem] text-left text-base">
            <thead className="bg-ink/5 font-display">
              <tr>
                <th className="p-3">Ngày</th>
                <th className="p-3">Phụ huynh</th>
                <th className="p-3">Bé</th>
                <th className="p-3">Khóa học</th>
                <th className="p-3">Ghi chú</th>
                <th className="p-3">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {enrollments.length === 0 && (
                <tr><td colSpan={6} className="p-4 text-center text-ink/60">Chưa có đăng ký nào.</td></tr>
              )}
              {enrollments.map((e) => (
                <tr key={e.id} className="border-t border-ink/10 align-top">
                  <td className="p-3 whitespace-nowrap">{formatDate(e.createdAt.toISOString())}</td>
                  <td className="p-3">
                    <b>{e.parentName}</b>
                    <br />
                    <a href={`tel:${e.phone}`} className="text-scratch-700 underline">{e.phone}</a>
                    {e.email && <><br />{e.email}</>}
                  </td>
                  <td className="p-3">{e.childName} ({e.childAge} tuổi)</td>
                  <td className="p-3">
                    {getCourse(e.courseSlug)?.title ?? e.courseSlug}
                    <br />
                    <span className="text-sm text-ink/60">{modeLabel(e.mode)}{e.isTrial ? " · học thử" : ""}</span>
                  </td>
                  <td className="p-3 max-w-[16rem]">{e.note}</td>
                  <td className="p-3"><EnrollmentStatus id={e.id} status={e.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="bai-nop" className="scroll-mt-28">
        <div className="mb-4">
          <p className="text-sm font-extrabold uppercase tracking-widest text-violet-600">Lớp học</p>
          <h2 className="mt-1 text-3xl">Bài nộp <span className="text-base font-semibold text-ink/50">(bài chờ nhận xét hiển thị trước)</span></h2>
        </div>
        <div className="space-y-3">
          {submissions.length === 0 && <p className="card text-ink/60">Chưa có bài nộp.</p>}
          {submissions.map((s) => {
            const course = getCourse(s.courseSlug);
            const lesson = course?.lessons.find((l) => l.no === s.lessonNo);
            const isPythonSubmission = s.courseSlug === PYTHON_COURSE_SLUG;
            return (
              <div key={s.id} className="card !p-4">
                <p className="font-display font-bold">
                  {s.authorName ?? s.user?.name ?? "Khách"} <span className="font-normal text-ink/60">({s.user?.phone ?? "Khách"})</span> · {isPythonSubmission ? PYTHON_LESSON_TITLE : `${course?.title ?? s.courseSlug} - Bài ${s.lessonNo}: ${lesson?.title ?? ""}`}
                  {!s.reviewedAt && <span className="chip ml-2 bg-brand-100 text-brand-700">Chờ nhận xét</span>}
                </p>
                {s.link && <a href={s.link} target="_blank" rel="noopener noreferrer" className="break-all text-sm text-scratch-700 underline">{s.link}</a>}
                {s.pythonCode && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm font-bold text-scratch-700">Xem mã Python</summary>
                    <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-950 p-3 text-xs text-emerald-100">{s.pythonCode}</pre>
                  </details>
                )}
                {s.note && <p className="text-sm text-ink/70">Ghi chú của bé: {s.note}</p>}
                <div className="mt-2">
                  <ReviewForm id={s.id} feedback={s.feedback ?? ""} bonusStars={s.bonusStars} canAwardBonus={!!s.userId} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section id="doi-qua" className="scroll-mt-28">
        <div className="mb-4">
          <p className="text-sm font-extrabold uppercase tracking-widest text-amber-600">Phần thưởng</p>
          <h2 className="mt-1 text-3xl">Yêu cầu đổi quà</h2>
        </div>
        <div className="card">
          {redemptions.length === 0 ? (
            <p className="text-ink/60">Chưa có yêu cầu nào.</p>
          ) : (
            <ul className="space-y-1 text-base">
              {redemptions.map((r) => (
                <li key={r.id}>
                  {formatDate(r.createdAt.toISOString())} · <b>{r.user.name}</b> ({r.user.phone ?? "Chưa có số điện thoại"}) đổi <b>{r.rewardName}</b> (-{r.cost} ⭐)
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
        </div>
      </div>
    </div>
  );
}

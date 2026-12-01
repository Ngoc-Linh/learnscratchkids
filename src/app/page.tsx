import { Suspense } from "react";
import Link from "next/link";
import { getUser } from "@/lib/auth";
import { isDatabaseConfigured, safe } from "@/lib/db";
import { listProjects } from "@/lib/queries";
import type { Metadata } from "next";
import { SITE, VALUE_PROPS } from "@/lib/site";
import ProjectCard from "@/components/ProjectCard";
import HomeHeroCarousel from "@/components/HomeHeroCarousel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Học Scratch & Python cho trẻ em 6-15 tuổi",
  description:
    "Học Scratch, Python và Tin học trẻ qua dự án thực hành, thử thách lập trình và bộ đề ôn tập dành cho trẻ em.",
  alternates: { canonical: "/" },
};

type HomeProjects = Awaited<ReturnType<typeof listProjects>>;

const LEARNING_PATHS = [
  {
    theme: "scratch",
    emoji: "🎨",
    audience: "LẬP TRÌNH KHỐI · DÀNH CHO NGƯỜI MỚI",
    title: "Scratch — biến ý tưởng thành trò chơi",
    description: "Tạo nhân vật, hoạt hình và game của riêng con bằng cách kéo thả các khối lệnh trực quan.",
    links: [
      { href: "/khoa-hoc?track=scratch#danh-sach-khoa-hoc", label: "Khóa học Scratch" },
      { href: "/san-pham", label: "Dự án học viên" },
    ],
  },
  {
    theme: "python",
    emoji: "🐍",
    audience: "LẬP TRÌNH VĂN BẢN · TỪ CƠ BẢN",
    title: "Python — rèn tư duy từng dòng lệnh",
    description: "Bắt đầu với khóa học Python, sau đó rèn tư duy qua các thử thách trong đấu trường.",
    links: [
      { href: "/khoa-hoc?track=python#danh-sach-khoa-hoc", label: "Khóa học Python" },
      { href: "/dau-truong", label: "Đấu trường" },
    ],
  },
  {
    theme: "exams",
    emoji: "🏆",
    audience: "ÔN TẬP · TIN HỌC TRẺ",
    title: "Tin học trẻ — học và thử sức",
    description: "Tra cứu đề thi theo bảng, xem đề ôn tập và từng bước chuẩn bị cho kỳ thi Tin học trẻ.",
    links: [
      { href: "/de-thi", label: "Đề thi các bảng" },
      { href: "/de-thi/on-thi", label: "Bộ đề ôn thi" },
    ],
  },
] as const;

const HOME_RESOURCES = [
  {
    emoji: "🧩",
    label: "Thử thách Python",
    description: "Luyện giải bài tập và tham gia sân chơi lập trình.",
    href: "/dau-truong",
    cta: "Vào đấu trường",
    theme: "blue",
  },
  {
    emoji: "⌨️",
    label: "Trình chạy code",
    description: "Viết và chạy Python ngay trên ScratchKids.",
    href: "/dau-truong?tab=runner",
    cta: "Mở trình chạy",
    theme: "purple",
  },
  {
    emoji: "📚",
    label: "Kho đề Tin học trẻ",
    description: "Tìm đề theo bảng A, B, D1, M1 và M2.",
    href: "/de-thi",
    cta: "Chọn bảng thi",
    theme: "orange",
  },
  {
    emoji: "📝",
    label: "Đề ôn thi",
    description: "Xem bộ đề ôn tập do quản trị viên cập nhật.",
    href: "/de-thi/on-thi",
    cta: "Xem bộ đề",
    theme: "green",
  },
] as const;

function HomeParallaxBackdrop({ theme }: { theme: "learning" | "showcase" | "values" | "resources" }) {
  return (
    <div className={`home-parallax-backdrop home-parallax-${theme}`} aria-hidden="true">
      <span className="home-parallax-orb home-parallax-orb-one" data-scroll-parallax="32" />
      <span className="home-parallax-orb home-parallax-orb-two" data-scroll-parallax="22" />
      <span className="home-parallax-spark home-parallax-spark-one" data-scroll-parallax="28">✦</span>
      <span className="home-parallax-spark home-parallax-spark-two" data-scroll-parallax="18">✧</span>
    </div>
  );
}

function ShowcaseSection({ projects, loggedIn }: { projects: HomeProjects; loggedIn: boolean }) {
  return (
    <section className="showcase-section bg-scratch-50 py-20 sm:py-24">
      <HomeParallaxBackdrop theme="showcase" />
      <div className="container-page home-parallax-content">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="section-title">Sản phẩm của học viên</h2>
          <Link href="/san-pham" className="font-display font-bold text-scratch-600 hover:underline">Vào Showroom →</Link>
        </div>
        {projects.length > 0 ? (
          <div className="stagger-children mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-2">
            {projects.map((p) => (
              <ProjectCard key={p.id} project={p} loggedIn={loggedIn} />
            ))}
          </div>
        ) : (
          <div className="home-project-empty mt-8">
            <span aria-hidden="true">🎮</span>
            <div>
              <h3>Các dự án sáng tạo của học viên</h3>
              <p>Ghé showroom để khám phá những sản phẩm Scratch được chia sẻ.</p>
            </div>
            <Link href="/san-pham" className="home-resource-link">Khám phá showroom <span aria-hidden="true">↗</span></Link>
          </div>
        )}
      </div>
    </section>
  );
}

async function ShowcaseProjects() {
  const user = await getUser();
  const projects = isDatabaseConfigured()
    ? await safe(() => listProjects({ userId: user?.id, take: 6 }), [])
    : [];

  return <ShowcaseSection projects={projects} loggedIn={!!user} />;
}

export default async function HomePage() {
  const user = await getUser();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Học Scratch và Python cho trẻ em 6-15 tuổi",
            description: SITE.description,
            url: SITE.url,
            inLanguage: "vi-VN",
            isPartOf: { "@id": `${SITE.url}/#website` },
          }).replace(/</g, "\\u003c"),
        }}
      />
      {/* HERO */}
      <section className="home-hero relative isolate overflow-hidden">
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-orb hero-orb-one" aria-hidden="true" />
        <div className="hero-orb hero-orb-two" aria-hidden="true" />
        <div className="container-page hero-layout relative grid items-center gap-12 py-16 sm:py-20 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:gap-14 lg:py-24">
          <div className="hero-copy-enter relative z-10">
            <span className="hero-eyebrow">
              <span className="hero-eyebrow-dot" aria-hidden="true" />
              HỌC LẬP TRÌNH SÁNG TẠO · 6–15 TUỔI
            </span>
            <h1 className="hero-title mt-6 max-w-2xl">
              Con không chỉ
              <br />
              chơi game.
              <br />
              <span className="hero-title-accent">Con tự tạo game.</span>
            </h1>
            <p className="hero-description mt-6 max-w-xl text-lg leading-8 sm:text-xl">
              Từ Scratch đến Python, bé học cách biến ý tưởng thành trò chơi, hoạt hình và chương trình do chính mình tạo ra.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/dang-ky-hoc?hoc-thu=1" className="btn-primary hero-primary-cta rounded-full px-7 text-lg sm:text-xl">Đăng ký học thử <span aria-hidden="true">→</span></Link>
              <Link href="#kham-pha-lo-trinh" className="btn-ghost hero-secondary-cta rounded-full px-6 text-lg sm:text-xl">Khám phá lộ trình</Link>
            </div>
            <div className="hero-learning-path mt-8" aria-label="Lộ trình học">
              <span>Scratch</span>
              <span className="hero-path-arrow" aria-hidden="true">↗</span>
              <span>Tư duy sáng tạo</span>
              <span className="hero-path-arrow" aria-hidden="true">↗</span>
              <span>Python</span>
            </div>
          </div>

          <HomeHeroCarousel videoEmbed={SITE.heroVideoEmbed} />
        </div>
        <div className="container-page hero-bottomline">
          <span>Ý TƯỞNG <i aria-hidden="true">/</i> MÃ LỆNH <i aria-hidden="true">/</i> TRÒ CHƠI</span>
          <Link href="#kham-pha-lo-trinh">Khám phá ScratchKids <span aria-hidden="true">↓</span></Link>
        </div>
      </section>

      <section id="kham-pha-lo-trinh" className="home-learning-section scroll-mt-24 py-20 sm:py-24">
        <HomeParallaxBackdrop theme="learning" />
        <div className="container-page home-parallax-content">
          <div className="home-section-heading">
            <span className="home-section-eyebrow">MỖI BẠN NHỎ, MỘT HÀNH TRÌNH RIÊNG</span>
            <h2 className="section-title">Con muốn bắt đầu từ đâu?</h2>
            <p>Chọn một lối đi phù hợp — từ sáng tạo game bằng Scratch đến luyện tập Python và ôn thi Tin học trẻ.</p>
          </div>
          <div className="home-path-grid mt-9">
            {LEARNING_PATHS.map((path) => (
              <article key={path.theme} className={`home-path-card home-path-${path.theme}`}>
                <div className="home-path-card-top">
                  <span className="home-path-icon" aria-hidden="true">{path.emoji}</span>
                  <span className="home-path-audience">{path.audience}</span>
                </div>
                <h3>{path.title}</h3>
                <p>{path.description}</p>
                <div className="home-path-links">
                  {path.links.map((link) => (
                    <Link key={link.href} href={link.href}>
                      {link.label}<span aria-hidden="true">↗</span>
                    </Link>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* SHOWCASE */}
      <Suspense fallback={<ShowcaseSection projects={[]} loggedIn={false} />}>
        <ShowcaseProjects />
      </Suspense>

      <section className="home-values-section py-20 sm:py-24">
        <HomeParallaxBackdrop theme="values" />
        <div className="container-page home-parallax-content">
          <div className="home-section-heading">
            <span className="home-section-eyebrow">HỌC QUA THỰC HÀNH</span>
            <h2 className="section-title">Không chỉ học lệnh — học cách nghĩ</h2>
            <p>Mỗi hoạt động khuyến khích trẻ tự đặt câu hỏi, thử nghiệm và tìm cách làm tốt hơn.</p>
          </div>
          <div className="home-values-grid mt-9">
            {VALUE_PROPS.map((value, index) => (
              <article key={value.title} className="home-value-card">
                <span className={`home-value-icon home-value-icon-${index + 1}`} aria-hidden="true">{value.emoji}</span>
                <h3>{value.title}</h3>
                <p>{value.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="home-resources-section py-20 sm:py-24">
        <HomeParallaxBackdrop theme="resources" />
        <div className="container-page home-parallax-content">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="home-section-heading !mx-0 !text-left">
              <span className="home-section-eyebrow">HỌC VÀ THỬ NGAY</span>
              <h2 className="section-title">Tài nguyên & công cụ</h2>
              <p>Vào thẳng các hoạt động học tập, luyện tập và bộ đề trên ScratchKids.</p>
            </div>
            <Link href="/de-thi" className="home-resource-all">Khám phá nội dung <span aria-hidden="true">↗</span></Link>
          </div>
          <div className="home-resource-grid mt-8">
            {HOME_RESOURCES.map((resource) => (
              <Link key={resource.href} href={resource.href} className={`home-resource-card home-resource-${resource.theme}`}>
                <span className="home-resource-icon" aria-hidden="true">{resource.emoji}</span>
                <span className="home-resource-copy">
                  <strong>{resource.label}</strong>
                  <span>{resource.description}</span>
                </span>
                <span className="home-resource-link">{resource.cta}<span aria-hidden="true">↗</span></span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

import type { Metadata } from "next";
import { getUser } from "@/lib/auth";
import { isDatabaseConfigured, safe } from "@/lib/db";
import { listProjects } from "@/lib/queries";
import ProjectGallery from "@/components/ProjectGallery";
import ShareProjectForm from "@/components/ShareProjectForm";

export const metadata: Metadata = {
  title: "Sản phẩm Scratch của học viên",
  description: "Khám phá và chia sẻ các dự án Scratch do học viên ScratchKids tạo nên.",
  alternates: { canonical: "/san-pham" },
};
export const dynamic = "force-dynamic";

export default async function ShowroomPage() {
  const user = await getUser();
  const projects = isDatabaseConfigured()
    ? await safe(() => listProjects({ userId: user?.id, take: 11 }), [])
    : [];

  return (
    <div className="container-page py-12">
      <h1 className="text-4xl sm:text-5xl">Sản phẩm Scratch của học viên</h1>
      <p className="mt-2 max-w-2xl text-xl text-ink/70">
        Cùng khám phá và chia sẻ những dự án Scratch do học viên tạo nên.
      </p>

      <section className="mt-8" aria-label="Chia sẻ dự án Scratch">
        <ShareProjectForm userName={user?.name} />
      </section>

      <section className="mt-12" aria-labelledby="shared-projects-heading">
        <h2 id="shared-projects-heading" className="text-2xl sm:text-3xl">Các dự án đã chia sẻ</h2>
        <ProjectGallery
          initialProjects={projects.slice(0, 10)}
          initialHasMore={projects.length > 10}
          loggedIn={!!user}
        />
      </section>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import ProjectCard from "@/components/ProjectCard";
import type { ProjectView } from "@/lib/types";

const PAGE_SIZE = 10;

type Props = {
  initialProjects: ProjectView[];
  initialHasMore: boolean;
  loggedIn: boolean;
};

export default function ProjectGallery({ initialProjects, initialHasMore, loggedIn }: Props) {
  const [projects, setProjects] = useState(initialProjects);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setProjects(initialProjects);
    setHasMore(initialHasMore);
  }, [initialHasMore, initialProjects]);

  async function showMore() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`/api/projects?skip=${projects.length}&take=${PAGE_SIZE}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Không thể tải thêm dự án.");
      setProjects((current) => [...current, ...result.projects]);
      setHasMore(result.hasMore);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Không thể tải thêm dự án.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {projects.length === 0 ? (
        <p className="card mt-8 text-center">Chưa có dự án Scratch nào được chia sẻ. Hãy là người đầu tiên chia sẻ nhé! 🎮</p>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-2">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} loggedIn={loggedIn} />
          ))}
        </div>
      )}

      {error && <p className="alert-error mt-6" role="alert">{error}</p>}
      {hasMore && (
        <div className="mt-8 text-center">
          <button type="button" onClick={showMore} disabled={loading} className="btn-ghost btn-sm" aria-busy={loading}>
            {loading ? "Đang tải..." : "Hiển thị thêm dự án"}
          </button>
        </div>
      )}
    </>
  );
}

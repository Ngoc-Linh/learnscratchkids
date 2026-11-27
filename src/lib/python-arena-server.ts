import { db } from "@/lib/db";
import {
  PYTHON_PROBLEMS,
  parsePythonExamples,
  parsePythonProblemIds,
  parsePythonTestCases,
  type PythonProblem,
} from "@/lib/python-arena";
import type { PythonExam, PythonPracticeArticle } from "@/lib/python-arena";

type StoredPythonProblem = {
  id: string;
  groupId: string;
  code: string;
  title: string;
  category: string;
  difficulty: string;
  points: number;
  description: string;
  hint: string | null;
  examples: unknown;
  starterCode: string;
  testCases: unknown;
};

function mapStoredProblem(problem: StoredPythonProblem, groupName: string): PythonProblem {
  const difficulty = problem.difficulty === "Khá" || problem.difficulty === "Trung bình"
    ? problem.difficulty
    : "Dễ";
  return {
    ...problem,
    difficulty,
    groupName,
    groupId: problem.groupId,
    hint: problem.hint ?? undefined,
    examples: parsePythonExamples(problem.examples),
    testCases: parsePythonTestCases(problem.testCases),
  };
}

export async function listImportedPythonGroups() {
  const groups = await db.pythonExerciseGroup.findMany({
    orderBy: { createdAt: "desc" },
    include: { problems: { orderBy: { createdAt: "asc" } } },
  });
  return groups.map((group) => ({
    id: group.id,
    title: group.title,
    sourceFile: group.sourceFile,
    createdAt: group.createdAt.toISOString(),
    problems: group.problems.map((problem) => mapStoredProblem(problem, group.title)),
  }));
}

export async function listPythonArenaContent() {
  const [groups, storedExams, storedArticles] = await Promise.all([
    listImportedPythonGroups(),
    db.pythonArenaExam.findMany({ orderBy: { createdAt: "asc" } }),
    db.pythonPracticeArticle.findMany({ orderBy: { createdAt: "asc" } }),
  ]);
  const toCollection = (item: {
    id: string;
    code: string;
    title: string;
    category: string;
    durationMinutes: number;
    problemIds: unknown;
    description: string;
  }) => ({
    id: item.id,
    code: item.code,
    title: item.title,
    category: item.category,
    durationMinutes: item.durationMinutes,
    problemIds: parsePythonProblemIds(item.problemIds),
    description: item.description,
  });
  return {
    problems: groups.flatMap((group) => group.problems),
    exams: storedExams.map((exam): PythonExam => toCollection(exam)),
    articles: storedArticles.map((article): PythonPracticeArticle => toCollection(article)),
  };
}

export async function findPythonProblemByCode(code: string): Promise<PythonProblem | null> {
  const stored = await db.pythonArenaProblem.findUnique({
    where: { code },
    include: { group: { select: { title: true } } },
  });
  if (stored) return mapStoredProblem(stored, stored.group.title);
  return process.env.DATABASE_URL?.trim()
    ? null
    : PYTHON_PROBLEMS.find((problem) => problem.code === code) ?? null;
}

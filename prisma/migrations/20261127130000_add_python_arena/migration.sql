CREATE TABLE "PythonExerciseGroup" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sourceFile" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PythonExerciseGroup_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PythonArenaProblem" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "examples" JSONB NOT NULL,
    "starterCode" TEXT NOT NULL DEFAULT '',
    "testCases" JSONB NOT NULL,
    "groupId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PythonArenaProblem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PythonArenaSubmission" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "problemCode" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "elapsedMs" INTEGER NOT NULL,
    "submittedCode" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PythonArenaSubmission_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PythonArenaProblem_code_key" ON "PythonArenaProblem"("code");
CREATE INDEX "PythonExerciseGroup_createdAt_idx" ON "PythonExerciseGroup"("createdAt");
CREATE INDEX "PythonArenaProblem_groupId_idx" ON "PythonArenaProblem"("groupId");
CREATE UNIQUE INDEX "PythonArenaSubmission_userId_problemCode_key" ON "PythonArenaSubmission"("userId", "problemCode");
CREATE INDEX "PythonArenaSubmission_userId_score_idx" ON "PythonArenaSubmission"("userId", "score");

ALTER TABLE "PythonArenaProblem" ADD CONSTRAINT "PythonArenaProblem_groupId_fkey"
FOREIGN KEY ("groupId") REFERENCES "PythonExerciseGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PythonArenaSubmission" ADD CONSTRAINT "PythonArenaSubmission_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

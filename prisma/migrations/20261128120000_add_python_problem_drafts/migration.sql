-- CreateTable
CREATE TABLE "PythonProblemDraft" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "problemCode" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PythonProblemDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PythonProblemDraft_userId_problemCode_key" ON "PythonProblemDraft"("userId", "problemCode");

-- CreateIndex
CREATE INDEX "PythonProblemDraft_userId_updatedAt_idx" ON "PythonProblemDraft"("userId", "updatedAt");

-- AddForeignKey
ALTER TABLE "PythonProblemDraft" ADD CONSTRAINT "PythonProblemDraft_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

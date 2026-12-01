CREATE TYPE "ExamSubmissionType" AS ENUM ('SCRATCH_LINK', 'PYTHON_FILE');

CREATE TABLE "TeenExamSubmission" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "examFileId" TEXT,
    "practiceExamId" TEXT,
    "type" "ExamSubmissionType" NOT NULL,
    "scratchUrl" TEXT,
    "pythonCode" TEXT,
    "fileName" TEXT,
    "note" VARCHAR(500),
    CONSTRAINT "TeenExamSubmission_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TeenExamSubmission_userId_createdAt_idx" ON "TeenExamSubmission"("userId", "createdAt");
CREATE INDEX "TeenExamSubmission_examFileId_createdAt_idx" ON "TeenExamSubmission"("examFileId", "createdAt");
CREATE INDEX "TeenExamSubmission_practiceExamId_createdAt_idx" ON "TeenExamSubmission"("practiceExamId", "createdAt");

ALTER TABLE "TeenExamSubmission"
ADD CONSTRAINT "TeenExamSubmission_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TeenExamSubmission"
ADD CONSTRAINT "TeenExamSubmission_examFileId_fkey"
FOREIGN KEY ("examFileId") REFERENCES "ExamFile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TeenExamSubmission"
ADD CONSTRAINT "TeenExamSubmission_practiceExamId_fkey"
FOREIGN KEY ("practiceExamId") REFERENCES "PracticeExam"("id") ON DELETE CASCADE ON UPDATE CASCADE;

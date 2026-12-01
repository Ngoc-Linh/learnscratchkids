CREATE TABLE "PracticeExam" (
    "id" TEXT NOT NULL,
    "sequence" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PracticeExam_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PracticeExam_sequence_key" ON "PracticeExam"("sequence");
CREATE INDEX "PracticeExam_published_sequence_idx" ON "PracticeExam"("published", "sequence");

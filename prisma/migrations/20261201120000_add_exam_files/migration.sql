CREATE TYPE "ExamBoard" AS ENUM ('A', 'B');

CREATE TABLE "ExamFile" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "board" "ExamBoard" NOT NULL,
    "province" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ExamFile_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ExamFile_published_year_idx" ON "ExamFile"("published", "year");
CREATE INDEX "ExamFile_year_province_idx" ON "ExamFile"("year", "province");

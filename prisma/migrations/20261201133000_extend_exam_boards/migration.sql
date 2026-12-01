ALTER TYPE "ExamBoard" ADD VALUE IF NOT EXISTS 'D1';
ALTER TYPE "ExamBoard" ADD VALUE IF NOT EXISTS 'M1';
ALTER TYPE "ExamBoard" ADD VALUE IF NOT EXISTS 'M2';
CREATE INDEX "ExamFile_board_published_year_idx" ON "ExamFile"("board", "published", "year");

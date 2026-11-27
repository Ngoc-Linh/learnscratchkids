CREATE TABLE "PythonArenaExam" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "problemIds" JSONB NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PythonArenaExam_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PythonArenaExam_code_key" ON "PythonArenaExam"("code");

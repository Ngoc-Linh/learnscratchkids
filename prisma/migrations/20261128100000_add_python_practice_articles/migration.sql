-- CreateTable
CREATE TABLE "PythonPracticeArticle" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "problemIds" JSONB NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PythonPracticeArticle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PythonArticleSubmission" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "totalScore" INTEGER NOT NULL,
    "maxScore" INTEGER NOT NULL,
    "elapsedMs" INTEGER NOT NULL,
    "answers" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PythonArticleSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PythonPracticeArticle_code_key" ON "PythonPracticeArticle"("code");

-- CreateIndex
CREATE INDEX "PythonPracticeArticle_createdAt_idx" ON "PythonPracticeArticle"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PythonArticleSubmission_userId_articleId_key" ON "PythonArticleSubmission"("userId", "articleId");

-- CreateIndex
CREATE INDEX "PythonArticleSubmission_userId_totalScore_idx" ON "PythonArticleSubmission"("userId", "totalScore");

-- AddForeignKey
ALTER TABLE "PythonArticleSubmission" ADD CONSTRAINT "PythonArticleSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PythonArticleSubmission" ADD CONSTRAINT "PythonArticleSubmission_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "PythonPracticeArticle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

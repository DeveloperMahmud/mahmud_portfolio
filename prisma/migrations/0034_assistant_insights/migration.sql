CREATE TABLE "AssistantTurn" (
  "id" TEXT PRIMARY KEY,
  "thread" TEXT NOT NULL,
  "question" TEXT NOT NULL,
  "answer" TEXT NOT NULL,
  "unresolved" BOOLEAN NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "AssistantTurn_createdAt_idx" ON "AssistantTurn"("createdAt");
CREATE TABLE "AssistantDay" (
  "day" TEXT PRIMARY KEY,
  "requests" INTEGER NOT NULL DEFAULT 0
);

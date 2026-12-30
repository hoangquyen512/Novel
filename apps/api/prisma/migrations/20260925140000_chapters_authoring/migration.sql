-- Chapter authoring. ADD COLUMN defaults must be constants (SQLite).

ALTER TABLE "Chapter" ADD COLUMN "volumeId" TEXT;
ALTER TABLE "Chapter" ADD COLUMN "displayOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Chapter" ADD COLUMN "contentJson" TEXT NOT NULL DEFAULT '{"type":"doc","content":[]}';
ALTER TABLE "Chapter" ADD COLUMN "contentHtml" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Chapter" ADD COLUMN "wordCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Chapter" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Chapter" ADD COLUMN "createdAt" DATETIME;
ALTER TABLE "Chapter" ADD COLUMN "updatedAt" DATETIME;
ALTER TABLE "Chapter" ADD COLUMN "deletedAt" DATETIME;

UPDATE "Chapter" SET "displayOrder" = "number" WHERE "displayOrder" = 0;
UPDATE "Chapter" SET "createdAt" = CURRENT_TIMESTAMP WHERE "createdAt" IS NULL;
UPDATE "Chapter" SET "updatedAt" = CURRENT_TIMESTAMP WHERE "updatedAt" IS NULL;

CREATE TABLE "Volume" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "storyId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Volume_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ImportJob" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "storyId" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "filePath" TEXT,
    "status" TEXT NOT NULL DEFAULT 'processing',
    "progress" REAL NOT NULL DEFAULT 0,
    "detectedJson" TEXT NOT NULL DEFAULT '[]',
    "warningsJson" TEXT NOT NULL DEFAULT '[]',
    "preambleJson" TEXT NOT NULL DEFAULT 'null',
    "droppedJson" TEXT NOT NULL DEFAULT '[]',
    "fallback" TEXT NOT NULL DEFAULT 'none',
    "errorCode" TEXT,
    "errorDetail" TEXT,
    "resultJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ImportJob_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ImportJob_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "Volume_storyId_orderIndex_idx" ON "Volume"("storyId", "orderIndex");
CREATE INDEX "Chapter_storyId_displayOrder_idx" ON "Chapter"("storyId", "displayOrder");
CREATE INDEX "Chapter_storyId_status_idx" ON "Chapter"("storyId", "status");
CREATE INDEX "ImportJob_storyId_createdAt_idx" ON "ImportJob"("storyId", "createdAt");
CREATE INDEX "ImportJob_uploadedById_idx" ON "ImportJob"("uploadedById");

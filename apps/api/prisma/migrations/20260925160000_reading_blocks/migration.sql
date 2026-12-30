CREATE TABLE "ChapterBlock" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "chapterId" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL,
    "contentHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "supersededAt" DATETIME,
    CONSTRAINT "ChapterBlock_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "Chapter" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ChapterBlock_chapterId_orderIndex_idx" ON "ChapterBlock"("chapterId", "orderIndex");

ALTER TABLE "ReadingProgress" ADD COLUMN "chapterId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ReadingProgress" ADD COLUMN "blockId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ReadingProgress" ADD COLUMN "charOffset" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ReadingProgress" ADD COLUMN "orderIndex" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ReadingProgress" ADD COLUMN "contentHash" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ReadingProgress" ADD COLUMN "scrollFallback" REAL NOT NULL DEFAULT 0;
ALTER TABLE "ReadingProgress" ADD COLUMN "isChapterFinished" BOOLEAN NOT NULL DEFAULT 0;
ALTER TABLE "ReadingProgress" ADD COLUMN "deviceId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ReadingProgress" ADD COLUMN "clientUpdatedAt" DATETIME;

CREATE TABLE "LibraryEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "storyId" TEXT NOT NULL,
    "shelf" TEXT NOT NULL,
    "addedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "LibraryEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LibraryEntry_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "LibraryEntry_userId_storyId_key" ON "LibraryEntry"("userId", "storyId");
CREATE INDEX "LibraryEntry_userId_shelf_idx" ON "LibraryEntry"("userId", "shelf");

CREATE TABLE "ReaderSettings" (
    "userId" TEXT NOT NULL PRIMARY KEY,
    "theme" TEXT NOT NULL DEFAULT 'dark',
    "fontSize" TEXT NOT NULL DEFAULT 'lg',
    "fontFamily" TEXT NOT NULL DEFAULT 'literata',
    "lineHeight" TEXT NOT NULL DEFAULT 'reader',
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ReaderSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

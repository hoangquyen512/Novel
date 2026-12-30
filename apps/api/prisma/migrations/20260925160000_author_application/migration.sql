ALTER TABLE "UserProfile" ADD COLUMN "authorApplicationStatus" TEXT NOT NULL DEFAULT 'none';
ALTER TABLE "UserProfile" ADD COLUMN "authorApplicationAt" DATETIME;
ALTER TABLE "UserProfile" ADD COLUMN "authorApplicationTos" TEXT;

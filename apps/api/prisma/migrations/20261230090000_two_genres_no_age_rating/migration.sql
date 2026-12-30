-- Thể loại chỉ còn Cổ trang và Hiện đại.
INSERT INTO "Genre" ("id", "name", "slug", "createdAt") VALUES
  ('01MB30HZ04VH3R3YMF2B8QX4YC', 'Cổ trang', 'co-trang', CAST(strftime('%s', 'now') AS INTEGER) * 1000),
  ('01MB30HZ05KBM3YWWZ8ACDVYQF', 'Hiện đại', 'hien-dai', CAST(strftime('%s', 'now') AS INTEGER) * 1000);

-- Tiên hiệp và Lịch sử sang Cổ trang, các thể loại cũ còn lại sang Hiện đại.
UPDATE "Story" SET "primaryGenreId" = CASE
  WHEN "primaryGenreId" IN (SELECT "id" FROM "Genre" WHERE "slug" IN ('tien-hiep', 'lich-su'))
  THEN '01MB30HZ04VH3R3YMF2B8QX4YC'
  ELSE '01MB30HZ05KBM3YWWZ8ACDVYQF'
END;

DELETE FROM "Genre" WHERE "slug" NOT IN ('co-trang', 'hien-dai');

-- Bỏ độ tuổi.
DROP INDEX "Story_status_visibility_ageRating_idx";
ALTER TABLE "Story" DROP COLUMN "ageRating";
CREATE INDEX "Story_status_visibility_idx" ON "Story"("status", "visibility");

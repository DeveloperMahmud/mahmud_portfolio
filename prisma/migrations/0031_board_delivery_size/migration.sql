-- Media scans skip existing keys. Sync only the bundled JPEG's old size.
UPDATE "Media"
SET "size" = 1991674, "updatedAt" = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
WHERE "url" = '/assets/case-studies/behance/tmnt-glitter-jelly/full-board.jpg'
  AND "provider" = 'local' AND "mimeType" = 'image/jpeg'
  AND "size" = 3293626 AND "deletedAt" IS NULL AND "checksum" IS NULL;

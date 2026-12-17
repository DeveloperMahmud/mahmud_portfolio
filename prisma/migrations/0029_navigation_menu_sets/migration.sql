ALTER TABLE "NavigationPreset"
  ADD COLUMN "status" "ProjectStatus" NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN "publishedSnapshot" JSONB,
  ADD COLUMN "publishedAt" TIMESTAMP(3),
  ADD COLUMN "publicModifiedAt" TIMESTAMP(3),
  ADD COLUMN "deletedAt" TIMESTAMP(3);

UPDATE "NavigationPreset"
SET
  "status" = CASE WHEN "enabled" THEN 'PUBLISHED'::"ProjectStatus" ELSE 'DRAFT'::"ProjectStatus" END,
  "publishedSnapshot" = CASE WHEN "enabled" THEN jsonb_build_object(
    'id', "id",
    'name', "name",
    'slug', "slug",
    'description', "description",
    'isGlobal', "isGlobal",
    'enabled', "enabled",
    'items', "items",
    'styles', "styles"
  ) ELSE NULL END,
  "publishedAt" = CASE WHEN "enabled" THEN "updatedAt" ELSE NULL END,
  "publicModifiedAt" = CASE WHEN "enabled" THEN "updatedAt" ELSE NULL END;

CREATE INDEX "NavigationPreset_status_deletedAt_idx" ON "NavigationPreset"("status", "deletedAt");

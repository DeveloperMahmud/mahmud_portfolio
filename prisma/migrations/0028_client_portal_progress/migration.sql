ALTER TABLE "ReviewWorkspace"
ADD COLUMN "portalConfig" JSONB NOT NULL DEFAULT '{}'::jsonb;

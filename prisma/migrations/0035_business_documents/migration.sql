CREATE TABLE "BusinessDocument" (
  "id" TEXT PRIMARY KEY,
  "inquiryId" TEXT NOT NULL REFERENCES "Inquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "kind" TEXT NOT NULL,
  "number" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "details" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "BusinessDocument_number_key" ON "BusinessDocument"("number");
CREATE INDEX "BusinessDocument_inquiryId_createdAt_idx" ON "BusinessDocument"("inquiryId","createdAt");

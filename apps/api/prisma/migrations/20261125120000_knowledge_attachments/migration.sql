-- Policies: allow several documents / files to be attached to one policy (knowledge document).
-- Additive only.
CREATE TABLE IF NOT EXISTS "KnowledgeAttachment" (
    "id" TEXT NOT NULL,
    "knowledgeDocumentId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KnowledgeAttachment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "KnowledgeAttachment_knowledgeDocumentId_idx" ON "KnowledgeAttachment"("knowledgeDocumentId");
CREATE INDEX IF NOT EXISTS "KnowledgeAttachment_companyId_idx" ON "KnowledgeAttachment"("companyId");

DO $$ BEGIN
  ALTER TABLE "KnowledgeAttachment" ADD CONSTRAINT "KnowledgeAttachment_knowledgeDocumentId_fkey"
    FOREIGN KEY ("knowledgeDocumentId") REFERENCES "KnowledgeDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "KnowledgeAttachment" ADD CONSTRAINT "KnowledgeAttachment_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

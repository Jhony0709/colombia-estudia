-- «Mis documentos» (14/12): lo que la persona o el equipo sube a su ficha. Sin tipo médico.

-- CreateEnum
CREATE TYPE "PersonDocumentKind" AS ENUM ('ID_DOCUMENT', 'GRADE_CERTIFICATE', 'DIPLOMA', 'OTHER');

-- CreateTable
CREATE TABLE "PersonDocument" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "kind" "PersonDocumentKind" NOT NULL,
    "name" TEXT NOT NULL,
    "mediaAssetId" TEXT NOT NULL,
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PersonDocument_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PersonDocument_name_check" CHECK (char_length("name") BETWEEN 1 AND 80)
);

-- CreateIndex
CREATE UNIQUE INDEX "PersonDocument_mediaAssetId_key" ON "PersonDocument"("mediaAssetId");
CREATE INDEX "PersonDocument_personId_createdAt_idx" ON "PersonDocument"("personId", "createdAt");

-- AddForeignKey
ALTER TABLE "PersonDocument" ADD CONSTRAINT "PersonDocument_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PersonDocument" ADD CONSTRAINT "PersonDocument_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PersonDocument" ADD CONSTRAINT "PersonDocument_mediaAssetId_fkey" FOREIGN KEY ("mediaAssetId") REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PersonDocument" ADD CONSTRAINT "PersonDocument_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RLS como el resto del negocio (002-rls.sql): nadie fuera del service_role.
ALTER TABLE "PersonDocument" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "deny_anon" ON "PersonDocument" FOR ALL TO anon USING (false);
CREATE POLICY "deny_authenticated" ON "PersonDocument" FOR ALL TO authenticated USING (false);

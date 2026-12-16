-- Respuestas rápidas propias del equipo (14/12): `/atajo` en la caja del chat, de la institución.

-- CreateTable
CREATE TABLE "SavedReply" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "shortcut" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedReply_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "SavedReply_shortcut_check" CHECK ("shortcut" ~ '^[a-z0-9-]{2,30}$'),
    CONSTRAINT "SavedReply_title_check" CHECK (char_length("title") BETWEEN 1 AND 60),
    CONSTRAINT "SavedReply_body_check" CHECK (char_length("body") BETWEEN 1 AND 4000)
);

-- CreateIndex
CREATE UNIQUE INDEX "SavedReply_institutionId_shortcut_key" ON "SavedReply"("institutionId", "shortcut");

-- AddForeignKey
ALTER TABLE "SavedReply" ADD CONSTRAINT "SavedReply_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SavedReply" ADD CONSTRAINT "SavedReply_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RLS como el resto del negocio (002-rls.sql): nadie fuera del service_role.
ALTER TABLE "SavedReply" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "deny_anon" ON "SavedReply" FOR ALL TO anon USING (false);
CREATE POLICY "deny_authenticated" ON "SavedReply" FOR ALL TO authenticated USING (false);

-- Opiniones en el sitio (6/12): autorización del estudiante y publicación elegida por el equipo.

-- AlterTable
ALTER TABLE "ModuleFeedback" ADD COLUMN     "publishConsentAt" TIMESTAMP(3),
ADD COLUMN     "publishConsentById" TEXT,
ADD COLUMN     "publishedAt" TIMESTAMP(3);

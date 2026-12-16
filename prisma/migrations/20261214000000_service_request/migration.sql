-- Trámites con pago (14/12): certificado de estudios y derechos de grado, con código de
-- seguimiento SOL-0001 y la cuota que los cobra.

-- CreateEnum
CREATE TYPE "ServiceRequestKind" AS ENUM ('STUDY_CERTIFICATE', 'GRADUATION');
CREATE TYPE "ServiceRequestStatus" AS ENUM ('AWAITING_PAYMENT', 'PAID', 'DELIVERED', 'CANCELLED');

-- CreateTable
CREATE TABLE "ServiceRequest" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "code" TEXT NOT NULL DEFAULT '',
    "personId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "kind" "ServiceRequestKind" NOT NULL,
    "status" "ServiceRequestStatus" NOT NULL DEFAULT 'AWAITING_PAYMENT',
    "amount" DECIMAL(12,0) NOT NULL,
    "details" JSONB NOT NULL DEFAULT '{}',
    "installmentId" TEXT,
    "requestedById" TEXT,
    "expiresAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "deliveredById" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "cancelReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ServiceRequest_installmentId_key" ON "ServiceRequest"("installmentId");
CREATE UNIQUE INDEX "ServiceRequest_institutionId_code_key" ON "ServiceRequest"("institutionId", "code");
CREATE INDEX "ServiceRequest_institutionId_status_createdAt_idx" ON "ServiceRequest"("institutionId", "status", "createdAt");
CREATE INDEX "ServiceRequest_personId_status_idx" ON "ServiceRequest"("personId", "status");

-- Una sola abierta por persona y tipo: pedir dos veces no cobra dos veces.
CREATE UNIQUE INDEX "ServiceRequest_one_open_key" ON "ServiceRequest"("personId", "kind")
  WHERE "status" IN ('AWAITING_PAYMENT', 'PAID');

-- AddForeignKey
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "Enrollment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_installmentId_fkey" FOREIGN KEY ("installmentId") REFERENCES "Installment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_deliveredById_fkey" FOREIGN KEY ("deliveredById") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- El código, como el de personas y componentes (20260925000000_entity_codes).
CREATE TRIGGER "ServiceRequest_assign_code" BEFORE INSERT ON "ServiceRequest"
  FOR EACH ROW EXECUTE FUNCTION public.assign_code('SOL');

-- RLS como el resto del negocio (002-rls.sql): nadie fuera del service_role.
ALTER TABLE "ServiceRequest" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "deny_anon" ON "ServiceRequest" FOR ALL TO anon USING (false);
CREATE POLICY "deny_authenticated" ON "ServiceRequest" FOR ALL TO authenticated USING (false);

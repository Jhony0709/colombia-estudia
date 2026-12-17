-- Registro corto (17/12): el último grado aprobado decide el componente de entrada.
ALTER TABLE "Person" ADD COLUMN "lastApprovedGrade" INTEGER;
ALTER TABLE "Person" ADD CONSTRAINT "Person_lastApprovedGrade_check"
  CHECK ("lastApprovedGrade" IS NULL OR "lastApprovedGrade" BETWEEN 0 AND 11);

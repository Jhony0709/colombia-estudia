-- Último grado aprobado de quienes se registraron antes del 17/12 (Jhonny: «hay que deducirlo»).
-- Fuentes aprobadas: su matrícula de bachillerato (componente de entrada) y el mensaje de la
-- portada con que abrieron el chat («Aprobé 9.º…», «Mi último grado aprobado es 10.º»).
-- La matrícula manda sobre el mensaje. Solo toca fichas con el grado vacío.
-- 1 de 2: solo lee. Revisa la lista; después corre 20261217_last_approved_grade.apply.sql.

WITH matricula AS (
  SELECT DISTINCT ON (e."studentId") e."studentId" AS person_id,
    CASE
      WHEN COALESCE(e."startsAtModule", 1) <= 2 THEN 5
      WHEN e."startsAtModule" <= 4 THEN 7
      WHEN e."startsAtModule" <= 6 THEN 9
      ELSE 10
    END AS grade
  FROM "Enrollment" e
  JOIN "Cohort" c ON c.id = e."cohortId"
  JOIN "Program" p ON p.id = c."programId"
  WHERE p.kind = 'BACHILLERATO' AND e."isPreview" = false AND e.status <> 'WITHDRAWN'
  ORDER BY e."studentId", e."enrolledAt" DESC
),
portada AS (
  SELECT DISTINCT ON (cv."personId") cv."personId" AS person_id,
    LEAST(GREATEST(
      (regexp_match(m.body, '(?:Aprobé|último grado aprobado es) (\d{1,2})\.?[º°]'))[1]::int, 5), 10) AS grade
  FROM "ConversationMessage" m
  JOIN "Conversation" cv ON cv.id = m."conversationId"
  WHERE cv."personId" IS NOT NULL
    AND m.direction = 'INBOUND'
    AND m.body ~ '(Aprobé|último grado aprobado es) \d{1,2}\.?[º°]'
  ORDER BY cv."personId", m."createdAt" DESC
)
SELECT pe.code, pe."givenName", pe."familyName",
  ma.grade AS por_matricula, po.grade AS por_portada,
  COALESCE(ma.grade, po.grade) AS queda
FROM "Person" pe
LEFT JOIN matricula ma ON ma.person_id = pe.id
LEFT JOIN portada po ON po.person_id = pe.id
WHERE pe."lastApprovedGrade" IS NULL AND pe."anonymizedAt" IS NULL
  AND (ma.grade IS NOT NULL OR po.grade IS NOT NULL)
ORDER BY pe.code;

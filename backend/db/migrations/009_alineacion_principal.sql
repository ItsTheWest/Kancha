-- 009 · Alineación principal por club para mostrar en la pantalla de inicio

ALTER TABLE alineaciones
  ADD COLUMN IF NOT EXISTS es_principal boolean NOT NULL DEFAULT false;

-- Si un club ya tiene alineaciones pero ninguna marcada como principal, marcar la más reciente
WITH ultimas AS (
  SELECT DISTINCT ON (club_id) id
  FROM alineaciones
  ORDER BY club_id, actualizado_en DESC
)
UPDATE alineaciones
SET es_principal = true
WHERE id IN (SELECT id FROM ultimas)
  AND NOT EXISTS (
    SELECT 1 FROM alineaciones a2 WHERE a2.club_id = alineaciones.club_id AND a2.es_principal = true
  );

CREATE UNIQUE INDEX IF NOT EXISTS alineaciones_principal_unica_por_club_idx
  ON alineaciones(club_id)
  WHERE es_principal = true;

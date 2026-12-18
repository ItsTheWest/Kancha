-- 012 · Foto de plantilla del jugador
--
-- La sube el club desde la ficha del jugador y se guarda en su carpeta de documentos
-- (clubes/{clubId}/jugadores/{miembroId}/documentos/). Al mostrarla, la foto de la
-- cuenta del jugador (usuarios.avatar_url) tiene prioridad; esta sirve de respaldo.

ALTER TABLE archivos DROP CONSTRAINT IF EXISTS archivos_proposito_valido;
ALTER TABLE archivos
  ADD CONSTRAINT archivos_proposito_valido CHECK (proposito IN (
    'avatar', 'cedula_frontal', 'cedula_trasera', 'partida_nacimiento', 'logo_club', 'general',
    'documento_jugador', 'comprobante_pago', 'alineacion_imagen', 'foto_jugador'
  ));

ALTER TABLE miembros_club
  ADD COLUMN IF NOT EXISTS foto_archivo_id uuid REFERENCES archivos(id) ON DELETE SET NULL;

COMMENT ON COLUMN miembros_club.foto_archivo_id IS 'Foto de plantilla vigente (archivo propósito foto_jugador). Respaldo cuando la cuenta vinculada no tiene avatar.';

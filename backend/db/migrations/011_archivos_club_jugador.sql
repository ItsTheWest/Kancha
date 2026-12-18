-- 011 · Archivos por club y jugador (carpetas en Cloudflare R2)
--
-- Estructura de claves en el bucket:
--   usuarios/{usuarioId}/{proposito}/{uuid}.{ext}                          identidad y avatar de la cuenta
--   clubes/{clubId}/logo/{uuid}.{ext}                                       logo del club
--   clubes/{clubId}/jugadores/{miembroId}/documentos/{uuid}.{ext}           documentos del jugador
--   clubes/{clubId}/jugadores/{miembroId}/comprobantes-pago/{uuid}.{ext}    pago móvil, transferencia, Zelle…
--   clubes/{clubId}/alineaciones/{alineacionId}/{uuid}.png                  imágenes exportadas de la pizarra

ALTER TABLE archivos
  ADD COLUMN IF NOT EXISTS club_id          uuid REFERENCES clubes(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS miembro_id       uuid REFERENCES miembros_club(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS carpeta          text,
  ADD COLUMN IF NOT EXISTS nombre_original  text;

ALTER TABLE archivos DROP CONSTRAINT IF EXISTS archivos_proposito_valido;
ALTER TABLE archivos
  ADD CONSTRAINT archivos_proposito_valido CHECK (proposito IN (
    'avatar', 'cedula_frontal', 'cedula_trasera', 'partida_nacimiento', 'logo_club', 'general',
    'documento_jugador', 'comprobante_pago', 'alineacion_imagen'
  ));

ALTER TABLE archivos
  ADD CONSTRAINT archivos_carpeta_valida CHECK (carpeta IS NULL OR carpeta IN ('documentos', 'comprobantes')),
  ADD CONSTRAINT archivos_jugador_requiere_club CHECK (miembro_id IS NULL OR club_id IS NOT NULL);

CREATE INDEX IF NOT EXISTS archivos_club_idx    ON archivos(club_id);
CREATE INDEX IF NOT EXISTS archivos_miembro_idx ON archivos(miembro_id, carpeta);

COMMENT ON COLUMN archivos.carpeta IS 'Subcarpeta del jugador en el explorador del club: documentos | comprobantes.';

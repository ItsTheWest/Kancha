-- 008 · Alineaciones y Formaciones Tácticas por Club y Categoría
-- Apunta a miembros_club(id), por lo que soporta tanto jugadores con cuenta como
-- fichas manuales creadas por el administrador o entrenador.

CREATE TABLE IF NOT EXISTS alineaciones (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id        uuid        NOT NULL REFERENCES clubes(id) ON DELETE CASCADE,
  categoria_id   uuid        REFERENCES categorias(id) ON DELETE SET NULL,
  nombre         text        NOT NULL,
  esquema        text        NOT NULL DEFAULT '4-3-3',
  deporte        text        NOT NULL DEFAULT 'futbol',
  notas          text,
  creado_por     uuid        REFERENCES usuarios(id) ON DELETE SET NULL,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT alineaciones_nombre_no_vacio CHECK (btrim(nombre) <> '')
);

CREATE TRIGGER alineaciones_actualizado_en
  BEFORE UPDATE ON alineaciones
  FOR EACH ROW EXECUTE FUNCTION set_actualizado_en();

CREATE INDEX IF NOT EXISTS alineaciones_club_idx ON alineaciones(club_id);
CREATE INDEX IF NOT EXISTS alineaciones_categoria_idx ON alineaciones(categoria_id);

CREATE TABLE IF NOT EXISTS alineacion_jugadores (
  id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  alineacion_id     uuid        NOT NULL REFERENCES alineaciones(id) ON DELETE CASCADE,
  miembro_id        uuid        NOT NULL REFERENCES miembros_club(id) ON DELETE CASCADE,
  rol_convocatoria  text        NOT NULL DEFAULT 'titular',
  posicion_tactica  text        NOT NULL DEFAULT 'JUG',
  pos_x             integer     NOT NULL DEFAULT 50,
  pos_y             integer     NOT NULL DEFAULT 50,
  orden             integer     NOT NULL DEFAULT 0,
  es_capitan        boolean     NOT NULL DEFAULT false,

  CONSTRAINT alineacion_jugadores_rol_valido CHECK (rol_convocatoria IN ('titular', 'suplente')),
  CONSTRAINT alineacion_jugadores_x_rango CHECK (pos_x >= 0 AND pos_x <= 100),
  CONSTRAINT alineacion_jugadores_y_rango CHECK (pos_y >= 0 AND pos_y <= 100),
  CONSTRAINT alineacion_jugadores_unico_miembro UNIQUE (alineacion_id, miembro_id)
);

CREATE INDEX IF NOT EXISTS alineacion_jugadores_alineacion_idx ON alineacion_jugadores(alineacion_id);

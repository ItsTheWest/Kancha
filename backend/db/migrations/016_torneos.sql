-- 016 · Módulo de torneos: competencias, equipos existentes/temporales, partidos, tablas y llaves
--
-- Modelo:
--   · Un torneo pertenece a un club organizador (`club_organizador_id`) y soporta tres modalidades:
--     'liga' (todos contra todos), 'eliminatoria' (llaves directas) y 'grupos_eliminatoria' (fase de grupos + llaves).
--   · Los equipos inscritos pueden ser clubes/categorías existentes en Kancha (`es_temporal = false`, con `club_id`)
--     o equipos temporales propios del torneo (`es_temporal = true`, `club_id IS NULL`).
--   · Cuando un equipo existente participa en un torneo de otro club, los miembros de ese club participante
--     pueden visualizar el torneo (tablas, fixture y rama de clasificación) en modo solo lectura.

-- ---------------------------------------------------------------------------
-- 1. Torneos
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS torneos (
  id                    uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  club_organizador_id   uuid        NOT NULL REFERENCES clubes(id) ON DELETE CASCADE,
  nombre                text        NOT NULL,
  descripcion           text,
  deporte               text        NOT NULL DEFAULT 'futbol',
  modalidad             text        NOT NULL,
  cantidad_equipos      smallint    NOT NULL,
  num_grupos            smallint,
  clasifican_por_grupo  smallint,
  ida_y_vuelta          boolean     NOT NULL DEFAULT false,
  tercer_puesto         boolean     NOT NULL DEFAULT false,
  pts_victoria          smallint    NOT NULL DEFAULT 3,
  pts_empate            smallint    NOT NULL DEFAULT 1,
  pts_derrota           smallint    NOT NULL DEFAULT 0,
  criterios_desempate   text[]      NOT NULL DEFAULT ARRAY['puntos', 'diferencia', 'favor', 'directo']::text[],
  estado                text        NOT NULL DEFAULT 'borrador',
  fecha_inicio          date,
  creado_por            uuid        REFERENCES usuarios(id) ON DELETE SET NULL,
  creado_en             timestamptz NOT NULL DEFAULT now(),
  actualizado_en        timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT torneos_nombre_no_vacio CHECK (btrim(nombre) <> ''),
  CONSTRAINT torneos_modalidad_valida CHECK (modalidad IN ('liga', 'eliminatoria', 'grupos_eliminatoria')),
  CONSTRAINT torneos_cantidad_valida CHECK (cantidad_equipos BETWEEN 2 AND 64),
  CONSTRAINT torneos_num_grupos_valido CHECK (num_grupos IS NULL OR num_grupos BETWEEN 1 AND 16),
  CONSTRAINT torneos_clasifican_valido CHECK (clasifican_por_grupo IS NULL OR clasifican_por_grupo BETWEEN 1 AND 8),
  CONSTRAINT torneos_grupos_coherentes CHECK (
    modalidad <> 'grupos_eliminatoria'
    OR (num_grupos IS NOT NULL AND num_grupos >= 1 AND clasifican_por_grupo IS NOT NULL AND clasifican_por_grupo >= 1)
  ),
  CONSTRAINT torneos_puntos_no_negativos CHECK (pts_victoria >= 0 AND pts_empate >= 0 AND pts_derrota >= 0),
  CONSTRAINT torneos_estado_valido CHECK (estado IN ('borrador', 'inscripcion', 'en_curso', 'finalizado'))
);

CREATE INDEX IF NOT EXISTS torneos_organizador_idx ON torneos(club_organizador_id, creado_en DESC);
CREATE INDEX IF NOT EXISTS torneos_estado_idx ON torneos(estado);

DROP TRIGGER IF EXISTS torneos_actualizado_en ON torneos;
CREATE TRIGGER torneos_actualizado_en
  BEFORE UPDATE ON torneos
  FOR EACH ROW EXECUTE FUNCTION set_actualizado_en();

-- ---------------------------------------------------------------------------
-- 2. Equipos participantes (existentes del sistema o temporales)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS torneo_equipos (
  id                   uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  torneo_id            uuid        NOT NULL REFERENCES torneos(id) ON DELETE CASCADE,
  es_temporal          boolean     NOT NULL DEFAULT false,
  club_id              uuid        REFERENCES clubes(id) ON DELETE SET NULL,
  categoria_id         uuid        REFERENCES categorias(id) ON DELETE SET NULL,
  nombre               text        NOT NULL,
  siglas               text,
  color_primario       text        NOT NULL DEFAULT '#3ecf8e',
  logo_url             text,
  contacto_delegado    text,
  grupo                text,
  semilla              smallint,
  jugadores_temporales jsonb       NOT NULL DEFAULT '[]'::jsonb,
  creado_en            timestamptz NOT NULL DEFAULT now(),
  actualizado_en       timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT torneo_equipos_nombre_no_vacio CHECK (btrim(nombre) <> ''),
  CONSTRAINT torneo_equipos_origen_valido CHECK (
    (es_temporal = true AND club_id IS NULL)
    OR (es_temporal = false AND club_id IS NOT NULL)
  ),
  CONSTRAINT torneo_equipos_semilla_valida CHECK (semilla IS NULL OR semilla >= 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS torneo_equipos_club_categoria_unico
  ON torneo_equipos (torneo_id, club_id, COALESCE(categoria_id, '00000000-0000-0000-0000-000000000000'::uuid))
  WHERE es_temporal = false AND club_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS torneo_equipos_torneo_idx ON torneo_equipos(torneo_id, grupo, semilla);
CREATE INDEX IF NOT EXISTS torneo_equipos_club_idx ON torneo_equipos(club_id) WHERE club_id IS NOT NULL;

DROP TRIGGER IF EXISTS torneo_equipos_actualizado_en ON torneo_equipos;
CREATE TRIGGER torneo_equipos_actualizado_en
  BEFORE UPDATE ON torneo_equipos
  FOR EACH ROW EXECUTE FUNCTION set_actualizado_en();

-- ---------------------------------------------------------------------------
-- 3. Partidos (liga, grupos y árbol eliminatorio)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS torneo_partidos (
  id                   uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  torneo_id            uuid        NOT NULL REFERENCES torneos(id) ON DELETE CASCADE,
  fase                 text        NOT NULL,
  grupo                text,
  jornada              smallint    NOT NULL DEFAULT 1,
  orden_llave          smallint,
  local_equipo_id      uuid        REFERENCES torneo_equipos(id) ON DELETE SET NULL,
  visita_equipo_id     uuid        REFERENCES torneo_equipos(id) ON DELETE SET NULL,
  siguiente_partido_id uuid        REFERENCES torneo_partidos(id) ON DELETE SET NULL,
  slot_siguiente       text,
  origen_local_texto   text,
  origen_visita_texto  text,
  marcador_local       integer,
  marcador_visita      integer,
  detalle_marcador     jsonb       NOT NULL DEFAULT '{}'::jsonb,
  ganador_equipo_id    uuid        REFERENCES torneo_equipos(id) ON DELETE SET NULL,
  es_bye               boolean     NOT NULL DEFAULT false,
  fecha_hora           timestamptz,
  cancha               text,
  estado               text        NOT NULL DEFAULT 'programado',
  creado_en            timestamptz NOT NULL DEFAULT now(),
  actualizado_en       timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT torneo_partidos_fase_valida CHECK (
    fase IN ('liga', 'grupos', 'dieciseisavos', 'octavos', 'cuartos', 'semis', 'tercer_puesto', 'final')
  ),
  CONSTRAINT torneo_partidos_jornada_valida CHECK (jornada >= 1),
  CONSTRAINT torneo_partidos_slot_valido CHECK (slot_siguiente IS NULL OR slot_siguiente IN ('local', 'visita')),
  CONSTRAINT torneo_partidos_marcadores_no_negativos CHECK (
    (marcador_local IS NULL OR marcador_local >= 0)
    AND (marcador_visita IS NULL OR marcador_visita >= 0)
  ),
  CONSTRAINT torneo_partidos_estado_valido CHECK (
    estado IN ('programado', 'en_juego', 'finalizado', 'suspendido')
  )
);

CREATE INDEX IF NOT EXISTS torneo_partidos_torneo_fase_idx ON torneo_partidos(torneo_id, fase, jornada);
CREATE INDEX IF NOT EXISTS torneo_partidos_siguiente_idx ON torneo_partidos(siguiente_partido_id) WHERE siguiente_partido_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS torneo_partidos_equipos_idx ON torneo_partidos(local_equipo_id, visita_equipo_id);

DROP TRIGGER IF EXISTS torneo_partidos_actualizado_en ON torneo_partidos;
CREATE TRIGGER torneo_partidos_actualizado_en
  BEFORE UPDATE ON torneo_partidos
  FOR EACH ROW EXECUTE FUNCTION set_actualizado_en();

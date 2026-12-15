-- 006 · Verificación de Identidad, Representantes Legales y Archivos en R2
-- Permite verificación directa de atleta con cédula (frente y reverso) y
-- verificación de atletas menores de edad mediante representante legal y control parental.

-- 1. Agregar campos de perfil y verificación en usuarios
ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS avatar_url text,
  ADD COLUMN IF NOT EXISTS fecha_nacimiento date,
  ADD COLUMN IF NOT EXISTS genero text,
  ADD COLUMN IF NOT EXISTS es_menor boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS estado_verificacion text NOT NULL DEFAULT 'no_verificado',
  ADD COLUMN IF NOT EXISTS tipo_verificacion text,
  ADD COLUMN IF NOT EXISTS verificado_en timestamptz;

-- La fecha de nacimiento se pide en el registro (o al completar perfil con Google);
-- es nullable solo para filas creadas antes de exigirla.
ALTER TABLE usuarios
  DROP CONSTRAINT IF EXISTS usuarios_fecha_nacimiento_valida,
  ADD CONSTRAINT usuarios_fecha_nacimiento_valida
    CHECK (fecha_nacimiento IS NULL OR fecha_nacimiento >= DATE '1900-01-01');

COMMENT ON COLUMN usuarios.fecha_nacimiento IS 'Fecha de nacimiento declarada en el registro. Define si el atleta es menor de edad (es_menor).';

ALTER TABLE usuarios
  DROP CONSTRAINT IF EXISTS usuarios_estado_verificacion_valido,
  ADD CONSTRAINT usuarios_estado_verificacion_valido
    CHECK (estado_verificacion IN ('no_verificado', 'pendiente', 'verificado', 'rechazado'));

ALTER TABLE usuarios
  DROP CONSTRAINT IF EXISTS usuarios_tipo_verificacion_valido,
  ADD CONSTRAINT usuarios_tipo_verificacion_valido
    CHECK (tipo_verificacion IS NULL OR tipo_verificacion IN ('propia', 'representante'));

-- 2. Tabla de representantes legales (para atletas menores de edad)
CREATE TABLE IF NOT EXISTS representantes_legales (
  id                                  uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  atleta_id                           uuid        NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE,
  nombres                             text        NOT NULL,
  apellidos                           text        NOT NULL,
  cedula                              text        NOT NULL,
  telefono                            text        NOT NULL,
  documento_menor_url                 text,
  documento_representante_frontal_url text,
  documento_representante_trasero_url text,
  creado_en                           timestamptz NOT NULL DEFAULT now(),
  actualizado_en                      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT rep_cedula_formato CHECK (cedula ~ '^[VEJGCvejgc][0-9]{6,10}$'),
  CONSTRAINT rep_telefono_formato CHECK (telefono ~ '^0[0-9]{10}$')
);

CREATE TRIGGER representantes_legales_actualizado_en
  BEFORE UPDATE ON representantes_legales
  FOR EACH ROW EXECUTE FUNCTION set_actualizado_en();

CREATE INDEX IF NOT EXISTS rep_atleta_idx ON representantes_legales(atleta_id);
CREATE INDEX IF NOT EXISTS rep_cedula_idx ON representantes_legales(cedula);

-- 3. Tabla de verificaciones de identidad realizadas
CREATE TABLE IF NOT EXISTS verificaciones_identidad (
  id                    uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id            uuid        NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo                  text        NOT NULL,
  documento_frontal_url text        NOT NULL,
  documento_trasero_url text,
  datos_extraidos       jsonb       NOT NULL DEFAULT '{}'::jsonb,
  estado                text        NOT NULL DEFAULT 'aprobado',
  motivo_rechazo        text,
  creado_en             timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT verif_tipo_valido CHECK (tipo IN ('cedula_adulto', 'menor_representado')),
  CONSTRAINT verif_estado_valido CHECK (estado IN ('pendiente', 'aprobado', 'rechazado'))
);

CREATE INDEX IF NOT EXISTS verif_usuario_idx ON verificaciones_identidad(usuario_id);

-- 4. Tabla de archivos (Cloudflare R2)
CREATE TABLE IF NOT EXISTS archivos (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id    uuid        NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  clave         text        NOT NULL UNIQUE,
  url_publica   text        NOT NULL,
  tipo_mime     text        NOT NULL,
  tamano_bytes  integer     NOT NULL,
  proposito     text        NOT NULL,
  hash_sha256   text,
  datos_ocr     jsonb,
  creado_en     timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT archivos_tamano_positivo CHECK (tamano_bytes > 0),
  CONSTRAINT archivos_hash_formato CHECK (hash_sha256 IS NULL OR hash_sha256 ~ '^[0-9a-f]{64}$'),
  CONSTRAINT archivos_proposito_valido CHECK (proposito IN ('avatar', 'cedula_frontal', 'cedula_trasera', 'partida_nacimiento', 'logo_club', 'general'))
);

CREATE INDEX IF NOT EXISTS archivos_usuario_idx ON archivos(usuario_id);
CREATE INDEX IF NOT EXISTS archivos_proposito_idx ON archivos(proposito);
CREATE INDEX IF NOT EXISTS archivos_hash_idx ON archivos(hash_sha256);
CREATE INDEX IF NOT EXISTS archivos_url_idx ON archivos(url_publica);

COMMENT ON COLUMN archivos.hash_sha256 IS 'SHA-256 del contenido real del archivo (no de la URL). Detecta la misma imagen subida en otra cuenta.';
COMMENT ON COLUMN archivos.datos_ocr IS 'Resultado del OCR del anverso de la cédula: números detectados y confianza.';

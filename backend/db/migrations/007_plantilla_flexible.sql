-- 007 · Plantilla flexible de club (fichas manuales sin usuario + vinculación)
-- Permite al administrador/entrenador cargar jugadores, dorsales, categorías y
-- armar alineaciones aunque los atletas aún no tengan cuenta en Kancha.

-- 1. Hacer nullable usuario_id en miembros_club
ALTER TABLE miembros_club
  ALTER COLUMN usuario_id DROP NOT NULL;

-- 2. Reemplazar UNIQUE(club_id, usuario_id) por índice único parcial cuando hay usuario vinculado
ALTER TABLE miembros_club
  DROP CONSTRAINT IF EXISTS miembros_club_unico_usuario;

CREATE UNIQUE INDEX IF NOT EXISTS miembros_club_unico_usuario_idx
  ON miembros_club (club_id, usuario_id)
  WHERE usuario_id IS NOT NULL;

-- 3. Campos de ficha local (usados cuando usuario_id IS NULL) y código de vinculación
ALTER TABLE miembros_club
  ADD COLUMN IF NOT EXISTS nombres text,
  ADD COLUMN IF NOT EXISTS apellidos text,
  ADD COLUMN IF NOT EXISTS fecha_nacimiento date,
  ADD COLUMN IF NOT EXISTS telefono_contacto text,
  ADD COLUMN IF NOT EXISTS cedula_referencia text,
  ADD COLUMN IF NOT EXISTS codigo_vinculacion text;

CREATE UNIQUE INDEX IF NOT EXISTS miembros_club_codigo_vinculacion_idx
  ON miembros_club (codigo_vinculacion)
  WHERE codigo_vinculacion IS NOT NULL;

ALTER TABLE miembros_club
  DROP CONSTRAINT IF EXISTS miembros_club_identidad_valida,
  ADD CONSTRAINT miembros_club_identidad_valida CHECK (
    usuario_id IS NOT NULL
    OR (
      nombres IS NOT NULL
      AND btrim(nombres) <> ''
      AND apellidos IS NOT NULL
      AND btrim(apellidos) <> ''
    )
  );

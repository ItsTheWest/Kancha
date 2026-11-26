-- 005 · Soporte de Modo Claro / Color de Fondo Personalizado para Clubes
ALTER TABLE clubes
  ADD COLUMN IF NOT EXISTS color_fondo text NOT NULL DEFAULT '#0b0f14';

ALTER TABLE clubes
  DROP CONSTRAINT IF EXISTS clubes_color_fondo_hex;

ALTER TABLE clubes
  ADD CONSTRAINT clubes_color_fondo_hex
  CHECK (color_fondo ~ '^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$');

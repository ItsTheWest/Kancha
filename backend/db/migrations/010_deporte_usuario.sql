-- 010 · Deporte principal del usuario en su ficha de perfil

ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS deporte text;

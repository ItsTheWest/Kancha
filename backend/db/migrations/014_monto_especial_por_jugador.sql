-- 014 · Monto especial por jugador
--
-- Un concepto (p. ej. la mensualidad) puede cobrarse distinto a ciertos jugadores:
--   · descuento por porcentaje o monto fijo (menos de lo normal)
--   · «fijo»: un monto especial que reemplaza al del concepto (puede ser mayor o menor)
-- El motivo queda en el destinatario y se copia al cargo para conservar el historial.

ALTER TABLE concepto_destinatarios DROP CONSTRAINT IF EXISTS destinatarios_descuento_tipo_valido;
ALTER TABLE concepto_destinatarios
  ADD CONSTRAINT destinatarios_descuento_tipo_valido CHECK (descuento_tipo IN ('ninguno', 'porcentaje', 'monto', 'fijo'));

ALTER TABLE concepto_destinatarios ADD COLUMN IF NOT EXISTS motivo text;
ALTER TABLE cargos ADD COLUMN IF NOT EXISTS nota_ajuste text;

COMMENT ON COLUMN concepto_destinatarios.motivo IS 'Por qué este jugador paga distinto (beca, categoría superior, acuerdo…).';
COMMENT ON COLUMN cargos.nota_ajuste IS 'Motivo del ajuste de precio aplicado a este cargo, si lo hubo.';

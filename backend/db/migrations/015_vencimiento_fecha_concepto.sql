-- 015 · Vencimiento por fecha específica en conceptos de pago

ALTER TABLE conceptos_pago ADD COLUMN IF NOT EXISTS vencimiento_fecha date;

ALTER TABLE conceptos_pago DROP CONSTRAINT IF EXISTS conceptos_vencimiento_modo_valido;
ALTER TABLE conceptos_pago
  ADD CONSTRAINT conceptos_vencimiento_modo_valido
  CHECK (vencimiento_modo IN ('ninguno', 'dia_fijo', 'dias_despues', 'fecha_fija'));

ALTER TABLE conceptos_pago DROP CONSTRAINT IF EXISTS conceptos_vencimiento_requiere_valor;
ALTER TABLE conceptos_pago
  ADD CONSTRAINT conceptos_vencimiento_requiere_valor CHECK (
    vencimiento_modo = 'ninguno'
    OR (vencimiento_modo IN ('dia_fijo', 'dias_despues') AND vencimiento_valor IS NOT NULL AND vencimiento_valor BETWEEN 0 AND 366)
    OR (vencimiento_modo = 'fecha_fija' AND vencimiento_fecha IS NOT NULL)
  );

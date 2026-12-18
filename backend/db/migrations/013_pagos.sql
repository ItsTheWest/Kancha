-- 013 · Módulo de pagos: conceptos, cargos, pagos parciales, tasas de cambio, cuentas de cobro y gastos
--
-- Modelo:
--   · Cada club cobra en una moneda base (USD o EUR). Los montos de conceptos y cargos viven en esa moneda.
--   · Los pagos se reportan en la moneda en que se pagó (VES, USD o EUR). Cada pago guarda la tasa aplicada
--     (unidades de moneda_pago por 1 unidad de moneda base) y su equivalente en moneda base.
--   · Un pago puede repartirse entre varios cargos y un cargo puede cubrirse con varios pagos (pago parcial).
--   · «Vencido» no se guarda: se calcula (fecha_vencimiento < hoy y saldo > 0).

-- ---------------------------------------------------------------------------
-- 1. Configuración de cobros del club
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS configuracion_cobros_club (
  club_id        uuid        PRIMARY KEY REFERENCES clubes(id) ON DELETE CASCADE,
  moneda_cobro   text        NOT NULL DEFAULT 'USD',
  tipo_tasa      text        NOT NULL DEFAULT 'bcv',
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT config_cobros_moneda_valida CHECK (moneda_cobro IN ('USD', 'EUR')),
  CONSTRAINT config_cobros_tasa_valida   CHECK (tipo_tasa IN ('bcv', 'personalizada'))
);

DROP TRIGGER IF EXISTS config_cobros_actualizado_en ON configuracion_cobros_club;
CREATE TRIGGER config_cobros_actualizado_en
  BEFORE UPDATE ON configuracion_cobros_club
  FOR EACH ROW EXECUTE FUNCTION set_actualizado_en();

-- ---------------------------------------------------------------------------
-- 2. Tasas de cambio (historial). club_id NULL = oficial del BCV; con club_id = tasa personalizada.
--    Las filas oficiales reflejan tal cual la respuesta de https://ve.dolarapi.com/v1/cotizaciones
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tasas_cambio (
  id             uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id        uuid          REFERENCES clubes(id) ON DELETE CASCADE,
  moneda         text          NOT NULL,
  fuente         text          NOT NULL,
  nombre         text,
  compra         numeric(18,6),
  venta          numeric(18,6),
  promedio       numeric(18,6) NOT NULL,
  vigente_desde  timestamptz   NOT NULL,
  obtenida_en    timestamptz   NOT NULL DEFAULT now(),
  creado_por     uuid          REFERENCES usuarios(id) ON DELETE SET NULL,

  CONSTRAINT tasas_moneda_valida     CHECK (moneda IN ('USD', 'EUR')),
  CONSTRAINT tasas_fuente_valida     CHECK (fuente IN ('oficial', 'personalizada')),
  CONSTRAINT tasas_promedio_positivo CHECK (promedio > 0),
  CONSTRAINT tasas_club_segun_fuente CHECK (
    (fuente = 'oficial' AND club_id IS NULL) OR (fuente = 'personalizada' AND club_id IS NOT NULL)
  )
);

-- Evita duplicar la misma cotización al reintentar la sincronización.
CREATE UNIQUE INDEX IF NOT EXISTS tasas_unica_idx
  ON tasas_cambio (COALESCE(club_id, '00000000-0000-0000-0000-000000000000'::uuid), moneda, fuente, vigente_desde);
CREATE INDEX IF NOT EXISTS tasas_busqueda_idx ON tasas_cambio (moneda, fuente, vigente_desde DESC);
CREATE INDEX IF NOT EXISTS tasas_club_idx ON tasas_cambio (club_id, moneda, vigente_desde DESC);

-- ---------------------------------------------------------------------------
-- 3. Cuentas de cobro (a dónde pagar)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cuentas_cobro (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id          uuid        NOT NULL REFERENCES clubes(id) ON DELETE CASCADE,
  metodo           text        NOT NULL,
  titular          text        NOT NULL,
  banco            text,
  identificador    text        NOT NULL,
  documento_titular text,
  instrucciones    text,
  activa           boolean     NOT NULL DEFAULT true,
  creado_en        timestamptz NOT NULL DEFAULT now(),
  actualizado_en   timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT cuentas_metodo_valido CHECK (metodo IN ('pago_movil', 'transferencia', 'zelle', 'efectivo', 'otro')),
  CONSTRAINT cuentas_titular_no_vacio CHECK (btrim(titular) <> ''),
  CONSTRAINT cuentas_identificador_no_vacio CHECK (btrim(identificador) <> '')
);
CREATE INDEX IF NOT EXISTS cuentas_cobro_club_idx ON cuentas_cobro(club_id);

DROP TRIGGER IF EXISTS cuentas_cobro_actualizado_en ON cuentas_cobro;
CREATE TRIGGER cuentas_cobro_actualizado_en
  BEFORE UPDATE ON cuentas_cobro
  FOR EACH ROW EXECUTE FUNCTION set_actualizado_en();

-- ---------------------------------------------------------------------------
-- 4. Conceptos de pago (mensualidad, uniforme, arbitraje…)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS conceptos_pago (
  id                 uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id            uuid          NOT NULL REFERENCES clubes(id) ON DELETE CASCADE,
  nombre             text          NOT NULL,
  descripcion        text,
  tipo               text          NOT NULL DEFAULT 'otro',
  monto_base         numeric(12,2) NOT NULL DEFAULT 0,
  frecuencia         text          NOT NULL DEFAULT 'unico',
  dia_emision        smallint,
  vencimiento_modo   text          NOT NULL DEFAULT 'ninguno',
  vencimiento_valor  smallint,
  alcance            text          NOT NULL DEFAULT 'club',
  categoria_id       uuid          REFERENCES categorias(id) ON DELETE SET NULL,
  activo             boolean       NOT NULL DEFAULT true,
  es_sistema         boolean       NOT NULL DEFAULT false,
  creado_por         uuid          REFERENCES usuarios(id) ON DELETE SET NULL,
  creado_en          timestamptz   NOT NULL DEFAULT now(),
  actualizado_en     timestamptz   NOT NULL DEFAULT now(),

  CONSTRAINT conceptos_nombre_no_vacio CHECK (btrim(nombre) <> ''),
  CONSTRAINT conceptos_tipo_valido CHECK (tipo IN ('mensualidad', 'inscripcion', 'uniforme', 'arbitraje', 'torneo', 'otro')),
  CONSTRAINT conceptos_monto_no_negativo CHECK (monto_base >= 0),
  CONSTRAINT conceptos_frecuencia_valida CHECK (frecuencia IN ('unico', 'semanal', 'mensual', 'trimestral', 'anual')),
  CONSTRAINT conceptos_dia_emision_valido CHECK (dia_emision IS NULL OR dia_emision BETWEEN 1 AND 31),
  CONSTRAINT conceptos_vencimiento_modo_valido CHECK (vencimiento_modo IN ('ninguno', 'dia_fijo', 'dias_despues')),
  CONSTRAINT conceptos_vencimiento_requiere_valor CHECK (
    vencimiento_modo = 'ninguno' OR (vencimiento_valor IS NOT NULL AND vencimiento_valor BETWEEN 0 AND 366)
  ),
  CONSTRAINT conceptos_alcance_valido CHECK (alcance IN ('club', 'categoria', 'jugadores')),
  CONSTRAINT conceptos_categoria_segun_alcance CHECK (alcance <> 'categoria' OR categoria_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS conceptos_pago_club_idx ON conceptos_pago(club_id, activo);
-- Un solo concepto «Mensualidad» predefinido por club.
CREATE UNIQUE INDEX IF NOT EXISTS conceptos_mensualidad_sistema_idx
  ON conceptos_pago(club_id) WHERE es_sistema AND tipo = 'mensualidad';

DROP TRIGGER IF EXISTS conceptos_pago_actualizado_en ON conceptos_pago;
CREATE TRIGGER conceptos_pago_actualizado_en
  BEFORE UPDATE ON conceptos_pago
  FOR EACH ROW EXECUTE FUNCTION set_actualizado_en();

-- Destinatarios de un concepto (alcance «jugadores») y descuentos/becas por jugador (cualquier alcance).
CREATE TABLE IF NOT EXISTS concepto_destinatarios (
  concepto_id      uuid          NOT NULL REFERENCES conceptos_pago(id) ON DELETE CASCADE,
  miembro_id       uuid          NOT NULL REFERENCES miembros_club(id) ON DELETE CASCADE,
  descuento_tipo   text          NOT NULL DEFAULT 'ninguno',
  descuento_valor  numeric(12,2) NOT NULL DEFAULT 0,
  creado_en        timestamptz   NOT NULL DEFAULT now(),

  PRIMARY KEY (concepto_id, miembro_id),
  CONSTRAINT destinatarios_descuento_tipo_valido CHECK (descuento_tipo IN ('ninguno', 'porcentaje', 'monto')),
  CONSTRAINT destinatarios_descuento_valor_valido CHECK (
    descuento_valor >= 0 AND (descuento_tipo <> 'porcentaje' OR descuento_valor <= 100)
  )
);
CREATE INDEX IF NOT EXISTS destinatarios_miembro_idx ON concepto_destinatarios(miembro_id);

-- ---------------------------------------------------------------------------
-- 5. Cargos (lo que debe cada jugador)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cargos (
  id                 uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id            uuid          NOT NULL REFERENCES clubes(id) ON DELETE CASCADE,
  concepto_id        uuid          NOT NULL REFERENCES conceptos_pago(id) ON DELETE RESTRICT,
  miembro_id         uuid          NOT NULL REFERENCES miembros_club(id) ON DELETE CASCADE,
  descripcion        text          NOT NULL,
  periodo            text          NOT NULL,
  moneda             text          NOT NULL,
  monto_bruto_base   numeric(12,2) NOT NULL,
  descuento_base     numeric(12,2) NOT NULL DEFAULT 0,
  monto_base         numeric(12,2) NOT NULL,
  monto_pagado_base  numeric(12,2) NOT NULL DEFAULT 0,
  emitido_en         date          NOT NULL DEFAULT CURRENT_DATE,
  fecha_vencimiento  date,
  estado             text          NOT NULL DEFAULT 'pendiente',
  creado_en          timestamptz   NOT NULL DEFAULT now(),
  actualizado_en     timestamptz   NOT NULL DEFAULT now(),

  CONSTRAINT cargos_moneda_valida CHECK (moneda IN ('USD', 'EUR')),
  CONSTRAINT cargos_estado_valido CHECK (estado IN ('pendiente', 'parcial', 'pagado', 'anulado')),
  CONSTRAINT cargos_monto_positivo CHECK (monto_base > 0),
  CONSTRAINT cargos_descuento_coherente CHECK (descuento_base >= 0 AND monto_base = monto_bruto_base - descuento_base),
  CONSTRAINT cargos_pagado_en_rango CHECK (monto_pagado_base >= 0 AND monto_pagado_base <= monto_base),
  -- Un jugador no puede recibir dos veces el mismo concepto en el mismo periodo.
  CONSTRAINT cargos_unico_por_periodo UNIQUE (miembro_id, concepto_id, periodo)
);
CREATE INDEX IF NOT EXISTS cargos_club_estado_idx ON cargos(club_id, estado);
CREATE INDEX IF NOT EXISTS cargos_miembro_idx ON cargos(miembro_id, estado);
CREATE INDEX IF NOT EXISTS cargos_vencimiento_idx ON cargos(club_id, fecha_vencimiento) WHERE fecha_vencimiento IS NOT NULL;

DROP TRIGGER IF EXISTS cargos_actualizado_en ON cargos;
CREATE TRIGGER cargos_actualizado_en
  BEFORE UPDATE ON cargos
  FOR EACH ROW EXECUTE FUNCTION set_actualizado_en();

-- ---------------------------------------------------------------------------
-- 6. Pagos reportados y su reparto entre cargos
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pagos (
  id                     uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id                uuid          NOT NULL REFERENCES clubes(id) ON DELETE CASCADE,
  miembro_id             uuid          NOT NULL REFERENCES miembros_club(id) ON DELETE CASCADE,
  registrado_por         uuid          REFERENCES usuarios(id) ON DELETE SET NULL,
  metodo                 text          NOT NULL,
  moneda_pago            text          NOT NULL,
  monto_pagado           numeric(14,2) NOT NULL,
  moneda_base            text          NOT NULL,
  tasa_aplicada          numeric(18,6) NOT NULL DEFAULT 1,
  monto_base             numeric(12,2) NOT NULL,
  referencia             text,
  fecha_pago             date          NOT NULL DEFAULT CURRENT_DATE,
  comprobante_archivo_id uuid          REFERENCES archivos(id) ON DELETE SET NULL,
  cargo_ids_sugeridos    uuid[]        NOT NULL DEFAULT '{}',
  estado                 text          NOT NULL DEFAULT 'pendiente',
  motivo_rechazo         text,
  verificado_por         uuid          REFERENCES usuarios(id) ON DELETE SET NULL,
  verificado_en          timestamptz,
  notas                  text,
  creado_en              timestamptz   NOT NULL DEFAULT now(),
  actualizado_en         timestamptz   NOT NULL DEFAULT now(),

  CONSTRAINT pagos_metodo_valido CHECK (metodo IN ('pago_movil', 'transferencia', 'zelle', 'efectivo', 'otro')),
  CONSTRAINT pagos_moneda_pago_valida CHECK (moneda_pago IN ('VES', 'USD', 'EUR')),
  CONSTRAINT pagos_moneda_base_valida CHECK (moneda_base IN ('USD', 'EUR')),
  CONSTRAINT pagos_monto_positivo CHECK (monto_pagado > 0 AND monto_base > 0),
  CONSTRAINT pagos_tasa_positiva CHECK (tasa_aplicada > 0),
  CONSTRAINT pagos_estado_valido CHECK (estado IN ('pendiente', 'aprobado', 'rechazado')),
  CONSTRAINT pagos_rechazo_con_motivo CHECK (estado <> 'rechazado' OR (motivo_rechazo IS NOT NULL AND btrim(motivo_rechazo) <> ''))
);
CREATE INDEX IF NOT EXISTS pagos_club_estado_idx ON pagos(club_id, estado, fecha_pago DESC);
CREATE INDEX IF NOT EXISTS pagos_miembro_idx ON pagos(miembro_id, creado_en DESC);

DROP TRIGGER IF EXISTS pagos_actualizado_en ON pagos;
CREATE TRIGGER pagos_actualizado_en
  BEFORE UPDATE ON pagos
  FOR EACH ROW EXECUTE FUNCTION set_actualizado_en();

-- Reparto de un pago aprobado entre cargos (en moneda base).
CREATE TABLE IF NOT EXISTS pago_aplicaciones (
  pago_id    uuid          NOT NULL REFERENCES pagos(id) ON DELETE CASCADE,
  cargo_id   uuid          NOT NULL REFERENCES cargos(id) ON DELETE CASCADE,
  monto_base numeric(12,2) NOT NULL,
  creado_en  timestamptz   NOT NULL DEFAULT now(),

  PRIMARY KEY (pago_id, cargo_id),
  CONSTRAINT aplicaciones_monto_positivo CHECK (monto_base > 0)
);
CREATE INDEX IF NOT EXISTS pago_aplicaciones_cargo_idx ON pago_aplicaciones(cargo_id);

-- ---------------------------------------------------------------------------
-- 7. Gastos del club
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gastos_club (
  id                     uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id                uuid          NOT NULL REFERENCES clubes(id) ON DELETE CASCADE,
  concepto               text          NOT NULL,
  categoria_gasto        text          NOT NULL DEFAULT 'otro',
  moneda                 text          NOT NULL,
  monto                  numeric(14,2) NOT NULL,
  moneda_base            text          NOT NULL,
  tasa_aplicada          numeric(18,6) NOT NULL DEFAULT 1,
  monto_base             numeric(12,2) NOT NULL,
  fecha_gasto            date          NOT NULL DEFAULT CURRENT_DATE,
  comprobante_archivo_id uuid          REFERENCES archivos(id) ON DELETE SET NULL,
  notas                  text,
  anulado                boolean       NOT NULL DEFAULT false,
  registrado_por         uuid          REFERENCES usuarios(id) ON DELETE SET NULL,
  creado_en              timestamptz   NOT NULL DEFAULT now(),
  actualizado_en         timestamptz   NOT NULL DEFAULT now(),

  CONSTRAINT gastos_concepto_no_vacio CHECK (btrim(concepto) <> ''),
  CONSTRAINT gastos_categoria_valida CHECK (categoria_gasto IN ('arbitraje', 'uniformes', 'cancha', 'transporte', 'torneo', 'otro')),
  CONSTRAINT gastos_moneda_valida CHECK (moneda IN ('VES', 'USD', 'EUR')),
  CONSTRAINT gastos_moneda_base_valida CHECK (moneda_base IN ('USD', 'EUR')),
  CONSTRAINT gastos_monto_positivo CHECK (monto > 0 AND monto_base > 0),
  CONSTRAINT gastos_tasa_positiva CHECK (tasa_aplicada > 0)
);
CREATE INDEX IF NOT EXISTS gastos_club_fecha_idx ON gastos_club(club_id, fecha_gasto DESC);

DROP TRIGGER IF EXISTS gastos_club_actualizado_en ON gastos_club;
CREATE TRIGGER gastos_club_actualizado_en
  BEFORE UPDATE ON gastos_club
  FOR EACH ROW EXECUTE FUNCTION set_actualizado_en();

-- ---------------------------------------------------------------------------
-- 8. Auditoría de acciones sobre dinero
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS registros_auditoria (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id     uuid        NOT NULL REFERENCES clubes(id) ON DELETE CASCADE,
  usuario_id  uuid        REFERENCES usuarios(id) ON DELETE SET NULL,
  accion      text        NOT NULL,
  entidad     text        NOT NULL,
  entidad_id  uuid,
  detalle     jsonb       NOT NULL DEFAULT '{}'::jsonb,
  creado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auditoria_club_idx ON registros_auditoria(club_id, creado_en DESC);
CREATE INDEX IF NOT EXISTS auditoria_entidad_idx ON registros_auditoria(entidad, entidad_id);

-- ---------------------------------------------------------------------------
-- 9. Archivos: nuevos propósitos para comprobantes de gastos
-- ---------------------------------------------------------------------------
ALTER TABLE archivos DROP CONSTRAINT IF EXISTS archivos_proposito_valido;
ALTER TABLE archivos
  ADD CONSTRAINT archivos_proposito_valido CHECK (proposito IN (
    'avatar', 'cedula_frontal', 'cedula_trasera', 'partida_nacimiento', 'logo_club', 'general',
    'documento_jugador', 'comprobante_pago', 'alineacion_imagen', 'foto_jugador', 'comprobante_gasto'
  ));

-- ---------------------------------------------------------------------------
-- 10. Datos iniciales: configuración y concepto «Mensualidad» predefinido (editable) para clubes existentes
-- ---------------------------------------------------------------------------
INSERT INTO configuracion_cobros_club (club_id)
SELECT id FROM clubes
ON CONFLICT (club_id) DO NOTHING;

INSERT INTO conceptos_pago (club_id, nombre, descripcion, tipo, monto_base, frecuencia, dia_emision,
                            vencimiento_modo, vencimiento_valor, alcance, es_sistema)
SELECT id, 'Mensualidad', 'Cuota mensual de los jugadores del club', 'mensualidad', 0, 'mensual', 1,
       'dia_fijo', 5, 'club', true
FROM clubes
ON CONFLICT DO NOTHING;

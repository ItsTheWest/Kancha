import { sql } from 'drizzle-orm';
import {
  boolean,
  customType,
  date,
  integer,
  jsonb,
  numeric,
  pgTable,
  smallint,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

// Este archivo refleja las migraciones SQL (el SQL manda). Se usa solo para consultas tipadas.

const citext = customType<{ data: string }>({
  dataType() {
    return 'citext';
  },
});

export const usuarios = pgTable('usuarios', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  codigoPublico: text('codigo_publico').notNull().unique().default(sql`generar_codigo_publico()`),
  correo: citext('correo').notNull().unique(),
  telefono: text('telefono'),
  cedula: text('cedula').unique(),
  rol: text('rol', { enum: ['jugador', 'propietario'] }),
  deporte: text('deporte'),
  nombres: text('nombres').notNull(),
  apellidos: text('apellidos').notNull(),
  avatarUrl: text('avatar_url'),
  fechaNacimiento: date('fecha_nacimiento'),
  genero: text('genero'),
  esMenor: boolean('es_menor').notNull().default(false),
  estadoVerificacion: text('estado_verificacion', {
    enum: ['no_verificado', 'pendiente', 'verificado', 'rechazado'],
  })
    .notNull()
    .default('no_verificado'),
  tipoVerificacion: text('tipo_verificacion', { enum: ['propia', 'representante'] }),
  verificadoEn: timestamp('verificado_en', { withTimezone: true }),
  correoVerificadoEn: timestamp('correo_verificado_en', { withTimezone: true }),
  estado: text('estado', { enum: ['activo', 'suspendido'] }).notNull().default('activo'),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
});

export const credencialesAcceso = pgTable(
  'credenciales_acceso',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    tipo: text('tipo', { enum: ['password', 'google', 'otp'] }).notNull(),
    passwordHash: text('password_hash'),
    googleSub: text('google_sub').unique(),
    ultimoAccesoEn: timestamp('ultimo_acceso_en', { withTimezone: true }),
    creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
    actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('credenciales_unica_por_tipo').on(t.usuarioId, t.tipo)],
);

export const tokensVerificacion = pgTable('tokens_verificacion', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  usuarioId: uuid('usuario_id')
    .notNull()
    .references(() => usuarios.id, { onDelete: 'cascade' }),
  proposito: text('proposito', { enum: ['verificar_correo', 'restablecer_password'] }).notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiraEn: timestamp('expira_en', { withTimezone: true }).notNull(),
  usadoEn: timestamp('usado_en', { withTimezone: true }),
  intentos: integer('intentos').notNull().default(0),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
});

// Una fila por refresh token: un inicio de sesión abre una familia y cada refresco
// añade una generación. Los índices (incluido el parcial de "vigente por familia")
// los declara el SQL de la migración 003.
export const sesiones = pgTable('sesiones', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  usuarioId: uuid('usuario_id')
    .notNull()
    .references(() => usuarios.id, { onDelete: 'cascade' }),
  familiaId: uuid('familia_id').notNull(),
  refreshTokenHash: text('refresh_token_hash').notNull().unique(),
  generacion: integer('generacion').notNull().default(1),
  // La autorreferencia necesita el tipo explícito para cortar el ciclo de inferencia.
  reemplazadaPorId: uuid('reemplazada_por_id').references((): AnyPgColumn => sesiones.id, {
    onDelete: 'set null',
  }),
  rotadaEn: timestamp('rotada_en', { withTimezone: true }),
  revocadaEn: timestamp('revocada_en', { withTimezone: true }),
  motivoRevocacion: text('motivo_revocacion', {
    enum: [
      'cierre_sesion',
      'cierre_todas',
      'reuso_detectado',
      'password_cambiada',
      'cuenta_suspendida',
    ],
  }),
  expiraEn: timestamp('expira_en', { withTimezone: true }).notNull(),
  familiaExpiraEn: timestamp('familia_expira_en', { withTimezone: true }).notNull(),
  ultimoUsoEn: timestamp('ultimo_uso_en', { withTimezone: true }),
  ip: text('ip'),
  agenteUsuario: text('agente_usuario'),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
});

// ============================================================================
// Fase 1: Clubes, Roles, Categorías y Miembros
// ============================================================================

export const clubes = pgTable('clubes', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  slug: text('slug').notNull().unique(),
  nombre: text('nombre').notNull(),
  deporte: text('deporte').notNull().default('futbol'),
  ciudad: text('ciudad'),
  logoUrl: text('logo_url'),
  colorPrimario: text('color_primario').notNull().default('#3ecf8e'),
  colorSecundario: text('color_secundario').notNull().default('#1f7a52'),
  colorAcento: text('color_acento').notNull().default('#6ef0b0'),
  colorFondo: text('color_fondo').notNull().default('#0b0f14'),
  creadorId: uuid('creador_id')
    .notNull()
    .references(() => usuarios.id, { onDelete: 'restrict' }),
  estado: text('estado', { enum: ['activo', 'suspendido', 'archivado'] }).notNull().default('activo'),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
});

export const rolesClub = pgTable(
  'roles_club',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    clubId: uuid('club_id')
      .notNull()
      .references(() => clubes.id, { onDelete: 'cascade' }),
    nombre: text('nombre').notNull(),
    descripcion: text('descripcion'),
    esSistema: boolean('es_sistema').notNull().default(false),
    creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
    actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('roles_club_unico_por_club').on(t.clubId, t.nombre)],
);

export const categorias = pgTable(
  'categorias',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    clubId: uuid('club_id')
      .notNull()
      .references(() => clubes.id, { onDelete: 'cascade' }),
    nombre: text('nombre').notNull(),
    descripcion: text('descripcion'),
    creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
    actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('categorias_unica_por_club').on(t.clubId, t.nombre)],
);

export const miembrosClub = pgTable(
  'miembros_club',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    clubId: uuid('club_id')
      .notNull()
      .references(() => clubes.id, { onDelete: 'cascade' }),
    usuarioId: uuid('usuario_id').references(() => usuarios.id, { onDelete: 'cascade' }),
    categoriaId: uuid('categoria_id').references(() => categorias.id, { onDelete: 'set null' }),
    numeroCamiseta: integer('numero_camiseta'),
    posicion: text('posicion'),
    nombres: text('nombres'),
    apellidos: text('apellidos'),
    fechaNacimiento: date('fecha_nacimiento'),
    telefonoContacto: text('telefono_contacto'),
    cedulaReferencia: text('cedula_referencia'),
    codigoVinculacion: text('codigo_vinculacion'),
    fotoArchivoId: uuid('foto_archivo_id').references((): AnyPgColumn => archivos.id, { onDelete: 'set null' }),
    estado: text('estado', { enum: ['activo', 'invitado', 'inactivo', 'suspendido'] }).notNull().default('activo'),
    creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
    actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
  },
);

export const miembroRoles = pgTable(
  'miembro_roles',
  {
    miembroId: uuid('miembro_id')
      .notNull()
      .references(() => miembrosClub.id, { onDelete: 'cascade' }),
    rolId: uuid('rol_id')
      .notNull()
      .references(() => rolesClub.id, { onDelete: 'cascade' }),
    asignadoEn: timestamp('asignado_en', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.miembroId, t.rolId] })],
);

// ============================================================================
// Verificación de Identidad, Representantes y Archivos (Fase 1A)
// ============================================================================

export const representantesLegales = pgTable('representantes_legales', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  atletaId: uuid('atleta_id')
    .notNull()
    .unique()
    .references(() => usuarios.id, { onDelete: 'cascade' }),
  nombres: text('nombres').notNull(),
  apellidos: text('apellidos').notNull(),
  cedula: text('cedula').notNull(),
  telefono: text('telefono').notNull(),
  documentoMenorUrl: text('documento_menor_url'),
  documentoRepresentanteFrontalUrl: text('documento_representante_frontal_url'),
  documentoRepresentanteTraseroUrl: text('documento_representante_trasero_url'),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
});

export const verificacionesIdentidad = pgTable('verificaciones_identidad', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  usuarioId: uuid('usuario_id')
    .notNull()
    .references(() => usuarios.id, { onDelete: 'cascade' }),
  tipo: text('tipo', { enum: ['cedula_adulto', 'menor_representado'] }).notNull(),
  documentoFrontalUrl: text('documento_frontal_url').notNull(),
  documentoTraseroUrl: text('documento_trasero_url'),
  datosExtraidos: jsonb('datos_extraidos').notNull().default(sql`'{}'::jsonb`),
  estado: text('estado', { enum: ['pendiente', 'aprobado', 'rechazado'] })
    .notNull()
    .default('aprobado'),
  motivoRechazo: text('motivo_rechazo'),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
});

export const archivos = pgTable('archivos', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  usuarioId: uuid('usuario_id')
    .notNull()
    .references(() => usuarios.id, { onDelete: 'cascade' }),
  clave: text('clave').notNull().unique(),
  urlPublica: text('url_publica').notNull(),
  tipoMime: text('tipo_mime').notNull(),
  tamanoBytes: integer('tamano_bytes').notNull(),
  proposito: text('proposito').notNull(),
  hashSha256: text('hash_sha256'),
  datosOcr: jsonb('datos_ocr').$type<DatosOcr>(),
  clubId: uuid('club_id').references(() => clubes.id, { onDelete: 'cascade' }),
  miembroId: uuid('miembro_id').references(() => miembrosClub.id, { onDelete: 'cascade' }),
  carpeta: text('carpeta', { enum: ['documentos', 'comprobantes'] }),
  nombreOriginal: text('nombre_original'),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
});

export interface DatosOcr {
  // Números de cédula (solo dígitos) leídos en la imagen.
  cedulas: string[];
  // Confianza media de Tesseract (0-100).
  confianza: number;
}

// ============================================================================
// Fase 3: Alineaciones y Formaciones Tácticas
// ============================================================================

export const alineaciones = pgTable('alineaciones', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  clubId: uuid('club_id')
    .notNull()
    .references(() => clubes.id, { onDelete: 'cascade' }),
  categoriaId: uuid('categoria_id').references(() => categorias.id, { onDelete: 'set null' }),
  nombre: text('nombre').notNull(),
  esquema: text('esquema').notNull().default('4-3-3'),
  deporte: text('deporte').notNull().default('futbol'),
  notas: text('notas'),
  esPrincipal: boolean('es_principal').notNull().default(false),
  creadoPor: uuid('creado_por').references(() => usuarios.id, { onDelete: 'set null' }),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
});

export const alineacionJugadores = pgTable(
  'alineacion_jugadores',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    alineacionId: uuid('alineacion_id')
      .notNull()
      .references(() => alineaciones.id, { onDelete: 'cascade' }),
    miembroId: uuid('miembro_id')
      .notNull()
      .references(() => miembrosClub.id, { onDelete: 'cascade' }),
    rolConvocatoria: text('rol_convocatoria', { enum: ['titular', 'suplente'] })
      .notNull()
      .default('titular'),
    posicionTactica: text('posicion_tactica').notNull().default('JUG'),
    posX: integer('pos_x').notNull().default(50),
    posY: integer('pos_y').notNull().default(50),
    orden: integer('orden').notNull().default(0),
    esCapitan: boolean('es_capitan').notNull().default(false),
  },
  (t) => [unique('alineacion_jugadores_unico_miembro').on(t.alineacionId, t.miembroId)],
);

// ============================================================================
// Pagos: configuración, tasas, conceptos, cargos, pagos parciales y gastos (migración 013)
// ============================================================================

export type MonedaBase = 'USD' | 'EUR';
export type MonedaPago = 'VES' | 'USD' | 'EUR';
export type MetodoPago = 'pago_movil' | 'transferencia' | 'zelle' | 'efectivo' | 'otro';

export const configuracionCobrosClub = pgTable('configuracion_cobros_club', {
  clubId: uuid('club_id')
    .primaryKey()
    .references(() => clubes.id, { onDelete: 'cascade' }),
  monedaCobro: text('moneda_cobro').$type<MonedaBase>().notNull().default('USD'),
  tipoTasa: text('tipo_tasa').$type<'bcv' | 'personalizada'>().notNull().default('bcv'),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
});

export const tasasCambio = pgTable('tasas_cambio', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  clubId: uuid('club_id').references(() => clubes.id, { onDelete: 'cascade' }),
  moneda: text('moneda').$type<MonedaBase>().notNull(),
  fuente: text('fuente').$type<'oficial' | 'personalizada'>().notNull(),
  nombre: text('nombre'),
  compra: numeric('compra', { precision: 18, scale: 6 }),
  venta: numeric('venta', { precision: 18, scale: 6 }),
  promedio: numeric('promedio', { precision: 18, scale: 6 }).notNull(),
  vigenteDesde: timestamp('vigente_desde', { withTimezone: true }).notNull(),
  obtenidaEn: timestamp('obtenida_en', { withTimezone: true }).notNull().defaultNow(),
  creadoPor: uuid('creado_por').references(() => usuarios.id, { onDelete: 'set null' }),
});

export const cuentasCobro = pgTable('cuentas_cobro', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  clubId: uuid('club_id')
    .notNull()
    .references(() => clubes.id, { onDelete: 'cascade' }),
  metodo: text('metodo').$type<MetodoPago>().notNull(),
  titular: text('titular').notNull(),
  banco: text('banco'),
  identificador: text('identificador').notNull(),
  documentoTitular: text('documento_titular'),
  instrucciones: text('instrucciones'),
  activa: boolean('activa').notNull().default(true),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
});

export type Frecuencia = 'unico' | 'semanal' | 'mensual' | 'trimestral' | 'anual';
export type ModoVencimiento = 'ninguno' | 'dia_fijo' | 'dias_despues' | 'fecha_fija';
export type TipoConcepto = 'mensualidad' | 'inscripcion' | 'uniforme' | 'arbitraje' | 'torneo' | 'otro';

export const conceptosPago = pgTable('conceptos_pago', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  clubId: uuid('club_id')
    .notNull()
    .references(() => clubes.id, { onDelete: 'cascade' }),
  nombre: text('nombre').notNull(),
  descripcion: text('descripcion'),
  tipo: text('tipo').$type<TipoConcepto>().notNull().default('otro'),
  montoBase: numeric('monto_base', { precision: 12, scale: 2 }).notNull().default('0'),
  frecuencia: text('frecuencia').$type<Frecuencia>().notNull().default('unico'),
  diaEmision: smallint('dia_emision'),
  vencimientoModo: text('vencimiento_modo').$type<ModoVencimiento>().notNull().default('ninguno'),
  vencimientoValor: smallint('vencimiento_valor'),
  vencimientoFecha: date('vencimiento_fecha'),
  alcance: text('alcance').$type<'club' | 'categoria' | 'jugadores'>().notNull().default('club'),
  categoriaId: uuid('categoria_id').references(() => categorias.id, { onDelete: 'set null' }),
  activo: boolean('activo').notNull().default(true),
  esSistema: boolean('es_sistema').notNull().default(false),
  creadoPor: uuid('creado_por').references(() => usuarios.id, { onDelete: 'set null' }),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
});

export const conceptoDestinatarios = pgTable(
  'concepto_destinatarios',
  {
    conceptoId: uuid('concepto_id')
      .notNull()
      .references(() => conceptosPago.id, { onDelete: 'cascade' }),
    miembroId: uuid('miembro_id')
      .notNull()
      .references(() => miembrosClub.id, { onDelete: 'cascade' }),
    descuentoTipo: text('descuento_tipo').$type<'ninguno' | 'porcentaje' | 'monto' | 'fijo'>().notNull().default('ninguno'),
    descuentoValor: numeric('descuento_valor', { precision: 12, scale: 2 }).notNull().default('0'),
    motivo: text('motivo'),
    creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.conceptoId, t.miembroId] })],
);

export type EstadoCargo = 'pendiente' | 'parcial' | 'pagado' | 'anulado';

export const cargos = pgTable(
  'cargos',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    clubId: uuid('club_id')
      .notNull()
      .references(() => clubes.id, { onDelete: 'cascade' }),
    conceptoId: uuid('concepto_id')
      .notNull()
      .references(() => conceptosPago.id, { onDelete: 'restrict' }),
    miembroId: uuid('miembro_id')
      .notNull()
      .references(() => miembrosClub.id, { onDelete: 'cascade' }),
    descripcion: text('descripcion').notNull(),
    periodo: text('periodo').notNull(),
    moneda: text('moneda').$type<MonedaBase>().notNull(),
    montoBrutoBase: numeric('monto_bruto_base', { precision: 12, scale: 2 }).notNull(),
    descuentoBase: numeric('descuento_base', { precision: 12, scale: 2 }).notNull().default('0'),
    montoBase: numeric('monto_base', { precision: 12, scale: 2 }).notNull(),
    montoPagadoBase: numeric('monto_pagado_base', { precision: 12, scale: 2 }).notNull().default('0'),
    emitidoEn: date('emitido_en').notNull().defaultNow(),
    fechaVencimiento: date('fecha_vencimiento'),
    notaAjuste: text('nota_ajuste'),
    estado: text('estado').$type<EstadoCargo>().notNull().default('pendiente'),
    creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
    actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('cargos_unico_por_periodo').on(t.miembroId, t.conceptoId, t.periodo)],
);

export type EstadoPago = 'pendiente' | 'aprobado' | 'rechazado';

export const pagos = pgTable('pagos', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  clubId: uuid('club_id')
    .notNull()
    .references(() => clubes.id, { onDelete: 'cascade' }),
  miembroId: uuid('miembro_id')
    .notNull()
    .references(() => miembrosClub.id, { onDelete: 'cascade' }),
  registradoPor: uuid('registrado_por').references(() => usuarios.id, { onDelete: 'set null' }),
  metodo: text('metodo').$type<MetodoPago>().notNull(),
  monedaPago: text('moneda_pago').$type<MonedaPago>().notNull(),
  montoPagado: numeric('monto_pagado', { precision: 14, scale: 2 }).notNull(),
  monedaBase: text('moneda_base').$type<MonedaBase>().notNull(),
  tasaAplicada: numeric('tasa_aplicada', { precision: 18, scale: 6 }).notNull().default('1'),
  montoBase: numeric('monto_base', { precision: 12, scale: 2 }).notNull(),
  referencia: text('referencia'),
  fechaPago: date('fecha_pago').notNull().defaultNow(),
  comprobanteArchivoId: uuid('comprobante_archivo_id').references((): AnyPgColumn => archivos.id, {
    onDelete: 'set null',
  }),
  cargoIdsSugeridos: uuid('cargo_ids_sugeridos').array().notNull().default(sql`'{}'`),
  estado: text('estado').$type<EstadoPago>().notNull().default('pendiente'),
  motivoRechazo: text('motivo_rechazo'),
  verificadoPor: uuid('verificado_por').references(() => usuarios.id, { onDelete: 'set null' }),
  verificadoEn: timestamp('verificado_en', { withTimezone: true }),
  notas: text('notas'),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
});

export const pagoAplicaciones = pgTable(
  'pago_aplicaciones',
  {
    pagoId: uuid('pago_id')
      .notNull()
      .references(() => pagos.id, { onDelete: 'cascade' }),
    cargoId: uuid('cargo_id')
      .notNull()
      .references(() => cargos.id, { onDelete: 'cascade' }),
    montoBase: numeric('monto_base', { precision: 12, scale: 2 }).notNull(),
    creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.pagoId, t.cargoId] })],
);

export type CategoriaGasto = 'arbitraje' | 'uniformes' | 'cancha' | 'transporte' | 'torneo' | 'otro';

export const gastosClub = pgTable('gastos_club', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  clubId: uuid('club_id')
    .notNull()
    .references(() => clubes.id, { onDelete: 'cascade' }),
  concepto: text('concepto').notNull(),
  categoriaGasto: text('categoria_gasto').$type<CategoriaGasto>().notNull().default('otro'),
  moneda: text('moneda').$type<MonedaPago>().notNull(),
  monto: numeric('monto', { precision: 14, scale: 2 }).notNull(),
  monedaBase: text('moneda_base').$type<MonedaBase>().notNull(),
  tasaAplicada: numeric('tasa_aplicada', { precision: 18, scale: 6 }).notNull().default('1'),
  montoBase: numeric('monto_base', { precision: 12, scale: 2 }).notNull(),
  fechaGasto: date('fecha_gasto').notNull().defaultNow(),
  comprobanteArchivoId: uuid('comprobante_archivo_id').references((): AnyPgColumn => archivos.id, {
    onDelete: 'set null',
  }),
  notas: text('notas'),
  anulado: boolean('anulado').notNull().default(false),
  registradoPor: uuid('registrado_por').references(() => usuarios.id, { onDelete: 'set null' }),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
});

export const registrosAuditoria = pgTable('registros_auditoria', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  clubId: uuid('club_id')
    .notNull()
    .references(() => clubes.id, { onDelete: 'cascade' }),
  usuarioId: uuid('usuario_id').references(() => usuarios.id, { onDelete: 'set null' }),
  accion: text('accion').notNull(),
  entidad: text('entidad').notNull(),
  entidadId: uuid('entidad_id'),
  detalle: jsonb('detalle').$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
});

// ============================================================================
// Torneos (Competencias, equipos existentes/temporales, fixture y llaves)
// ============================================================================

export type ModalidadTorneo = 'liga' | 'eliminatoria' | 'grupos_eliminatoria';
export type EstadoTorneo = 'borrador' | 'inscripcion' | 'en_curso' | 'finalizado';
export type FasePartido =
  | 'liga'
  | 'grupos'
  | 'dieciseisavos'
  | 'octavos'
  | 'cuartos'
  | 'semis'
  | 'tercer_puesto'
  | 'final';
export type EstadoPartido = 'programado' | 'en_juego' | 'finalizado' | 'suspendido';
export type CriterioDesempate = 'puntos' | 'diferencia' | 'favor' | 'directo';

export interface JugadorTemporalTorneo {
  nombre: string;
  dorsal?: number;
  posicion?: string;
}

export interface DetalleMarcadorTorneo {
  penalesLocal?: number;
  penalesVisita?: number;
  sets?: Array<{ local: number; visita: number }>;
  notas?: string;
}

export const torneos = pgTable('torneos', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  clubOrganizadorId: uuid('club_organizador_id')
    .notNull()
    .references(() => clubes.id, { onDelete: 'cascade' }),
  nombre: text('nombre').notNull(),
  descripcion: text('descripcion'),
  deporte: text('deporte').notNull().default('futbol'),
  modalidad: text('modalidad').$type<ModalidadTorneo>().notNull(),
  cantidadEquipos: smallint('cantidad_equipos').notNull(),
  numGrupos: smallint('num_grupos'),
  clasificanPorGrupo: smallint('clasifican_por_grupo'),
  idaYVuelta: boolean('ida_y_vuelta').notNull().default(false),
  tercerPuesto: boolean('tercer_puesto').notNull().default(false),
  ptsVictoria: smallint('pts_victoria').notNull().default(3),
  ptsEmpate: smallint('pts_empate').notNull().default(1),
  ptsDerrota: smallint('pts_derrota').notNull().default(0),
  criteriosDesempate: text('criterios_desempate')
    .array()
    .$type<CriterioDesempate[]>()
    .notNull()
    .default(sql`ARRAY['puntos', 'diferencia', 'favor', 'directo']::text[]`),
  estado: text('estado').$type<EstadoTorneo>().notNull().default('borrador'),
  fechaInicio: date('fecha_inicio'),
  creadoPor: uuid('creado_por').references(() => usuarios.id, { onDelete: 'set null' }),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
});

export const torneoEquipos = pgTable('torneo_equipos', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  torneoId: uuid('torneo_id')
    .notNull()
    .references(() => torneos.id, { onDelete: 'cascade' }),
  esTemporal: boolean('es_temporal').notNull().default(false),
  clubId: uuid('club_id').references(() => clubes.id, { onDelete: 'set null' }),
  categoriaId: uuid('categoria_id').references(() => categorias.id, { onDelete: 'set null' }),
  nombre: text('nombre').notNull(),
  siglas: text('siglas'),
  colorPrimario: text('color_primario').notNull().default('#3ecf8e'),
  logoUrl: text('logo_url'),
  contactoDelegado: text('contacto_delegado'),
  grupo: text('grupo'),
  semilla: smallint('semilla'),
  jugadoresTemporales: jsonb('jugadores_temporales')
    .$type<JugadorTemporalTorneo[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
});

export const torneoPartidos = pgTable('torneo_partidos', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  torneoId: uuid('torneo_id')
    .notNull()
    .references(() => torneos.id, { onDelete: 'cascade' }),
  fase: text('fase').$type<FasePartido>().notNull(),
  grupo: text('grupo'),
  jornada: smallint('jornada').notNull().default(1),
  ordenLlave: smallint('orden_llave'),
  localEquipoId: uuid('local_equipo_id').references(() => torneoEquipos.id, { onDelete: 'set null' }),
  visitaEquipoId: uuid('visita_equipo_id').references(() => torneoEquipos.id, { onDelete: 'set null' }),
  siguientePartidoId: uuid('siguiente_partido_id').references((): AnyPgColumn => torneoPartidos.id, {
    onDelete: 'set null',
  }),
  slotSiguiente: text('slot_siguiente', { enum: ['local', 'visita'] }),
  origenLocalTexto: text('origen_local_texto'),
  origenVisitaTexto: text('origen_visita_texto'),
  marcadorLocal: integer('marcador_local'),
  marcadorVisita: integer('marcador_visita'),
  detalleMarcador: jsonb('detalle_marcador')
    .$type<DetalleMarcadorTorneo>()
    .notNull()
    .default(sql`'{}'::jsonb`),
  ganadorEquipoId: uuid('ganador_equipo_id').references(() => torneoEquipos.id, { onDelete: 'set null' }),
  esBye: boolean('es_bye').notNull().default(false),
  fechaHora: timestamp('fecha_hora', { withTimezone: true }),
  cancha: text('cancha'),
  estado: text('estado').$type<EstadoPartido>().notNull().default('programado'),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
  actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
});

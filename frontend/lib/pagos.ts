// Tipos y utilidades compartidas del módulo de pagos (servidor y cliente).

export type MonedaBase = 'USD' | 'EUR';
export type MonedaPago = 'VES' | 'USD' | 'EUR';
export type MetodoPago = 'pago_movil' | 'transferencia' | 'zelle' | 'efectivo' | 'otro';
export type Frecuencia = 'unico' | 'semanal' | 'mensual' | 'trimestral' | 'anual';
export type ModoVencimiento = 'ninguno' | 'dia_fijo' | 'dias_despues' | 'fecha_fija';
export type EstadoPago = 'pendiente' | 'aprobado' | 'rechazado';
export type EstadoCargo = 'pendiente' | 'parcial' | 'pagado' | 'anulado';
export type AlcanceConcepto = 'club' | 'categoria' | 'jugadores';
export type CategoriaGasto = 'arbitraje' | 'uniformes' | 'cancha' | 'transporte' | 'torneo' | 'otro';

export interface Pagina<T> {
  items: T[];
  total: number;
  pagina: number;
  porPagina: number;
}

export interface TasaEfectiva {
  moneda: MonedaBase;
  promedio: number;
  fuente: 'oficial' | 'personalizada';
  vigenteDesde: string;
}

export interface ResumenTasas {
  monedaCobro: MonedaBase;
  tipoTasa: 'bcv' | 'personalizada';
  tasaVigente: TasaEfectiva | null;
  oficiales: { USD: TasaEfectiva | null; EUR: TasaEfectiva | null };
  personalizada: { promedio: number; vigenteDesde: string } | null;
  desactualizada: boolean;
  sinTasa: boolean;
}

export interface CuentaCobro {
  id: string;
  metodo: MetodoPago;
  titular: string;
  banco: string | null;
  identificador: string;
  documentoTitular: string | null;
  instrucciones: string | null;
  activa: boolean;
}

export interface ConceptoPago {
  id: string;
  nombre: string;
  descripcion: string | null;
  tipo: 'mensualidad' | 'inscripcion' | 'uniforme' | 'arbitraje' | 'torneo' | 'otro';
  montoBase: number;
  frecuencia: Frecuencia;
  diaEmision: number | null;
  vencimientoModo: ModoVencimiento;
  vencimientoValor: number | null;
  vencimientoFecha: string | null;
  alcance: AlcanceConcepto;
  categoriaId: string | null;
  categoriaNombre: string | null;
  activo: boolean;
  esSistema: boolean;
  totalCargos: number;
  totalDestinatarios: number;
}

export interface Destinatario {
  conceptoId: string;
  miembroId: string;
  descuentoTipo: 'ninguno' | 'porcentaje' | 'monto' | 'fijo';
  descuentoValor: number;
  motivo: string | null;
}

export interface CargoPago {
  id: string;
  miembroId: string;
  miembroNombre: string;
  categoriaNombre: string;
  conceptoId: string;
  conceptoNombre: string;
  conceptoFrecuencia?: Frecuencia;
  conceptoTipo?: ConceptoPago['tipo'];
  descripcion: string;
  periodo: string;
  moneda: MonedaBase;
  montoBrutoBase?: number;
  montoBase: number;
  descuentoBase: number;
  montoPagadoBase: number;
  saldoBase: number;
  emitidoEn: string;
  fechaVencimiento: string | null;
  notaAjuste: string | null;
  estado: EstadoCargo;
  vencido: boolean;
}

export interface PagoRegistro {
  id: string;
  miembroId: string;
  miembroNombre: string;
  categoriaNombre: string;
  metodo: MetodoPago;
  monedaPago: MonedaPago;
  montoPagado: number;
  monedaBase: MonedaBase;
  tasaAplicada: number;
  montoBase: number;
  referencia: string | null;
  fechaPago: string;
  estado: EstadoPago;
  motivoRechazo: string | null;
  notas: string | null;
  verificadoEn: string | null;
  creadoEn: string;
  comprobanteUrl: string | null;
  comprobanteTipo: string | null;
  aplicaciones: Array<{ cargoId: string; descripcion: string; monto: number }>;
}

export interface GastoClub {
  id: string;
  concepto: string;
  categoriaGasto: CategoriaGasto;
  moneda: MonedaPago;
  monto: number;
  monedaBase: MonedaBase;
  tasaAplicada: number;
  montoBase: number;
  fechaGasto: string;
  notas: string | null;
  anulado: boolean;
  comprobanteUrl: string | null;
  comprobanteTipo: string | null;
}

export interface EstadisticasPagos {
  mes: string;
  moneda: MonedaBase;
  tasa: { promedio: number; fuente: 'oficial' | 'personalizada'; vigenteDesde: string } | null;
  recaudado: number;
  porCobrar: number;
  vencido: number;
  cargosVencidos: number;
  pagosPorVerificar: number;
  montoPorVerificar: number;
  gastos: number;
  balance: number;
  emitido: number;
  cobranzaPorcentaje: number | null;
  equivalenteBs: { recaudado: number | null; porCobrar: number | null; vencido: number | null; gastos: number | null };
}

// ----------------------------------------------------------------------------
// Presentación
// ----------------------------------------------------------------------------

const SIMBOLO: Record<MonedaPago, string> = { USD: '$', EUR: '€', VES: 'Bs.' };

const formatoNumero = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatoTasa = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export function formatearMonto(monto: number, moneda: MonedaPago): string {
  const texto = formatoNumero.format(monto);
  return moneda === 'VES' ? `${texto} ${SIMBOLO.VES}` : `${SIMBOLO[moneda]} ${texto}`;
}

export const formatearTasa = (tasa: number): string => formatoTasa.format(tasa);

const formatoFecha = new Intl.DateTimeFormat('es-VE', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
const formatoFechaHora = new Intl.DateTimeFormat('es-VE', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Caracas',
});

/** 'YYYY-MM-DD' (fecha de calendario, sin zona) → '05 dic 2026'. */
export function formatearFechaCorta(fecha: string | null | undefined): string {
  if (!fecha) return '—';
  const d = new Date(`${fecha.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? '—' : formatoFecha.format(d);
}

export function formatearFechaHora(instante: string | null | undefined): string {
  if (!instante) return '—';
  const d = new Date(instante);
  return Number.isNaN(d.getTime()) ? '—' : formatoFechaHora.format(d);
}

export const hoyCaracas = (): string => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Caracas' });

export const ETIQUETA_METODO: Record<MetodoPago, string> = {
  pago_movil: 'Pago móvil',
  transferencia: 'Transferencia',
  zelle: 'Zelle',
  efectivo: 'Efectivo',
  otro: 'Otro',
};

export const ETIQUETA_FRECUENCIA: Record<Frecuencia, string> = {
  unico: 'Pago único',
  semanal: 'Semanal',
  mensual: 'Mensual',
  trimestral: 'Trimestral',
  anual: 'Anual',
};

const DIAS_SEMANA = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

export function describirFrecuencia(c: Pick<ConceptoPago, 'frecuencia' | 'diaEmision'>): string {
  const dia = c.diaEmision ?? 1;
  switch (c.frecuencia) {
    case 'unico':
      return 'Pago único';
    case 'semanal':
      return `Semanal · cada ${DIAS_SEMANA[Math.min(Math.max(dia, 1), 7)]}`;
    case 'mensual':
      return `Mensual · día ${dia}`;
    case 'trimestral':
      return `Trimestral · día ${dia}`;
    case 'anual':
      return `Anual · ${dia} de enero`;
  }
}

export function describirVencimiento(
  c: Pick<ConceptoPago, 'vencimientoModo' | 'vencimientoValor' | 'vencimientoFecha'>,
): string {
  if (c.vencimientoModo === 'ninguno') return 'Sin vencimiento';
  if (c.vencimientoModo === 'fecha_fija') {
    return c.vencimientoFecha ? `Vence el ${formatearFechaCorta(c.vencimientoFecha)}` : 'Fecha específica por definir';
  }
  if (c.vencimientoValor === null) return 'Sin vencimiento';
  if (c.vencimientoModo === 'dia_fijo') return `Vence el día ${c.vencimientoValor}`;
  return c.vencimientoValor === 0 ? 'Vence el mismo día' : `Vence a los ${c.vencimientoValor} días`;
}

export const ETIQUETA_ALCANCE: Record<AlcanceConcepto, string> = {
  club: 'Todo el club',
  categoria: 'Una categoría',
  jugadores: 'Jugadores elegidos',
};

export const ETIQUETA_CATEGORIA_GASTO: Record<CategoriaGasto, string> = {
  arbitraje: 'Arbitraje',
  uniformes: 'Uniformes',
  cancha: 'Cancha',
  transporte: 'Transporte',
  torneo: 'Torneo',
  otro: 'Otro',
};

const MESES_LARGO = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export function formatearPeriodoCargo(periodo: string, frecuencia?: Frecuencia): string {
  if (periodo === 'unico' || frecuencia === 'unico') return 'Cargo único';
  const mensual = /^(\d{4})-(\d{2})$/.exec(periodo);
  if (mensual) {
    const mes = Number(mensual[2]);
    const nombreMes = MESES_LARGO[mes - 1];
    if (nombreMes) return `${nombreMes} ${mensual[1]}`;
  }
  const semanal = /^(\d{4})-W(\d{2})$/.exec(periodo);
  if (semanal) return `Semana ${Number(semanal[2])} · ${semanal[1]}`;
  const trimestral = /^(\d{4})-T(\d)$/.exec(periodo);
  if (trimestral) return `Trimestre ${trimestral[2]} · ${trimestral[1]}`;
  if (/^\d{4}$/.test(periodo)) return `Año ${periodo}`;
  return periodo;
}

export function resolverTasaPago(params: {
  monedaPago: MonedaPago;
  monedaBase: MonedaBase;
  tasaBaseEnBs: number | null;
  oficiales: { USD: number | null; EUR: number | null };
  tasaManual?: number;
}): number | null {
  const { monedaPago, monedaBase, tasaBaseEnBs, oficiales, tasaManual } = params;
  if (monedaPago === monedaBase) return 1;
  if (tasaManual && tasaManual > 0) return tasaManual;
  if (monedaPago === 'VES') return tasaBaseEnBs && tasaBaseEnBs > 0 ? tasaBaseEnBs : null;
  const origen = oficiales[monedaPago];
  const destino = oficiales[monedaBase];
  return origen && destino ? destino / origen : null;
}

/**
 * Vista previa del equivalente en moneda base de un pago, con las mismas reglas que el servidor.
 * Devuelve null si falta una tasa.
 */
export function convertirABase(params: {
  monto: number;
  monedaPago: MonedaPago;
  monedaBase: MonedaBase;
  tasaBaseEnBs: number | null;
  oficiales: { USD: number | null; EUR: number | null };
  tasaManual?: number;
}): { montoBase: number; tasa: number } | null {
  const { monto } = params;
  if (!(monto > 0)) return null;
  const tasa = resolverTasaPago(params);
  if (!tasa || tasa <= 0) return null;
  return { montoBase: Math.round((monto / tasa) * 100) / 100, tasa };
}

export function convertirDesdeBase(params: {
  montoBase: number;
  monedaPago: MonedaPago;
  monedaBase: MonedaBase;
  tasaBaseEnBs: number | null;
  oficiales: { USD: number | null; EUR: number | null };
  tasaManual?: number;
}): number | null {
  if (!(params.montoBase > 0)) return null;
  const tasa = resolverTasaPago(params);
  if (!tasa || tasa <= 0) return null;
  return Math.round(params.montoBase * tasa * 100) / 100;
}

/** Misma lógica que `repartirPago` del servidor para previsualizar en tiempo real. */
export function simularRepartoCargos(
  montoBase: number,
  cargos: CargoPago[],
  sugeridos: string[] = [],
): { aplicaciones: Record<string, number>; sobrante: number } {
  const aCent = (v: number) => Math.round(v * 100);
  let restante = aCent(montoBase);
  const aplicaciones: Record<string, number> = {};
  if (restante <= 0) return { aplicaciones, sobrante: 0 };

  const abiertos = cargos.filter((c) => c.estado === 'pendiente' || c.estado === 'parcial');
  const sugeridosSet = new Set(sugeridos);
  const porSugerencia = sugeridos
    .map((id) => abiertos.find((c) => c.id === id))
    .filter((c): c is CargoPago => Boolean(c));
  const resto = abiertos
    .filter((c) => !sugeridosSet.has(c.id))
    .sort((a, b) => {
      const fa = a.fechaVencimiento ?? a.emitidoEn;
      const fb = b.fechaVencimiento ?? b.emitidoEn;
      return fa < fb ? -1 : fa > fb ? 1 : a.emitidoEn < b.emitidoEn ? -1 : a.emitidoEn > b.emitidoEn ? 1 : 0;
    });

  for (const cargo of [...porSugerencia, ...resto]) {
    if (restante <= 0) break;
    const saldo = aCent(cargo.saldoBase);
    if (saldo <= 0) continue;
    const aplicar = Math.min(restante, saldo);
    aplicaciones[cargo.id] = aplicar / 100;
    restante -= aplicar;
  }
  return { aplicaciones, sobrante: restante / 100 };
}

// ----------------------------------------------------------------------------
// Mensajes de error del servidor (códigos de negocio → texto para el usuario)
// ----------------------------------------------------------------------------

const MENSAJES: Record<string, string> = {
  sin_tasa_disponible: 'No hay una tasa de cambio vigente. Actualiza la tasa o define la del club.',
  tasas_no_disponibles: 'No se pudo consultar la tasa del BCV ahora. Se conserva la última conocida; intenta más tarde.',
  tasa_invalida: 'La tasa indicada no es válida.',
  tasa_no_aplica_misma_moneda: 'No se necesita tasa cuando se paga en la misma moneda del club.',
  define_la_tasa_personalizada_primero: 'Define primero la tasa del club para poder usarla.',
  hay_cargos_abiertos_en_otra_moneda: 'No se puede cambiar de moneda mientras existan cargos pendientes o parciales.',
  concepto_sin_monto: 'Define el monto del concepto antes de generar cargos.',
  concepto_inactivo: 'El concepto está inactivo. Actívalo para generar cargos.',
  concepto_con_cargos: 'Este concepto ya generó cargos: no se puede eliminar, solo desactivar.',
  concepto_predefinido_no_se_elimina: 'La mensualidad predefinida no se elimina; puedes editarla o desactivarla.',
  vencimiento_requiere_valor: 'Indica el día o los días de vencimiento.',
  vencimiento_requiere_fecha: 'Selecciona la fecha de vencimiento.',
  dia_de_vencimiento_invalido: 'El día de vencimiento debe estar entre 1 y 31.',
  titular_invalido: 'Indica un nombre de titular válido (sin caracteres extraños ni solo números).',
  banco_requerido: 'Selecciona el banco de la cuenta.',
  telefono_invalido: 'El teléfono debe comenzar con un prefijo válido (0412, 0414, 0416, 0422, 0424, 0426 o 0212) y tener 7 dígitos.',
  cuenta_bancaria_invalida: 'El número de cuenta bancaria debe tener exactamente 20 dígitos.',
  correo_zelle_invalido: 'Ingresa un correo electrónico válido para Zelle.',
  documento_titular_invalido: 'La cédula o RIF debe tener tipo (V, E, J, G, P o C) y entre 6 y 10 dígitos.',
  categoria_requerida: 'Elige la categoría a la que aplica el concepto.',
  categoria_no_pertenece_al_club: 'La categoría elegida no pertenece al club.',
  miembro_no_elegible: 'Algún jugador elegido no está activo o no tiene rol de jugador.',
  miembro_no_pertenece_al_club: 'El jugador no pertenece a este club.',
  miembro_requerido: 'Elige el jugador que realizó el pago.',
  destinatario_duplicado: 'Hay jugadores repetidos en la lista.',
  porcentaje_invalido: 'El porcentaje de descuento no puede superar 100.',
  descuento_invalido: 'Indica un valor mayor a cero para el descuento o el monto especial.',
  cargo_cerrado: 'El cargo ya está pagado o anulado.',
  cargo_ya_anulado: 'El cargo ya estaba anulado.',
  cargo_con_pagos: 'El cargo ya recibió pagos. Revierte primero esos pagos.',
  cargo_no_disponible: 'Algún cargo elegido no está disponible para este jugador.',
  fecha_invalida: 'La fecha no es válida.',
  fecha_futura: 'La fecha no puede ser posterior a hoy.',
  referencia_requerida: 'Indica el número de referencia del pago.',
  referencia_duplicada: 'Ya existe un pago registrado con esa referencia.',
  comprobante_requerido: 'Adjunta el comprobante del pago.',
  monto_demasiado_pequeno: 'El monto es demasiado pequeño para convertirse a la moneda del club.',
  pago_ya_procesado: 'Este pago ya fue aprobado o rechazado.',
  pago_excede_la_deuda: 'El pago es mayor que la deuda del jugador. Ajusta el monto.',
  sin_cargos_abiertos: 'El jugador no tiene cargos pendientes a los que aplicar el pago.',
  solo_se_revierten_pagos_aprobados: 'Solo se pueden revertir pagos ya aprobados.',
  motivo_requerido: 'Escribe el motivo.',
  reparto_no_coincide_con_el_pago: 'El reparto no suma exactamente el monto del pago.',
  excede_saldo_del_cargo: 'El reparto excede el saldo de un cargo.',
  gasto_anulado: 'El gasto ya está anulado.',
  mes_invalido: 'El mes indicado no es válido.',
  solo_tesoreria: 'Esta acción es solo para la tesorería del club.',
  solo_puedes_reportar_tus_pagos: 'Solo puedes reportar tus propios pagos.',
  sin_ficha_de_jugador: 'No tienes una ficha de jugador en este club.',
};

export function mensajeDeError(codigo: string | null | undefined, porDefecto: string): string {
  if (!codigo) return porDefecto;
  const limpio = codigo.split(',')[0].trim();
  return MENSAJES[limpio] ?? porDefecto;
}

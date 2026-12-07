import { minutosCaracas, fechaCaracas } from './periodos';
import { tasaValida } from './dinero';

// Cotizaciones oficiales del BCV vía https://ve.dolarapi.com/v1/cotizaciones
export const URL_COTIZACIONES = 'https://ve.dolarapi.com/v1/cotizaciones';

export interface CotizacionValida {
  moneda: 'USD' | 'EUR';
  fuente: 'oficial';
  nombre: string | null;
  compra: number | null;
  venta: number | null;
  promedio: number;
  vigenteDesde: Date;
}

const numeroOpcional = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;

/**
 * Valida la respuesta de la API. Descarta (sin romper) las entradas inválidas o de otras monedas/fuentes,
 * para que un dato raro no impida guardar el resto.
 */
export function parsearCotizaciones(payload: unknown): { validas: CotizacionValida[]; descartadas: string[] } {
  const validas: CotizacionValida[] = [];
  const descartadas: string[] = [];
  if (!Array.isArray(payload)) return { validas, descartadas: ['respuesta_no_es_lista'] };

  payload.forEach((item, i) => {
    if (typeof item !== 'object' || item === null) {
      descartadas.push(`#${i}:no_es_objeto`);
      return;
    }
    const e = item as Record<string, unknown>;
    if (e.moneda !== 'USD' && e.moneda !== 'EUR') {
      descartadas.push(`#${i}:moneda_no_soportada`);
      return;
    }
    if (e.fuente !== 'oficial') {
      descartadas.push(`#${i}:fuente_no_oficial`);
      return;
    }
    if (!tasaValida(e.promedio)) {
      descartadas.push(`#${i}:promedio_invalido`);
      return;
    }
    const fecha = typeof e.fechaActualizacion === 'string' ? new Date(e.fechaActualizacion) : null;
    if (!fecha || Number.isNaN(fecha.getTime())) {
      descartadas.push(`#${i}:fecha_invalida`);
      return;
    }
    validas.push({
      moneda: e.moneda,
      fuente: 'oficial',
      nombre: typeof e.nombre === 'string' ? e.nombre : null,
      compra: numeroOpcional(e.compra),
      venta: numeroOpcional(e.venta),
      promedio: e.promedio,
      vigenteDesde: fecha,
    });
  });
  return { validas, descartadas };
}

export interface TasaRegistrada {
  promedio: number;
  vigenteDesde: Date;
  fuente: 'oficial' | 'personalizada';
}

/**
 * Tasa que corresponde a un club en un instante: la última personalizada si el club la eligió,
 * o la última oficial. Devuelve null si no hay ninguna vigente a esa fecha.
 */
export function seleccionarTasa(params: {
  tipoTasa: 'bcv' | 'personalizada';
  oficiales: TasaRegistrada[];
  personalizadas: TasaRegistrada[];
  enFecha: Date;
}): TasaRegistrada | null {
  const fuente = params.tipoTasa === 'personalizada' ? params.personalizadas : params.oficiales;
  const candidatas = fuente
    .filter((t) => t.vigenteDesde.getTime() <= params.enFecha.getTime())
    .sort((a, b) => b.vigenteDesde.getTime() - a.vigenteDesde.getTime());
  return candidatas[0] ?? null;
}

/** True si la tasa más reciente tiene más de `maxDias` días de antigüedad (en fechas de Caracas). */
export function tasaDesactualizada(vigenteDesde: Date | null, ahora: Date, maxDias = 3): boolean {
  if (!vigenteDesde) return true;
  const a = Date.parse(`${fechaCaracas(vigenteDesde)}T00:00:00Z`);
  const b = Date.parse(`${fechaCaracas(ahora)}T00:00:00Z`);
  return (b - a) / 86_400_000 > maxDias;
}

// ---------------------------------------------------------------------------
// Programación de la sincronización diaria (hora de Venezuela)
// ---------------------------------------------------------------------------

export const HORA_REVISION_NOCTURNA_MIN = 18 * 60; // 6:00 p. m. (BCV suele publicar al final de la tarde)
export const ESPACIO_REINTENTOS_MIN = 60;

export interface EstadoSincronizacion {
  /** Fecha de vigencia de la última cotización oficial guardada. */
  ultimaVigente: Date | null;
  /** Último momento en que se consultó la API (con éxito o con error). */
  ultimoIntento: Date | null;
}

/**
 * Decide si toca consultar la API ahora:
 *  - Respeta un espacio mínimo de 60 minutos entre intentos automáticos para no saturar la API.
 *  - Si aún no hay una tasa oficial con vigencia de hoy (o posterior), consulta de inmediato.
 *  - Si ya hay tasa de hoy, hace una revisión adicional a partir de las 6:00 p. m. (VET) por si el BCV
 *    publicó la cotización del día siguiente o un ajuste.
 */
export function debeSincronizarAhora(ahora: Date, estado: EstadoSincronizacion): boolean {
  if (estado.ultimoIntento) {
    const minutosDesdeIntento = (ahora.getTime() - estado.ultimoIntento.getTime()) / 60_000;
    if (minutosDesdeIntento >= 0 && minutosDesdeIntento < ESPACIO_REINTENTOS_MIN) return false;
  }

  const hoy = fechaCaracas(ahora);
  if (!estado.ultimaVigente || fechaCaracas(estado.ultimaVigente) < hoy) return true;

  if (minutosCaracas(ahora) >= HORA_REVISION_NOCTURNA_MIN) {
    const intentoEnVentanaNocturna =
      estado.ultimoIntento !== null &&
      fechaCaracas(estado.ultimoIntento) === hoy &&
      minutosCaracas(estado.ultimoIntento) >= HORA_REVISION_NOCTURNA_MIN;
    return !intentoEnVentanaNocturna;
  }

  return false;
}

/** Al arrancar: sincroniza de inmediato si no hay tasas oficiales en la tabla. */
export function necesitaSincronizacionInicial(ultimaVigente: Date | null): boolean {
  return ultimaVigente === null;
}

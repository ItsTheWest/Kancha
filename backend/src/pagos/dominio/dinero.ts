// Aritmética monetaria del módulo de pagos. Todo se redondea a 2 decimales con
// "mitad hacia arriba" sobre centavos para evitar errores de coma flotante.

export type MonedaBase = 'USD' | 'EUR';
export type MonedaPago = 'VES' | 'USD' | 'EUR';

export class ErrorDominio extends Error {
  constructor(public readonly codigo: string) {
    super(codigo);
    this.name = 'ErrorDominio';
  }
}

/** Convierte lo que devuelve numeric() de Postgres (string) o un número a number. */
export function aNumero(valor: string | number | null | undefined): number {
  if (valor === null || valor === undefined || valor === '') return 0;
  const n = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(n) ? n : 0;
}

export function redondear(valor: number, decimales = 2): number {
  const factor = 10 ** decimales;
  const signo = valor < 0 ? -1 : 1;
  // EPSILON corrige casos como 1.005 * 100 = 100.49999999999999
  return (signo * Math.round(Math.abs(valor) * factor + Number.EPSILON * factor)) / factor;
}

export const aCentimos = (valor: number): number => Math.round(redondear(valor, 2) * 100);
export const deCentimos = (centimos: number): number => centimos / 100;

/** Suma exacta en centavos (evita 0.1 + 0.2). */
export function sumar(...valores: number[]): number {
  return deCentimos(valores.reduce((acc, v) => acc + aCentimos(v), 0));
}

export function restar(a: number, b: number): number {
  return deCentimos(aCentimos(a) - aCentimos(b));
}

export function tasaValida(tasa: unknown): tasa is number {
  return typeof tasa === 'number' && Number.isFinite(tasa) && tasa > 0;
}

/**
 * Tasa a aplicar: unidades de `monedaPago` por 1 unidad de `monedaBase`.
 *  - misma moneda: 1
 *  - bolívares: la tasa de la moneda base del club (BCV o personalizada)
 *  - otra divisa: cruce con las tasas oficiales (p. ej. pagar USD a un club que cobra en EUR)
 */
export function tasaDePago(params: {
  monedaPago: MonedaPago;
  monedaBase: MonedaBase;
  tasaBaseEnBs: number | null;
  oficiales: Partial<Record<MonedaBase, number>>;
}): number {
  const { monedaPago, monedaBase, tasaBaseEnBs, oficiales } = params;
  if (monedaPago === monedaBase) return 1;
  if (monedaPago === 'VES') {
    if (!tasaValida(tasaBaseEnBs)) throw new ErrorDominio('sin_tasa_disponible');
    return tasaBaseEnBs;
  }
  const origen = oficiales[monedaPago];
  const destino = oficiales[monedaBase];
  if (!tasaValida(origen) || !tasaValida(destino)) throw new ErrorDominio('sin_tasa_disponible');
  // 1 unidad de base vale (destino/origen) unidades de monedaPago: 1 EUR = 1012/935 USD
  return destino / origen;
}

/** Equivalente en moneda base de un monto pagado en otra moneda. */
export function aMonedaBase(montoPagado: number, tasaAplicada: number): number {
  if (!tasaValida(tasaAplicada)) throw new ErrorDominio('tasa_invalida');
  if (!(montoPagado > 0) || !Number.isFinite(montoPagado)) throw new ErrorDominio('monto_invalido');
  return redondear(montoPagado / tasaAplicada, 2);
}

/** Equivalente en bolívares de un monto en moneda base (para mostrar al jugador). */
export function aBolivares(montoBase: number, tasaBaseEnBs: number): number {
  if (!tasaValida(tasaBaseEnBs)) throw new ErrorDominio('tasa_invalida');
  return redondear(montoBase * tasaBaseEnBs, 2);
}

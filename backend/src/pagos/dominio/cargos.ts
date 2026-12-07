import { ErrorDominio, aCentimos, deCentimos, redondear } from './dinero';

export type EstadoCargo = 'pendiente' | 'parcial' | 'pagado' | 'anulado';
// 'fijo' = monto especial: reemplaza al del concepto (puede ser mayor o menor).
export type TipoDescuento = 'ninguno' | 'porcentaje' | 'monto' | 'fijo';

export interface Descuento {
  tipo: TipoDescuento;
  valor: number;
}

/** Monto de un cargo luego de aplicar la beca, el descuento o el monto especial del jugador. */
export function calcularMontoCargo(
  montoBase: number,
  descuento?: Descuento | null,
): { bruto: number; descuento: number; neto: number } {
  if (descuento && descuento.tipo === 'fijo') {
    const especial = Math.max(redondear(descuento.valor, 2), 0);
    return { bruto: especial, descuento: 0, neto: especial };
  }
  const bruto = redondear(montoBase, 2);
  let desc = 0;
  if (descuento && descuento.tipo === 'porcentaje') desc = redondear((bruto * descuento.valor) / 100, 2);
  if (descuento && descuento.tipo === 'monto') desc = redondear(descuento.valor, 2);
  desc = Math.min(Math.max(desc, 0), bruto);
  return { bruto, descuento: desc, neto: deCentimos(aCentimos(bruto) - aCentimos(desc)) };
}

export function saldoDeCargo(monto: number, pagado: number): number {
  return Math.max(0, deCentimos(aCentimos(monto) - aCentimos(pagado)));
}

export function estadoDeCargo(monto: number, pagado: number, anulado = false): EstadoCargo {
  if (anulado) return 'anulado';
  const m = aCentimos(monto);
  const p = aCentimos(pagado);
  if (p >= m) return 'pagado';
  if (p > 0) return 'parcial';
  return 'pendiente';
}

/** «Vencido» se calcula, no se guarda: solo aplica si hay fecha, queda saldo y el cargo no está anulado. */
export function estaVencido(estado: EstadoCargo, fechaVencimiento: string | null, hoy: string): boolean {
  if (!fechaVencimiento) return false;
  if (estado !== 'pendiente' && estado !== 'parcial') return false;
  return fechaVencimiento < hoy;
}

export interface CargoAbierto {
  id: string;
  saldo: number;
  emitidoEn: string;
  fechaVencimiento: string | null;
}

export interface Aplicacion {
  cargoId: string;
  monto: number;
}

/**
 * Reparte un pago entre los cargos abiertos de un jugador: primero los sugeridos (en el orden dado),
 * luego el más antiguo primero (por vencimiento y, si no vence, por emisión).
 * Devuelve lo que no pudo aplicarse (`sobrante`): si es > 0 el pago excede la deuda.
 */
export function repartirPago(
  montoBase: number,
  cargos: CargoAbierto[],
  sugeridos: string[] = [],
): { aplicaciones: Aplicacion[]; sobrante: number } {
  let restante = aCentimos(montoBase);
  const aplicaciones: Aplicacion[] = [];

  const sugeridosSet = new Set(sugeridos);
  const porSugerencia = sugeridos
    .map((id) => cargos.find((c) => c.id === id))
    .filter((c): c is CargoAbierto => Boolean(c));
  const resto = cargos
    .filter((c) => !sugeridosSet.has(c.id))
    .sort((a, b) => {
      const fa = a.fechaVencimiento ?? a.emitidoEn;
      const fb = b.fechaVencimiento ?? b.emitidoEn;
      return fa < fb ? -1 : fa > fb ? 1 : a.emitidoEn < b.emitidoEn ? -1 : a.emitidoEn > b.emitidoEn ? 1 : 0;
    });

  for (const cargo of [...porSugerencia, ...resto]) {
    if (restante <= 0) break;
    const saldo = aCentimos(cargo.saldo);
    if (saldo <= 0) continue;
    const aplicar = Math.min(restante, saldo);
    aplicaciones.push({ cargoId: cargo.id, monto: deCentimos(aplicar) });
    restante -= aplicar;
  }
  return { aplicaciones, sobrante: deCentimos(restante) };
}

/** Valida un reparto manual: positivos, sin duplicados, sin exceder el saldo y sumando exactamente el pago. */
export function validarAplicaciones(
  montoBase: number,
  aplicaciones: Aplicacion[],
  saldos: Map<string, number>,
): void {
  if (aplicaciones.length === 0) throw new ErrorDominio('aplicaciones_vacias');
  const vistos = new Set<string>();
  let total = 0;
  for (const a of aplicaciones) {
    if (vistos.has(a.cargoId)) throw new ErrorDominio('cargo_duplicado');
    vistos.add(a.cargoId);
    if (!(a.monto > 0)) throw new ErrorDominio('monto_aplicado_invalido');
    const saldo = saldos.get(a.cargoId);
    if (saldo === undefined) throw new ErrorDominio('cargo_no_disponible');
    if (aCentimos(a.monto) > aCentimos(saldo)) throw new ErrorDominio('excede_saldo_del_cargo');
    total += aCentimos(a.monto);
  }
  if (total !== aCentimos(montoBase)) throw new ErrorDominio('reparto_no_coincide_con_el_pago');
}

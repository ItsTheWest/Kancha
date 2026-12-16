import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DB } from '../database/database.module';
import type { Database } from '../database/database.module';
import { ClubesService } from '../clubes/clubes.service';
import { ROLES_PAGOS } from './comun';
import { ErrorDominio, aBolivares, aNumero, redondear } from './dominio/dinero';
import { fechaCaracas } from './dominio/periodos';
import { TasasService } from './tasas.service';

const MES = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Primer día del mes siguiente a 'YYYY-MM'. */
function mesSiguiente(mes: string): string {
  const [y, m] = mes.split('-').map(Number);
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
}

@Injectable()
export class EstadisticasService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clubesService: ClubesService,
    private readonly tasas: TasasService,
  ) {}

  /** Cards del tablero de pagos para un mes (por defecto, el actual en hora de Venezuela). */
  async resumen(clubId: string, usuarioId: string, mesPedido?: string) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);

    const hoy = fechaCaracas(new Date());
    const mes = mesPedido ?? hoy.slice(0, 7);
    if (!MES.test(mes)) throw new ErrorDominio('mes_invalido');
    const desde = `${mes}-01`;
    const hasta = mesSiguiente(mes);

    const config = await this.tasas.obtenerConfiguracion(clubId);
    const moneda = config.monedaCobro;

    // Todo se filtra por la moneda actual del club para no mezclar USD con EUR.
    const resultado = await this.db.execute<Record<string, string>>(sql`
      SELECT
        coalesce((SELECT sum(monto_base) FROM pagos
                  WHERE club_id = ${clubId} AND estado = 'aprobado' AND moneda_base = ${moneda}
                    AND fecha_pago >= ${desde}::date AND fecha_pago < ${hasta}::date), 0) AS recaudado,
        coalesce((SELECT sum(monto_base - monto_pagado_base) FROM cargos
                  WHERE club_id = ${clubId} AND moneda = ${moneda} AND estado IN ('pendiente', 'parcial')), 0) AS por_cobrar,
        coalesce((SELECT sum(monto_base - monto_pagado_base) FROM cargos
                  WHERE club_id = ${clubId} AND moneda = ${moneda} AND estado IN ('pendiente', 'parcial')
                    AND fecha_vencimiento < ${hoy}::date), 0) AS vencido,
        (SELECT count(*) FROM cargos
          WHERE club_id = ${clubId} AND moneda = ${moneda} AND estado IN ('pendiente', 'parcial')
            AND fecha_vencimiento < ${hoy}::date) AS cargos_vencidos,
        (SELECT count(*) FROM pagos WHERE club_id = ${clubId} AND estado = 'pendiente') AS pagos_por_verificar,
        coalesce((SELECT sum(monto_base) FROM pagos
                  WHERE club_id = ${clubId} AND estado = 'pendiente' AND moneda_base = ${moneda}), 0) AS monto_por_verificar,
        coalesce((SELECT sum(monto_base) FROM gastos_club
                  WHERE club_id = ${clubId} AND NOT anulado AND moneda_base = ${moneda}
                    AND fecha_gasto >= ${desde}::date AND fecha_gasto < ${hasta}::date), 0) AS gastos,
        coalesce((SELECT sum(monto_base) FROM cargos
                  WHERE club_id = ${clubId} AND moneda = ${moneda} AND estado <> 'anulado'
                    AND emitido_en >= ${desde}::date AND emitido_en < ${hasta}::date), 0) AS emitido
    `);
    const fila = resultado.rows[0] ?? {};

    const recaudado = redondear(aNumero(fila.recaudado));
    const gastos = redondear(aNumero(fila.gastos));
    const porCobrar = redondear(aNumero(fila.por_cobrar));
    const vencido = redondear(aNumero(fila.vencido));
    const emitido = redondear(aNumero(fila.emitido));
    const tasa = await this.tasas.tasaVigenteClub(clubId, moneda);
    const bs = (monto: number) => (tasa ? aBolivares(monto, tasa.promedio) : null);

    return {
      mes,
      moneda,
      tasa: tasa ? { promedio: tasa.promedio, fuente: tasa.fuente, vigenteDesde: tasa.vigenteDesde } : null,
      recaudado,
      porCobrar,
      vencido,
      cargosVencidos: aNumero(fila.cargos_vencidos),
      pagosPorVerificar: aNumero(fila.pagos_por_verificar),
      montoPorVerificar: redondear(aNumero(fila.monto_por_verificar)),
      gastos,
      balance: redondear(recaudado - gastos),
      emitido,
      cobranzaPorcentaje: emitido > 0 ? redondear((recaudado / emitido) * 100, 1) : null,
      equivalenteBs: {
        recaudado: bs(recaudado),
        porCobrar: bs(porCobrar),
        vencido: bs(vencido),
        gastos: bs(gastos),
      },
    };
  }
}

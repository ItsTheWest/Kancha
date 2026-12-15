import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { DB } from '../database/database.module';
import type { Database } from '../database/database.module';
import { categorias, cargos, conceptosPago, miembrosClub, usuarios } from '../database/schema';
import { ClubesService } from '../clubes/clubes.service';
import { AuditoriaService } from './auditoria.service';
import { ROLES_PAGOS, escaparLike, esUuid } from './comun';
import { FECHA_ISO, nombreMiembroSql, paginacion } from './consultas';
import type { ActualizarCargoDto, AnularCargoDto } from './dto/dtos';
import { estaVencido, saldoDeCargo } from './dominio/cargos';
import { ErrorDominio, aNumero } from './dominio/dinero';
import { esFechaValida, fechaCaracas } from './dominio/periodos';

export interface FiltrosCargos {
  estado?: string; // pendiente | parcial | pagado | anulado | vencido
  miembroId?: string;
  conceptoId?: string;
  categoriaId?: string;
  q?: string;
  desde?: string;
  hasta?: string;
  pagina?: number;
  porPagina?: number;
}

type FilaCargo = {
  cargo: typeof cargos.$inferSelect;
  miembroNombre: string;
  categoriaNombre: string | null;
  conceptoNombre: string;
  conceptoFrecuencia: typeof conceptosPago.$inferSelect.frecuencia;
  conceptoTipo: typeof conceptosPago.$inferSelect.tipo;
};

@Injectable()
export class CargosService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clubesService: ClubesService,
    private readonly auditoria: AuditoriaService,
  ) {}

  private presentar(f: FilaCargo, hoy: string) {
    const c = f.cargo;
    const montoBase = aNumero(c.montoBase);
    const pagado = aNumero(c.montoPagadoBase);
    return {
      id: c.id,
      miembroId: c.miembroId,
      miembroNombre: f.miembroNombre,
      categoriaNombre: f.categoriaNombre ?? 'General',
      conceptoId: c.conceptoId,
      conceptoNombre: f.conceptoNombre,
      conceptoFrecuencia: f.conceptoFrecuencia,
      conceptoTipo: f.conceptoTipo,
      descripcion: c.descripcion,
      periodo: c.periodo,
      moneda: c.moneda,
      montoBrutoBase: aNumero(c.montoBrutoBase),
      descuentoBase: aNumero(c.descuentoBase),
      montoBase,
      montoPagadoBase: pagado,
      saldoBase: saldoDeCargo(montoBase, pagado),
      emitidoEn: c.emitidoEn,
      fechaVencimiento: c.fechaVencimiento,
      notaAjuste: c.notaAjuste,
      estado: c.estado,
      vencido: estaVencido(c.estado, c.fechaVencimiento, hoy),
    };
  }

  private baseConsulta() {
    return this.db
      .select({
        cargo: cargos,
        miembroNombre: nombreMiembroSql,
        categoriaNombre: categorias.nombre,
        conceptoNombre: conceptosPago.nombre,
        conceptoFrecuencia: conceptosPago.frecuencia,
        conceptoTipo: conceptosPago.tipo,
      })
      .from(cargos)
      .innerJoin(miembrosClub, eq(miembrosClub.id, cargos.miembroId))
      .leftJoin(usuarios, eq(usuarios.id, miembrosClub.usuarioId))
      .leftJoin(categorias, eq(categorias.id, miembrosClub.categoriaId))
      .innerJoin(conceptosPago, eq(conceptosPago.id, cargos.conceptoId));
  }

  async listar(clubId: string, usuarioId: string, filtros: FiltrosCargos) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    const hoy = fechaCaracas(new Date());

    const condiciones = [eq(cargos.clubId, clubId)];
    if (filtros.estado === 'vencido') {
      condiciones.push(inArray(cargos.estado, ['pendiente', 'parcial']));
      condiciones.push(sql`${cargos.fechaVencimiento} < ${hoy}`);
    } else if (['pendiente', 'parcial', 'pagado', 'anulado'].includes(filtros.estado ?? '')) {
      condiciones.push(eq(cargos.estado, filtros.estado as 'pendiente'));
    }
    if (esUuid(filtros.miembroId)) condiciones.push(eq(cargos.miembroId, filtros.miembroId));
    if (esUuid(filtros.conceptoId)) condiciones.push(eq(cargos.conceptoId, filtros.conceptoId));
    if (esUuid(filtros.categoriaId)) condiciones.push(eq(miembrosClub.categoriaId, filtros.categoriaId));
    if (filtros.desde && FECHA_ISO.test(filtros.desde)) condiciones.push(gte(cargos.emitidoEn, filtros.desde));
    if (filtros.hasta && FECHA_ISO.test(filtros.hasta)) condiciones.push(lte(cargos.emitidoEn, filtros.hasta));
    const q = filtros.q?.trim();
    if (q) {
      const patron = `%${escaparLike(q)}%`;
      condiciones.push(or(ilike(nombreMiembroSql, patron), ilike(cargos.descripcion, patron))!);
    }

    const { limite, desplazamiento, pagina, porPagina } = paginacion(filtros.pagina, filtros.porPagina);
    const [filas, [{ total }]] = await Promise.all([
      this.baseConsulta()
        .where(and(...condiciones))
        .orderBy(desc(cargos.emitidoEn), desc(cargos.creadoEn))
        .limit(limite)
        .offset(desplazamiento),
      this.db
        .select({ total: sql<number>`count(*)::int` })
        .from(cargos)
        .innerJoin(miembrosClub, eq(miembrosClub.id, cargos.miembroId))
        .leftJoin(usuarios, eq(usuarios.id, miembrosClub.usuarioId))
        .where(and(...condiciones)),
    ]);

    return { items: filas.map((f) => this.presentar(f, hoy)), total, pagina, porPagina };
  }

  /** Cargos del propio jugador (abiertos primero) para su vista «Mis pagos». */
  async misCargos(clubId: string, usuarioId: string) {
    await this.clubesService.asegurarMembresiaClub(clubId, usuarioId);
    const [miembro] = await this.db
      .select({ id: miembrosClub.id })
      .from(miembrosClub)
      .where(and(eq(miembrosClub.clubId, clubId), eq(miembrosClub.usuarioId, usuarioId)))
      .limit(1);
    if (!miembro) throw new ForbiddenException('sin_ficha_de_jugador');

    const hoy = fechaCaracas(new Date());
    const filas = await this.baseConsulta()
      .where(and(eq(cargos.clubId, clubId), eq(cargos.miembroId, miembro.id), sql`${cargos.estado} <> 'anulado'`))
      .orderBy(desc(cargos.emitidoEn))
      .limit(200);
    const items = filas.map((f) => this.presentar(f, hoy));
    const abiertos = items.filter((c) => c.estado === 'pendiente' || c.estado === 'parcial');
    return {
      miembroId: miembro.id,
      items,
      saldoTotalBase: abiertos.reduce((s, c) => s + Math.round(c.saldoBase * 100), 0) / 100,
      saldoVencidoBase: abiertos.filter((c) => c.vencido).reduce((s, c) => s + Math.round(c.saldoBase * 100), 0) / 100,
    };
  }

  /** Cambia o quita la fecha de vencimiento (p. ej. una prórroga). */
  async actualizar(clubId: string, cargoId: string, usuarioId: string, dto: ActualizarCargoDto) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    if (!esUuid(cargoId)) throw new NotFoundException('cargo_no_encontrado');

    if (dto.fechaVencimiento !== null && !esFechaValida(dto.fechaVencimiento)) {
      throw new ErrorDominio('fecha_invalida');
    }

    const [actual] = await this.db
      .select()
      .from(cargos)
      .where(and(eq(cargos.id, cargoId), eq(cargos.clubId, clubId)))
      .limit(1);
    if (!actual) throw new NotFoundException('cargo_no_encontrado');
    if (actual.estado === 'pagado' || actual.estado === 'anulado') throw new ErrorDominio('cargo_cerrado');

    await this.db.update(cargos).set({ fechaVencimiento: dto.fechaVencimiento }).where(eq(cargos.id, cargoId));
    await this.auditoria.registrar({
      clubId,
      usuarioId,
      accion: 'vencimiento_modificado',
      entidad: 'cargos',
      entidadId: cargoId,
      detalle: { antes: actual.fechaVencimiento, despues: dto.fechaVencimiento },
    });
    return { ok: true, fechaVencimiento: dto.fechaVencimiento };
  }

  /** Solo se anula un cargo sin abonos; si ya recibió pagos hay que revertirlos primero. */
  async anular(clubId: string, cargoId: string, usuarioId: string, dto: AnularCargoDto) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    if (!esUuid(cargoId)) throw new NotFoundException('cargo_no_encontrado');

    return this.db.transaction(async (tx) => {
      const [actual] = await tx
        .select()
        .from(cargos)
        .where(and(eq(cargos.id, cargoId), eq(cargos.clubId, clubId)))
        .for('update')
        .limit(1);
      if (!actual) throw new NotFoundException('cargo_no_encontrado');
      if (actual.estado === 'anulado') throw new ErrorDominio('cargo_ya_anulado');
      if (aNumero(actual.montoPagadoBase) > 0) throw new ErrorDominio('cargo_con_pagos');

      await tx.update(cargos).set({ estado: 'anulado' }).where(eq(cargos.id, cargoId));
      await this.auditoria.registrar(
        {
          clubId,
          usuarioId,
          accion: 'cargo_anulado',
          entidad: 'cargos',
          entidadId: cargoId,
          detalle: { motivo: dto.motivo ?? null, monto: aNumero(actual.montoBase) },
        },
        tx,
      );
      return { ok: true };
    });
  }
}

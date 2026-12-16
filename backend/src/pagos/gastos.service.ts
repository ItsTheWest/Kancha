import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, gte, ilike, lte, or, sql } from 'drizzle-orm';
import { DB } from '../database/database.module';
import type { Database } from '../database/database.module';
import { archivos, gastosClub } from '../database/schema';
import { ClubesService } from '../clubes/clubes.service';
import { StorageService } from '../storage/storage.service';
import { AuditoriaService } from './auditoria.service';
import { ROLES_PAGOS, escaparLike, esUuid } from './comun';
import { FECHA_ISO, paginacion } from './consultas';
import type { ActualizarGastoDto, CrearGastoDto } from './dto/dtos';
import { ErrorDominio, aMonedaBase, aNumero } from './dominio/dinero';
import { esFechaValida as fechaValida, fechaCaracas } from './dominio/periodos';
import { TasasService } from './tasas.service';

export interface FiltrosGastos {
  categoria?: string;
  q?: string;
  desde?: string;
  hasta?: string;
  incluirAnulados?: boolean;
  pagina?: number;
  porPagina?: number;
}

@Injectable()
export class GastosService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clubesService: ClubesService,
    private readonly tasas: TasasService,
    private readonly storage: StorageService,
    private readonly auditoria: AuditoriaService,
  ) {}

  private async presentar(g: typeof gastosClub.$inferSelect, clave: string | null, tipoMime: string | null) {
    return {
      id: g.id,
      concepto: g.concepto,
      categoriaGasto: g.categoriaGasto,
      moneda: g.moneda,
      monto: aNumero(g.monto),
      monedaBase: g.monedaBase,
      tasaAplicada: aNumero(g.tasaAplicada),
      montoBase: aNumero(g.montoBase),
      fechaGasto: g.fechaGasto,
      notas: g.notas,
      anulado: g.anulado,
      creadoEn: g.creadoEn,
      comprobanteUrl: clave ? await this.storage.urlLectura(clave, '') : null,
      comprobanteTipo: tipoMime,
    };
  }

  async crear(clubId: string, usuarioId: string, dto: CrearGastoDto) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);

    const hoy = fechaCaracas(new Date());
    const fecha = dto.fechaGasto ?? hoy;
    if (!fechaValida(fecha)) throw new ErrorDominio('fecha_invalida');
    if (fecha > hoy) throw new ErrorDominio('fecha_futura');

    const config = await this.tasas.obtenerConfiguracion(clubId);
    const tasa = await this.tasas.tasaParaConversion(clubId, dto.moneda, config.monedaCobro, {
      tasaManual: dto.tasaManual,
    });
    const montoBase = aMonedaBase(dto.monto, tasa);
    if (montoBase < 0.01) throw new ErrorDominio('monto_demasiado_pequeno');

    let comprobanteId: string | null = null;
    if (dto.comprobante) {
      comprobanteId = (await this.storage.subirComprobanteGasto(usuarioId, clubId, dto.comprobante)).id;
    }

    const [g] = await this.db
      .insert(gastosClub)
      .values({
        clubId,
        concepto: dto.concepto,
        categoriaGasto: dto.categoriaGasto ?? 'otro',
        moneda: dto.moneda,
        monto: String(dto.monto),
        monedaBase: config.monedaCobro,
        tasaAplicada: String(tasa),
        montoBase: String(montoBase),
        fechaGasto: fecha,
        comprobanteArchivoId: comprobanteId,
        notas: dto.notas ?? null,
        registradoPor: usuarioId,
      })
      .returning();
    await this.auditoria.registrar({
      clubId,
      usuarioId,
      accion: 'gasto_registrado',
      entidad: 'gastos_club',
      entidadId: g.id,
      detalle: { concepto: g.concepto, monto: dto.monto, moneda: dto.moneda, montoBase, tasa },
    });

    const [arch] = comprobanteId
      ? await this.db.select({ clave: archivos.clave, tipoMime: archivos.tipoMime }).from(archivos).where(eq(archivos.id, comprobanteId))
      : [];
    return this.presentar(g, arch?.clave ?? null, arch?.tipoMime ?? null);
  }

  async listar(clubId: string, usuarioId: string, filtros: FiltrosGastos) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);

    const condiciones = [eq(gastosClub.clubId, clubId)];
    if (!filtros.incluirAnulados) condiciones.push(eq(gastosClub.anulado, false));
    if (['arbitraje', 'uniformes', 'cancha', 'transporte', 'torneo', 'otro'].includes(filtros.categoria ?? '')) {
      condiciones.push(eq(gastosClub.categoriaGasto, filtros.categoria as 'otro'));
    }
    if (filtros.desde && FECHA_ISO.test(filtros.desde)) condiciones.push(gte(gastosClub.fechaGasto, filtros.desde));
    if (filtros.hasta && FECHA_ISO.test(filtros.hasta)) condiciones.push(lte(gastosClub.fechaGasto, filtros.hasta));
    const q = filtros.q?.trim();
    if (q) {
      const patron = `%${escaparLike(q)}%`;
      condiciones.push(or(ilike(gastosClub.concepto, patron), ilike(gastosClub.notas, patron))!);
    }

    const { limite, desplazamiento, pagina, porPagina } = paginacion(filtros.pagina, filtros.porPagina);
    const [filas, [{ total }]] = await Promise.all([
      this.db
        .select({ g: gastosClub, clave: archivos.clave, tipoMime: archivos.tipoMime })
        .from(gastosClub)
        .leftJoin(archivos, eq(archivos.id, gastosClub.comprobanteArchivoId))
        .where(and(...condiciones))
        .orderBy(desc(gastosClub.fechaGasto), desc(gastosClub.creadoEn))
        .limit(limite)
        .offset(desplazamiento),
      this.db
        .select({ total: sql<number>`count(*)::int` })
        .from(gastosClub)
        .where(and(...condiciones)),
    ]);
    return {
      items: await Promise.all(filas.map((f) => this.presentar(f.g, f.clave, f.tipoMime))),
      total,
      pagina,
      porPagina,
    };
  }

  async actualizar(clubId: string, gastoId: string, usuarioId: string, dto: ActualizarGastoDto) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    if (!esUuid(gastoId)) throw new NotFoundException('gasto_no_encontrado');
    if (dto.fechaGasto !== undefined) {
      if (!fechaValida(dto.fechaGasto)) throw new ErrorDominio('fecha_invalida');
      if (dto.fechaGasto > fechaCaracas(new Date())) throw new ErrorDominio('fecha_futura');
    }

    const [actual] = await this.db
      .select()
      .from(gastosClub)
      .where(and(eq(gastosClub.id, gastoId), eq(gastosClub.clubId, clubId)))
      .limit(1);
    if (!actual) throw new NotFoundException('gasto_no_encontrado');
    if (actual.anulado) throw new ErrorDominio('gasto_anulado');

    const [g] = await this.db
      .update(gastosClub)
      .set({
        concepto: dto.concepto ?? actual.concepto,
        categoriaGasto: dto.categoriaGasto ?? actual.categoriaGasto,
        fechaGasto: dto.fechaGasto ?? actual.fechaGasto,
        notas: dto.notas ?? actual.notas,
      })
      .where(eq(gastosClub.id, gastoId))
      .returning();
    await this.auditoria.registrar({
      clubId,
      usuarioId,
      accion: 'gasto_actualizado',
      entidad: 'gastos_club',
      entidadId: gastoId,
      detalle: { campos: Object.keys(dto) },
    });
    return this.presentar(g, null, null);
  }

  /** Los gastos no se borran: se anulan para conservar el rastro contable. */
  async anular(clubId: string, gastoId: string, usuarioId: string) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    if (!esUuid(gastoId)) throw new NotFoundException('gasto_no_encontrado');

    const anulados = await this.db
      .update(gastosClub)
      .set({ anulado: true })
      .where(and(eq(gastosClub.id, gastoId), eq(gastosClub.clubId, clubId), eq(gastosClub.anulado, false)))
      .returning({ id: gastosClub.id });
    if (anulados.length === 0) {
      const [existe] = await this.db
        .select({ id: gastosClub.id })
        .from(gastosClub)
        .where(and(eq(gastosClub.id, gastoId), eq(gastosClub.clubId, clubId)))
        .limit(1);
      if (!existe) throw new NotFoundException('gasto_no_encontrado');
      throw new ErrorDominio('gasto_anulado');
    }
    await this.auditoria.registrar({
      clubId,
      usuarioId,
      accion: 'gasto_anulado',
      entidad: 'gastos_club',
      entidadId: gastoId,
    });
    return { ok: true };
  }
}

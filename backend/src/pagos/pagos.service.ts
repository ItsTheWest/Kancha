import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, exists, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { DB } from '../database/database.module';
import type { Database } from '../database/database.module';
import {
  archivos,
  cargos,
  categorias,
  miembrosClub,
  pagoAplicaciones,
  pagos,
  usuarios,
} from '../database/schema';
import { ClubesService } from '../clubes/clubes.service';
import { StorageService } from '../storage/storage.service';
import { AuditoriaService } from './auditoria.service';
import { ROLES_PAGOS, escaparLike, esUuid } from './comun';
import { FECHA_ISO, nombreMiembroSql, paginacion } from './consultas';
import type { AprobarPagoDto, CrearPagoDto, RechazarPagoDto } from './dto/dtos';
import {
  repartirPago,
  saldoDeCargo,
  estadoDeCargo,
  validarAplicaciones,
  type Aplicacion,
  type CargoAbierto,
} from './dominio/cargos';
import { ErrorDominio, aMonedaBase, aNumero, restar, sumar } from './dominio/dinero';
import { esFechaValida, fechaCaracas } from './dominio/periodos';
import { TasasService } from './tasas.service';

const METODOS_CON_REFERENCIA = ['pago_movil', 'transferencia', 'zelle'];

export interface FiltrosPagos {
  estado?: string;
  metodo?: string;
  miembroId?: string;
  categoriaId?: string;
  conceptoId?: string;
  q?: string;
  desde?: string;
  hasta?: string;
  pagina?: number;
  porPagina?: number;
}

type Ejecutor = Pick<Database, 'select' | 'insert' | 'update' | 'delete'>;

@Injectable()
export class PagosService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clubesService: ClubesService,
    private readonly tasas: TasasService,
    private readonly storage: StorageService,
    private readonly auditoria: AuditoriaService,
  ) {}

  private async esGestor(clubId: string, usuarioId: string): Promise<boolean> {
    try {
      await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
      return true;
    } catch (error) {
      if (error instanceof ForbiddenException) return false;
      throw error;
    }
  }

  private async miembroDelUsuario(clubId: string, usuarioId: string) {
    const [m] = await this.db
      .select({ id: miembrosClub.id })
      .from(miembrosClub)
      .where(
        and(eq(miembrosClub.clubId, clubId), eq(miembrosClub.usuarioId, usuarioId), eq(miembrosClub.estado, 'activo')),
      )
      .limit(1);
    return m ?? null;
  }

  // ==========================================================================
  // Registro de pagos
  // ==========================================================================

  /**
   * Registra un pago. El jugador reporta el suyo (queda pendiente de verificación); el tesorero puede
   * registrar el de cualquier jugador y, opcionalmente, aprobarlo al instante (p. ej. efectivo en mano).
   */
  async crear(clubId: string, usuarioId: string, dto: CrearPagoDto, opciones: { comoJugador?: boolean } = {}) {
    await this.clubesService.asegurarMembresiaClub(clubId, usuarioId);
    const gestor = !opciones.comoJugador && (await this.esGestor(clubId, usuarioId));

    let miembroId: string;
    if (gestor) {
      if (!dto.miembroId) throw new ErrorDominio('miembro_requerido');
      const [m] = await this.db
        .select({ id: miembrosClub.id })
        .from(miembrosClub)
        .where(and(eq(miembrosClub.id, dto.miembroId), eq(miembrosClub.clubId, clubId)))
        .limit(1);
      if (!m) throw new ErrorDominio('miembro_no_pertenece_al_club');
      miembroId = m.id;
    } else {
      if (dto.aprobar || dto.tasaManual !== undefined) throw new ForbiddenException('solo_tesoreria');
      const propio = await this.miembroDelUsuario(clubId, usuarioId);
      if (!propio) throw new ForbiddenException('sin_ficha_de_jugador');
      if (dto.miembroId && dto.miembroId !== propio.id) throw new ForbiddenException('solo_puedes_reportar_tus_pagos');
      miembroId = propio.id;
    }

    const hoy = fechaCaracas(new Date());
    const fechaPago = dto.fechaPago ?? hoy;
    if (!esFechaValida(fechaPago)) throw new ErrorDominio('fecha_invalida');
    if (fechaPago > hoy) throw new ErrorDominio('fecha_futura');

    const referencia = dto.referencia?.trim() || null;
    if (METODOS_CON_REFERENCIA.includes(dto.metodo)) {
      if (!referencia) throw new ErrorDominio('referencia_requerida');
      if (!gestor && !dto.comprobante) throw new ErrorDominio('comprobante_requerido');
    }
    if (referencia) {
      const [repetida] = await this.db
        .select({ id: pagos.id })
        .from(pagos)
        .where(
          and(
            eq(pagos.clubId, clubId),
            eq(pagos.metodo, dto.metodo),
            sql`lower(${pagos.referencia}) = lower(${referencia})`,
            sql`${pagos.estado} <> 'rechazado'`,
          ),
        )
        .limit(1);
      if (repetida) throw new ErrorDominio('referencia_duplicada');
    }

    const sugeridos = [...new Set(dto.cargoIds ?? [])];
    if (sugeridos.length > 0) {
      const validos = await this.db
        .select({ id: cargos.id })
        .from(cargos)
        .where(
          and(eq(cargos.miembroId, miembroId), inArray(cargos.id, sugeridos), inArray(cargos.estado, ['pendiente', 'parcial'])),
        );
      if (validos.length !== sugeridos.length) throw new ErrorDominio('cargo_no_disponible');
    }

    const config = await this.tasas.obtenerConfiguracion(clubId);
    const tasa = await this.tasas.tasaParaConversion(clubId, dto.monedaPago, config.monedaCobro, {
      tasaManual: gestor ? dto.tasaManual : undefined,
    });
    const montoBase = aMonedaBase(dto.montoPagado, tasa);
    if (montoBase < 0.01) throw new ErrorDominio('monto_demasiado_pequeno');

    // Si se aprueba al instante, comprobar antes que el pago cabe en la deuda para no dejar un pago a medias.
    if (gestor && dto.aprobar) await this.previsualizarReparto(miembroId, montoBase, sugeridos);

    let comprobanteId: string | null = null;
    if (dto.comprobante) {
      const subido = await this.storage.subirArchivoJugador(usuarioId, clubId, miembroId, 'comprobantes', dto.comprobante);
      comprobanteId = subido.id;
    }

    const [pago] = await this.db
      .insert(pagos)
      .values({
        clubId,
        miembroId,
        registradoPor: usuarioId,
        metodo: dto.metodo,
        monedaPago: dto.monedaPago,
        montoPagado: String(dto.montoPagado),
        monedaBase: config.monedaCobro,
        tasaAplicada: String(tasa),
        montoBase: String(montoBase),
        referencia,
        fechaPago,
        comprobanteArchivoId: comprobanteId,
        cargoIdsSugeridos: sugeridos,
        notas: dto.notas ?? null,
      })
      .returning();
    await this.auditoria.registrar({
      clubId,
      usuarioId,
      accion: 'pago_registrado',
      entidad: 'pagos',
      entidadId: pago.id,
      detalle: { miembroId, metodo: dto.metodo, monedaPago: dto.monedaPago, montoPagado: dto.montoPagado, montoBase, tasa, comoGestor: gestor },
    });

    if (gestor && dto.aprobar) return this.aprobar(clubId, pago.id, usuarioId, {});
    return this.obtener(clubId, pago.id, usuarioId);
  }

  private async cargosAbiertosDe(ejecutor: Ejecutor, miembroId: string, bloquear: boolean) {
    const consulta = ejecutor
      .select()
      .from(cargos)
      .where(and(eq(cargos.miembroId, miembroId), inArray(cargos.estado, ['pendiente', 'parcial'])));
    return bloquear ? consulta.for('update') : consulta;
  }

  private aCargoAbierto(c: typeof cargos.$inferSelect): CargoAbierto {
    return {
      id: c.id,
      saldo: saldoDeCargo(aNumero(c.montoBase), aNumero(c.montoPagadoBase)),
      emitidoEn: c.emitidoEn,
      fechaVencimiento: c.fechaVencimiento,
    };
  }

  private async previsualizarReparto(miembroId: string, montoBase: number, sugeridos: string[]) {
    const abiertos = await this.cargosAbiertosDe(this.db, miembroId, false);
    if (abiertos.length === 0) throw new ErrorDominio('sin_cargos_abiertos');
    const r = repartirPago(montoBase, abiertos.map((c) => this.aCargoAbierto(c)), sugeridos);
    if (r.sobrante > 0) throw new ErrorDominio('pago_excede_la_deuda');
  }

  // ==========================================================================
  // Verificación
  // ==========================================================================

  /**
   * Aprueba un pago y lo aplica a los cargos del jugador (pago parcial incluido).
   * Todo ocurre en una transacción con los cargos bloqueados para que dos aprobaciones simultáneas
   * no cobren dos veces el mismo saldo.
   */
  async aprobar(clubId: string, pagoId: string, usuarioId: string, dto: AprobarPagoDto) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    if (!esUuid(pagoId)) throw new NotFoundException('pago_no_encontrado');

    await this.db.transaction(async (tx) => {
      const [pago] = await tx
        .select()
        .from(pagos)
        .where(and(eq(pagos.id, pagoId), eq(pagos.clubId, clubId)))
        .for('update')
        .limit(1);
      if (!pago) throw new NotFoundException('pago_no_encontrado');
      if (pago.estado !== 'pendiente') throw new ErrorDominio('pago_ya_procesado');

      let tasa = aNumero(pago.tasaAplicada);
      let montoBase = aNumero(pago.montoBase);
      if (dto.tasaManual !== undefined) {
        if (pago.monedaPago === pago.monedaBase) throw new ErrorDominio('tasa_no_aplica_misma_moneda');
        tasa = dto.tasaManual;
        montoBase = aMonedaBase(aNumero(pago.montoPagado), tasa);
        if (montoBase < 0.01) throw new ErrorDominio('monto_demasiado_pequeno');
      }

      const abiertos = await this.cargosAbiertosDe(tx, pago.miembroId, true);
      const porId = new Map(abiertos.map((c) => [c.id, c]));

      let aplicaciones: Aplicacion[];
      if (dto.aplicaciones && dto.aplicaciones.length > 0) {
        const saldos = new Map(abiertos.map((c) => [c.id, saldoDeCargo(aNumero(c.montoBase), aNumero(c.montoPagadoBase))]));
        aplicaciones = dto.aplicaciones.map((a) => ({ cargoId: a.cargoId, monto: a.monto }));
        validarAplicaciones(montoBase, aplicaciones, saldos);
      } else {
        if (abiertos.length === 0) throw new ErrorDominio('sin_cargos_abiertos');
        const r = repartirPago(montoBase, abiertos.map((c) => this.aCargoAbierto(c)), pago.cargoIdsSugeridos);
        if (r.sobrante > 0) throw new ErrorDominio('pago_excede_la_deuda');
        aplicaciones = r.aplicaciones;
      }

      for (const a of aplicaciones) {
        const cargo = porId.get(a.cargoId)!;
        const nuevoPagado = sumar(aNumero(cargo.montoPagadoBase), a.monto);
        await tx.insert(pagoAplicaciones).values({ pagoId, cargoId: a.cargoId, montoBase: String(a.monto) });
        await tx
          .update(cargos)
          .set({
            montoPagadoBase: String(nuevoPagado),
            estado: estadoDeCargo(aNumero(cargo.montoBase), nuevoPagado),
          })
          .where(eq(cargos.id, a.cargoId));
      }

      await tx
        .update(pagos)
        .set({
          estado: 'aprobado',
          tasaAplicada: String(tasa),
          montoBase: String(montoBase),
          verificadoPor: usuarioId,
          verificadoEn: new Date(),
          motivoRechazo: null,
        })
        .where(eq(pagos.id, pagoId));
      await this.auditoria.registrar(
        {
          clubId,
          usuarioId,
          accion: 'pago_aprobado',
          entidad: 'pagos',
          entidadId: pagoId,
          detalle: { montoBase, tasa, aplicaciones },
        },
        tx,
      );
    });
    return this.obtener(clubId, pagoId, usuarioId);
  }

  async rechazar(clubId: string, pagoId: string, usuarioId: string, dto: RechazarPagoDto) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    if (!esUuid(pagoId)) throw new NotFoundException('pago_no_encontrado');
    const motivo = dto.motivo.trim();
    if (!motivo) throw new ErrorDominio('motivo_requerido');

    await this.db.transaction(async (tx) => {
      const [pago] = await tx
        .select()
        .from(pagos)
        .where(and(eq(pagos.id, pagoId), eq(pagos.clubId, clubId)))
        .for('update')
        .limit(1);
      if (!pago) throw new NotFoundException('pago_no_encontrado');
      if (pago.estado !== 'pendiente') throw new ErrorDominio('pago_ya_procesado');

      await tx
        .update(pagos)
        .set({ estado: 'rechazado', motivoRechazo: motivo, verificadoPor: usuarioId, verificadoEn: new Date() })
        .where(eq(pagos.id, pagoId));
      await this.auditoria.registrar(
        { clubId, usuarioId, accion: 'pago_rechazado', entidad: 'pagos', entidadId: pagoId, detalle: { motivo } },
        tx,
      );
    });
    return this.obtener(clubId, pagoId, usuarioId);
  }

  /** Deshace un pago ya aprobado (error de verificación): devuelve el saldo a los cargos. */
  async reversar(clubId: string, pagoId: string, usuarioId: string, dto: RechazarPagoDto) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    if (!esUuid(pagoId)) throw new NotFoundException('pago_no_encontrado');
    const motivo = dto.motivo.trim();
    if (!motivo) throw new ErrorDominio('motivo_requerido');

    await this.db.transaction(async (tx) => {
      const [pago] = await tx
        .select()
        .from(pagos)
        .where(and(eq(pagos.id, pagoId), eq(pagos.clubId, clubId)))
        .for('update')
        .limit(1);
      if (!pago) throw new NotFoundException('pago_no_encontrado');
      if (pago.estado !== 'aprobado') throw new ErrorDominio('solo_se_revierten_pagos_aprobados');

      const aplicaciones = await tx.select().from(pagoAplicaciones).where(eq(pagoAplicaciones.pagoId, pagoId));
      const ids = aplicaciones.map((a) => a.cargoId);
      const afectados = ids.length
        ? await tx.select().from(cargos).where(inArray(cargos.id, ids)).for('update')
        : [];
      const porId = new Map(afectados.map((c) => [c.id, c]));

      for (const a of aplicaciones) {
        const cargo = porId.get(a.cargoId);
        if (!cargo) continue;
        const nuevoPagado = Math.max(0, restar(aNumero(cargo.montoPagadoBase), aNumero(a.montoBase)));
        await tx
          .update(cargos)
          .set({
            montoPagadoBase: String(nuevoPagado),
            estado: cargo.estado === 'anulado' ? 'anulado' : estadoDeCargo(aNumero(cargo.montoBase), nuevoPagado),
          })
          .where(eq(cargos.id, a.cargoId));
      }
      await tx.delete(pagoAplicaciones).where(eq(pagoAplicaciones.pagoId, pagoId));
      await tx
        .update(pagos)
        .set({ estado: 'rechazado', motivoRechazo: motivo, verificadoPor: usuarioId, verificadoEn: new Date() })
        .where(eq(pagos.id, pagoId));
      await this.auditoria.registrar(
        {
          clubId,
          usuarioId,
          accion: 'pago_revertido',
          entidad: 'pagos',
          entidadId: pagoId,
          detalle: { motivo, aplicaciones: aplicaciones.map((a) => ({ cargoId: a.cargoId, monto: aNumero(a.montoBase) })) },
        },
        tx,
      );
    });
    return this.obtener(clubId, pagoId, usuarioId);
  }

  // ==========================================================================
  // Consulta
  // ==========================================================================

  private async enriquecer(filas: Array<{ pago: typeof pagos.$inferSelect; miembroNombre: string; categoriaNombre: string | null; clave: string | null; tipoMime: string | null }>) {
    const ids = filas.map((f) => f.pago.id);
    const aplicaciones = ids.length
      ? await this.db
          .select({
            pagoId: pagoAplicaciones.pagoId,
            cargoId: pagoAplicaciones.cargoId,
            monto: pagoAplicaciones.montoBase,
            descripcion: cargos.descripcion,
          })
          .from(pagoAplicaciones)
          .innerJoin(cargos, eq(cargos.id, pagoAplicaciones.cargoId))
          .where(inArray(pagoAplicaciones.pagoId, ids))
      : [];

    return Promise.all(
      filas.map(async (f) => {
        const p = f.pago;
        return {
          id: p.id,
          miembroId: p.miembroId,
          miembroNombre: f.miembroNombre,
          categoriaNombre: f.categoriaNombre ?? 'General',
          metodo: p.metodo,
          monedaPago: p.monedaPago,
          montoPagado: aNumero(p.montoPagado),
          monedaBase: p.monedaBase,
          tasaAplicada: aNumero(p.tasaAplicada),
          montoBase: aNumero(p.montoBase),
          referencia: p.referencia,
          fechaPago: p.fechaPago,
          estado: p.estado,
          motivoRechazo: p.motivoRechazo,
          notas: p.notas,
          verificadoEn: p.verificadoEn,
          creadoEn: p.creadoEn,
          comprobanteUrl: f.clave ? await this.storage.urlLectura(f.clave, '') : null,
          comprobanteTipo: f.tipoMime,
          aplicaciones: aplicaciones
            .filter((a) => a.pagoId === p.id)
            .map((a) => ({ cargoId: a.cargoId, descripcion: a.descripcion, monto: aNumero(a.monto) })),
        };
      }),
    );
  }

  private consultaPagos() {
    return this.db
      .select({
        pago: pagos,
        miembroNombre: nombreMiembroSql,
        categoriaNombre: categorias.nombre,
        clave: archivos.clave,
        tipoMime: archivos.tipoMime,
      })
      .from(pagos)
      .innerJoin(miembrosClub, eq(miembrosClub.id, pagos.miembroId))
      .leftJoin(usuarios, eq(usuarios.id, miembrosClub.usuarioId))
      .leftJoin(categorias, eq(categorias.id, miembrosClub.categoriaId))
      .leftJoin(archivos, eq(archivos.id, pagos.comprobanteArchivoId));
  }

  async listar(clubId: string, usuarioId: string, filtros: FiltrosPagos) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);

    const condiciones = [eq(pagos.clubId, clubId)];
    if (['pendiente', 'aprobado', 'rechazado'].includes(filtros.estado ?? '')) {
      condiciones.push(eq(pagos.estado, filtros.estado as 'pendiente'));
    }
    if (['pago_movil', 'transferencia', 'zelle', 'efectivo', 'otro'].includes(filtros.metodo ?? '')) {
      condiciones.push(eq(pagos.metodo, filtros.metodo as 'efectivo'));
    }
    if (esUuid(filtros.miembroId)) condiciones.push(eq(pagos.miembroId, filtros.miembroId));
    if (esUuid(filtros.categoriaId)) condiciones.push(eq(miembrosClub.categoriaId, filtros.categoriaId));
    if (esUuid(filtros.conceptoId)) {
      condiciones.push(
        or(
          exists(
            this.db
              .select({ one: sql`1` })
              .from(pagoAplicaciones)
              .innerJoin(cargos, eq(cargos.id, pagoAplicaciones.cargoId))
              .where(and(eq(pagoAplicaciones.pagoId, pagos.id), eq(cargos.conceptoId, filtros.conceptoId))),
          ),
          exists(
            this.db
              .select({ one: sql`1` })
              .from(cargos)
              .where(and(sql`${cargos.id} = any(${pagos.cargoIdsSugeridos})`, eq(cargos.conceptoId, filtros.conceptoId))),
          ),
        )!,
      );
    }
    if (filtros.desde && FECHA_ISO.test(filtros.desde)) condiciones.push(gte(pagos.fechaPago, filtros.desde));
    if (filtros.hasta && FECHA_ISO.test(filtros.hasta)) condiciones.push(lte(pagos.fechaPago, filtros.hasta));
    const q = filtros.q?.trim();
    if (q) {
      const patron = `%${escaparLike(q)}%`;
      condiciones.push(or(ilike(nombreMiembroSql, patron), ilike(pagos.referencia, patron))!);
    }

    const { limite, desplazamiento, pagina, porPagina } = paginacion(filtros.pagina, filtros.porPagina);
    const [filas, [{ total }]] = await Promise.all([
      this.consultaPagos()
        .where(and(...condiciones))
        .orderBy(desc(pagos.creadoEn))
        .limit(limite)
        .offset(desplazamiento),
      this.db
        .select({ total: sql<number>`count(*)::int` })
        .from(pagos)
        .innerJoin(miembrosClub, eq(miembrosClub.id, pagos.miembroId))
        .leftJoin(usuarios, eq(usuarios.id, miembrosClub.usuarioId))
        .where(and(...condiciones)),
    ]);

    return { items: await this.enriquecer(filas), total, pagina, porPagina };
  }

  /** Detalle de un pago: el tesorero ve cualquiera; el jugador solo los suyos. */
  async obtener(clubId: string, pagoId: string, usuarioId: string) {
    await this.clubesService.asegurarMembresiaClub(clubId, usuarioId);
    if (!esUuid(pagoId)) throw new NotFoundException('pago_no_encontrado');

    const [fila] = await this.consultaPagos()
      .where(and(eq(pagos.id, pagoId), eq(pagos.clubId, clubId)))
      .limit(1);
    if (!fila) throw new NotFoundException('pago_no_encontrado');

    if (!(await this.esGestor(clubId, usuarioId))) {
      const propio = await this.miembroDelUsuario(clubId, usuarioId);
      if (!propio || propio.id !== fila.pago.miembroId) throw new ForbiddenException('no_autorizado_pago');
    }
    return (await this.enriquecer([fila]))[0];
  }

  async misPagos(clubId: string, usuarioId: string) {
    await this.clubesService.asegurarMembresiaClub(clubId, usuarioId);
    const propio = await this.miembroDelUsuario(clubId, usuarioId);
    if (!propio) throw new ForbiddenException('sin_ficha_de_jugador');

    const filas = await this.consultaPagos()
      .where(and(eq(pagos.clubId, clubId), eq(pagos.miembroId, propio.id)))
      .orderBy(desc(pagos.creadoEn))
      .limit(100);
    return this.enriquecer(filas);
  }
}

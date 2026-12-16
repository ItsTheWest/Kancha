import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type Redis from 'ioredis';
import { DB } from '../database/database.module';
import type { Database } from '../database/database.module';
import {
  categorias,
  cargos,
  clubes,
  conceptoDestinatarios,
  conceptosPago,
  miembroRoles,
  miembrosClub,
  rolesClub,
} from '../database/schema';
import { REDIS } from '../redis/redis.module';
import { ClubesService } from '../clubes/clubes.service';
import { AuditoriaService } from './auditoria.service';
import { ROLES_PAGOS, esUuid } from './comun';
import type { ActualizarConceptoDto, CrearConceptoDto, DefinirDestinatariosDto } from './dto/dtos';
import { calcularMontoCargo, type Descuento } from './dominio/cargos';
import { ErrorDominio, aNumero } from './dominio/dinero';
import {
  calcularVencimiento,
  clavePeriodo,
  esFechaValida,
  fechaCaracas,
  minutosCaracas,
  periodoAEmitir,
  type Frecuencia,
  type ModoVencimiento,
} from './dominio/periodos';
import { TasasService } from './tasas.service';

type Concepto = typeof conceptosPago.$inferSelect;

const HORA_EMISION_MIN = 6 * 60; // los cargos periódicos se emiten a las 6:00 a. m. (Venezuela)

export interface ResultadoEmision {
  creados: number;
  yaExistian: number;
  omitidosPorBeca: number;
  sinDestinatarios: boolean;
}

@Injectable()
export class ConceptosService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(ConceptosService.name);
  private temporizador: NodeJS.Timeout | null = null;

  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly clubesService: ClubesService,
    private readonly tasas: TasasService,
    private readonly auditoria: AuditoriaService,
  ) {}

  // ==========================================================================
  // Programador diario de cargos periódicos
  // ==========================================================================

  onModuleInit() {
    if (process.env.PAGOS_PROGRAMADOR === 'off') return;
    this.temporizador = setInterval(() => {
      void this.tick().catch((e) => this.logger.warn(`Emisión diaria falló: ${(e as Error).message}`));
    }, 5 * 60_000);
    this.temporizador.unref();
  }

  onApplicationShutdown() {
    if (this.temporizador) clearInterval(this.temporizador);
  }

  async tick(ahora = new Date()) {
    if (minutosCaracas(ahora) < HORA_EMISION_MIN) return;
    const hoy = fechaCaracas(ahora);
    // Una sola instancia emite por día (la clave caduca a los 2 días).
    const clave = `pagos:cargos:emision:${hoy}`;
    const tomada = await this.redis.set(clave, '1', 'EX', 172_800, 'NX').catch(() => 'OK');
    if (tomada !== 'OK') return;
    try {
      const r = await this.emitirPeriodicos(hoy);
      this.logger.log(`Cargos periódicos ${hoy}: ${r.creados} creados`);
    } catch (error) {
      await this.redis.del(clave).catch(() => undefined); // reintenta en el siguiente ciclo
      throw error;
    }
  }

  // ==========================================================================
  // Conceptos
  // ==========================================================================

  /** Crea el concepto «Mensualidad» predefinido (editable) si el club aún no lo tiene. */
  async asegurarMensualidad(clubId: string) {
    await this.db
      .insert(conceptosPago)
      .values({
        clubId,
        nombre: 'Mensualidad',
        descripcion: 'Cuota mensual de los jugadores del club',
        tipo: 'mensualidad',
        montoBase: '0',
        frecuencia: 'mensual',
        diaEmision: 1,
        vencimientoModo: 'dia_fijo',
        vencimientoValor: 5,
        alcance: 'club',
        esSistema: true,
      })
      .onConflictDoNothing();
  }

  async listar(clubId: string, usuarioId: string, filtros: { alcance?: string; activo?: boolean } = {}) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    await this.asegurarMensualidad(clubId);
    await this.tasas.obtenerConfiguracion(clubId);

    const condiciones = [eq(conceptosPago.clubId, clubId)];
    if (filtros.alcance === 'club' || filtros.alcance === 'categoria' || filtros.alcance === 'jugadores') {
      condiciones.push(eq(conceptosPago.alcance, filtros.alcance));
    }
    if (filtros.activo !== undefined) condiciones.push(eq(conceptosPago.activo, filtros.activo));

    const filas = await this.db
      .select({
        concepto: conceptosPago,
        categoriaNombre: categorias.nombre,
        totalCargos: sql<number>`(SELECT count(*)::int FROM cargos c WHERE c.concepto_id = ${conceptosPago.id})`,
        totalDestinatarios: sql<number>`(SELECT count(*)::int FROM concepto_destinatarios d WHERE d.concepto_id = ${conceptosPago.id})`,
      })
      .from(conceptosPago)
      .leftJoin(categorias, eq(categorias.id, conceptosPago.categoriaId))
      .where(and(...condiciones))
      .orderBy(asc(conceptosPago.creadoEn));

    return filas.map((f) => this.presentar(f.concepto, f.categoriaNombre, f.totalCargos, f.totalDestinatarios));
  }

  private presentar(c: Concepto, categoriaNombre: string | null, totalCargos = 0, totalDestinatarios = 0) {
    return { ...c, montoBase: aNumero(c.montoBase), categoriaNombre, totalCargos, totalDestinatarios };
  }

  private async obtenerConcepto(clubId: string, conceptoId: string): Promise<Concepto> {
    if (!esUuid(conceptoId)) throw new NotFoundException('concepto_no_encontrado');
    const [c] = await this.db
      .select()
      .from(conceptosPago)
      .where(and(eq(conceptosPago.id, conceptoId), eq(conceptosPago.clubId, clubId)))
      .limit(1);
    if (!c) throw new NotFoundException('concepto_no_encontrado');
    return c;
  }

  async obtener(clubId: string, conceptoId: string, usuarioId: string) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    const c = await this.obtenerConcepto(clubId, conceptoId);
    return this.presentar(c, null);
  }

  /** Reglas de coherencia de un concepto (frecuencia, vencimiento y alcance). */
  private async validarYNormalizar(
    clubId: string,
    datos: {
      frecuencia: Frecuencia;
      diaEmision?: number | null;
      vencimientoModo: ModoVencimiento;
      vencimientoValor?: number | null;
      vencimientoFecha?: string | null;
      alcance: 'club' | 'categoria' | 'jugadores';
      categoriaId?: string | null;
    },
  ): Promise<{
    diaEmision: number | null;
    vencimientoValor: number | null;
    vencimientoFecha: string | null;
    categoriaId: string | null;
  }> {
    if (datos.vencimientoModo === 'fecha_fija') {
      if (!datos.vencimientoFecha) throw new ErrorDominio('vencimiento_requiere_fecha');
      if (!esFechaValida(datos.vencimientoFecha)) throw new ErrorDominio('fecha_invalida');
    } else if (datos.vencimientoModo !== 'ninguno') {
      if (datos.vencimientoValor === undefined || datos.vencimientoValor === null) {
        throw new ErrorDominio('vencimiento_requiere_valor');
      }
      if (datos.vencimientoModo === 'dia_fijo' && (datos.vencimientoValor < 1 || datos.vencimientoValor > 31)) {
        throw new ErrorDominio('dia_de_vencimiento_invalido');
      }
    }

    if (datos.alcance === 'categoria') {
      if (!datos.categoriaId) throw new ErrorDominio('categoria_requerida');
      const [cat] = await this.db
        .select({ id: categorias.id })
        .from(categorias)
        .where(and(eq(categorias.id, datos.categoriaId), eq(categorias.clubId, clubId)))
        .limit(1);
      if (!cat) throw new ErrorDominio('categoria_no_pertenece_al_club');
    }

    return {
      diaEmision: datos.frecuencia === 'unico' ? null : (datos.diaEmision ?? 1),
      vencimientoValor:
        datos.vencimientoModo === 'dia_fijo' || datos.vencimientoModo === 'dias_despues'
          ? (datos.vencimientoValor ?? null)
          : null,
      vencimientoFecha: datos.vencimientoModo === 'fecha_fija' ? (datos.vencimientoFecha ?? null) : null,
      categoriaId: datos.alcance === 'categoria' ? (datos.categoriaId ?? null) : null,
    };
  }

  async crear(clubId: string, usuarioId: string, dto: CrearConceptoDto) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    const alcance = dto.alcance ?? 'club';
    const vencimientoModo = dto.vencimientoModo ?? 'ninguno';
    const norm = await this.validarYNormalizar(clubId, {
      frecuencia: dto.frecuencia,
      diaEmision: dto.diaEmision,
      vencimientoModo,
      vencimientoValor: dto.vencimientoValor,
      vencimientoFecha: dto.vencimientoFecha,
      alcance,
      categoriaId: dto.categoriaId,
    });

    const [c] = await this.db
      .insert(conceptosPago)
      .values({
        clubId,
        nombre: dto.nombre,
        descripcion: dto.descripcion ?? null,
        tipo: dto.tipo ?? 'otro',
        montoBase: String(dto.montoBase),
        frecuencia: dto.frecuencia,
        diaEmision: norm.diaEmision,
        vencimientoModo,
        vencimientoValor: norm.vencimientoValor,
        vencimientoFecha: norm.vencimientoFecha,
        alcance,
        categoriaId: norm.categoriaId,
        activo: dto.activo ?? true,
        creadoPor: usuarioId,
      })
      .returning();
    await this.auditoria.registrar({
      clubId,
      usuarioId,
      accion: 'concepto_creado',
      entidad: 'conceptos_pago',
      entidadId: c.id,
      detalle: { nombre: c.nombre, frecuencia: c.frecuencia, montoBase: dto.montoBase },
    });
    return this.presentar(c, null);
  }

  async actualizar(clubId: string, conceptoId: string, usuarioId: string, dto: ActualizarConceptoDto) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    const actual = await this.obtenerConcepto(clubId, conceptoId);

    const frecuencia = dto.frecuencia ?? actual.frecuencia;
    const vencimientoModo = dto.vencimientoModo ?? actual.vencimientoModo;
    const alcance = dto.alcance ?? actual.alcance;
    const norm = await this.validarYNormalizar(clubId, {
      frecuencia,
      diaEmision: dto.diaEmision ?? actual.diaEmision,
      vencimientoModo,
      vencimientoValor: dto.vencimientoValor ?? (dto.vencimientoModo ? undefined : actual.vencimientoValor),
      vencimientoFecha: dto.vencimientoFecha ?? (dto.vencimientoModo ? undefined : actual.vencimientoFecha),
      alcance,
      categoriaId: dto.categoriaId ?? actual.categoriaId,
    });

    const [c] = await this.db
      .update(conceptosPago)
      .set({
        nombre: dto.nombre ?? actual.nombre,
        descripcion: dto.descripcion ?? actual.descripcion,
        tipo: actual.esSistema ? actual.tipo : (dto.tipo ?? actual.tipo),
        montoBase: dto.montoBase !== undefined ? String(dto.montoBase) : actual.montoBase,
        frecuencia,
        diaEmision: norm.diaEmision,
        vencimientoModo,
        vencimientoValor: norm.vencimientoValor,
        vencimientoFecha: norm.vencimientoFecha,
        alcance,
        categoriaId: norm.categoriaId,
        activo: dto.activo ?? actual.activo,
      })
      .where(eq(conceptosPago.id, conceptoId))
      .returning();
    await this.auditoria.registrar({
      clubId,
      usuarioId,
      accion: 'concepto_actualizado',
      entidad: 'conceptos_pago',
      entidadId: conceptoId,
      detalle: { montoBase: { antes: aNumero(actual.montoBase), despues: aNumero(c.montoBase) } },
    });
    return this.presentar(c, null);
  }

  /** Borra un concepto sin cargos; si ya generó cargos solo se puede desactivar. */
  async eliminar(clubId: string, conceptoId: string, usuarioId: string) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    const actual = await this.obtenerConcepto(clubId, conceptoId);
    if (actual.esSistema) throw new ErrorDominio('concepto_predefinido_no_se_elimina');

    const [{ n }] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(cargos)
      .where(eq(cargos.conceptoId, conceptoId));
    if (n > 0) throw new ErrorDominio('concepto_con_cargos');

    await this.db.delete(conceptosPago).where(eq(conceptosPago.id, conceptoId));
    await this.auditoria.registrar({
      clubId,
      usuarioId,
      accion: 'concepto_eliminado',
      entidad: 'conceptos_pago',
      entidadId: conceptoId,
      detalle: { nombre: actual.nombre },
    });
    return { ok: true };
  }

  // ==========================================================================
  // Destinatarios y descuentos
  // ==========================================================================

  async listarDestinatarios(clubId: string, conceptoId: string, usuarioId: string) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    await this.obtenerConcepto(clubId, conceptoId);
    const filas = await this.db
      .select()
      .from(conceptoDestinatarios)
      .where(eq(conceptoDestinatarios.conceptoId, conceptoId));
    return filas.map((f) => ({ ...f, descuentoValor: aNumero(f.descuentoValor) }));
  }

  /** Reemplaza los destinatarios (alcance «jugadores») y/o descuentos del concepto. */
  async definirDestinatarios(clubId: string, conceptoId: string, usuarioId: string, dto: DefinirDestinatariosDto) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    const concepto = await this.obtenerConcepto(clubId, conceptoId);

    const ids = dto.destinatarios.map((d) => d.miembroId);
    if (new Set(ids).size !== ids.length) throw new ErrorDominio('destinatario_duplicado');

    for (const d of dto.destinatarios) {
      const tipo = d.descuentoTipo ?? 'ninguno';
      const valor = d.descuentoValor ?? 0;
      if (tipo === 'porcentaje' && valor > 100) throw new ErrorDominio('porcentaje_invalido');
      if (tipo !== 'ninguno' && valor <= 0) throw new ErrorDominio('descuento_invalido');
    }

    if (ids.length > 0) {
      const validos = await this.db
        .select({ id: miembrosClub.id })
        .from(miembrosClub)
        .where(and(eq(miembrosClub.clubId, clubId), inArray(miembrosClub.id, ids)));
      if (validos.length !== ids.length) throw new ErrorDominio('miembro_no_pertenece_al_club');
    }

    await this.db.transaction(async (tx) => {
      await tx.delete(conceptoDestinatarios).where(eq(conceptoDestinatarios.conceptoId, conceptoId));
      if (dto.destinatarios.length > 0) {
        await tx.insert(conceptoDestinatarios).values(
          dto.destinatarios.map((d) => ({
            conceptoId,
            miembroId: d.miembroId,
            descuentoTipo: d.descuentoTipo ?? 'ninguno',
            descuentoValor: String(d.descuentoValor ?? 0),
            motivo: (d.descuentoTipo ?? 'ninguno') === 'ninguno' ? null : (d.motivo ?? null),
          })),
        );
      }
    });
    const cargosActualizados = await this.reajustarCargosDelPeriodo(concepto);
    await this.auditoria.registrar({
      clubId,
      usuarioId,
      accion: 'destinatarios_definidos',
      entidad: 'conceptos_pago',
      entidadId: conceptoId,
      detalle: { total: dto.destinatarios.length, cargosActualizados },
    });
    return {
      destinatarios: await this.listarDestinatarios(clubId, conceptoId, usuarioId),
      cargosActualizados,
    };
  }

  // ==========================================================================
  // Emisión de cargos
  // ==========================================================================

  /**
   * Al cambiar becas, descuentos o montos especiales, los cargos del periodo en curso que todavía no
   * tienen ningún pago se recalculan. Los que ya recibieron abonos, los de periodos anteriores y los
   * pagados no se tocan. Un cargo que pasa a costar 0 (beca total) se anula.
   */
  private async reajustarCargosDelPeriodo(concepto: Concepto): Promise<number> {
    const periodo = clavePeriodo(concepto.frecuencia, fechaCaracas(new Date()));
    const pendientes = await this.db
      .select()
      .from(cargos)
      .where(
        and(
          eq(cargos.conceptoId, concepto.id),
          eq(cargos.periodo, periodo),
          eq(cargos.estado, 'pendiente'),
          sql`${cargos.montoPagadoBase} = 0`,
        ),
      );
    if (pendientes.length === 0) return 0;

    const ajustes = await this.db.select().from(conceptoDestinatarios).where(eq(conceptoDestinatarios.conceptoId, concepto.id));
    const porMiembro = new Map(ajustes.map((d) => [d.miembroId, d]));

    let actualizados = 0;
    for (const c of pendientes) {
      const ajuste = porMiembro.get(c.miembroId);
      const m = calcularMontoCargo(
        aNumero(concepto.montoBase),
        ajuste ? { tipo: ajuste.descuentoTipo, valor: aNumero(ajuste.descuentoValor) } : undefined,
      );
      const nota = ajuste && ajuste.descuentoTipo !== 'ninguno' ? (ajuste.motivo ?? null) : null;
      const igual =
        m.neto === aNumero(c.montoBase) && m.bruto === aNumero(c.montoBrutoBase) && m.descuento === aNumero(c.descuentoBase) && nota === c.notaAjuste;
      if (igual) continue;

      if (m.neto <= 0) {
        await this.db.update(cargos).set({ estado: 'anulado', notaAjuste: nota ?? 'Beca total' }).where(eq(cargos.id, c.id));
      } else {
        await this.db
          .update(cargos)
          .set({ montoBrutoBase: String(m.bruto), descuentoBase: String(m.descuento), montoBase: String(m.neto), notaAjuste: nota })
          .where(eq(cargos.id, c.id));
      }
      actualizados += 1;
    }
    return actualizados;
  }

  /** Jugadores activos del club a quienes alcanza un concepto (rol «Jugador», según su alcance). */
  private async resolverObjetivos(clubId: string, concepto: Concepto, miembroIds?: string[]): Promise<string[]> {
    const jugadores = await this.db
      .selectDistinct({ id: miembrosClub.id, categoriaId: miembrosClub.categoriaId })
      .from(miembrosClub)
      .innerJoin(miembroRoles, eq(miembroRoles.miembroId, miembrosClub.id))
      .innerJoin(rolesClub, eq(rolesClub.id, miembroRoles.rolId))
      .where(and(eq(miembrosClub.clubId, clubId), eq(miembrosClub.estado, 'activo'), eq(rolesClub.nombre, 'Jugador')));

    if (miembroIds) {
      const permitidos = new Set(jugadores.map((j) => j.id));
      const invalidos = miembroIds.filter((id) => !permitidos.has(id));
      if (invalidos.length > 0) throw new ErrorDominio('miembro_no_elegible');
      return [...new Set(miembroIds)];
    }

    if (concepto.alcance === 'categoria') {
      return jugadores.filter((j) => j.categoriaId === concepto.categoriaId).map((j) => j.id);
    }
    if (concepto.alcance === 'jugadores') {
      const filas = await this.db
        .select({ id: conceptoDestinatarios.miembroId })
        .from(conceptoDestinatarios)
        .where(eq(conceptoDestinatarios.conceptoId, concepto.id));
      const elegidos = new Set(filas.map((f) => f.id));
      return jugadores.filter((j) => elegidos.has(j.id)).map((j) => j.id);
    }
    return jugadores.map((j) => j.id);
  }

  private async emitir(
    clubId: string,
    concepto: Concepto,
    miembroIds: string[],
    periodo: string,
    emitidoEn: string,
  ): Promise<ResultadoEmision> {
    if (miembroIds.length === 0) return { creados: 0, yaExistian: 0, omitidosPorBeca: 0, sinDestinatarios: true };

    const config = await this.tasas.obtenerConfiguracion(clubId);
    const vence = calcularVencimiento(concepto.vencimientoModo, concepto.vencimientoValor, emitidoEn, concepto.vencimientoFecha);
    const descuentosFilas = await this.db
      .select()
      .from(conceptoDestinatarios)
      .where(eq(conceptoDestinatarios.conceptoId, concepto.id));
    const descuentos = new Map<string, Descuento>(
      descuentosFilas.map((d) => [d.miembroId, { tipo: d.descuentoTipo, valor: aNumero(d.descuentoValor) }]),
    );
    const notas = new Map(
      descuentosFilas.filter((d) => d.descuentoTipo !== 'ninguno' && d.motivo).map((d) => [d.miembroId, d.motivo as string]),
    );

    const etiqueta = periodo === 'unico' ? concepto.nombre : `${concepto.nombre} · ${periodo}`;
    let omitidosPorBeca = 0;
    const valores: (typeof cargos.$inferInsert)[] = [];
    for (const miembroId of miembroIds) {
      const m = calcularMontoCargo(aNumero(concepto.montoBase), descuentos.get(miembroId));
      if (m.neto <= 0) {
        omitidosPorBeca += 1;
        continue;
      }
      valores.push({
        clubId,
        conceptoId: concepto.id,
        miembroId,
        descripcion: etiqueta,
        periodo,
        moneda: config.monedaCobro,
        montoBrutoBase: String(m.bruto),
        descuentoBase: String(m.descuento),
        montoBase: String(m.neto),
        emitidoEn,
        fechaVencimiento: vence,
        notaAjuste: notas.get(miembroId) ?? null,
        estado: 'pendiente',
      });
    }

    let creados = 0;
    for (let i = 0; i < valores.length; i += 200) {
      const lote = valores.slice(i, i + 200);
      const insertados = await this.db
        .insert(cargos)
        .values(lote)
        .onConflictDoNothing()
        .returning({ id: cargos.id });
      creados += insertados.length;
    }
    return { creados, yaExistian: valores.length - creados, omitidosPorBeca, sinDestinatarios: false };
  }

  /** Emisión manual: un único concepto, para todos sus destinatarios o solo para los jugadores indicados. */
  async generarCargos(clubId: string, conceptoId: string, usuarioId: string, miembroIds?: string[]) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    const concepto = await this.obtenerConcepto(clubId, conceptoId);
    if (!concepto.activo) throw new ErrorDominio('concepto_inactivo');
    if (aNumero(concepto.montoBase) <= 0) throw new ErrorDominio('concepto_sin_monto');

    const hoy = fechaCaracas(new Date());
    const periodo = clavePeriodo(concepto.frecuencia, hoy);
    const objetivos = await this.resolverObjetivos(clubId, concepto, miembroIds);
    const resultado = await this.emitir(clubId, concepto, objetivos, periodo, hoy);
    await this.auditoria.registrar({
      clubId,
      usuarioId,
      accion: 'cargos_generados',
      entidad: 'conceptos_pago',
      entidadId: conceptoId,
      detalle: { periodo, ...resultado },
    });
    return { periodo, ...resultado };
  }

  /** Emite el periodo en curso de todos los conceptos periódicos activos (de un club o de todos). */
  async emitirPeriodicos(hoy: string, clubId?: string) {
    const condiciones = [
      eq(conceptosPago.activo, true),
      sql`${conceptosPago.frecuencia} <> 'unico'`,
      sql`${conceptosPago.montoBase} > 0`,
      eq(clubes.estado, 'activo'),
    ];
    if (clubId) condiciones.push(eq(conceptosPago.clubId, clubId));

    const lista = await this.db
      .select({ concepto: conceptosPago })
      .from(conceptosPago)
      .innerJoin(clubes, eq(clubes.id, conceptosPago.clubId))
      .where(and(...condiciones));

    const total = { creados: 0, yaExistian: 0, omitidosPorBeca: 0, conceptos: 0 };
    for (const { concepto } of lista) {
      const periodo = periodoAEmitir(
        { frecuencia: concepto.frecuencia, diaEmision: concepto.diaEmision },
        hoy,
      );
      if (!periodo) continue;
      try {
        const objetivos = await this.resolverObjetivos(concepto.clubId, concepto);
        const r = await this.emitir(concepto.clubId, concepto, objetivos, periodo.clave, periodo.emitidoEn);
        total.creados += r.creados;
        total.yaExistian += r.yaExistian;
        total.omitidosPorBeca += r.omitidosPorBeca;
        total.conceptos += 1;
      } catch (error) {
        // Un concepto con problemas no debe frenar a los demás clubes.
        this.logger.warn(`Concepto ${concepto.id} no se pudo emitir: ${(error as Error).message}`);
      }
    }
    return total;
  }

  async emitirPeriodicosClub(clubId: string, usuarioId: string) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    const hoy = fechaCaracas(new Date());
    const resultado = await this.emitirPeriodicos(hoy, clubId);
    await this.auditoria.registrar({
      clubId,
      usuarioId,
      accion: 'emision_periodica_manual',
      entidad: 'conceptos_pago',
      detalle: { hoy, ...resultado },
    });
    return resultado;
  }
}

import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { and, desc, eq, isNull, lte, max, sql } from 'drizzle-orm';
import type Redis from 'ioredis';
import { DB } from '../database/database.module';
import type { Database } from '../database/database.module';
import { configuracionCobrosClub, tasasCambio, type MonedaBase, type MonedaPago } from '../database/schema';
import { REDIS } from '../redis/redis.module';
import { AuditoriaService } from './auditoria.service';
import { ClubesService } from '../clubes/clubes.service';
import { ErrorDominio, aNumero, tasaDePago, tasaValida } from './dominio/dinero';
import {
  URL_COTIZACIONES,
  debeSincronizarAhora,
  necesitaSincronizacionInicial,
  parsearCotizaciones,
  seleccionarTasa,
  tasaDesactualizada,
  type EstadoSincronizacion,
  type TasaRegistrada,
} from './dominio/tasas';
import { ROLES_PAGOS } from './comun';

const CLAVE_INTENTO = 'pagos:tasas:ultimo_intento';
const CLAVE_BLOQUEO = 'pagos:tasas:bloqueo';

export interface TasaEfectiva {
  moneda: MonedaBase;
  promedio: number;
  fuente: 'oficial' | 'personalizada';
  vigenteDesde: Date;
}

@Injectable()
export class TasasService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(TasasService.name);
  private temporizador: NodeJS.Timeout | null = null;
  private ultimoIntentoMemoria: Date | null = null;

  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly clubesService: ClubesService,
    private readonly auditoria: AuditoriaService,
  ) {}

  // ==========================================================================
  // Programador (hora de Venezuela)
  // ==========================================================================

  async onModuleInit() {
    if (process.env.PAGOS_PROGRAMADOR === 'off') return;

    // Al arrancar: si no hay tasas o falta la del día, sincronizar de inmediato sin esperar a la noche.
    void this.estado()
      .then(async (estado) => {
        if (necesitaSincronizacionInicial(estado.ultimaVigente) || debeSincronizarAhora(new Date(), estado)) {
          await this.sincronizar();
        }
      })
      .catch((e) => this.logger.warn(`Sincronización inicial omitida: ${(e as Error).message}`));

    this.temporizador = setInterval(() => {
      void this.tick().catch((e) => this.logger.warn(`Tick de tasas falló: ${(e as Error).message}`));
    }, 60_000);
    this.temporizador.unref();
  }

  onApplicationShutdown() {
    if (this.temporizador) clearInterval(this.temporizador);
  }

  private async estado(): Promise<EstadoSincronizacion> {
    const [fila] = await this.db
      .select({ ultima: max(tasasCambio.vigenteDesde) })
      .from(tasasCambio)
      .where(isNull(tasasCambio.clubId));
    const ultimaVigente = fila?.ultima ? new Date(fila.ultima) : null;

    let ultimoIntento = this.ultimoIntentoMemoria;
    try {
      const guardado = await this.redis.get(CLAVE_INTENTO);
      if (guardado) ultimoIntento = new Date(guardado);
    } catch {
      // Sin Redis se usa la memoria del proceso.
    }
    return { ultimaVigente, ultimoIntento };
  }

  async tick(ahora = new Date()) {
    const estado = await this.estado();
    if (!debeSincronizarAhora(ahora, estado)) return;
    await this.sincronizar();
  }

  /**
   * Consulta https://ve.dolarapi.com/v1/cotizaciones y guarda las cotizaciones nuevas.
   * Un bloqueo en Redis evita que dos instancias consulten a la vez.
   */
  async sincronizar(): Promise<{ nuevas: number; leidas: number; descartadas: string[]; omitida?: boolean }> {
    let bloqueado = true;
    try {
      bloqueado = (await this.redis.set(CLAVE_BLOQUEO, '1', 'EX', 120, 'NX')) === 'OK';
    } catch {
      bloqueado = true; // sin Redis se sigue (una sola instancia)
    }
    if (!bloqueado) return { nuevas: 0, leidas: 0, descartadas: [], omitida: true };

    try {
      const ahora = new Date();
      this.ultimoIntentoMemoria = ahora;
      await this.redis.set(CLAVE_INTENTO, ahora.toISOString(), 'EX', 172_800).catch(() => undefined);

      const respuesta = await fetch(URL_COTIZACIONES, {
        signal: AbortSignal.timeout(10_000),
        headers: { accept: 'application/json' },
      });
      if (!respuesta.ok) throw new Error(`http_${respuesta.status}`);

      const { validas, descartadas } = parsearCotizaciones(await respuesta.json());
      if (descartadas.length > 0) this.logger.warn(`Cotizaciones descartadas: ${descartadas.join(', ')}`);
      if (validas.length === 0) return { nuevas: 0, leidas: 0, descartadas };

      const insertadas = await this.db
        .insert(tasasCambio)
        .values(
          validas.map((c) => ({
            clubId: null,
            moneda: c.moneda,
            fuente: c.fuente,
            nombre: c.nombre,
            compra: c.compra === null ? null : String(c.compra),
            venta: c.venta === null ? null : String(c.venta),
            promedio: String(c.promedio),
            vigenteDesde: c.vigenteDesde,
          })),
        )
        .onConflictDoNothing()
        .returning({ id: tasasCambio.id });

      // Si la API ajustó el promedio manteniendo la misma fechaActualizacion, reflejar el cambio.
      let actualizadas = 0;
      if (insertadas.length < validas.length) {
        for (const c of validas) {
          const [existente] = await this.db
            .select({ id: tasasCambio.id, promedio: tasasCambio.promedio })
            .from(tasasCambio)
            .where(
              and(
                isNull(tasasCambio.clubId),
                eq(tasasCambio.moneda, c.moneda),
                eq(tasasCambio.fuente, c.fuente),
                eq(tasasCambio.vigenteDesde, c.vigenteDesde),
              ),
            )
            .limit(1);
          if (existente && Math.abs(aNumero(existente.promedio) - c.promedio) > 1e-6) {
            await this.db
              .update(tasasCambio)
              .set({
                nombre: c.nombre,
                compra: c.compra === null ? null : String(c.compra),
                venta: c.venta === null ? null : String(c.venta),
                promedio: String(c.promedio),
                obtenidaEn: ahora,
              })
              .where(eq(tasasCambio.id, existente.id));
            actualizadas++;
          }
        }
      }

      const nuevas = insertadas.length + actualizadas;
      if (nuevas > 0) this.logger.log(`Tasas oficiales nuevas/actualizadas: ${nuevas}`);
      return { nuevas, leidas: validas.length, descartadas };
    } catch (error) {
      // Se conserva la última tasa conocida; nunca se inventa una.
      this.logger.warn(`No se pudo consultar la API de tasas: ${(error as Error).message}`);
      throw new ErrorDominio('tasas_no_disponibles');
    } finally {
      await this.redis.del(CLAVE_BLOQUEO).catch(() => undefined);
    }
  }

  // ==========================================================================
  // Lectura
  // ==========================================================================

  async obtenerConfiguracion(clubId: string) {
    await this.db.insert(configuracionCobrosClub).values({ clubId }).onConflictDoNothing();
    const [config] = await this.db
      .select()
      .from(configuracionCobrosClub)
      .where(eq(configuracionCobrosClub.clubId, clubId))
      .limit(1);
    return config;
  }

  private async ultimaTasa(
    moneda: MonedaBase,
    fuente: 'oficial' | 'personalizada',
    clubId: string | null,
    enFecha: Date,
  ): Promise<TasaRegistrada | null> {
    const [fila] = await this.db
      .select({ promedio: tasasCambio.promedio, vigenteDesde: tasasCambio.vigenteDesde })
      .from(tasasCambio)
      .where(
        and(
          eq(tasasCambio.moneda, moneda),
          eq(tasasCambio.fuente, fuente),
          clubId ? eq(tasasCambio.clubId, clubId) : isNull(tasasCambio.clubId),
          lte(tasasCambio.vigenteDesde, enFecha),
        ),
      )
      .orderBy(desc(tasasCambio.vigenteDesde), desc(tasasCambio.obtenidaEn))
      .limit(1);
    return fila ? { promedio: aNumero(fila.promedio), vigenteDesde: new Date(fila.vigenteDesde), fuente } : null;
  }

  /** Tasa en bolívares por 1 unidad de `moneda` que aplica a un club (BCV o personalizada). */
  async tasaVigenteClub(clubId: string, moneda: MonedaBase, enFecha = new Date()): Promise<TasaEfectiva | null> {
    const config = await this.obtenerConfiguracion(clubId);
    const [oficial, personalizada] = await Promise.all([
      this.ultimaTasa(moneda, 'oficial', null, enFecha),
      config.tipoTasa === 'personalizada' ? this.ultimaTasa(moneda, 'personalizada', clubId, enFecha) : null,
    ]);
    const elegida = seleccionarTasa({
      tipoTasa: config.tipoTasa,
      oficiales: oficial ? [oficial] : [],
      personalizadas: personalizada ? [personalizada] : [],
      enFecha,
    });
    return elegida ? { moneda, promedio: elegida.promedio, fuente: elegida.fuente, vigenteDesde: elegida.vigenteDesde } : null;
  }

  async tasaOficial(moneda: MonedaBase, enFecha = new Date()): Promise<TasaEfectiva | null> {
    const t = await this.ultimaTasa(moneda, 'oficial', null, enFecha);
    return t ? { moneda, promedio: t.promedio, fuente: 'oficial', vigenteDesde: t.vigenteDesde } : null;
  }

  /**
   * Tasa para convertir un pago o gasto a la moneda base del club, con la fuente usada.
   * `tasaManual` permite al tesorero fijar la tasa acordada con el jugador.
   */
  async tasaParaConversion(
    clubId: string,
    monedaPago: MonedaPago,
    monedaBase: MonedaBase,
    opciones: { tasaManual?: number; enFecha?: Date } = {},
  ): Promise<number> {
    if (opciones.tasaManual !== undefined) {
      if (!tasaValida(opciones.tasaManual)) throw new ErrorDominio('tasa_invalida');
      if (monedaPago === monedaBase) throw new ErrorDominio('tasa_no_aplica_misma_moneda');
      return opciones.tasaManual;
    }
    const enFecha = opciones.enFecha ?? new Date();
    const necesitaBs = monedaPago === 'VES';
    const necesitaCruce = monedaPago !== 'VES' && monedaPago !== monedaBase;

    const tasaBase = necesitaBs ? await this.tasaVigenteClub(clubId, monedaBase, enFecha) : null;
    const oficiales: Partial<Record<MonedaBase, number>> = {};
    if (necesitaCruce) {
      const [usd, eur] = await Promise.all([this.tasaOficial('USD', enFecha), this.tasaOficial('EUR', enFecha)]);
      if (usd) oficiales.USD = usd.promedio;
      if (eur) oficiales.EUR = eur.promedio;
    }
    return tasaDePago({ monedaPago, monedaBase, tasaBaseEnBs: tasaBase?.promedio ?? null, oficiales });
  }

  async resumenClub(clubId: string, usuarioId: string) {
    await this.clubesService.asegurarMembresiaClub(clubId, usuarioId);
    const config = await this.obtenerConfiguracion(clubId);
    const ahora = new Date();
    const [vigente, usd, eur, personalizada] = await Promise.all([
      this.tasaVigenteClub(clubId, config.monedaCobro, ahora),
      this.tasaOficial('USD', ahora),
      this.tasaOficial('EUR', ahora),
      this.ultimaTasa(config.monedaCobro, 'personalizada', clubId, ahora),
    ]);
    const oficialBase = config.monedaCobro === 'USD' ? usd : eur;
    return {
      monedaCobro: config.monedaCobro,
      tipoTasa: config.tipoTasa,
      tasaVigente: vigente,
      oficiales: { USD: usd, EUR: eur },
      personalizada: personalizada
        ? { promedio: personalizada.promedio, vigenteDesde: personalizada.vigenteDesde }
        : null,
      desactualizada: tasaDesactualizada(oficialBase?.vigenteDesde ?? null, ahora),
      sinTasa: vigente === null,
    };
  }

  async historial(clubId: string, usuarioId: string, moneda: MonedaBase, limite = 30) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    const filas = await this.db
      .select({
        id: tasasCambio.id,
        moneda: tasasCambio.moneda,
        fuente: tasasCambio.fuente,
        promedio: tasasCambio.promedio,
        vigenteDesde: tasasCambio.vigenteDesde,
        obtenidaEn: tasasCambio.obtenidaEn,
      })
      .from(tasasCambio)
      .where(
        and(
          eq(tasasCambio.moneda, moneda),
          sql`(${tasasCambio.clubId} IS NULL OR ${tasasCambio.clubId} = ${clubId})`,
        ),
      )
      .orderBy(desc(tasasCambio.vigenteDesde), desc(tasasCambio.obtenidaEn))
      .limit(Math.min(Math.max(limite, 1), 100));
    return filas.map((f) => ({ ...f, promedio: aNumero(f.promedio) }));
  }

  // ==========================================================================
  // Escritura (administrador / tesorero)
  // ==========================================================================

  async actualizarConfiguracion(
    clubId: string,
    usuarioId: string,
    cambios: { monedaCobro?: MonedaBase; tipoTasa?: 'bcv' | 'personalizada' },
  ) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    const actual = await this.obtenerConfiguracion(clubId);

    const monedaCambia = cambios.monedaCobro && cambios.monedaCobro !== actual.monedaCobro;
    if (monedaCambia) {
      // Cambiar de moneda con deudas abiertas mezclaría montos de monedas distintas.
      const abiertos = await this.db.execute<{ n: number }>(
        sql`SELECT count(*)::int AS n FROM cargos WHERE club_id = ${clubId} AND estado IN ('pendiente', 'parcial')`,
      );
      if ((abiertos.rows[0]?.n ?? 0) > 0) throw new ErrorDominio('hay_cargos_abiertos_en_otra_moneda');
    }

    const tipo = cambios.tipoTasa ?? actual.tipoTasa;
    const moneda = cambios.monedaCobro ?? actual.monedaCobro;
    if (tipo === 'personalizada') {
      const existe = await this.ultimaTasa(moneda, 'personalizada', clubId, new Date());
      if (!existe) throw new ErrorDominio('define_la_tasa_personalizada_primero');
    }

    await this.db
      .update(configuracionCobrosClub)
      .set({ monedaCobro: moneda, tipoTasa: tipo })
      .where(eq(configuracionCobrosClub.clubId, clubId));
    await this.auditoria.registrar({
      clubId,
      usuarioId,
      accion: 'configuracion_actualizada',
      entidad: 'configuracion_cobros',
      entidadId: clubId,
      detalle: { antes: { monedaCobro: actual.monedaCobro, tipoTasa: actual.tipoTasa }, despues: { monedaCobro: moneda, tipoTasa: tipo } },
    });
    return this.resumenClub(clubId, usuarioId);
  }

  /** Fija la tasa propia del club para su moneda de cobro (queda en el historial) y opcionalmente la activa. */
  async definirTasaPersonalizada(clubId: string, usuarioId: string, tasa: number, activar = false) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    if (!tasaValida(tasa) || tasa > 1_000_000_000) throw new BadRequestException('tasa_invalida');
    const config = await this.obtenerConfiguracion(clubId);

    await this.db.insert(tasasCambio).values({
      clubId,
      moneda: config.monedaCobro,
      fuente: 'personalizada',
      nombre: 'Tasa del club',
      promedio: String(tasa),
      vigenteDesde: new Date(),
      creadoPor: usuarioId,
    });
    await this.auditoria.registrar({
      clubId,
      usuarioId,
      accion: 'tasa_personalizada_definida',
      entidad: 'tasas_cambio',
      detalle: { moneda: config.monedaCobro, tasa, activar },
    });

    if (activar && config.tipoTasa !== 'personalizada') {
      await this.db
        .update(configuracionCobrosClub)
        .set({ tipoTasa: 'personalizada' })
        .where(eq(configuracionCobrosClub.clubId, clubId));
      await this.auditoria.registrar({
        clubId,
        usuarioId,
        accion: 'configuracion_actualizada',
        entidad: 'configuracion_cobros',
        entidadId: clubId,
        detalle: {
          antes: { monedaCobro: config.monedaCobro, tipoTasa: config.tipoTasa },
          despues: { monedaCobro: config.monedaCobro, tipoTasa: 'personalizada' },
        },
      });
    }

    return this.resumenClub(clubId, usuarioId);
  }

  async sincronizarManual(clubId: string, usuarioId: string) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    const resultado = await this.sincronizar();
    return { ...resultado, resumen: await this.resumenClub(clubId, usuarioId) };
  }
}

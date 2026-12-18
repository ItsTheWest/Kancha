import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, exists, ilike, inArray, or, sql } from 'drizzle-orm';
import { DB } from '../database/database.module';
import type { Database } from '../database/database.module';
import {
  categorias,
  clubes,
  torneoEquipos,
  torneoPartidos,
  torneos,
  type CriterioDesempate,
  type EstadoPartido,
  type FasePartido,
} from '../database/schema';
import { ClubesService } from '../clubes/clubes.service';
import { ROLES_TORNEOS, ErrorTorneo, escaparLike, esUuid } from './comun';
import { generarRoundRobin, nombreGrupo, repartirEnGrupos } from './dominio/fixture';
import {
  generarCrucesDesdeGrupos,
  generarLlaveEliminatoria,
  resolverGanadorPartido,
  type NodoLlave,
  type ParticipanteLlave,
} from './dominio/llaves';
import { calcularTablaPosiciones, type FilaTabla } from './dominio/tabla';
import type {
  ActualizarEquipoTorneoDto,
  ActualizarTorneoDto,
  AgregarEquipoTorneoDto,
  CrearTorneoDto,
  RegistrarResultadoDto,
} from './dto/dtos';

const ORDEN_FASE: Record<FasePartido, number> = {
  liga: 1,
  grupos: 1,
  dieciseisavos: 2,
  octavos: 3,
  cuartos: 4,
  semis: 5,
  tercer_puesto: 6,
  final: 7,
};

type Ejecutor = Pick<Database, 'select' | 'insert' | 'update' | 'delete'>;

@Injectable()
export class TorneosService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clubesService: ClubesService,
  ) {}

  private async esGestor(clubId: string, usuarioId: string): Promise<boolean> {
    try {
      await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_TORNEOS);
      return true;
    } catch (error) {
      if (error instanceof ForbiddenException) return false;
      throw error;
    }
  }

  private async asegurarOrganizador(clubId: string, torneoId: string, usuarioId: string) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_TORNEOS);
    if (!esUuid(torneoId)) throw new NotFoundException('torneo_no_encontrado');

    const [torneo] = await this.db.select().from(torneos).where(eq(torneos.id, torneoId)).limit(1);
    if (!torneo) throw new NotFoundException('torneo_no_encontrado');
    if (torneo.clubOrganizadorId !== clubId) {
      throw new ForbiddenException('solo_organizador_puede_editar');
    }
    return torneo;
  }

  private async asegurarLecturaTorneo(clubId: string, torneoId: string, usuarioId: string) {
    await this.clubesService.asegurarMembresiaClub(clubId, usuarioId);
    if (!esUuid(torneoId)) throw new NotFoundException('torneo_no_encontrado');

    const [torneo] = await this.db.select().from(torneos).where(eq(torneos.id, torneoId)).limit(1);
    if (!torneo) throw new NotFoundException('torneo_no_encontrado');

    const esOrganizador = torneo.clubOrganizadorId === clubId;
    if (!esOrganizador) {
      const [participa] = await this.db
        .select({ id: torneoEquipos.id })
        .from(torneoEquipos)
        .where(
          and(
            eq(torneoEquipos.torneoId, torneoId),
            eq(torneoEquipos.clubId, clubId),
            eq(torneoEquipos.esTemporal, false),
          ),
        )
        .limit(1);
      if (!participa) throw new ForbiddenException('no_autorizado_torneo');
    }

    return { torneo, esOrganizador };
  }

  private validarConfiguracionTorneo(params: {
    modalidad: string;
    cantidadEquipos: number;
    numGrupos?: number | null;
    clasificanPorGrupo?: number | null;
  }) {
    if (params.modalidad === 'eliminatoria' && params.cantidadEquipos > 32) {
      throw new ErrorTorneo('eliminatoria_maximo_32_equipos');
    }
    if (params.modalidad === 'grupos_eliminatoria') {
      const ng = params.numGrupos ?? 0;
      const cl = params.clasificanPorGrupo ?? 0;
      if (ng < 1 || cl < 1) throw new ErrorTorneo('grupos_configuracion_requerida');
      if (params.cantidadEquipos < ng * 2) {
        throw new ErrorTorneo('equipos_insuficientes_para_grupos');
      }
      if (ng * cl > 32) {
        throw new ErrorTorneo('clasificados_superan_maximo_llave');
      }
      if (ng * cl < 2) {
        throw new ErrorTorneo('clasificados_minimo_2');
      }
    }
  }

  // ==========================================================================
  // Listado y detalle (organizador + clubes participantes en solo lectura)
  // ==========================================================================

  async listar(clubId: string, usuarioId: string) {
    await this.clubesService.asegurarMembresiaClub(clubId, usuarioId);
    const puedeGestionar = await this.esGestor(clubId, usuarioId);

    const filas = await this.db
      .select({
        torneo: torneos,
        clubOrganizadorNombre: clubes.nombre,
      })
      .from(torneos)
      .innerJoin(clubes, eq(clubes.id, torneos.clubOrganizadorId))
      .where(
        or(
          eq(torneos.clubOrganizadorId, clubId),
          exists(
            this.db
              .select({ one: sql`1` })
              .from(torneoEquipos)
              .where(
                and(
                  eq(torneoEquipos.torneoId, torneos.id),
                  eq(torneoEquipos.clubId, clubId),
                  eq(torneoEquipos.esTemporal, false),
                ),
              ),
          ),
        ),
      )
      .orderBy(desc(torneos.creadoEn));

    if (filas.length === 0) return [];

    const ids = filas.map((f) => f.torneo.id);
    const conteos = await this.db
      .select({
        torneoId: torneoEquipos.torneoId,
        total: sql<number>`count(*)::int`,
      })
      .from(torneoEquipos)
      .where(inArray(torneoEquipos.torneoId, ids))
      .groupBy(torneoEquipos.torneoId);

    const conteoPorTorneo = new Map(conteos.map((c) => [c.torneoId, c.total]));

    return filas.map(({ torneo, clubOrganizadorNombre }) => {
      const esOrganizador = torneo.clubOrganizadorId === clubId;
      return {
        ...torneo,
        clubOrganizadorNombre,
        equiposInscritos: conteoPorTorneo.get(torneo.id) ?? 0,
        esOrganizador,
        puedeEditar: esOrganizador && puedeGestionar,
      };
    });
  }

  async obtener(clubId: string, torneoId: string, usuarioId: string) {
    const { torneo, esOrganizador } = await this.asegurarLecturaTorneo(clubId, torneoId, usuarioId);
    const puedeEditar = esOrganizador && (await this.esGestor(clubId, usuarioId));

    const [[org], equiposRaw, partidosRaw] = await Promise.all([
      this.db.select({ nombre: clubes.nombre }).from(clubes).where(eq(clubes.id, torneo.clubOrganizadorId)).limit(1),
      this.db
        .select({
          equipo: torneoEquipos,
          clubNombre: clubes.nombre,
          categoriaNombre: categorias.nombre,
        })
        .from(torneoEquipos)
        .leftJoin(clubes, eq(clubes.id, torneoEquipos.clubId))
        .leftJoin(categorias, eq(categorias.id, torneoEquipos.categoriaId))
        .where(eq(torneoEquipos.torneoId, torneoId))
        .orderBy(asc(torneoEquipos.grupo), asc(torneoEquipos.semilla), asc(torneoEquipos.nombre)),
      this.db
        .select()
        .from(torneoPartidos)
        .where(eq(torneoPartidos.torneoId, torneoId))
        .orderBy(asc(torneoPartidos.jornada), asc(torneoPartidos.ordenLlave), asc(torneoPartidos.creadoEn)),
    ]);

    const equipos = equiposRaw.map((e) => ({
      ...e.equipo,
      clubNombre: e.clubNombre ?? null,
      categoriaNombre: e.categoriaNombre ?? null,
    }));

    const partidos = [...partidosRaw].sort((a, b) => {
      const fa = ORDEN_FASE[a.fase] ?? 99;
      const fb = ORDEN_FASE[b.fase] ?? 99;
      if (fa !== fb) return fa - fb;
      if (a.jornada !== b.jornada) return a.jornada - b.jornada;
      return (a.ordenLlave ?? 0) - (b.ordenLlave ?? 0);
    });

    const tablas = this.construirTablas(torneo, equipos, partidos);

    return {
      ...torneo,
      clubOrganizadorNombre: org?.nombre ?? 'Club organizador',
      esOrganizador,
      puedeEditar,
      equipos,
      partidos,
      tablas,
    };
  }

  private construirTablas(
    torneo: typeof torneos.$inferSelect,
    equipos: Array<typeof torneoEquipos.$inferSelect>,
    partidos: Array<typeof torneoPartidos.$inferSelect>,
  ): Array<{ grupo: string | null; filas: FilaTabla[] }> {
    const criterios = (torneo.criteriosDesempate ?? ['puntos', 'diferencia', 'favor', 'directo']) as CriterioDesempate[];

    if (torneo.modalidad === 'liga') {
      const partidosLiga = partidos.filter((p) => p.fase === 'liga');
      return [
        {
          grupo: null,
          filas: calcularTablaPosiciones(equipos, partidosLiga, {
            ptsVictoria: torneo.ptsVictoria,
            ptsEmpate: torneo.ptsEmpate,
            ptsDerrota: torneo.ptsDerrota,
            criteriosDesempate: criterios,
          }),
        },
      ];
    }

    if (torneo.modalidad === 'grupos_eliminatoria') {
      const numGrupos = torneo.numGrupos ?? 1;
      const letras = Array.from({ length: numGrupos }, (_, i) => nombreGrupo(i));
      const partidosGrupos = partidos.filter((p) => p.fase === 'grupos');

      return letras.map((letra) => {
        const equiposGrupo = equipos.filter((e) => e.grupo === letra);
        const partidosGrupo = partidosGrupos.filter((p) => p.grupo === letra);
        return {
          grupo: letra,
          filas: calcularTablaPosiciones(equiposGrupo, partidosGrupo, {
            ptsVictoria: torneo.ptsVictoria,
            ptsEmpate: torneo.ptsEmpate,
            ptsDerrota: torneo.ptsDerrota,
            criteriosDesempate: criterios,
            clasifican: torneo.clasificanPorGrupo ?? 2,
          }),
        };
      });
    }

    return [];
  }

  /** Busca clubes activos y sus categorías en el sistema para inscribirlos en un torneo. */
  async buscarEquiposSistema(clubId: string, usuarioId: string, q?: string, deporte?: string) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_TORNEOS);

    const condiciones = [eq(clubes.estado, 'activo')];
    if (deporte?.trim()) {
      condiciones.push(eq(clubes.deporte, deporte.trim()));
    }
    const busqueda = q?.trim();
    if (busqueda) {
      const patron = `%${escaparLike(busqueda)}%`;
      condiciones.push(or(ilike(clubes.nombre, patron), ilike(clubes.ciudad, patron))!);
    }

    const listaClubes = await this.db
      .select({
        id: clubes.id,
        nombre: clubes.nombre,
        deporte: clubes.deporte,
        ciudad: clubes.ciudad,
        logoUrl: clubes.logoUrl,
        colorPrimario: clubes.colorPrimario,
      })
      .from(clubes)
      .where(and(...condiciones))
      .orderBy(asc(clubes.nombre))
      .limit(30);

    if (listaClubes.length === 0) return [];

    const clubIds = listaClubes.map((c) => c.id);
    const listaCategorias = await this.db
      .select({
        id: categorias.id,
        clubId: categorias.clubId,
        nombre: categorias.nombre,
      })
      .from(categorias)
      .where(inArray(categorias.clubId, clubIds))
      .orderBy(asc(categorias.nombre));

    return listaClubes.map((c) => ({
      ...c,
      categorias: listaCategorias.filter((cat) => cat.clubId === c.id),
    }));
  }

  // ==========================================================================
  // CRUD de Torneos (solo organizador)
  // ==========================================================================

  async crear(clubId: string, usuarioId: string, dto: CrearTorneoDto) {
    const club = await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_TORNEOS);
    this.validarConfiguracionTorneo({
      modalidad: dto.modalidad,
      cantidadEquipos: dto.cantidadEquipos,
      numGrupos: dto.numGrupos,
      clasificanPorGrupo: dto.clasificanPorGrupo,
    });

    const [creado] = await this.db
      .insert(torneos)
      .values({
        clubOrganizadorId: clubId,
        nombre: dto.nombre,
        descripcion: dto.descripcion ?? null,
        deporte: dto.deporte ?? club.deporte ?? 'futbol',
        modalidad: dto.modalidad,
        cantidadEquipos: dto.cantidadEquipos,
        numGrupos: dto.modalidad === 'grupos_eliminatoria' ? (dto.numGrupos ?? 2) : null,
        clasificanPorGrupo: dto.modalidad === 'grupos_eliminatoria' ? (dto.clasificanPorGrupo ?? 2) : null,
        idaYVuelta: dto.idaYVuelta ?? false,
        tercerPuesto: dto.modalidad === 'liga' ? false : (dto.tercerPuesto ?? false),
        ptsVictoria: dto.ptsVictoria ?? 3,
        ptsEmpate: dto.ptsEmpate ?? 1,
        ptsDerrota: dto.ptsDerrota ?? 0,
        criteriosDesempate: dto.criteriosDesempate ?? ['puntos', 'diferencia', 'favor', 'directo'],
        estado: 'inscripcion',
        fechaInicio: dto.fechaInicio ?? null,
        creadoPor: usuarioId,
      })
      .returning();

    return this.obtener(clubId, creado.id, usuarioId);
  }

  async actualizar(clubId: string, torneoId: string, usuarioId: string, dto: ActualizarTorneoDto) {
    const actual = await this.asegurarOrganizador(clubId, torneoId, usuarioId);

    const yaIniciado = actual.estado === 'en_curso' || actual.estado === 'finalizado';
    if (
      yaIniciado &&
      (dto.modalidad !== undefined ||
        dto.numGrupos !== undefined ||
        dto.clasificanPorGrupo !== undefined ||
        dto.idaYVuelta !== undefined ||
        dto.tercerPuesto !== undefined)
    ) {
      throw new ErrorTorneo('torneo_ya_iniciado_no_cambia_estructura');
    }

    const nuevaModalidad = dto.modalidad ?? actual.modalidad;
    const nuevaCantidad = dto.cantidadEquipos ?? actual.cantidadEquipos;
    const nuevosGrupos =
      nuevaModalidad === 'grupos_eliminatoria' ? (dto.numGrupos ?? actual.numGrupos ?? 2) : null;
    const nuevosClasifican =
      nuevaModalidad === 'grupos_eliminatoria'
        ? (dto.clasificanPorGrupo ?? actual.clasificanPorGrupo ?? 2)
        : null;

    this.validarConfiguracionTorneo({
      modalidad: nuevaModalidad,
      cantidadEquipos: nuevaCantidad,
      numGrupos: nuevosGrupos,
      clasificanPorGrupo: nuevosClasifican,
    });

    await this.db
      .update(torneos)
      .set({
        ...(dto.nombre !== undefined ? { nombre: dto.nombre } : {}),
        ...(dto.descripcion !== undefined ? { descripcion: dto.descripcion } : {}),
        ...(dto.deporte !== undefined ? { deporte: dto.deporte } : {}),
        ...(dto.modalidad !== undefined ? { modalidad: nuevaModalidad } : {}),
        ...(dto.cantidadEquipos !== undefined ? { cantidadEquipos: nuevaCantidad } : {}),
        numGrupos: nuevosGrupos,
        clasificanPorGrupo: nuevosClasifican,
        ...(dto.idaYVuelta !== undefined ? { idaYVuelta: dto.idaYVuelta } : {}),
        ...(dto.tercerPuesto !== undefined
          ? { tercerPuesto: nuevaModalidad === 'liga' ? false : dto.tercerPuesto }
          : {}),
        ...(dto.ptsVictoria !== undefined ? { ptsVictoria: dto.ptsVictoria } : {}),
        ...(dto.ptsEmpate !== undefined ? { ptsEmpate: dto.ptsEmpate } : {}),
        ...(dto.ptsDerrota !== undefined ? { ptsDerrota: dto.ptsDerrota } : {}),
        ...(dto.criteriosDesempate !== undefined ? { criteriosDesempate: dto.criteriosDesempate } : {}),
        ...(dto.estado !== undefined ? { estado: dto.estado } : {}),
        ...(dto.fechaInicio !== undefined ? { fechaInicio: dto.fechaInicio } : {}),
      })
      .where(eq(torneos.id, torneoId));

    return this.obtener(clubId, torneoId, usuarioId);
  }

  async eliminar(clubId: string, torneoId: string, usuarioId: string) {
    const actual = await this.asegurarOrganizador(clubId, torneoId, usuarioId);
    if (actual.estado === 'en_curso' || actual.estado === 'finalizado') {
      const [jugado] = await this.db
        .select({ id: torneoPartidos.id })
        .from(torneoPartidos)
        .where(
          and(
            eq(torneoPartidos.torneoId, torneoId),
            eq(torneoPartidos.estado, 'finalizado'),
            eq(torneoPartidos.esBye, false),
          ),
        )
        .limit(1);
      if (jugado) throw new ErrorTorneo('torneo_con_partidos_jugados');
    }

    await this.db.delete(torneos).where(eq(torneos.id, torneoId));
    return { ok: true };
  }

  // ==========================================================================
  // Equipos (existentes en el sistema y temporales)
  // ==========================================================================

  async agregarEquipo(clubId: string, torneoId: string, usuarioId: string, dto: AgregarEquipoTorneoDto) {
    const torneo = await this.asegurarOrganizador(clubId, torneoId, usuarioId);
    if (torneo.estado === 'en_curso' || torneo.estado === 'finalizado') {
      throw new ErrorTorneo('torneo_ya_iniciado_inscripcion_cerrada');
    }

    const [{ total }] = await this.db
      .select({ total: sql<number>`count(*)::int` })
      .from(torneoEquipos)
      .where(eq(torneoEquipos.torneoId, torneoId));
    if (total >= torneo.cantidadEquipos) {
      throw new ErrorTorneo('cupo_torneo_completo');
    }

    let nombre = dto.nombre?.trim() ?? '';
    let siglas = dto.siglas?.trim().toUpperCase() || null;
    let colorPrimario = dto.colorPrimario ?? '#3ecf8e';
    let logoUrl: string | null = null;
    let equipoClubId: string | null = null;
    let categoriaId: string | null = null;

    if (!dto.esTemporal) {
      if (!dto.equipoClubId) throw new ErrorTorneo('club_equipo_requerido');
      const [clubEquipo] = await this.db
        .select()
        .from(clubes)
        .where(and(eq(clubes.id, dto.equipoClubId), eq(clubes.estado, 'activo')))
        .limit(1);
      if (!clubEquipo) throw new ErrorTorneo('club_equipo_no_encontrado');

      equipoClubId = clubEquipo.id;
      colorPrimario = dto.colorPrimario ?? clubEquipo.colorPrimario ?? '#3ecf8e';
      logoUrl = clubEquipo.logoUrl ?? null;

      let nombreCategoria: string | null = null;
      if (dto.categoriaId) {
        const [cat] = await this.db
          .select()
          .from(categorias)
          .where(and(eq(categorias.id, dto.categoriaId), eq(categorias.clubId, clubEquipo.id)))
          .limit(1);
        if (!cat) throw new ErrorTorneo('categoria_no_pertenece_al_club');
        categoriaId = cat.id;
        nombreCategoria = cat.nombre;
      }

      if (!nombre) {
        nombre = nombreCategoria && nombreCategoria !== 'General'
          ? `${clubEquipo.nombre} · ${nombreCategoria}`
          : clubEquipo.nombre;
      }
      if (!siglas) {
        siglas = nombre
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 3)
          .map((w) => w[0]?.toUpperCase() ?? '')
          .join('')
          .slice(0, 4);
      }

      const [repetido] = await this.db
        .select({ id: torneoEquipos.id })
        .from(torneoEquipos)
        .where(
          and(
            eq(torneoEquipos.torneoId, torneoId),
            eq(torneoEquipos.esTemporal, false),
            eq(torneoEquipos.clubId, equipoClubId),
            categoriaId ? eq(torneoEquipos.categoriaId, categoriaId) : sql`${torneoEquipos.categoriaId} IS NULL`,
          ),
        )
        .limit(1);
      if (repetido) throw new ErrorTorneo('equipo_ya_inscrito');
    } else {
      if (!nombre) throw new ErrorTorneo('nombre_equipo_requerido');
      if (!siglas) {
        siglas = nombre
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 3)
          .map((w) => w[0]?.toUpperCase() ?? '')
          .join('')
          .slice(0, 4);
      }
    }

    const grupoNorm = dto.grupo?.trim().toUpperCase() || null;

    const [creado] = await this.db
      .insert(torneoEquipos)
      .values({
        torneoId,
        esTemporal: dto.esTemporal,
        clubId: equipoClubId,
        categoriaId,
        nombre,
        siglas,
        colorPrimario,
        logoUrl,
        contactoDelegado: dto.contactoDelegado ?? null,
        grupo: grupoNorm,
        semilla: dto.semilla ?? null,
        jugadoresTemporales: dto.esTemporal ? (dto.jugadoresTemporales ?? []) : [],
      })
      .returning();

    return creado;
  }

  async actualizarEquipo(
    clubId: string,
    torneoId: string,
    equipoId: string,
    usuarioId: string,
    dto: ActualizarEquipoTorneoDto,
  ) {
    const torneo = await this.asegurarOrganizador(clubId, torneoId, usuarioId);
    if (!esUuid(equipoId)) throw new NotFoundException('equipo_no_encontrado');

    const [actual] = await this.db
      .select()
      .from(torneoEquipos)
      .where(and(eq(torneoEquipos.id, equipoId), eq(torneoEquipos.torneoId, torneoId)))
      .limit(1);
    if (!actual) throw new NotFoundException('equipo_no_encontrado');

    if (
      (torneo.estado === 'en_curso' || torneo.estado === 'finalizado') &&
      (dto.grupo !== undefined || dto.semilla !== undefined)
    ) {
      throw new ErrorTorneo('torneo_ya_iniciado_no_cambia_estructura');
    }

    const [actualizado] = await this.db
      .update(torneoEquipos)
      .set({
        ...(dto.nombre !== undefined ? { nombre: dto.nombre } : {}),
        ...(dto.siglas !== undefined ? { siglas: dto.siglas ? dto.siglas.toUpperCase() : null } : {}),
        ...(dto.colorPrimario !== undefined ? { colorPrimario: dto.colorPrimario } : {}),
        ...(dto.contactoDelegado !== undefined ? { contactoDelegado: dto.contactoDelegado } : {}),
        ...(dto.grupo !== undefined ? { grupo: dto.grupo ? dto.grupo.trim().toUpperCase() : null } : {}),
        ...(dto.semilla !== undefined ? { semilla: dto.semilla } : {}),
        ...(dto.jugadoresTemporales !== undefined && actual.esTemporal
          ? { jugadoresTemporales: dto.jugadoresTemporales }
          : {}),
      })
      .where(eq(torneoEquipos.id, equipoId))
      .returning();

    return actualizado;
  }

  async retirarEquipo(clubId: string, torneoId: string, equipoId: string, usuarioId: string) {
    const torneo = await this.asegurarOrganizador(clubId, torneoId, usuarioId);
    if (torneo.estado === 'en_curso' || torneo.estado === 'finalizado') {
      throw new ErrorTorneo('torneo_ya_iniciado_no_retirar_equipo');
    }
    if (!esUuid(equipoId)) throw new NotFoundException('equipo_no_encontrado');

    const [borrado] = await this.db
      .delete(torneoEquipos)
      .where(and(eq(torneoEquipos.id, equipoId), eq(torneoEquipos.torneoId, torneoId)))
      .returning({ id: torneoEquipos.id });
    if (!borrado) throw new NotFoundException('equipo_no_encontrado');

    return { ok: true };
  }

  // ==========================================================================
  // Generación de fixture, llaves y cierre de grupos
  // ==========================================================================

  private async insertarNodosLlave(tx: Ejecutor, torneoId: string, nodos: NodoLlave[]) {
    // Insertar de fases finales hacia atrás para resolver `siguientePartidoId` en una pasada.
    const ordenados = [...nodos].sort((a, b) => {
      const fa = ORDEN_FASE[a.fase] ?? 0;
      const fb = ORDEN_FASE[b.fase] ?? 0;
      if (fb !== fa) return fb - fa;
      return a.ordenLlave - b.ordenLlave;
    });

    const claveAId = new Map<string, string>();
    for (const nodo of ordenados) {
      const siguienteId = nodo.siguienteClave ? (claveAId.get(nodo.siguienteClave) ?? null) : null;
      const [insertado] = await tx
        .insert(torneoPartidos)
        .values({
          torneoId,
          fase: nodo.fase,
          grupo: null,
          jornada: nodo.jornada,
          ordenLlave: nodo.ordenLlave,
          localEquipoId: nodo.localEquipoId,
          visitaEquipoId: nodo.visitaEquipoId,
          siguientePartidoId: siguienteId,
          slotSiguiente: nodo.slotSiguiente,
          origenLocalTexto: nodo.origenLocalTexto,
          origenVisitaTexto: nodo.origenVisitaTexto,
          esBye: nodo.esBye,
          estado: nodo.estado,
          ganadorEquipoId: nodo.ganadorEquipoId,
        })
        .returning({ id: torneoPartidos.id });

      claveAId.set(nodo.clave, insertado.id);
    }
  }

  async iniciar(clubId: string, torneoId: string, usuarioId: string) {
    const torneo = await this.asegurarOrganizador(clubId, torneoId, usuarioId);
    if (torneo.estado === 'en_curso' || torneo.estado === 'finalizado') {
      throw new ErrorTorneo('torneo_ya_iniciado');
    }

    const equipos = await this.db
      .select()
      .from(torneoEquipos)
      .where(eq(torneoEquipos.torneoId, torneoId))
      .orderBy(asc(torneoEquipos.semilla), asc(torneoEquipos.creadoEn));

    if (equipos.length < 2) throw new ErrorTorneo('minimo_2_equipos');
    if (torneo.modalidad === 'eliminatoria' && equipos.length > 32) {
      throw new ErrorTorneo('eliminatoria_maximo_32_equipos');
    }
    if (torneo.modalidad === 'grupos_eliminatoria') {
      const ng = torneo.numGrupos ?? 2;
      if (equipos.length < ng * 2) throw new ErrorTorneo('equipos_insuficientes_para_grupos');
    }

    await this.db.transaction(async (tx) => {
      await tx.delete(torneoPartidos).where(eq(torneoPartidos.torneoId, torneoId));

      if (torneo.modalidad === 'liga') {
        const partidos = generarRoundRobin(
          equipos.map((e) => e.id),
          { idaYVuelta: torneo.idaYVuelta, fase: 'liga' },
        );
        if (partidos.length > 0) {
          await tx.insert(torneoPartidos).values(
            partidos.map((p, idx) => ({
              torneoId,
              fase: p.fase,
              grupo: null,
              jornada: p.jornada,
              ordenLlave: idx + 1,
              localEquipoId: p.localEquipoId,
              visitaEquipoId: p.visitaEquipoId,
              estado: 'programado' as const,
            })),
          );
        }
      } else if (torneo.modalidad === 'eliminatoria') {
        const nodos = generarLlaveEliminatoria(
          equipos.map((e) => ({ equipoId: e.id })),
          { tercerPuesto: torneo.tercerPuesto },
        );
        await this.insertarNodosLlave(tx, torneoId, nodos);
      } else {
        const numGrupos = torneo.numGrupos ?? 2;
        const clasifican = torneo.clasificanPorGrupo ?? 2;
        const gruposMap = repartirEnGrupos(equipos, numGrupos);

        const partidosGrupos: Array<typeof torneoPartidos.$inferInsert> = [];
        for (const [letra, ids] of gruposMap.entries()) {
          for (const eqId of ids) {
            await tx.update(torneoEquipos).set({ grupo: letra }).where(eq(torneoEquipos.id, eqId));
          }
          const generados = generarRoundRobin(ids, { idaYVuelta: torneo.idaYVuelta, grupo: letra, fase: 'grupos' });
          generados.forEach((p, idx) => {
            partidosGrupos.push({
              torneoId,
              fase: 'grupos',
              grupo: letra,
              jornada: p.jornada,
              ordenLlave: idx + 1,
              localEquipoId: p.localEquipoId,
              visitaEquipoId: p.visitaEquipoId,
              estado: 'programado',
            });
          });
        }

        if (partidosGrupos.length > 0) {
          await tx.insert(torneoPartidos).values(partidosGrupos);
        }

        // Esqueleto de llave eliminatoria para visualizar la rama de clasificación desde el inicio
        const placeholders = Array.from(gruposMap.keys()).map((letra) => ({
          grupo: letra,
          participantes: Array.from({ length: clasifican }, (_, i): ParticipanteLlave => ({
            equipoId: null,
            origenTexto: `${i + 1}° Grupo ${letra}`,
          })),
        }));
        const nodos = generarCrucesDesdeGrupos(placeholders, { tercerPuesto: torneo.tercerPuesto });
        await this.insertarNodosLlave(tx, torneoId, nodos);
      }

      await tx.update(torneos).set({ estado: 'en_curso' }).where(eq(torneos.id, torneoId));
    });

    return this.obtener(clubId, torneoId, usuarioId);
  }

  async cerrarGruposYPoblarLlaves(clubId: string, torneoId: string, usuarioId: string) {
    const torneo = await this.asegurarOrganizador(clubId, torneoId, usuarioId);
    if (torneo.modalidad !== 'grupos_eliminatoria') {
      throw new ErrorTorneo('solo_aplica_grupos_eliminatoria');
    }
    if (torneo.estado !== 'en_curso') {
      throw new ErrorTorneo('torneo_no_en_curso');
    }

    const [equipos, partidos] = await Promise.all([
      this.db.select().from(torneoEquipos).where(eq(torneoEquipos.torneoId, torneoId)),
      this.db.select().from(torneoPartidos).where(eq(torneoPartidos.torneoId, torneoId)),
    ]);

    const partidosGrupos = partidos.filter((p) => p.fase === 'grupos');
    const pendientes = partidosGrupos.some((p) => p.estado !== 'finalizado');
    if (pendientes) {
      throw new ErrorTorneo('aun_hay_partidos_de_grupos_pendientes');
    }

    const llavesExistentes = partidos.filter((p) => p.fase !== 'grupos' && p.fase !== 'liga');
    const yaJugadaAlgunaLlave = llavesExistentes.some((p) => p.estado === 'finalizado' && !p.esBye);
    if (yaJugadaAlgunaLlave) {
      throw new ErrorTorneo('llaves_ya_tienen_resultados');
    }

    const tablas = this.construirTablas(torneo, equipos, partidos);
    const clasifican = torneo.clasificanPorGrupo ?? 2;

    const clasificadosPorGrupo = tablas.map((t) => ({
      grupo: t.grupo ?? 'A',
      participantes: t.filas.slice(0, clasifican).map((f, idx): ParticipanteLlave => ({
        equipoId: f.equipoId,
        origenTexto: `${idx + 1}° Grupo ${t.grupo ?? 'A'}`,
      })),
    }));

    const nodos = generarCrucesDesdeGrupos(clasificadosPorGrupo, { tercerPuesto: torneo.tercerPuesto });

    await this.db.transaction(async (tx) => {
      await tx
        .delete(torneoPartidos)
        .where(
          and(
            eq(torneoPartidos.torneoId, torneoId),
            sql`${torneoPartidos.fase} NOT IN ('liga', 'grupos')`,
          ),
        );
      await this.insertarNodosLlave(tx, torneoId, nodos);
    });

    return this.obtener(clubId, torneoId, usuarioId);
  }

  // ==========================================================================
  // Marcadores y propagación en llaves
  // ==========================================================================

  async registrarResultado(
    clubId: string,
    torneoId: string,
    partidoId: string,
    usuarioId: string,
    dto: RegistrarResultadoDto,
  ) {
    const torneo = await this.asegurarOrganizador(clubId, torneoId, usuarioId);
    if (!esUuid(partidoId)) throw new NotFoundException('partido_no_encontrado');

    const [partido] = await this.db
      .select()
      .from(torneoPartidos)
      .where(and(eq(torneoPartidos.id, partidoId), eq(torneoPartidos.torneoId, torneoId)))
      .limit(1);
    if (!partido) throw new NotFoundException('partido_no_encontrado');
    if (partido.esBye) throw new ErrorTorneo('partido_bye_no_editable');

    const nuevoLocal = dto.marcadorLocal !== undefined ? dto.marcadorLocal : partido.marcadorLocal;
    const nuevoVisita = dto.marcadorVisita !== undefined ? dto.marcadorVisita : partido.marcadorVisita;
    const nuevoDetalle = dto.detalleMarcador !== undefined ? dto.detalleMarcador : partido.detalleMarcador;
    const marcadoresEnviados = dto.marcadorLocal !== undefined && dto.marcadorVisita !== undefined;
    const nuevoEstado: EstadoPartido =
      dto.estado ?? (marcadoresEnviados && partido.estado !== 'suspendido' ? 'finalizado' : partido.estado);

    if (nuevoEstado === 'finalizado' && (nuevoLocal === null || nuevoVisita === null)) {
      throw new ErrorTorneo('marcador_requerido_para_finalizar');
    }

    const esEliminatoria = partido.fase !== 'liga' && partido.fase !== 'grupos';
    if (partido.siguientePartidoId) {
      const [siguiente] = await this.db
        .select({ estado: torneoPartidos.estado })
        .from(torneoPartidos)
        .where(eq(torneoPartidos.id, partido.siguientePartidoId))
        .limit(1);
      if (siguiente?.estado === 'finalizado') {
        throw new ErrorTorneo('siguiente_ronda_ya_finalizada');
      }
    }

    let ganadorId: string | null = null;
    let perdedorId: string | null = null;

    if (nuevoEstado === 'finalizado') {
      if (esEliminatoria && (!partido.localEquipoId || !partido.visitaEquipoId)) {
        throw new ErrorTorneo('partido_sin_equipos_definidos');
      }
      ganadorId = resolverGanadorPartido({
        localEquipoId: partido.localEquipoId,
        visitaEquipoId: partido.visitaEquipoId,
        marcadorLocal: nuevoLocal,
        marcadorVisita: nuevoVisita,
        detalleMarcador: nuevoDetalle,
      });
      if (esEliminatoria && !ganadorId) {
        throw new ErrorTorneo('eliminatoria_requiere_ganador');
      }
      if (ganadorId && partido.localEquipoId && partido.visitaEquipoId) {
        perdedorId = ganadorId === partido.localEquipoId ? partido.visitaEquipoId : partido.localEquipoId;
      }
    }

    let fechaHoraVal: Date | null | undefined = undefined;
    if (dto.fechaHora !== undefined) {
      fechaHoraVal = dto.fechaHora ? new Date(dto.fechaHora) : null;
      if (fechaHoraVal && Number.isNaN(fechaHoraVal.getTime())) {
        throw new ErrorTorneo('fecha_hora_invalida');
      }
    }

    await this.db.transaction(async (tx) => {
      await tx
        .update(torneoPartidos)
        .set({
          marcadorLocal: nuevoLocal,
          marcadorVisita: nuevoVisita,
          detalleMarcador: nuevoDetalle ?? {},
          ganadorEquipoId: ganadorId,
          estado: nuevoEstado,
          ...(fechaHoraVal !== undefined ? { fechaHora: fechaHoraVal } : {}),
          ...(dto.cancha !== undefined ? { cancha: dto.cancha } : {}),
        })
        .where(eq(torneoPartidos.id, partidoId));

      if (esEliminatoria && partido.siguientePartidoId && partido.slotSiguiente) {
        const valorSlot = nuevoEstado === 'finalizado' ? ganadorId : null;
        await tx
          .update(torneoPartidos)
          .set(partido.slotSiguiente === 'local' ? { localEquipoId: valorSlot } : { visitaEquipoId: valorSlot })
          .where(eq(torneoPartidos.id, partido.siguientePartidoId));
      }

      if (partido.fase === 'semis' && torneo.tercerPuesto) {
        const [tercer] = await tx
          .select({ id: torneoPartidos.id })
          .from(torneoPartidos)
          .where(and(eq(torneoPartidos.torneoId, torneoId), eq(torneoPartidos.fase, 'tercer_puesto')))
          .limit(1);
        if (tercer) {
          const valorPerdedor = nuevoEstado === 'finalizado' ? perdedorId : null;
          await tx
            .update(torneoPartidos)
            .set(partido.ordenLlave === 1 ? { localEquipoId: valorPerdedor } : { visitaEquipoId: valorPerdedor })
            .where(eq(torneoPartidos.id, tercer.id));
        }
      }

      if (partido.fase === 'final' && nuevoEstado === 'finalizado') {
        const [tercerPendiente] = await tx
          .select({ id: torneoPartidos.id })
          .from(torneoPartidos)
          .where(
            and(
              eq(torneoPartidos.torneoId, torneoId),
              eq(torneoPartidos.fase, 'tercer_puesto'),
              sql`${torneoPartidos.estado} <> 'finalizado'`,
            ),
          )
          .limit(1);
        if (!tercerPendiente) {
          await tx.update(torneos).set({ estado: 'finalizado' }).where(eq(torneos.id, torneoId));
        }
      }

      if (partido.fase === 'tercer_puesto' && nuevoEstado === 'finalizado') {
        const [finalTerminada] = await tx
          .select({ id: torneoPartidos.id })
          .from(torneoPartidos)
          .where(
            and(
              eq(torneoPartidos.torneoId, torneoId),
              eq(torneoPartidos.fase, 'final'),
              eq(torneoPartidos.estado, 'finalizado'),
            ),
          )
          .limit(1);
        if (finalTerminada) {
          await tx.update(torneos).set({ estado: 'finalizado' }).where(eq(torneos.id, torneoId));
        }
      }
    });

    return this.obtener(clubId, torneoId, usuarioId);
  }
}

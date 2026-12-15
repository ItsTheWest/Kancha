import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { DB } from '../database/database.module';
import type { Database } from '../database/database.module';
import {
  alineacionJugadores,
  alineaciones,
  categorias,
  miembrosClub,
  usuarios,
} from '../database/schema';
import { ClubesService } from './clubes.service';
import type { GuardarAlineacionDto } from './dto/guardar-alineacion.dto';

@Injectable()
export class AlineacionesService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clubesService: ClubesService,
  ) {}

  private async validarMiembrosYCategoria(
    clubId: string,
    dto: GuardarAlineacionDto,
  ): Promise<string | null> {
    let categoriaId: string | null = null;
    if (dto.categoriaId) {
      const [cat] = await this.db
        .select({ id: categorias.id })
        .from(categorias)
        .where(and(eq(categorias.id, dto.categoriaId), eq(categorias.clubId, clubId)))
        .limit(1);
      if (!cat) {
        throw new BadRequestException('categoria_no_encontrada');
      }
      categoriaId = cat.id;
    }

    if (dto.jugadores.length > 0) {
      const ids = dto.jugadores.map((j) => j.miembroId);
      if (new Set(ids).size !== ids.length) {
        throw new BadRequestException('jugador_duplicado_en_alineacion');
      }

      const validos = await this.db
        .select({ id: miembrosClub.id })
        .from(miembrosClub)
        .where(and(eq(miembrosClub.clubId, clubId), inArray(miembrosClub.id, ids)));

      if (validos.length !== ids.length) {
        throw new BadRequestException('miembro_no_pertenece_al_club');
      }
    }

    return categoriaId;
  }

  private async hidratarAlineaciones(clubId: string, categoriaId?: string, alineacionId?: string) {
    const condiciones = [eq(alineaciones.clubId, clubId)];
    if (categoriaId) condiciones.push(eq(alineaciones.categoriaId, categoriaId));
    if (alineacionId) condiciones.push(eq(alineaciones.id, alineacionId));

    const cabeceras = await this.db
      .select({
        id: alineaciones.id,
        clubId: alineaciones.clubId,
        categoriaId: alineaciones.categoriaId,
        categoriaNombre: categorias.nombre,
        nombre: alineaciones.nombre,
        esquema: alineaciones.esquema,
        deporte: alineaciones.deporte,
        notas: alineaciones.notas,
        esPrincipal: alineaciones.esPrincipal,
        creadoEn: alineaciones.creadoEn,
        actualizadoEn: alineaciones.actualizadoEn,
      })
      .from(alineaciones)
      .leftJoin(categorias, eq(categorias.id, alineaciones.categoriaId))
      .where(and(...condiciones))
      .orderBy(desc(alineaciones.esPrincipal), desc(alineaciones.actualizadoEn));

    if (cabeceras.length === 0) return [];

    const alineacionIds = cabeceras.map((a) => a.id);
    const filasJugadores = await this.db
      .select({
        id: alineacionJugadores.id,
        alineacionId: alineacionJugadores.alineacionId,
        miembroId: alineacionJugadores.miembroId,
        rolConvocatoria: alineacionJugadores.rolConvocatoria,
        posicionTactica: alineacionJugadores.posicionTactica,
        posX: alineacionJugadores.posX,
        posY: alineacionJugadores.posY,
        orden: alineacionJugadores.orden,
        esCapitan: alineacionJugadores.esCapitan,
        numeroCamiseta: miembrosClub.numeroCamiseta,
        posicionMiembro: miembrosClub.posicion,
        usuarioId: miembrosClub.usuarioId,
        localNombres: miembrosClub.nombres,
        localApellidos: miembrosClub.apellidos,
        usuarioNombres: usuarios.nombres,
        usuarioApellidos: usuarios.apellidos,
        estadoVerificacion: usuarios.estadoVerificacion,
      })
      .from(alineacionJugadores)
      .innerJoin(miembrosClub, eq(miembrosClub.id, alineacionJugadores.miembroId))
      .leftJoin(usuarios, eq(usuarios.id, miembrosClub.usuarioId))
      .where(inArray(alineacionJugadores.alineacionId, alineacionIds))
      .orderBy(asc(alineacionJugadores.orden));

    const porAlineacion = new Map<string, any[]>();
    for (const j of filasJugadores) {
      const lista = porAlineacion.get(j.alineacionId) ?? [];
      const vinculado = Boolean(j.usuarioId);
      lista.push({
        id: j.id,
        miembroId: j.miembroId,
        rolConvocatoria: j.rolConvocatoria,
        posicionTactica: j.posicionTactica,
        posX: j.posX,
        posY: j.posY,
        orden: j.orden,
        esCapitan: j.esCapitan,
        numeroCamiseta: j.numeroCamiseta,
        posicion: j.posicionMiembro,
        nombres: vinculado ? (j.usuarioNombres ?? '') : (j.localNombres ?? ''),
        apellidos: vinculado ? (j.usuarioApellidos ?? '') : (j.localApellidos ?? ''),
        vinculado,
        verificado: j.estadoVerificacion === 'verificado',
      });
      porAlineacion.set(j.alineacionId, lista);
    }

    return cabeceras.map((a) => ({
      ...a,
      categoriaNombre: a.categoriaNombre ?? 'General',
      jugadores: porAlineacion.get(a.id) ?? [],
    }));
  }

  async listarAlineaciones(clubId: string, usuarioId: string, categoriaId?: string) {
    await this.clubesService.asegurarMembresiaClub(clubId, usuarioId);
    return this.hidratarAlineaciones(clubId, categoriaId);
  }

  async crearAlineacion(clubId: string, usuarioId: string, dto: GuardarAlineacionDto) {
    const club = await this.clubesService.asegurarGestionClub(clubId, usuarioId, [
      'Administrador',
      'Entrenador',
    ]);
    const categoriaId = await this.validarMiembrosYCategoria(clubId, dto);

    const creada = await this.db.transaction(async (tx) => {
      const [principalActual] = await tx
        .select({ id: alineaciones.id })
        .from(alineaciones)
        .where(and(eq(alineaciones.clubId, clubId), eq(alineaciones.esPrincipal, true)))
        .limit(1);

      const seraPrincipal = dto.esPrincipal === true || !principalActual;
      if (seraPrincipal && principalActual) {
        await tx
          .update(alineaciones)
          .set({ esPrincipal: false })
          .where(and(eq(alineaciones.clubId, clubId), eq(alineaciones.esPrincipal, true)));
      }

      const [a] = await tx
        .insert(alineaciones)
        .values({
          clubId,
          categoriaId,
          nombre: dto.nombre.trim(),
          esquema: dto.esquema.trim(),
          deporte: club.deporte,
          notas: dto.notas?.trim() || null,
          esPrincipal: seraPrincipal,
          creadoPor: usuarioId,
        })
        .returning();

      if (dto.jugadores.length > 0) {
        await tx.insert(alineacionJugadores).values(
          dto.jugadores.map((j, idx) => ({
            alineacionId: a.id,
            miembroId: j.miembroId,
            rolConvocatoria: j.rolConvocatoria,
            posicionTactica: j.posicionTactica,
            posX: j.posX,
            posY: j.posY,
            orden: j.orden ?? idx,
            esCapitan: Boolean(j.esCapitan),
          })),
        );
      }

      return a;
    });

    const [hidratada] = await this.hidratarAlineaciones(clubId, undefined, creada.id);
    return hidratada;
  }

  async actualizarAlineacion(
    clubId: string,
    alineacionId: string,
    usuarioId: string,
    dto: GuardarAlineacionDto,
  ) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, [
      'Administrador',
      'Entrenador',
    ]);

    const [existente] = await this.db
      .select({ id: alineaciones.id })
      .from(alineaciones)
      .where(and(eq(alineaciones.id, alineacionId), eq(alineaciones.clubId, clubId)))
      .limit(1);

    if (!existente) {
      throw new NotFoundException('alineacion_no_encontrada');
    }

    const categoriaId = await this.validarMiembrosYCategoria(clubId, dto);

    await this.db.transaction(async (tx) => {
      if (dto.esPrincipal === true) {
        await tx
          .update(alineaciones)
          .set({ esPrincipal: false })
          .where(and(eq(alineaciones.clubId, clubId), eq(alineaciones.esPrincipal, true)));
      }

      await tx
        .update(alineaciones)
        .set({
          categoriaId,
          nombre: dto.nombre.trim(),
          esquema: dto.esquema.trim(),
          notas: dto.notas?.trim() || null,
          ...(dto.esPrincipal !== undefined ? { esPrincipal: dto.esPrincipal } : {}),
          actualizadoEn: new Date(),
        })
        .where(eq(alineaciones.id, alineacionId));

      await tx.delete(alineacionJugadores).where(eq(alineacionJugadores.alineacionId, alineacionId));

      if (dto.jugadores.length > 0) {
        await tx.insert(alineacionJugadores).values(
          dto.jugadores.map((j, idx) => ({
            alineacionId,
            miembroId: j.miembroId,
            rolConvocatoria: j.rolConvocatoria,
            posicionTactica: j.posicionTactica,
            posX: j.posX,
            posY: j.posY,
            orden: j.orden ?? idx,
            esCapitan: Boolean(j.esCapitan),
          })),
        );
      }
    });

    const [hidratada] = await this.hidratarAlineaciones(clubId, undefined, alineacionId);
    return hidratada;
  }

  async eliminarAlineacion(clubId: string, alineacionId: string, usuarioId: string) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, [
      'Administrador',
      'Entrenador',
    ]);

    const [existente] = await this.db
      .select({ id: alineaciones.id, esPrincipal: alineaciones.esPrincipal })
      .from(alineaciones)
      .where(and(eq(alineaciones.id, alineacionId), eq(alineaciones.clubId, clubId)))
      .limit(1);

    if (!existente) {
      throw new NotFoundException('alineacion_no_encontrada');
    }

    await this.db.transaction(async (tx) => {
      await tx.delete(alineaciones).where(eq(alineaciones.id, alineacionId));
      if (existente.esPrincipal) {
        const [siguiente] = await tx
          .select({ id: alineaciones.id })
          .from(alineaciones)
          .where(eq(alineaciones.clubId, clubId))
          .orderBy(desc(alineaciones.actualizadoEn))
          .limit(1);
        if (siguiente) {
          await tx
            .update(alineaciones)
            .set({ esPrincipal: true })
            .where(eq(alineaciones.id, siguiente.id));
        }
      }
    });
    return { ok: true };
  }

  async marcarPrincipal(clubId: string, alineacionId: string, usuarioId: string) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, [
      'Administrador',
      'Entrenador',
    ]);

    const [existente] = await this.db
      .select({ id: alineaciones.id })
      .from(alineaciones)
      .where(and(eq(alineaciones.id, alineacionId), eq(alineaciones.clubId, clubId)))
      .limit(1);

    if (!existente) {
      throw new NotFoundException('alineacion_no_encontrada');
    }

    await this.db.transaction(async (tx) => {
      await tx
        .update(alineaciones)
        .set({ esPrincipal: false })
        .where(and(eq(alineaciones.clubId, clubId), eq(alineaciones.esPrincipal, true)));

      await tx
        .update(alineaciones)
        .set({ esPrincipal: true })
        .where(eq(alineaciones.id, alineacionId));
    });

    const [hidratada] = await this.hidratarAlineaciones(clubId, undefined, alineacionId);
    return hidratada;
  }
}

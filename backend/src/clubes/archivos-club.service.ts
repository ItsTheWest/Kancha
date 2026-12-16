import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { DB } from '../database/database.module';
import type { Database } from '../database/database.module';
import { archivos, categorias, miembrosClub, usuarios } from '../database/schema';
import { StorageService } from '../storage/storage.service';
import { ClubesService } from './clubes.service';
import type { SubirArchivoJugadorDto } from './dto/subir-archivo-jugador.dto';
import type { SubirFotoJugadorDto } from './dto/subir-foto-jugador.dto';

const ROLES_GESTION = ['Administrador', 'Entrenador', 'Tesorero'];
// Documentos de identidad que el propio jugador sube desde su perfil.
const PROPOSITOS_IDENTIDAD = ['cedula_frontal', 'cedula_trasera', 'partida_nacimiento'];

export interface FiltrosCarpetas {
  q?: string;
  categoriaId?: string;
}

export interface FiltrosArchivos {
  carpeta?: 'documentos' | 'comprobantes';
  q?: string;
}

@Injectable()
export class ArchivosClubService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clubesService: ClubesService,
    private readonly storage: StorageService,
  ) {}

  /** Condición: archivos que viven en una carpeta del jugador (propios o de su cuenta vinculada). */
  private condicionDeCarpeta(
    miembroId: string,
    usuarioId: string | null,
    carpeta: 'documentos' | 'comprobantes',
  ) {
    if (carpeta === 'comprobantes') {
      return and(eq(archivos.miembroId, miembroId), eq(archivos.carpeta, 'comprobantes'));
    }
    const propios = and(eq(archivos.miembroId, miembroId), eq(archivos.carpeta, 'documentos'));
    return usuarioId
      ? or(
          propios,
          and(eq(archivos.usuarioId, usuarioId), inArray(archivos.proposito, PROPOSITOS_IDENTIDAD)),
        )
      : propios;
  }

  private async obtenerMiembro(clubId: string, miembroId: string) {
    const [miembro] = await this.db
      .select({ id: miembrosClub.id, usuarioId: miembrosClub.usuarioId })
      .from(miembrosClub)
      .where(and(eq(miembrosClub.id, miembroId), eq(miembrosClub.clubId, clubId)))
      .limit(1);
    if (!miembro) throw new NotFoundException('miembro_no_encontrado');
    return miembro;
  }

  /** Gestores del club, o el propio jugador sobre su carpeta. */
  private async asegurarAccesoJugador(
    clubId: string,
    miembro: { usuarioId: string | null },
    usuarioId: string,
  ) {
    if (miembro.usuarioId && miembro.usuarioId === usuarioId) {
      await this.clubesService.asegurarMembresiaClub(clubId, usuarioId);
      return;
    }
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_GESTION);
  }

  /**
   * Raíz del explorador: solo jugadores con al menos un archivo, con el conteo
   * por subcarpeta. Solo gestores.
   */
  async listarCarpetas(clubId: string, usuarioId: string, filtros: FiltrosCarpetas) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_GESTION);

    const nombreCompleto = sql<string>`coalesce(${usuarios.nombres}, ${miembrosClub.nombres}, '') || ' ' || coalesce(${usuarios.apellidos}, ${miembrosClub.apellidos}, '')`;
    const condiciones = [eq(miembrosClub.clubId, clubId)];
    if (filtros.categoriaId) condiciones.push(eq(miembrosClub.categoriaId, filtros.categoriaId));
    const q = filtros.q?.trim();
    if (q) condiciones.push(ilike(nombreCompleto, `%${q.replace(/[%_]/g, '\\$&')}%`));

    const filas = await this.db
      .select({
        miembroId: miembrosClub.id,
        usuarioId: miembrosClub.usuarioId,
        nombres: sql<string>`coalesce(${usuarios.nombres}, ${miembrosClub.nombres}, '')`,
        apellidos: sql<string>`coalesce(${usuarios.apellidos}, ${miembrosClub.apellidos}, '')`,
        avatarUrl: usuarios.avatarUrl,
        numeroCamiseta: miembrosClub.numeroCamiseta,
        categoriaId: miembrosClub.categoriaId,
        categoriaNombre: categorias.nombre,
        totalDocumentos: sql<number>`count(${archivos.id}) filter (where ${archivos.carpeta} = 'documentos' or ${archivos.miembroId} is null)::int`,
        totalComprobantes: sql<number>`count(${archivos.id}) filter (where ${archivos.carpeta} = 'comprobantes')::int`,
        ultimoArchivoEn: sql<string>`to_char(max(${archivos.creadoEn}) at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`,
      })
      .from(miembrosClub)
      .leftJoin(usuarios, eq(usuarios.id, miembrosClub.usuarioId))
      .leftJoin(categorias, eq(categorias.id, miembrosClub.categoriaId))
      .innerJoin(
        archivos,
        or(
          eq(archivos.miembroId, miembrosClub.id),
          and(
            eq(archivos.usuarioId, miembrosClub.usuarioId),
            inArray(archivos.proposito, PROPOSITOS_IDENTIDAD),
          ),
        ),
      )
      .where(and(...condiciones))
      .groupBy(
        miembrosClub.id,
        usuarios.nombres,
        usuarios.apellidos,
        usuarios.avatarUrl,
        categorias.nombre,
      )
      .orderBy(
        asc(sql`coalesce(${usuarios.apellidos}, ${miembrosClub.apellidos}, '')`),
        asc(sql`coalesce(${usuarios.nombres}, ${miembrosClub.nombres}, '')`),
      );

    return filas.map((f) => ({
      ...f,
      categoriaNombre: f.categoriaNombre ?? 'General',
      totalArchivos: f.totalDocumentos + f.totalComprobantes,
    }));
  }

  /** Contenido de la carpeta de un jugador (ambas subcarpetas o una sola). */
  async listarArchivos(
    clubId: string,
    miembroId: string,
    usuarioId: string,
    filtros: FiltrosArchivos,
  ) {
    const miembro = await this.obtenerMiembro(clubId, miembroId);
    await this.asegurarAccesoJugador(clubId, miembro, usuarioId);

    const carpetas: Array<'documentos' | 'comprobantes'> = filtros.carpeta
      ? [filtros.carpeta]
      : ['documentos', 'comprobantes'];
    const condicionCarpetas = or(
      ...carpetas.map((c) => this.condicionDeCarpeta(miembroId, miembro.usuarioId, c)),
    );

    const condiciones = [condicionCarpetas];
    const q = filtros.q?.trim();
    if (q) {
      condiciones.push(ilike(archivos.nombreOriginal, `%${q.replace(/[%_]/g, '\\$&')}%`));
    }

    const filas = await this.db
      .select({
        id: archivos.id,
        nombre: archivos.nombreOriginal,
        proposito: archivos.proposito,
        carpeta: archivos.carpeta,
        tipoMime: archivos.tipoMime,
        tamanoBytes: archivos.tamanoBytes,
        urlPublica: archivos.urlPublica,
        clave: archivos.clave,
        creadoEn: archivos.creadoEn,
      })
      .from(archivos)
      .where(and(...condiciones))
      .orderBy(desc(archivos.creadoEn));

    return Promise.all(
      filas.map(async ({ clave, ...f }) => ({
      ...f,
      urlPublica: await this.storage.urlLectura(clave, f.urlPublica),
      // Los documentos de identidad de la cuenta no tienen `carpeta`: viven en documentos.
      carpeta: f.carpeta ?? ('documentos' as const),
      nombre: f.nombre ?? f.proposito.replace(/_/g, ' '),
      })),
    );
  }

  async subirArchivo(
    clubId: string,
    miembroId: string,
    usuarioId: string,
    dto: SubirArchivoJugadorDto,
  ) {
    const miembro = await this.obtenerMiembro(clubId, miembroId);
    await this.asegurarAccesoJugador(clubId, miembro, usuarioId);

    const { clave, urlPublica: urlGuardada } = await this.storage.subirArchivoJugador(
      usuarioId,
      clubId,
      miembroId,
      dto.carpeta,
      dto,
    );
    return { urlPublica: await this.storage.urlLectura(clave, urlGuardada) };
  }

  /**
   * Foto de plantilla del jugador: la sube el club, queda en su carpeta de
   * documentos y reemplaza a la foto anterior. Solo gestores.
   */
  async subirFoto(
    clubId: string,
    miembroId: string,
    usuarioId: string,
    dto: SubirFotoJugadorDto,
  ) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_GESTION);
    const miembro = await this.obtenerMiembro(clubId, miembroId);

    const [anterior] = await this.db
      .select({ id: archivos.id, clave: archivos.clave })
      .from(miembrosClub)
      .innerJoin(archivos, eq(archivos.id, miembrosClub.fotoArchivoId))
      .where(eq(miembrosClub.id, miembro.id))
      .limit(1);

    const nueva = await this.storage.subirArchivoJugador(
      usuarioId,
      clubId,
      miembroId,
      'documentos',
      dto,
      'foto_jugador',
    );

    await this.db
      .update(miembrosClub)
      .set({ fotoArchivoId: nueva.id, actualizadoEn: new Date() })
      .where(eq(miembrosClub.id, miembroId));

    if (anterior) {
      await this.db.delete(archivos).where(eq(archivos.id, anterior.id));
      await this.storage.eliminarObjeto(anterior.clave);
    }
    return { urlPublica: await this.storage.urlLectura(nueva.clave, nueva.urlPublica) };
  }

  async eliminarArchivo(clubId: string, archivoId: string, usuarioId: string) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_GESTION);

    const [archivo] = await this.db
      .select({ id: archivos.id, clave: archivos.clave, clubId: archivos.clubId })
      .from(archivos)
      .where(eq(archivos.id, archivoId))
      .limit(1);

    // Solo se borran archivos de carpetas del club; los documentos de identidad
    // de una cuenta se gestionan desde el perfil de su dueño.
    if (!archivo) throw new NotFoundException('archivo_no_encontrado');
    if (archivo.clubId !== clubId) throw new ForbiddenException('archivo_de_otro_club');

    await this.db.delete(archivos).where(eq(archivos.id, archivoId));
    await this.storage.eliminarObjeto(archivo.clave);
    return { ok: true };
  }
}

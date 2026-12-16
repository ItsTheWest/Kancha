import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { and, asc, eq, isNull, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { DB } from '../database/database.module';
import type { Database } from '../database/database.module';
import {
  archivos,
  categorias,
  clubes,
  miembroRoles,
  miembrosClub,
  rolesClub,
  usuarios,
} from '../database/schema';
import { StorageService } from '../storage/storage.service';
import { ClubesService } from './clubes.service';
import type { ActualizarMiembroDto } from './dto/actualizar-miembro.dto';
import type { CrearMiembroManualDto } from './dto/crear-miembro-manual.dto';
import type { VincularUsuarioClubDto } from './dto/vincular-usuario-club.dto';

const ALFABETO_VINCULO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generarCodigoVinculacion(): string {
  const bytes = randomBytes(8);
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += ALFABETO_VINCULO[bytes[i] % ALFABETO_VINCULO.length];
  }
  return out;
}

@Injectable()
export class MiembrosService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clubesService: ClubesService,
    private readonly storage: StorageService,
  ) {}

  private async resolverCategoriaId(clubId: string, categoriaId?: string): Promise<string | null> {
    if (categoriaId) {
      const [cat] = await this.db
        .select({ id: categorias.id })
        .from(categorias)
        .where(and(eq(categorias.id, categoriaId), eq(categorias.clubId, clubId)))
        .limit(1);
      if (!cat) {
        throw new BadRequestException('categoria_no_encontrada');
      }
      return cat.id;
    }

    const [general] = await this.db
      .select({ id: categorias.id })
      .from(categorias)
      .where(and(eq(categorias.clubId, clubId), eq(categorias.nombre, 'General')))
      .limit(1);

    return general?.id ?? null;
  }

  private async resolverRolClub(clubId: string, rolNombre = 'Jugador') {
    const [rol] = await this.db
      .select()
      .from(rolesClub)
      .where(and(eq(rolesClub.clubId, clubId), eq(rolesClub.nombre, rolNombre)))
      .limit(1);

    if (!rol) {
      throw new BadRequestException('rol_club_no_valido');
    }
    return rol;
  }

  private async obtenerMiembroFormateado(clubId: string, miembroId: string) {
    const { miembros } = await this.consultarMiembros(clubId, undefined, miembroId);
    if (!miembros[0]) throw new NotFoundException('miembro_no_encontrado');
    return miembros[0];
  }

  private async consultarMiembros(clubId: string, categoriaId?: string, miembroId?: string) {
    const club = await this.clubesService.asegurarClubActivo(clubId);
    const fotoClub = alias(archivos, 'foto_club');
    const condiciones = [eq(miembrosClub.clubId, clubId)];
    if (categoriaId) condiciones.push(eq(miembrosClub.categoriaId, categoriaId));
    if (miembroId) condiciones.push(eq(miembrosClub.id, miembroId));

    const filas = await this.db
      .select({
        id: miembrosClub.id,
        clubId: miembrosClub.clubId,
        usuarioId: miembrosClub.usuarioId,
        categoriaId: miembrosClub.categoriaId,
        categoriaNombre: categorias.nombre,
        numeroCamiseta: miembrosClub.numeroCamiseta,
        posicion: miembrosClub.posicion,
        estado: miembrosClub.estado,
        codigoVinculacion: miembrosClub.codigoVinculacion,
        localNombres: miembrosClub.nombres,
        localApellidos: miembrosClub.apellidos,
        localFechaNacimiento: miembrosClub.fechaNacimiento,
        localTelefono: miembrosClub.telefonoContacto,
        localCedula: miembrosClub.cedulaReferencia,
        usuarioNombres: usuarios.nombres,
        usuarioApellidos: usuarios.apellidos,
        usuarioFechaNacimiento: usuarios.fechaNacimiento,
        usuarioTelefono: usuarios.telefono,
        usuarioCedula: usuarios.cedula,
        usuarioCodigoPublico: usuarios.codigoPublico,
        usuarioAvatarUrl: usuarios.avatarUrl,
        fotoClubUrl: fotoClub.urlPublica,
        fotoClubClave: fotoClub.clave,
        usuarioEstadoVerificacion: usuarios.estadoVerificacion,
        rolNombre: rolesClub.nombre,
      })
      .from(miembrosClub)
      .leftJoin(usuarios, eq(usuarios.id, miembrosClub.usuarioId))
      .leftJoin(categorias, eq(categorias.id, miembrosClub.categoriaId))
      .leftJoin(fotoClub, eq(fotoClub.id, miembrosClub.fotoArchivoId))
      .leftJoin(miembroRoles, eq(miembroRoles.miembroId, miembrosClub.id))
      .leftJoin(rolesClub, eq(rolesClub.id, miembroRoles.rolId))
      .where(and(...condiciones))
      .orderBy(asc(miembrosClub.numeroCamiseta), asc(miembrosClub.creadoEn));

    const mapa = new Map<string, any>();
    for (const f of filas) {
      if (!mapa.has(f.id)) {
        const vinculado = Boolean(f.usuarioId);
        mapa.set(f.id, {
          id: f.id,
          clubId: f.clubId,
          usuarioId: f.usuarioId,
          categoriaId: f.categoriaId,
          categoriaNombre: f.categoriaNombre ?? 'General',
          numeroCamiseta: f.numeroCamiseta,
          posicion: f.posicion,
          estado: f.estado,
          nombres: vinculado ? (f.usuarioNombres ?? '') : (f.localNombres ?? ''),
          apellidos: vinculado ? (f.usuarioApellidos ?? '') : (f.localApellidos ?? ''),
          fechaNacimiento: vinculado ? f.usuarioFechaNacimiento : f.localFechaNacimiento,
          telefono: vinculado ? f.usuarioTelefono : f.localTelefono,
          cedula: vinculado ? f.usuarioCedula : f.localCedula,
          codigoPublico: f.usuarioCodigoPublico ?? null,
          // La foto de la cuenta del jugador manda; la de plantilla es el respaldo.
          avatarUrl: f.usuarioAvatarUrl ?? f.fotoClubUrl ?? null,
          fotoClubUrl: f.fotoClubUrl ?? null,
          _fotoClave: f.fotoClubClave ?? null,
          _avatarPropio: Boolean(f.usuarioAvatarUrl),
          vinculado,
          verificado: f.usuarioEstadoVerificacion === 'verificado',
          esCreador: Boolean(f.usuarioId && f.usuarioId === club.creadorId),
          codigoVinculacion: f.codigoVinculacion ?? null,
          roles: [] as string[],
        });
      }
      if (f.rolNombre) {
        mapa.get(f.id).roles.push(f.rolNombre);
      }
    }

    // El bucket es privado: la foto de plantilla se sirve con URL firmada temporal.
    await Promise.all(
      Array.from(mapa.values()).map(async (m) => {
        if (m._fotoClave) {
          const url = await this.storage.urlLectura(m._fotoClave, m.fotoClubUrl);
          m.fotoClubUrl = url;
          if (!m._avatarPropio) m.avatarUrl = url;
        }
        delete m._fotoClave;
        delete m._avatarPropio;
      }),
    );

    const rolesDisponibles = await this.db
      .select({ id: rolesClub.id, nombre: rolesClub.nombre, descripcion: rolesClub.descripcion })
      .from(rolesClub)
      .where(eq(rolesClub.clubId, clubId))
      .orderBy(asc(rolesClub.nombre));

    return {
      miembros: Array.from(mapa.values()),
      rolesDisponibles,
    };
  }

  async listarPlantilla(clubId: string, usuarioId: string, categoriaId?: string) {
    await this.clubesService.asegurarMembresiaClub(clubId, usuarioId);
    return this.consultarMiembros(clubId, categoriaId);
  }

  async crearMiembroManual(clubId: string, usuarioId: string, dto: CrearMiembroManualDto) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ['Administrador', 'Entrenador']);

    const categoriaId = await this.resolverCategoriaId(clubId, dto.categoriaId);
    const rol = await this.resolverRolClub(clubId, dto.rolNombre ?? 'Jugador');
    const codigoVinculacion = generarCodigoVinculacion();

    const creado = await this.db.transaction(async (tx) => {
      const [m] = await tx
        .insert(miembrosClub)
        .values({
          clubId,
          usuarioId: null,
          categoriaId,
          numeroCamiseta: dto.numeroCamiseta ?? null,
          posicion: dto.posicion ?? null,
          nombres: dto.nombres.trim(),
          apellidos: dto.apellidos.trim(),
          fechaNacimiento: dto.fechaNacimiento ?? null,
          telefonoContacto: dto.telefonoContacto ?? null,
          cedulaReferencia: dto.cedulaReferencia?.toUpperCase() ?? null,
          codigoVinculacion,
          estado: 'activo',
        })
        .returning();

      await tx.insert(miembroRoles).values({ miembroId: m.id, rolId: rol.id });
      return m;
    });

    return this.obtenerMiembroFormateado(clubId, creado.id);
  }

  async vincularUsuario(clubId: string, usuarioId: string, dto: VincularUsuarioClubDto) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ['Administrador', 'Entrenador']);

    const ident = dto.identificador.trim();
    const [usuarioObjetivo] = await this.db
      .select()
      .from(usuarios)
      .where(
        ident.includes('@')
          ? eq(usuarios.correo, ident.toLowerCase())
          : eq(usuarios.codigoPublico, ident.toUpperCase()),
      )
      .limit(1);

    if (!usuarioObjetivo) {
      throw new NotFoundException('usuario_no_encontrado');
    }

    const [yaMiembro] = await this.db
      .select({ id: miembrosClub.id })
      .from(miembrosClub)
      .where(and(eq(miembrosClub.clubId, clubId), eq(miembrosClub.usuarioId, usuarioObjetivo.id)))
      .limit(1);

    if (yaMiembro) {
      throw new ConflictException('usuario_ya_es_miembro');
    }

    let miembroIdResultado: string;

    if (dto.miembroManualId) {
      const [manual] = await this.db
        .select()
        .from(miembrosClub)
        .where(
          and(
            eq(miembrosClub.id, dto.miembroManualId),
            eq(miembrosClub.clubId, clubId),
            isNull(miembrosClub.usuarioId),
          ),
        )
        .limit(1);

      if (!manual) {
        throw new NotFoundException('ficha_manual_no_encontrada');
      }

      await this.db
        .update(miembrosClub)
        .set({
          usuarioId: usuarioObjetivo.id,
          codigoVinculacion: null,
          actualizadoEn: new Date(),
        })
        .where(eq(miembrosClub.id, manual.id));

      miembroIdResultado = manual.id;
    } else {
      const categoriaId = await this.resolverCategoriaId(clubId, dto.categoriaId);
      const rol = await this.resolverRolClub(clubId, dto.rolNombre ?? 'Jugador');

      const creado = await this.db.transaction(async (tx) => {
        const [m] = await tx
          .insert(miembrosClub)
          .values({
            clubId,
            usuarioId: usuarioObjetivo.id,
            categoriaId,
            numeroCamiseta: dto.numeroCamiseta ?? null,
            posicion: dto.posicion ?? null,
            estado: 'activo',
          })
          .returning();

        await tx.insert(miembroRoles).values({ miembroId: m.id, rolId: rol.id });
        return m;
      });

      miembroIdResultado = creado.id;
    }

    return this.obtenerMiembroFormateado(clubId, miembroIdResultado);
  }

  async unirsePorCodigo(usuarioId: string, codigo: string) {
    const [ficha] = await this.db
      .select({
        miembro: miembrosClub,
        clubEstado: clubes.estado,
        clubNombre: clubes.nombre,
      })
      .from(miembrosClub)
      .innerJoin(clubes, eq(clubes.id, miembrosClub.clubId))
      .where(and(eq(miembrosClub.codigoVinculacion, codigo), isNull(miembrosClub.usuarioId)))
      .limit(1);

    if (!ficha || ficha.clubEstado !== 'activo') {
      throw new NotFoundException('codigo_vinculacion_invalido');
    }

    const [yaMiembro] = await this.db
      .select({ id: miembrosClub.id })
      .from(miembrosClub)
      .where(and(eq(miembrosClub.clubId, ficha.miembro.clubId), eq(miembrosClub.usuarioId, usuarioId)))
      .limit(1);

    if (yaMiembro) {
      throw new ConflictException('usuario_ya_es_miembro');
    }

    await this.db
      .update(miembrosClub)
      .set({
        usuarioId,
        codigoVinculacion: null,
        actualizadoEn: new Date(),
      })
      .where(eq(miembrosClub.id, ficha.miembro.id));

    return {
      ok: true,
      clubId: ficha.miembro.clubId,
      clubNombre: ficha.clubNombre,
      miembroId: ficha.miembro.id,
    };
  }

  async actualizarMiembro(
    clubId: string,
    miembroId: string,
    usuarioId: string,
    dto: ActualizarMiembroDto,
  ) {
    const club = await this.clubesService.asegurarGestionClub(clubId, usuarioId, ['Administrador', 'Entrenador']);

    const [existente] = await this.db
      .select()
      .from(miembrosClub)
      .where(and(eq(miembrosClub.id, miembroId), eq(miembrosClub.clubId, clubId)))
      .limit(1);

    if (!existente) {
      throw new NotFoundException('miembro_no_encontrado');
    }

    const rolesActualesFilas = await this.db
      .select({ nombre: rolesClub.nombre })
      .from(miembroRoles)
      .innerJoin(rolesClub, eq(rolesClub.id, miembroRoles.rolId))
      .where(eq(miembroRoles.miembroId, miembroId));
    const rolesActuales = rolesActualesFilas.map((r) => r.nombre);
    const esAdminProtegido =
      Boolean(existente.usuarioId && existente.usuarioId === club.creadorId) ||
      rolesActuales.includes('Administrador');

    if (esAdminProtegido && dto.rolNombre !== undefined && !rolesActuales.includes(dto.rolNombre)) {
      throw new BadRequestException('rol_administrador_protegido');
    }

    const cambios: Partial<typeof miembrosClub.$inferInsert> = {
      actualizadoEn: new Date(),
    };

    if (dto.categoriaId !== undefined) {
      cambios.categoriaId = await this.resolverCategoriaId(clubId, dto.categoriaId);
    }
    if (dto.numeroCamiseta !== undefined) cambios.numeroCamiseta = dto.numeroCamiseta;
    if (dto.posicion !== undefined) cambios.posicion = dto.posicion?.trim() || null;
    if (dto.estado !== undefined) cambios.estado = dto.estado;

    if (!existente.usuarioId) {
      if (dto.nombres !== undefined) cambios.nombres = dto.nombres.trim();
      if (dto.apellidos !== undefined) cambios.apellidos = dto.apellidos.trim();
      if (dto.fechaNacimiento !== undefined) cambios.fechaNacimiento = dto.fechaNacimiento;
      if (dto.telefonoContacto !== undefined) cambios.telefonoContacto = dto.telefonoContacto || null;
      if (dto.cedulaReferencia !== undefined) {
        cambios.cedulaReferencia = dto.cedulaReferencia ? dto.cedulaReferencia.toUpperCase() : null;
      }
    }

    await this.db.transaction(async (tx) => {
      await tx.update(miembrosClub).set(cambios).where(eq(miembrosClub.id, miembroId));

      if (dto.rolNombre !== undefined && !esAdminProtegido) {
        const rol = await this.resolverRolClub(clubId, dto.rolNombre);
        await tx.delete(miembroRoles).where(eq(miembroRoles.miembroId, miembroId));
        await tx.insert(miembroRoles).values({ miembroId, rolId: rol.id });
      }
    });

    return this.obtenerMiembroFormateado(clubId, miembroId);
  }

  async eliminarMiembro(clubId: string, miembroId: string, usuarioId: string) {
    const club = await this.clubesService.asegurarGestionClub(clubId, usuarioId, ['Administrador', 'Entrenador']);

    const [existente] = await this.db
      .select()
      .from(miembrosClub)
      .where(and(eq(miembrosClub.id, miembroId), eq(miembrosClub.clubId, clubId)))
      .limit(1);

    if (!existente) {
      throw new NotFoundException('miembro_no_encontrado');
    }

    if (existente.usuarioId && existente.usuarioId === club.creadorId) {
      throw new BadRequestException('no_puedes_eliminar_creador');
    }

    const rolesActuales = await this.db
      .select({ nombre: rolesClub.nombre })
      .from(miembroRoles)
      .innerJoin(rolesClub, eq(rolesClub.id, miembroRoles.rolId))
      .where(eq(miembroRoles.miembroId, miembroId));

    if (rolesActuales.some((r) => r.nombre === 'Administrador')) {
      throw new BadRequestException('no_puedes_eliminar_administrador');
    }

    await this.db.delete(miembrosClub).where(eq(miembrosClub.id, miembroId));
    return { ok: true };
  }
}

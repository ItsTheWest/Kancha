import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DB, type Database } from '../database/database.module';
import {
  clubes,
  miembroRoles,
  miembrosClub,
  representantesLegales,
  rolesClub,
  usuarios,
  verificacionesIdentidad,
} from '../database/schema';
import { ActualizarPerfilDto } from './dto/actualizar-perfil.dto';
import { VerificarAdultoDto } from './dto/verificar-adulto.dto';
import { VerificarMenorDto } from './dto/verificar-menor.dto';

@Injectable()
export class PerfilService {
  constructor(
    @Inject(DB)
    private readonly db: Database,
  ) {}

  async obtenerPerfil(usuarioId: string) {
    const usuario = await this.db.query.usuarios.findFirst({
      where: eq(usuarios.id, usuarioId),
    });

    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }

    // Buscar si tiene representante legal registrado
    const representante = await this.db.query.representantesLegales.findFirst({
      where: eq(representantesLegales.atletaId, usuarioId),
    });

    // Buscar membresías de clubes del usuario
    const membresias = await this.db
      .select({
        miembroId: miembrosClub.id,
        clubId: clubes.id,
        clubNombre: clubes.nombre,
        clubSlug: clubes.slug,
        clubDeporte: clubes.deporte,
        clubLogoUrl: clubes.logoUrl,
        numeroCamiseta: miembrosClub.numeroCamiseta,
        posicion: miembrosClub.posicion,
        estado: miembrosClub.estado,
        rolNombre: rolesClub.nombre,
      })
      .from(miembrosClub)
      .innerJoin(clubes, eq(miembrosClub.clubId, clubes.id))
      .leftJoin(miembroRoles, eq(miembrosClub.id, miembroRoles.miembroId))
      .leftJoin(rolesClub, eq(miembroRoles.rolId, rolesClub.id))
      .where(eq(miembrosClub.usuarioId, usuarioId));

    return {
      usuario: {
        id: usuario.id,
        codigoPublico: usuario.codigoPublico,
        correo: usuario.correo,
        telefono: usuario.telefono,
        cedula: usuario.cedula,
        rol: usuario.rol,
        nombres: usuario.nombres,
        apellidos: usuario.apellidos,
        avatarUrl: usuario.avatarUrl,
        fechaNacimiento: usuario.fechaNacimiento,
        genero: usuario.genero,
        esMenor: usuario.esMenor,
        estadoVerificacion: usuario.estadoVerificacion,
        tipoVerificacion: usuario.tipoVerificacion,
        verificadoEn: usuario.verificadoEn,
      },
      representante: representante ?? null,
      membresias,
    };
  }

  async obtenerPorCodigoPublico(codigoPublico: string) {
    const usuario = await this.db.query.usuarios.findFirst({
      where: eq(usuarios.codigoPublico, codigoPublico),
    });

    if (!usuario) {
      throw new NotFoundException('Atleta no encontrado con el código provisto');
    }

    return this.obtenerPerfil(usuario.id);
  }

  async actualizarPerfil(usuarioId: string, dto: ActualizarPerfilDto) {
    const campos: Partial<typeof usuarios.$inferInsert> = {};

    if (dto.nombres !== undefined) campos.nombres = dto.nombres.trim();
    if (dto.apellidos !== undefined) campos.apellidos = dto.apellidos.trim();
    if (dto.telefono !== undefined) campos.telefono = dto.telefono.trim();
    if (dto.avatarUrl !== undefined) campos.avatarUrl = dto.avatarUrl.trim();
    if (dto.fechaNacimiento !== undefined) campos.fechaNacimiento = dto.fechaNacimiento;
    if (dto.genero !== undefined) campos.genero = dto.genero;

    await this.db.update(usuarios).set(campos).where(eq(usuarios.id, usuarioId));

    return this.obtenerPerfil(usuarioId);
  }

  async verificarAdulto(usuarioId: string, dto: VerificarAdultoDto) {
    const cedulaNormalizada = dto.cedula.toUpperCase().trim();

    // Comprobar que no esté usada por otro usuario
    const existente = await this.db.query.usuarios.findFirst({
      where: eq(usuarios.cedula, cedulaNormalizada),
    });

    if (existente && existente.id !== usuarioId) {
      throw new BadRequestException('Esta cédula ya se encuentra registrada por otro usuario');
    }

    // Actualizar usuario
    await this.db
      .update(usuarios)
      .set({
        cedula: cedulaNormalizada,
        fechaNacimiento: dto.fechaNacimiento,
        esMenor: false,
        estadoVerificacion: 'verificado',
        tipoVerificacion: 'propia',
        verificadoEn: new Date(),
      })
      .where(eq(usuarios.id, usuarioId));

    // Registrar historial de verificación
    await this.db.insert(verificacionesIdentidad).values({
      usuarioId,
      tipo: 'cedula_adulto',
      documentoFrontalUrl: dto.documentoFrontalUrl,
      documentoTraseroUrl: dto.documentoTraseroUrl,
      datosExtraidos: dto.datosExtraidos ?? {},
      estado: 'aprobado',
    });

    return this.obtenerPerfil(usuarioId);
  }

  async verificarMenor(usuarioId: string, dto: VerificarMenorDto) {
    const cedulaRep = dto.representanteCedula.toUpperCase().trim();
    const idMenor = dto.identificadorMenor?.trim() || null;

    // Actualizar usuario menor
    await this.db
      .update(usuarios)
      .set({
        fechaNacimiento: dto.fechaNacimiento,
        cedula: idMenor,
        esMenor: true,
        estadoVerificacion: 'verificado',
        tipoVerificacion: 'representante',
        verificadoEn: new Date(),
      })
      .where(eq(usuarios.id, usuarioId));

    // Registrar o actualizar representante legal
    const repExistente = await this.db.query.representantesLegales.findFirst({
      where: eq(representantesLegales.atletaId, usuarioId),
    });

    if (repExistente) {
      await this.db
        .update(representantesLegales)
        .set({
          nombres: dto.representanteNombres.trim(),
          apellidos: dto.representanteApellidos.trim(),
          cedula: cedulaRep,
          telefono: dto.representanteTelefono.trim(),
          parentesco: dto.parentesco,
          documentoMenorUrl: dto.documentoMenorUrl,
          documentoRepresentanteFrontalUrl: dto.documentoRepresentanteFrontalUrl,
          documentoRepresentanteTraseroUrl: dto.documentoRepresentanteTraseroUrl,
        })
        .where(eq(representantesLegales.atletaId, usuarioId));
    } else {
      await this.db.insert(representantesLegales).values({
        atletaId: usuarioId,
        nombres: dto.representanteNombres.trim(),
        apellidos: dto.representanteApellidos.trim(),
        cedula: cedulaRep,
        telefono: dto.representanteTelefono.trim(),
        parentesco: dto.parentesco,
        documentoMenorUrl: dto.documentoMenorUrl,
        documentoRepresentanteFrontalUrl: dto.documentoRepresentanteFrontalUrl,
        documentoRepresentanteTraseroUrl: dto.documentoRepresentanteTraseroUrl,
      });
    }

    // Registrar verificación
    await this.db.insert(verificacionesIdentidad).values({
      usuarioId,
      tipo: 'menor_representado',
      documentoFrontalUrl: dto.documentoRepresentanteFrontalUrl,
      documentoTraseroUrl: dto.documentoRepresentanteTraseroUrl,
      datosExtraidos: {
        identificadorMenor: idMenor,
        parentesco: dto.parentesco,
        representante: {
          nombres: dto.representanteNombres,
          apellidos: dto.representanteApellidos,
          cedula: cedulaRep,
        },
      },
      estado: 'aprobado',
    });

    return this.obtenerPerfil(usuarioId);
  }
}

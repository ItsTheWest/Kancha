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
import { esMenorDeEdad, validarFechaNacimiento } from '../auth/fecha-nacimiento';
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
    if (dto.fechaNacimiento !== undefined) {
      // Una vez verificada la identidad, la fecha queda certificada y no se edita.
      const actual = await this.db.query.usuarios.findFirst({ where: eq(usuarios.id, usuarioId) });
      if (actual?.estadoVerificacion === 'verificado' && actual.fechaNacimiento !== dto.fechaNacimiento) {
        throw new BadRequestException('La fecha de nacimiento no se puede cambiar con la identidad verificada.');
      }
      validarFechaNacimiento(dto.fechaNacimiento);
      campos.fechaNacimiento = dto.fechaNacimiento;
      campos.esMenor = esMenorDeEdad(dto.fechaNacimiento);
    }
    if (dto.genero !== undefined) campos.genero = dto.genero;

    await this.db.update(usuarios).set(campos).where(eq(usuarios.id, usuarioId));

    return this.obtenerPerfil(usuarioId);
  }

  // Carga al usuario y exige que tenga los datos básicos del registro, que son
  // la fuente de verdad de la verificación (no se vuelven a pedir en el formulario).
  private async usuarioParaVerificar(usuarioId: string) {
    const usuario = await this.db.query.usuarios.findFirst({
      where: eq(usuarios.id, usuarioId),
    });

    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }
    if (usuario.estadoVerificacion === 'verificado') {
      throw new BadRequestException('Tu identidad ya está verificada.');
    }
    if (!usuario.cedula || !usuario.fechaNacimiento) {
      throw new BadRequestException(
        'Completa tu cédula y fecha de nacimiento en tu perfil antes de verificar tu identidad.',
      );
    }

    return { ...usuario, cedula: usuario.cedula, fechaNacimiento: usuario.fechaNacimiento };
  }

  async verificarAdulto(usuarioId: string, dto: VerificarAdultoDto) {
    const usuario = await this.usuarioParaVerificar(usuarioId);

    if (esMenorDeEdad(usuario.fechaNacimiento)) {
      throw new BadRequestException(
        'Según tu fecha de nacimiento eres menor de edad: la verificación debe hacerla tu representante legal.',
      );
    }

    await this.db
      .update(usuarios)
      .set({
        esMenor: false,
        estadoVerificacion: 'verificado',
        tipoVerificacion: 'propia',
        verificadoEn: new Date(),
      })
      .where(eq(usuarios.id, usuarioId));

    await this.db.insert(verificacionesIdentidad).values({
      usuarioId,
      tipo: 'cedula_adulto',
      documentoFrontalUrl: dto.documentoFrontalUrl,
      documentoTraseroUrl: dto.documentoTraseroUrl,
      datosExtraidos: { cedula: usuario.cedula },
      estado: 'aprobado',
    });

    return this.obtenerPerfil(usuarioId);
  }

  async verificarMenor(usuarioId: string, dto: VerificarMenorDto) {
    const usuario = await this.usuarioParaVerificar(usuarioId);

    if (!esMenorDeEdad(usuario.fechaNacimiento)) {
      throw new BadRequestException(
        'Según tu fecha de nacimiento eres mayor de edad: verifica tu identidad con tu propia cédula.',
      );
    }

    const cedulaRep = dto.representanteCedula.toUpperCase();
    if (cedulaRep === usuario.cedula.toUpperCase()) {
      throw new BadRequestException('La cédula del representante no puede ser la misma del atleta.');
    }

    await this.db
      .update(usuarios)
      .set({
        esMenor: true,
        estadoVerificacion: 'verificado',
        tipoVerificacion: 'representante',
        verificadoEn: new Date(),
      })
      .where(eq(usuarios.id, usuarioId));

    // Registrar o actualizar representante legal
    const datosRepresentante = {
      nombres: dto.representanteNombres,
      apellidos: dto.representanteApellidos,
      cedula: cedulaRep,
      telefono: dto.representanteTelefono,
      documentoMenorUrl: dto.documentoMenorUrl,
      documentoRepresentanteFrontalUrl: dto.documentoRepresentanteFrontalUrl,
      documentoRepresentanteTraseroUrl: dto.documentoRepresentanteTraseroUrl,
    };
    await this.db
      .insert(representantesLegales)
      .values({ atletaId: usuarioId, ...datosRepresentante })
      .onConflictDoUpdate({ target: representantesLegales.atletaId, set: datosRepresentante });

    // Registrar verificación
    await this.db.insert(verificacionesIdentidad).values({
      usuarioId,
      tipo: 'menor_representado',
      documentoFrontalUrl: dto.documentoRepresentanteFrontalUrl,
      documentoTraseroUrl: dto.documentoRepresentanteTraseroUrl,
      datosExtraidos: {
        cedulaAtleta: usuario.cedula,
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

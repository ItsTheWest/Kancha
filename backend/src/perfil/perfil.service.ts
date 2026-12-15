import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, inArray, ne, or, sql } from 'drizzle-orm';
import { DB, type Database } from '../database/database.module';
import {
  archivos, type DatosOcr, clubes, miembroRoles, miembrosClub, representantesLegales, rolesClub,
  usuarios, verificacionesIdentidad,
} from '../database/schema';
import { esMenorDeEdad, validarFechaNacimiento } from '../auth/fecha-nacimiento';
import type { PropositoDocumento } from '../storage/dto/subir-documento.dto';
import { mismaCedula } from '../storage/ocr.service';
import { ActualizarPerfilDto } from './dto/actualizar-perfil.dto';
import { VerificarAdultoDto } from './dto/verificar-adulto.dto';
import { VerificarMenorDto } from './dto/verificar-menor.dto';

@Injectable()
export class PerfilService {
  constructor(
    @Inject(DB)
    private readonly db: Database,
  ) { }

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
        deporte: usuario.deporte ?? null,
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
    if (dto.deporte !== undefined) campos.deporte = dto.deporte;

    await this.db.update(usuarios).set(campos).where(eq(usuarios.id, usuarioId));

    return this.obtenerPerfil(usuarioId);
  }

  // Carga al usuario y exige que tenga la fecha de nacimiento para determinar si
  // aplica el flujo de adulto o el de menor con representante.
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
    if (!usuario.fechaNacimiento) {
      throw new BadRequestException(
        'Completa tu fecha de nacimiento en tu perfil antes de verificar tu identidad.',
      );
    }

    return { ...usuario, fechaNacimiento: usuario.fechaNacimiento };
  }

  private async asegurarCedulaDisponible(usuarioId: string, cedula: string): Promise<void> {
    const [duplicada] = await this.db
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(and(eq(usuarios.cedula, cedula), ne(usuarios.id, usuarioId)))
      .limit(1);

    if (duplicada) {
      throw new ConflictException('Ya existe otra cuenta registrada con esa cédula.');
    }
  }

  // Busca el archivo subido por ESTE usuario con esa URL. Así no se pueden usar
  // fotos de otra cuenta ni URLs arbitrarias, y se obtiene el hash real del contenido.
  private async documentoPropio(
    url: string,
    usuarioId: string,
    proposito: PropositoDocumento,
    nombre: string,
  ) {
    const archivo = await this.db.query.archivos.findFirst({
      where: and(
        eq(archivos.urlPublica, url),
        eq(archivos.usuarioId, usuarioId),
        eq(archivos.proposito, proposito),
      ),
    });
    if (!archivo?.hashSha256) {
      throw new BadRequestException(`No encontramos la foto de ${nombre}. Vuelve a subirla.`);
    }
    return { ...archivo, hashSha256: archivo.hashSha256 };
  }

  // ¿Alguna de estas imágenes ya sirvió para verificar OTRA cuenta?
  private async imagenUsadaEnOtraCuenta(
    usuarioId: string,
    tipo: 'cedula_adulto' | 'menor_representado',
    claves: string[],
    hashes: string[],
  ): Promise<boolean> {
    const condiciones = claves.map(
      (clave) => inArray(sql`${verificacionesIdentidad.datosExtraidos} ->> ${clave}`, hashes),
    );
    const previa = await this.db.query.verificacionesIdentidad.findFirst({
      columns: { id: true },
      where: and(
        ne(verificacionesIdentidad.usuarioId, usuarioId),
        eq(verificacionesIdentidad.tipo, tipo),
        eq(verificacionesIdentidad.estado, 'aprobado'),
        or(...condiciones),
      ),
    });
    return Boolean(previa);
  }

  // Exige que el OCR del anverso haya leído exactamente la cédula esperada.
  private exigirCedulaEnFoto(datosOcr: DatosOcr | null, cedulaEsperada: string, quien: string) {
    const leidas = datosOcr?.cedulas ?? [];
    if (leidas.length === 0) {
      throw new BadRequestException(
        `No pudimos leer el número de cédula en la foto del frente ${quien}. Toma una foto más nítida, con buena luz, sin reflejos y con la cédula completa.`,
      );
    }
    if (!leidas.some((n) => mismaCedula(n, cedulaEsperada))) {
      const conPuntos = (n: string) => Number(n.replace(/[^0-9]/g, '')).toLocaleString('es-VE');
      const esperada = `${cedulaEsperada.charAt(0).toUpperCase()}-${conPuntos(cedulaEsperada)}`;
      throw new BadRequestException(
        `La cédula de la foto (${conPuntos(leidas[0])}) no coincide con la cédula ${quien} (${esperada}).`,
      );
    }
  }

  async verificarAdulto(usuarioId: string, dto: VerificarAdultoDto) {
    const usuario = await this.usuarioParaVerificar(usuarioId);

    if (esMenorDeEdad(usuario.fechaNacimiento)) {
      throw new BadRequestException(
        'Según tu fecha de nacimiento eres menor de edad: la verificación debe hacerla tu representante legal.',
      );
    }

    const cedula = (dto.cedula?.trim() || usuario.cedula)?.toUpperCase();
    if (!cedula) {
      throw new BadRequestException('Debes ingresar tu número de cédula para verificar tu identidad.');
    }

    await this.asegurarCedulaDisponible(usuarioId, cedula);

    const frontal = await this.documentoPropio(dto.documentoFrontalUrl, usuarioId, 'cedula_frontal', 'el frente de tu cédula');
    const trasero = await this.documentoPropio(dto.documentoTraseroUrl, usuarioId, 'cedula_trasera', 'el reverso de tu cédula');

    if (frontal.hashSha256 === trasero.hashSha256) {
      throw new BadRequestException(
        'Subiste la misma foto como frente y reverso. Debes subir ambos lados de la cédula.',
      );
    }

    const hashes = [frontal.hashSha256, trasero.hashSha256];
    if (await this.imagenUsadaEnOtraCuenta(usuarioId, 'cedula_adulto', ['hashFrontal', 'hashTrasero'], hashes)) {
      throw new BadRequestException(
        'Esta foto de cédula ya fue usada para verificar otra cuenta. Cada cédula verifica una sola cuenta.',
      );
    }

    this.exigirCedulaEnFoto(frontal.datosOcr, cedula, 'ingresada');

    await this.db
      .update(usuarios)
      .set({
        cedula,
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
      datosExtraidos: {
        cedula,
        hashFrontal: frontal.hashSha256,
        hashTrasero: trasero.hashSha256,
        ocr: frontal.datosOcr,
      },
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

    const cedulaAtleta = (dto.cedula?.trim() || usuario.cedula)?.toUpperCase() || null;
    const cedulaRep = dto.representanteCedula.toUpperCase();
    if (cedulaAtleta && cedulaRep === cedulaAtleta) {
      throw new BadRequestException('La cédula del representante no puede ser la misma del atleta.');
    }

    if (cedulaAtleta) {
      await this.asegurarCedulaDisponible(usuarioId, cedulaAtleta);
    }

    const docMenor = await this.documentoPropio(dto.documentoMenorUrl, usuarioId, 'partida_nacimiento', 'la partida de nacimiento');
    const repFrontal = await this.documentoPropio(
      dto.documentoRepresentanteFrontalUrl,
      usuarioId,
      'cedula_frontal',
      'el frente de la cédula del representante',
    );
    const repTrasero = await this.documentoPropio(
      dto.documentoRepresentanteTraseroUrl,
      usuarioId,
      'cedula_trasera',
      'el reverso de la cédula del representante',
    );

    if (repFrontal.hashSha256 === repTrasero.hashSha256) {
      throw new BadRequestException(
        'Subiste la misma foto como frente y reverso de la cédula del representante.',
      );
    }

    // La partida de nacimiento es única por atleta. La cédula del representante
    // sí puede repetirse entre cuentas (hermanos con el mismo representante).
    if (await this.imagenUsadaEnOtraCuenta(usuarioId, 'menor_representado', ['hashDocumentoMenor'], [docMenor.hashSha256])) {
      throw new BadRequestException('Esta partida de nacimiento ya fue usada para verificar otra cuenta.');
    }

    this.exigirCedulaEnFoto(repFrontal.datosOcr, cedulaRep, 'indicada para el representante');

    await this.db
      .update(usuarios)
      .set({
        ...(cedulaAtleta ? { cedula: cedulaAtleta } : {}),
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
        cedulaAtleta,
        hashDocumentoMenor: docMenor.hashSha256,
        hashRepFrontal: repFrontal.hashSha256,
        hashRepTrasero: repTrasero.hashSha256,
        ocr: repFrontal.datosOcr,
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

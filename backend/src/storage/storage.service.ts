import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createHash } from 'node:crypto';
import { claveGasto, claveJugador, claveUsuario, extensionDe, type CarpetaJugador } from './claves';
import { archivos, type DatosOcr } from '../database/schema';
import { DB, type Database } from '../database/database.module';
import { PROPOSITOS_DOCUMENTO, type SubirDocumentoDto } from './dto/subir-documento.dto';
import { OcrService } from './ocr.service';

const TAMANO_MAXIMO_DOCUMENTO = 7 * 1024 * 1024;

// Comprueba los "magic bytes" para no confiar solo en el MIME declarado.
function coincideFirma(buffer: Buffer, tipoMime: string): boolean {
  if (tipoMime === 'image/jpeg') return buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  if (tipoMime === 'image/png') {
    return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (tipoMime === 'image/webp') {
    return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  }
  if (tipoMime === 'application/pdf') return buffer.toString('ascii', 0, 4) === '%PDF';
  return false;
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3Client: S3Client | null = null;
  private readonly bucket: string;
  private readonly accountId: string;
  private readonly publicBaseUrl: string;

  constructor(
    @Inject(DB)
    private readonly db: Database,
    private readonly ocr: OcrService,
  ) {
    this.accountId = process.env.R2_ACCOUNT_ID || '';
    const accessKeyId = process.env.R2_ACCESS_KEY_ID || '';
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || '';
    this.bucket = process.env.R2_BUCKET || 'kancha';

    this.publicBaseUrl =
      process.env.R2_PUBLIC_URL ||
      (this.accountId
        ? `https://${this.bucket}.${this.accountId}.r2.cloudflarestorage.com`
        : '');

    if (this.accountId && accessKeyId && secretAccessKey) {
      this.s3Client = new S3Client({
        region: 'auto',
        endpoint: `https://${this.accountId}.r2.cloudflarestorage.com`,
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
      });
      this.logger.log(`[Storage] Cloudflare R2 inicializado con bucket: ${this.bucket}`);
    } else {
      this.logger.warn('[Storage] Credenciales R2 no configuradas. Usando modo simulado/fallback.');
    }
  }

  async generarPresignedUrl(
    usuarioId: string,
    nombreArchivo: string,
    tipoMime: string,
    tamanoBytes: number,
    proposito: string,
  ): Promise<{ uploadUrl: string; clave: string; urlPublica: string }> {
    // Los documentos de identidad no se suben directo al bucket: el backend
    // necesita sus bytes para el hash y el OCR (ver subirDocumento).
    if ((PROPOSITOS_DOCUMENTO as readonly string[]).includes(proposito)) {
      throw new BadRequestException('Los documentos de identidad se suben con /storage/documento.');
    }
    const clave = claveUsuario(usuarioId, proposito, extensionDe(nombreArchivo));

    let uploadUrl = '';
    const urlPublica = this.publicBaseUrl
      ? `${this.publicBaseUrl}/${clave}`
      : `/api/archivos/${clave}`;

    if (this.s3Client) {
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: clave,
        ContentType: tipoMime,
      });

      uploadUrl = await getSignedUrl(this.s3Client, command, { expiresIn: 900 });
    } else {
      // Si R2 no está configurado en entorno local, fallback a subida directa
      uploadUrl = `/storage/subida-directa?clave=${encodeURIComponent(clave)}`;
    }

    // Registrar en tabla de archivos
    await this.db.insert(archivos).values({
      usuarioId,
      clave,
      urlPublica,
      tipoMime,
      tamanoBytes,
      proposito,
    });

    return {
      uploadUrl,
      clave,
      urlPublica,
    };
  }

  /**
   * Sube un documento de identidad pasando por el backend: valida que sea una
   * imagen real, calcula el SHA-256 de sus bytes y, si es el anverso de una
   * cédula, lee el número con OCR. Todo queda guardado en `archivos`.
   */
  async subirDocumento(usuarioId: string, dto: SubirDocumentoDto) {
    const buffer = Buffer.from(dto.contenidoBase64, 'base64');
    if (buffer.length === 0 || buffer.length > TAMANO_MAXIMO_DOCUMENTO) {
      throw new BadRequestException('La imagen está vacía o supera el tamaño máximo de 7 MB.');
    }
    if (!coincideFirma(buffer, dto.tipoMime)) {
      throw new BadRequestException('El archivo no es una imagen válida.');
    }

    const hashSha256 = createHash('sha256').update(buffer).digest('hex');
    const datosOcr = dto.proposito === 'cedula_frontal' ? await this.ocr.leerCedula(buffer) : null;

    const { urlPublica } = await this.subirDirecto(
      usuarioId,
      buffer,
      dto.nombreArchivo,
      dto.tipoMime,
      dto.proposito,
      { hashSha256, datosOcr },
    );

    return { urlPublica, cedulasDetectadas: datosOcr?.cedulas ?? null };
  }

  /**
   * Sube un archivo a la carpeta de un jugador (documentos o comprobantes de pago)
   * validando su firma real. La autorización la resuelve quien llama.
   */
  async subirArchivoJugador(
    usuarioId: string,
    clubId: string,
    miembroId: string,
    carpeta: CarpetaJugador,
    archivo: { nombreArchivo: string; tipoMime: string; contenidoBase64: string },
    propositoForzado?: string,
  ) {
    const buffer = Buffer.from(archivo.contenidoBase64, 'base64');
    if (buffer.length === 0 || buffer.length > TAMANO_MAXIMO_DOCUMENTO) {
      throw new BadRequestException('El archivo está vacío o supera el tamaño máximo de 7 MB.');
    }
    if (!coincideFirma(buffer, archivo.tipoMime)) {
      throw new BadRequestException('El archivo no es una imagen o PDF válido.');
    }

    const extension = extensionDe(
      archivo.nombreArchivo,
      archivo.tipoMime === 'application/pdf' ? 'pdf' : 'jpg',
    );
    const proposito =
      propositoForzado ?? (carpeta === 'comprobantes' ? 'comprobante_pago' : 'documento_jugador');
    const resultado = await this.subirDirecto(
      usuarioId,
      buffer,
      archivo.nombreArchivo,
      archivo.tipoMime,
      proposito,
      { clave: claveJugador(clubId, miembroId, carpeta, extension), clubId, miembroId, carpeta },
    );
    return resultado;
  }

  /** Comprobante de un gasto del club (clubes/{clubId}/gastos/). La autorización la resuelve quien llama. */
  async subirComprobanteGasto(
    usuarioId: string,
    clubId: string,
    archivo: { nombreArchivo: string; tipoMime: string; contenidoBase64: string },
  ) {
    const buffer = Buffer.from(archivo.contenidoBase64, 'base64');
    if (buffer.length === 0 || buffer.length > TAMANO_MAXIMO_DOCUMENTO) {
      throw new BadRequestException('El archivo está vacío o supera el tamaño máximo de 7 MB.');
    }
    if (!coincideFirma(buffer, archivo.tipoMime)) {
      throw new BadRequestException('El archivo no es una imagen o PDF válido.');
    }
    const extension = extensionDe(archivo.nombreArchivo, archivo.tipoMime === 'application/pdf' ? 'pdf' : 'jpg');
    return this.subirDirecto(usuarioId, buffer, archivo.nombreArchivo, archivo.tipoMime, 'comprobante_gasto', {
      clave: claveGasto(clubId, extension),
      clubId,
    });
  }

  /**
   * URL para ver un archivo. Los archivos del club (cédulas, comprobantes, fotos) viven en
   * un bucket privado: se firma una URL de lectura temporal. Si hay un dominio público
   * configurado (R2_PUBLIC_URL) se usa ese; sin R2 se devuelve la URL guardada.
   */
  async urlLectura(clave: string, respaldo: string): Promise<string> {
    const dominioPublico = process.env.R2_PUBLIC_URL?.replace(/\/$/, '');
    if (dominioPublico) return `${dominioPublico}/${clave}`;
    if (!this.s3Client) return respaldo;
    return getSignedUrl(this.s3Client, new GetObjectCommand({ Bucket: this.bucket, Key: clave }), {
      expiresIn: 6 * 60 * 60,
    });
  }

  async eliminarObjeto(clave: string): Promise<void> {
    if (!this.s3Client) return;
    try {
      await this.s3Client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: clave }));
    } catch (error) {
      this.logger.warn(`[Storage] No se pudo borrar ${clave} de R2: ${(error as Error).message}`);
    }
  }

  async subirDirecto(
    usuarioId: string,
    buffer: Buffer,
    nombreOriginal: string,
    tipoMime: string,
    proposito: string,
    extra: {
      hashSha256?: string;
      datosOcr?: DatosOcr | null;
      // Si se indica `clave`, se usa tal cual (carpetas de club/jugador).
      clave?: string;
      clubId?: string;
      miembroId?: string;
      carpeta?: CarpetaJugador;
    } = {},
  ): Promise<{ id: string; clave: string; urlPublica: string }> {
    const clave =
      extra.clave ?? claveUsuario(usuarioId, proposito, extensionDe(nombreOriginal, 'jpg'));

    if (this.s3Client) {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: clave,
          Body: buffer,
          ContentType: tipoMime,
        }),
      );
    }

    const urlPublica = this.publicBaseUrl
      ? `${this.publicBaseUrl}/${clave}`
      : `/api/archivos/${clave}`;

    const [fila] = await this.db
      .insert(archivos)
      .values({
      usuarioId,
      clave,
      urlPublica,
      tipoMime,
      tamanoBytes: buffer.length,
      proposito,
      hashSha256: extra.hashSha256 ?? createHash('sha256').update(buffer).digest('hex'),
      datosOcr: extra.datosOcr ?? null,
      clubId: extra.clubId ?? null,
      miembroId: extra.miembroId ?? null,
      carpeta: extra.carpeta ?? null,
      nombreOriginal: nombreOriginal.slice(0, 200),
      })
      .returning({ id: archivos.id });

    return { id: fila.id, clave, urlPublica };
  }
}

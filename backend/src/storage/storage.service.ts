import { Inject, Injectable, Logger } from '@nestjs/common';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';
import { archivos } from '../database/schema';
import { DB, type Database } from '../database/database.module';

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
    const extension = nombreArchivo.includes('.')
      ? nombreArchivo.split('.').pop()
      : 'bin';
    const clave = `${proposito}/${usuarioId}/${randomUUID()}.${extension}`;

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

  async subirDirecto(
    usuarioId: string,
    buffer: Buffer,
    nombreOriginal: string,
    tipoMime: string,
    proposito: string,
  ): Promise<{ clave: string; urlPublica: string }> {
    const extension = nombreOriginal.includes('.')
      ? nombreOriginal.split('.').pop()
      : 'jpg';
    const clave = `${proposito}/${usuarioId}/${randomUUID()}.${extension}`;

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

    await this.db.insert(archivos).values({
      usuarioId,
      clave,
      urlPublica,
      tipoMime,
      tamanoBytes: buffer.length,
      proposito,
    });

    return { clave, urlPublica };
  }
}

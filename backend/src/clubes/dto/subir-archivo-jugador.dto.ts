import { IsBase64, IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export const CARPETAS_JUGADOR = ['documentos', 'comprobantes'] as const;
export const TIPOS_ARCHIVO_JUGADOR = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;

export class SubirArchivoJugadorDto {
  @IsIn(CARPETAS_JUGADOR)
  carpeta: (typeof CARPETAS_JUGADOR)[number];

  @IsIn(TIPOS_ARCHIVO_JUGADOR, { message: 'Solo se aceptan imágenes JPG, PNG, WebP o PDF.' })
  tipoMime: (typeof TIPOS_ARCHIVO_JUGADOR)[number];

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombreArchivo: string;

  // ~7 MB de archivo en base64.
  @IsBase64()
  @MaxLength(9_500_000, { message: 'El archivo supera el tamaño máximo de 7 MB.' })
  contenidoBase64: string;
}

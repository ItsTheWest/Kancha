import { IsBase64, IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export const PROPOSITOS_DOCUMENTO = ['cedula_frontal', 'cedula_trasera', 'partida_nacimiento'] as const;
export type PropositoDocumento = (typeof PROPOSITOS_DOCUMENTO)[number];

export const TIPOS_IMAGEN = ['image/jpeg', 'image/png', 'image/webp'] as const;

// Documentos de identidad: pasan por el backend para calcular el hash del
// contenido y leer la cédula con OCR antes de guardarlos.
export class SubirDocumentoDto {
  @IsIn(PROPOSITOS_DOCUMENTO)
  proposito: PropositoDocumento;

  @IsIn(TIPOS_IMAGEN, { message: 'Solo se aceptan imágenes JPG, PNG o WebP.' })
  tipoMime: (typeof TIPOS_IMAGEN)[number];

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombreArchivo: string;

  // ~7 MB de imagen en base64.
  @IsBase64()
  @MaxLength(9_500_000, { message: 'La imagen supera el tamaño máximo de 7 MB.' })
  contenidoBase64: string;
}

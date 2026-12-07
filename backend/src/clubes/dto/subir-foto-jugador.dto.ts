import { IsBase64, IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';

// La foto llega ya recortada a cuadrado y comprimida (WebP) desde el navegador;
// el límite es holgado para JPG/PNG de clientes que no pudieron comprimir.
export class SubirFotoJugadorDto {
  @IsIn(['image/webp', 'image/jpeg', 'image/png'], { message: 'La foto debe ser JPG, PNG o WebP.' })
  tipoMime: 'image/webp' | 'image/jpeg' | 'image/png';

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombreArchivo: string;

  // ~3 MB de imagen en base64.
  @IsBase64()
  @MaxLength(4_000_000, { message: 'La foto supera el tamaño máximo de 3 MB.' })
  contenidoBase64: string;
}

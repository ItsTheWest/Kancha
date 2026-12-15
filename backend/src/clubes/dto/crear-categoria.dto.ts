import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CrearCategoriaDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'El nombre de la categoría es obligatorio.' })
  @MaxLength(60, { message: 'El nombre de la categoría no debe exceder 60 caracteres.' })
  nombre: string;

  @Transform(recortar)
  @IsOptional()
  @IsString()
  @MaxLength(200, { message: 'La descripción no debe exceder 200 caracteres.' })
  descripcion?: string;
}

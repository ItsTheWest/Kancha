import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const recortarOpcional = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const limpio = value.trim();
  return limpio === '' ? undefined : limpio;
};

export class VincularUsuarioClubDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Indica el correo o código público del usuario.' })
  @MaxLength(254)
  identificador: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsUUID('4')
  miembroManualId?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsUUID('4')
  categoriaId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(999)
  numeroCamiseta?: number;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(60)
  posicion?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  rolNombre?: string;
}

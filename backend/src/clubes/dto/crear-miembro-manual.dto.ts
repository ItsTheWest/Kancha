import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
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

export class CrearMiembroManualDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Los nombres del jugador son obligatorios.' })
  @MaxLength(100)
  nombres: string;

  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Los apellidos del jugador son obligatorios.' })
  @MaxLength(100)
  apellidos: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsUUID('4', { message: 'La categoría no es válida.' })
  categoriaId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El dorsal debe ser un número entero.' })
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
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'La fecha de nacimiento debe tener formato AAAA-MM-DD.',
  })
  fechaNacimiento?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(30)
  telefonoContacto?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(20)
  cedulaReferencia?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  rolNombre?: string;
}

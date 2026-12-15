import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const recortarOpcional = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const limpio = value.trim();
  return limpio === '' ? undefined : limpio;
};

export class JugadorAlineacionDto {
  @IsUUID('4')
  miembroId: string;

  @IsIn(['titular', 'suplente'])
  rolConvocatoria: 'titular' | 'suplente';

  @Transform(recortar)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  posicionTactica: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  posX: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  posY: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  orden?: number;

  @IsOptional()
  @IsBoolean()
  esCapitan?: boolean;
}

export class GuardarAlineacionDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'El nombre de la alineación es obligatorio.' })
  @MaxLength(80)
  nombre: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsUUID('4')
  categoriaId?: string;

  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'El esquema táctico es obligatorio.' })
  @MaxLength(30)
  esquema: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notas?: string;

  @IsOptional()
  @IsBoolean()
  esPrincipal?: boolean;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => JugadorAlineacionDto)
  jugadores: JugadorAlineacionDto[];
}

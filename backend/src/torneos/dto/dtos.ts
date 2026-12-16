import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const recortar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const recortarOpcional = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const limpio = value.trim();
  return limpio === '' ? undefined : limpio;
};

export const MODALIDADES = ['liga', 'eliminatoria', 'grupos_eliminatoria'] as const;
export const ESTADOS_TORNEO = ['borrador', 'inscripcion', 'en_curso', 'finalizado'] as const;
export const ESTADOS_PARTIDO = ['programado', 'en_juego', 'finalizado', 'suspendido'] as const;
export const CRITERIOS_DESEMPATE = ['puntos', 'diferencia', 'favor', 'directo'] as const;
export const DEPORTES_VALIDOS = ['futbol', 'baloncesto', 'beisbol', 'voleibol', 'tenis', 'padel'] as const;

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const COLOR_HEX = /^#[0-9a-fA-F]{6}$/;

export class CrearTorneoDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  descripcion?: string;

  @IsOptional()
  @IsIn(DEPORTES_VALIDOS)
  deporte?: (typeof DEPORTES_VALIDOS)[number];

  @IsIn(MODALIDADES)
  modalidad: (typeof MODALIDADES)[number];

  @IsInt()
  @Min(2)
  @Max(64)
  cantidadEquipos: number;

  @ValidateIf((o: CrearTorneoDto) => o.modalidad === 'grupos_eliminatoria' || o.numGrupos !== undefined)
  @IsInt()
  @Min(1)
  @Max(16)
  numGrupos?: number;

  @ValidateIf((o: CrearTorneoDto) => o.modalidad === 'grupos_eliminatoria' || o.clasificanPorGrupo !== undefined)
  @IsInt()
  @Min(1)
  @Max(8)
  clasificanPorGrupo?: number;

  @IsOptional()
  @IsBoolean()
  idaYVuelta?: boolean;

  @IsOptional()
  @IsBoolean()
  tercerPuesto?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  ptsVictoria?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  ptsEmpate?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  ptsDerrota?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(4)
  @IsIn(CRITERIOS_DESEMPATE, { each: true })
  criteriosDesempate?: Array<(typeof CRITERIOS_DESEMPATE)[number]>;

  @IsOptional()
  @Matches(FECHA)
  fechaInicio?: string;
}

export class ActualizarTorneoDto {
  @Transform(recortar)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  descripcion?: string;

  @IsOptional()
  @IsIn(DEPORTES_VALIDOS)
  deporte?: (typeof DEPORTES_VALIDOS)[number];

  @IsOptional()
  @IsIn(MODALIDADES)
  modalidad?: (typeof MODALIDADES)[number];

  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(64)
  cantidadEquipos?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(16)
  numGrupos?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(8)
  clasificanPorGrupo?: number;

  @IsOptional()
  @IsBoolean()
  idaYVuelta?: boolean;

  @IsOptional()
  @IsBoolean()
  tercerPuesto?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  ptsVictoria?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  ptsEmpate?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  ptsDerrota?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(4)
  @IsIn(CRITERIOS_DESEMPATE, { each: true })
  criteriosDesempate?: Array<(typeof CRITERIOS_DESEMPATE)[number]>;

  @IsOptional()
  @IsIn(ESTADOS_TORNEO)
  estado?: (typeof ESTADOS_TORNEO)[number];

  @IsOptional()
  @Matches(FECHA)
  fechaInicio?: string;
}

export class JugadorTemporalDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  nombre: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  dorsal?: number;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  posicion?: string;
}

export class AgregarEquipoTorneoDto {
  @IsBoolean()
  esTemporal: boolean;

  @ValidateIf((o: AgregarEquipoTorneoDto) => !o.esTemporal)
  @IsUUID()
  equipoClubId?: string;

  @IsOptional()
  @IsUUID()
  categoriaId?: string;

  @ValidateIf((o: AgregarEquipoTorneoDto) => Boolean(o.esTemporal || o.nombre !== undefined))
  @Transform(recortar)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombre?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(8)
  siglas?: string;

  @IsOptional()
  @Matches(COLOR_HEX)
  colorPrimario?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  contactoDelegado?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(2)
  grupo?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(64)
  semilla?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => JugadorTemporalDto)
  jugadoresTemporales?: JugadorTemporalDto[];
}

export class ActualizarEquipoTorneoDto {
  @Transform(recortar)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombre?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(8)
  siglas?: string;

  @IsOptional()
  @Matches(COLOR_HEX)
  colorPrimario?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  contactoDelegado?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(2)
  grupo?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(64)
  semilla?: number | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => JugadorTemporalDto)
  jugadoresTemporales?: JugadorTemporalDto[];
}

export class SetMarcadorDto {
  @IsInt()
  @Min(0)
  @Max(999)
  local: number;

  @IsInt()
  @Min(0)
  @Max(999)
  visita: number;
}

export class DetalleMarcadorDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99)
  penalesLocal?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99)
  penalesVisita?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => SetMarcadorDto)
  sets?: SetMarcadorDto[];

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notas?: string;
}

export class RegistrarResultadoDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  marcadorLocal?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  marcadorVisita?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => DetalleMarcadorDto)
  detalleMarcador?: DetalleMarcadorDto;

  @IsOptional()
  @IsString()
  fechaHora?: string | null;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  cancha?: string | null;

  @IsOptional()
  @IsIn(ESTADOS_PARTIDO)
  estado?: (typeof ESTADOS_PARTIDO)[number];
}

import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBase64,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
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

export const METODOS = ['pago_movil', 'transferencia', 'zelle', 'efectivo', 'otro'] as const;
export const MONEDAS_PAGO = ['VES', 'USD', 'EUR'] as const;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

// ----------------------------------------------------------------------------
// Configuración y tasas
// ----------------------------------------------------------------------------
export class ActualizarConfiguracionDto {
  @IsOptional()
  @IsIn(['USD', 'EUR'])
  monedaCobro?: 'USD' | 'EUR';

  @IsOptional()
  @IsIn(['bcv', 'personalizada'])
  tipoTasa?: 'bcv' | 'personalizada';
}

export class TasaPersonalizadaDto {
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 6 })
  @Min(0.000001)
  @Max(1_000_000_000)
  tasa: number;

  @IsOptional()
  @IsBoolean()
  activar?: boolean;
}

// ----------------------------------------------------------------------------
// Cuentas de cobro
// ----------------------------------------------------------------------------
export class CrearCuentaCobroDto {
  @IsIn(METODOS)
  metodo: (typeof METODOS)[number];

  @Transform(recortar)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  titular: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(80)
  banco?: string;

  @Transform(recortar)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  identificador: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  documentoTitular?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  instrucciones?: string;

  @IsOptional()
  @IsBoolean()
  activa?: boolean;
}

export class ActualizarCuentaCobroDto {
  @IsOptional()
  @IsIn(METODOS)
  metodo?: (typeof METODOS)[number];

  @Transform(recortar)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  titular?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(80)
  banco?: string;

  @Transform(recortar)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  identificador?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  documentoTitular?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  instrucciones?: string;

  @IsOptional()
  @IsBoolean()
  activa?: boolean;
}

// ----------------------------------------------------------------------------
// Conceptos
// ----------------------------------------------------------------------------
export class CrearConceptoDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombre: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  descripcion?: string;

  @IsOptional()
  @IsIn(['mensualidad', 'inscripcion', 'uniforme', 'arbitraje', 'torneo', 'otro'])
  tipo?: 'mensualidad' | 'inscripcion' | 'uniforme' | 'arbitraje' | 'torneo' | 'otro';

  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10_000_000)
  montoBase: number;

  @IsIn(['unico', 'semanal', 'mensual', 'trimestral', 'anual'])
  frecuencia: 'unico' | 'semanal' | 'mensual' | 'trimestral' | 'anual';

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
  diaEmision?: number;

  @IsOptional()
  @IsIn(['ninguno', 'dia_fijo', 'dias_despues', 'fecha_fija'])
  vencimientoModo?: 'ninguno' | 'dia_fijo' | 'dias_despues' | 'fecha_fija';

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(366)
  vencimientoValor?: number;

  @IsOptional()
  @Matches(FECHA, { message: 'fecha_invalida' })
  vencimientoFecha?: string;

  @IsOptional()
  @IsIn(['club', 'categoria', 'jugadores'])
  alcance?: 'club' | 'categoria' | 'jugadores';

  @ValidateIf((o: CrearConceptoDto) => o.alcance === 'categoria')
  @IsUUID()
  categoriaId?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class ActualizarConceptoDto {
  @Transform(recortar)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombre?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  descripcion?: string;

  @IsOptional()
  @IsIn(['mensualidad', 'inscripcion', 'uniforme', 'arbitraje', 'torneo', 'otro'])
  tipo?: 'mensualidad' | 'inscripcion' | 'uniforme' | 'arbitraje' | 'torneo' | 'otro';

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10_000_000)
  montoBase?: number;

  @IsOptional()
  @IsIn(['unico', 'semanal', 'mensual', 'trimestral', 'anual'])
  frecuencia?: 'unico' | 'semanal' | 'mensual' | 'trimestral' | 'anual';

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
  diaEmision?: number;

  @IsOptional()
  @IsIn(['ninguno', 'dia_fijo', 'dias_despues', 'fecha_fija'])
  vencimientoModo?: 'ninguno' | 'dia_fijo' | 'dias_despues' | 'fecha_fija';

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(366)
  vencimientoValor?: number;

  @IsOptional()
  @Matches(FECHA, { message: 'fecha_invalida' })
  vencimientoFecha?: string;

  @IsOptional()
  @IsIn(['club', 'categoria', 'jugadores'])
  alcance?: 'club' | 'categoria' | 'jugadores';

  @IsOptional()
  @IsUUID()
  categoriaId?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class DestinatarioDto {
  @IsUUID()
  miembroId: string;

  @IsOptional()
  @IsIn(['ninguno', 'porcentaje', 'monto', 'fijo'])
  descuentoTipo?: 'ninguno' | 'porcentaje' | 'monto' | 'fijo';

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10_000_000)
  descuentoValor?: number;

  // Por qué este jugador paga distinto.
  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  motivo?: string;
}

export class DefinirDestinatariosDto {
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => DestinatarioDto)
  destinatarios: DestinatarioDto[];
}

export class GenerarCargosDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsUUID('all', { each: true })
  miembroIds?: string[];
}

// ----------------------------------------------------------------------------
// Cargos
// ----------------------------------------------------------------------------
export class ActualizarCargoDto {
  // null quita el vencimiento; una fecha lo cambia.
  @ValidateIf((o: ActualizarCargoDto) => o.fechaVencimiento !== null)
  @Matches(FECHA, { message: 'fecha_invalida' })
  fechaVencimiento: string | null;
}

export class AnularCargoDto {
  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  motivo?: string;
}

// ----------------------------------------------------------------------------
// Pagos
// ----------------------------------------------------------------------------
export class ArchivoComprobanteDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombreArchivo: string;

  @IsIn(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], {
    message: 'Solo se aceptan imágenes JPG, PNG, WebP o PDF.',
  })
  tipoMime: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';

  @IsBase64()
  @MaxLength(9_500_000, { message: 'El archivo supera el tamaño máximo de 7 MB.' })
  contenidoBase64: string;
}

export class AplicacionDto {
  @IsUUID()
  cargoId: string;

  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(10_000_000)
  monto: number;
}

export class CrearPagoDto {
  // Obligatorio para el tesorero; el jugador paga siempre a su propia ficha.
  @IsOptional()
  @IsUUID()
  miembroId?: string;

  @IsIn(METODOS)
  metodo: (typeof METODOS)[number];

  @IsIn(MONEDAS_PAGO)
  monedaPago: (typeof MONEDAS_PAGO)[number];

  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(1_000_000_000)
  montoPagado: number;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(60)
  referencia?: string;

  @IsOptional()
  @Matches(FECHA, { message: 'fecha_invalida' })
  fechaPago?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  cargoIds?: string[];

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notas?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ArchivoComprobanteDto)
  comprobante?: ArchivoComprobanteDto;

  // Solo tesorero: aprobar al registrar (p. ej. efectivo recibido en mano).
  @IsOptional()
  @IsBoolean()
  aprobar?: boolean;

  // Solo tesorero: tasa acordada (unidades de moneda_pago por 1 de la moneda base).
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 6 })
  @Min(0.000001)
  @Max(1_000_000_000)
  tasaManual?: number;
}

export class AprobarPagoDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AplicacionDto)
  aplicaciones?: AplicacionDto[];

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 6 })
  @Min(0.000001)
  @Max(1_000_000_000)
  tasaManual?: number;
}

export class RechazarPagoDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'motivo_requerido' })
  @MaxLength(300)
  motivo: string;
}

// ----------------------------------------------------------------------------
// Gastos
// ----------------------------------------------------------------------------
export class CrearGastoDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  concepto: string;

  @IsOptional()
  @IsIn(['arbitraje', 'uniformes', 'cancha', 'transporte', 'torneo', 'otro'])
  categoriaGasto?: 'arbitraje' | 'uniformes' | 'cancha' | 'transporte' | 'torneo' | 'otro';

  @IsIn(MONEDAS_PAGO)
  moneda: (typeof MONEDAS_PAGO)[number];

  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(1_000_000_000)
  monto: number;

  @IsOptional()
  @Matches(FECHA, { message: 'fecha_invalida' })
  fechaGasto?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notas?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ArchivoComprobanteDto)
  comprobante?: ArchivoComprobanteDto;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 6 })
  @Min(0.000001)
  @Max(1_000_000_000)
  tasaManual?: number;
}

export class ActualizarGastoDto {
  @Transform(recortar)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  concepto?: string;

  @IsOptional()
  @IsIn(['arbitraje', 'uniformes', 'cancha', 'transporte', 'torneo', 'otro'])
  categoriaGasto?: 'arbitraje' | 'uniformes' | 'cancha' | 'transporte' | 'torneo' | 'otro';

  @IsOptional()
  @Matches(FECHA, { message: 'fecha_invalida' })
  fechaGasto?: string;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notas?: string;
}

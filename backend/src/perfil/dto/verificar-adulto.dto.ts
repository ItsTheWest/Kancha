import { IsNotEmpty, IsObject, IsOptional, IsString, Matches } from 'class-validator';

export class VerificarAdultoDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^[VEJGCvejgc][0-9]{6,10}$/, {
    message: 'La cédula debe comenzar con V, E, J, G o C seguido de 6 a 10 dígitos.',
  })
  cedula: string;

  @IsString()
  @IsNotEmpty()
  fechaNacimiento: string;

  @IsString()
  @IsNotEmpty()
  documentoFrontalUrl: string;

  @IsString()
  @IsNotEmpty()
  documentoTraseroUrl: string;

  @IsOptional()
  @IsObject()
  datosExtraidos?: Record<string, any>;
}

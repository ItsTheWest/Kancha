import { IsIn, IsInt, IsNotEmpty, IsPositive, IsString } from 'class-validator';

export class SolicitarPresignedUrlDto {
  @IsString()
  @IsNotEmpty()
  nombreArchivo: string;

  @IsString()
  @IsNotEmpty()
  tipoMime: string;

  @IsInt()
  @IsPositive()
  tamanoBytes: number;

  @IsString()
  @IsIn([
    'avatar',
    'cedula_frontal',
    'cedula_trasera',
    'partida_nacimiento',
    'logo_club',
    'general',
  ])
  proposito: string;
}

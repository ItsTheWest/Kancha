import { IsOptional, IsString, Matches } from 'class-validator';

export class ActualizarPerfilDto {
  @IsOptional()
  @IsString()
  nombres?: string;

  @IsOptional()
  @IsString()
  apellidos?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9]{10,15}$/, {
    message: 'El teléfono debe tener entre 10 y 15 dígitos.',
  })
  telefono?: string;

  @IsOptional()
  @IsString()
  avatarUrl?: string;

  @IsOptional()
  @IsString()
  fechaNacimiento?: string;

  @IsOptional()
  @IsString()
  genero?: string;
}

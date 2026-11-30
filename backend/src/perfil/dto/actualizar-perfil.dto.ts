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
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'La fecha de nacimiento debe tener formato AAAA-MM-DD.',
  })
  fechaNacimiento?: string;

  @IsOptional()
  @IsString()
  genero?: string;
}

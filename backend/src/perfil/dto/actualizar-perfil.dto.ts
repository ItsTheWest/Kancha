import { IsIn, IsOptional, IsString, Matches } from 'class-validator';
import { DEPORTES_USUARIO, type DeporteUsuario } from '../../auth/dto/completar-perfil.dto';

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

  @IsOptional()
  @IsIn(DEPORTES_USUARIO, { message: 'Selecciona un deporte válido.' })
  deporte?: DeporteUsuario;
}

import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Matches } from 'class-validator';

const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const recortarOpcional = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const limpio = value.trim();
  return limpio === '' ? undefined : limpio;
};

export const DEPORTES_USUARIO = [
  'futbol',
  'baloncesto',
  'beisbol',
  'voleibol',
  'tenis',
  'padel',
  'otro',
] as const;

export type DeporteUsuario = (typeof DEPORTES_USUARIO)[number];

export class CompletarPerfilDto {
  @IsIn(['jugador', 'propietario'], {
    message: 'El rol debe ser jugador o propietario.',
  })
  rol: 'jugador' | 'propietario';

  @Transform(recortarOpcional)
  @IsOptional()
  @IsIn(DEPORTES_USUARIO, {
    message: 'Selecciona un deporte válido.',
  })
  deporte?: DeporteUsuario;

  @Transform(recortarOpcional)
  @IsOptional()
  @IsString()
  @Matches(/^[VEJGC][0-9]{6,10}$/, {
    message: 'El documento debe comenzar por V, E, J, G o C seguido de 6 a 10 dígitos numéricos.',
  })
  cedula?: string;

  @Transform(recortar)
  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9]{10,15}$/, {
    message: 'El teléfono debe contener entre 10 y 15 dígitos.',
  })
  telefono?: string;

  @Transform(recortar)
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'La fecha de nacimiento debe tener formato AAAA-MM-DD.',
  })
  fechaNacimiento: string;
}

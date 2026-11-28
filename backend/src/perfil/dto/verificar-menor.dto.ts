import { IsIn, IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';

export class VerificarMenorDto {
  // Datos del Atleta
  @IsString()
  @IsNotEmpty()
  fechaNacimiento: string;

  @IsOptional()
  @IsString()
  identificadorMenor?: string;

  @IsString()
  @IsNotEmpty()
  documentoMenorUrl: string; // Partida de nacimiento o cédula escolar

  // Datos del Representante Legal
  @IsString()
  @IsNotEmpty()
  representanteNombres: string;

  @IsString()
  @IsNotEmpty()
  representanteApellidos: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^[VEJGCvejgc][0-9]{6,10}$/, {
    message: 'La cédula del representante debe comenzar con V, E, J, G o C seguido de dígitos.',
  })
  representanteCedula: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^\+?[0-9]{10,15}$/, {
    message: 'El teléfono del representante debe tener entre 10 y 15 dígitos.',
  })
  representanteTelefono: string;

  @IsString()
  @IsIn(['padre', 'madre', 'tutor_legal', 'otro'])
  parentesco: 'padre' | 'madre' | 'tutor_legal' | 'otro';

  @IsString()
  @IsNotEmpty()
  documentoRepresentanteFrontalUrl: string;

  @IsString()
  @IsNotEmpty()
  documentoRepresentanteTraseroUrl: string;
}

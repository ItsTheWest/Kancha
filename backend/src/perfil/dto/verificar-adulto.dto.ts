import { IsNotEmpty, IsString } from 'class-validator';

// La cédula y la fecha de nacimiento salen del registro del usuario; aquí solo
// llegan las fotos de la cédula.
export class VerificarAdultoDto {
  @IsString()
  @IsNotEmpty({ message: 'El anverso (frente) de la cédula es obligatorio.' })
  documentoFrontalUrl: string;

  @IsString()
  @IsNotEmpty({ message: 'El reverso de la cédula es obligatorio.' })
  documentoTraseroUrl: string;
}

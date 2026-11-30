import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

// Los datos del atleta (cédula, fecha de nacimiento) salen de su registro.
export class VerificarMenorDto {
  @IsString()
  @IsNotEmpty({ message: 'El documento probatorio del menor es obligatorio.' })
  documentoMenorUrl: string;

  // Datos del Representante Legal
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Los nombres del representante son obligatorios.' })
  @MaxLength(100)
  representanteNombres: string;

  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Los apellidos del representante son obligatorios.' })
  @MaxLength(100)
  representanteApellidos: string;

  @Transform(recortar)
  @IsString()
  @Matches(/^[VE][0-9]{6,10}$/, {
    message: 'La cédula del representante debe comenzar con V o E seguido de 6 a 10 dígitos.',
  })
  representanteCedula: string;

  // Prefijo nacional (0412, 0414, 0416, 0422, 0424, 0426, 02xx) + 7 dígitos.
  @Transform(recortar)
  @IsString()
  @Matches(/^0(412|414|416|422|424|426|2[0-9]{2})[0-9]{7}$/, {
    message: 'El teléfono del representante debe ser un prefijo válido (0412, 0414, 0212…) seguido de 7 dígitos.',
  })
  representanteTelefono: string;

  @IsString()
  @IsNotEmpty({ message: 'El anverso de la cédula del representante es obligatorio.' })
  documentoRepresentanteFrontalUrl: string;

  @IsString()
  @IsNotEmpty({ message: 'El reverso de la cédula del representante es obligatorio.' })
  documentoRepresentanteTraseroUrl: string;
}

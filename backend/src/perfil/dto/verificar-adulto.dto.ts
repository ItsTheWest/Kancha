import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';

const recortarMayusculaOpcional = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const limpio = value.trim().toUpperCase();
  return limpio === '' ? undefined : limpio;
};

// La fecha de nacimiento sale del registro; la cédula puede venir del registro o
// ingresarse aquí al momento de verificar junto con las fotos del documento.
export class VerificarAdultoDto {
  @Transform(recortarMayusculaOpcional)
  @IsOptional()
  @IsString()
  @Matches(/^[VEJGC][0-9]{6,10}$/, {
    message: 'La cédula debe comenzar por V, E, J, G o C seguido de 6 a 10 dígitos numéricos.',
  })
  cedula?: string;

  @IsString()
  @IsNotEmpty({ message: 'El anverso (frente) de la cédula es obligatorio.' })
  documentoFrontalUrl: string;

  @IsString()
  @IsNotEmpty({ message: 'El reverso de la cédula es obligatorio.' })
  documentoTraseroUrl: string;
}

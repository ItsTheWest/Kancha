import { BadRequestException } from '@nestjs/common';

export const MAYORIA_DE_EDAD = 18;
const EDAD_MINIMA = 3;
const EDAD_MAXIMA = 110;

// Edad cumplida a hoy a partir de una fecha 'AAAA-MM-DD'.
export function calcularEdad(fecha: string, hoy: Date = new Date()): number {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  let edad = hoy.getFullYear() - anio;
  const mesActual = hoy.getMonth() + 1;
  if (mesActual < mes || (mesActual === mes && hoy.getDate() < dia)) edad--;
  return edad;
}

export function esMenorDeEdad(fecha: string): boolean {
  return calcularEdad(fecha) < MAYORIA_DE_EDAD;
}

// Rechaza fechas inexistentes (2025-02-30), futuras o fuera de un rango razonable.
export function validarFechaNacimiento(fecha: string): void {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const d = new Date(Date.UTC(anio, mes - 1, dia));
  const existe =
    d.getUTCFullYear() === anio && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
  if (!existe) throw new BadRequestException('fecha_nacimiento_invalida');

  const edad = calcularEdad(fecha);
  if (edad < EDAD_MINIMA || edad > EDAD_MAXIMA) {
    throw new BadRequestException('fecha_nacimiento_fuera_de_rango');
  }
}

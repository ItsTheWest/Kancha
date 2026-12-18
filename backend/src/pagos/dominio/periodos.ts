// Calendario de cobros. Todas las fechas son 'YYYY-MM-DD' en hora de Venezuela (UTC-4, sin horario de verano).

export type Frecuencia = 'unico' | 'semanal' | 'mensual' | 'trimestral' | 'anual';
export type ModoVencimiento = 'ninguno' | 'dia_fijo' | 'dias_despues' | 'fecha_fija';

const ZONA = 'America/Caracas';
const formato = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const formatoHora = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONA,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** Fecha 'YYYY-MM-DD' en Caracas de un instante. */
export function fechaCaracas(instante: Date): string {
  return formato.format(instante);
}

/** Minutos transcurridos desde la medianoche en Caracas. */
export function minutosCaracas(instante: Date): number {
  const [h, m] = formatoHora.format(instante).split(':').map(Number);
  return (h % 24) * 60 + m;
}

function partes(fecha: string): { y: number; m: number; d: number } {
  const coincide = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!coincide) throw new Error(`fecha_invalida:${fecha}`);
  const y = Number(coincide[1]);
  const m = Number(coincide[2]);
  const d = Number(coincide[3]);
  const prueba = new Date(Date.UTC(y, m - 1, d));
  if (prueba.getUTCFullYear() !== y || prueba.getUTCMonth() !== m - 1 || prueba.getUTCDate() !== d) {
    throw new Error(`fecha_invalida:${fecha}`);
  }
  return { y, m, d };
}

const aISO = (fecha: Date): string => fecha.toISOString().slice(0, 10);

/** True si es una fecha real 'YYYY-MM-DD' (rechaza 2026-02-31 o 2026-13-45). */
export function esFechaValida(fecha: unknown): fecha is string {
  if (typeof fecha !== 'string') return false;
  try {
    partes(fecha);
    return true;
  } catch {
    return false;
  }
}

export function ultimoDiaDelMes(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function sumarDias(fecha: string, dias: number): string {
  const { y, m, d } = partes(fecha);
  return aISO(new Date(Date.UTC(y, m - 1, d + dias)));
}

/** Día de la semana ISO: 1 = lunes … 7 = domingo. */
export function diaSemanaISO(fecha: string): number {
  const { y, m, d } = partes(fecha);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dow === 0 ? 7 : dow;
}

/** Semana ISO 8601 (la semana 1 contiene el primer jueves del año). */
export function semanaISO(fecha: string): { anio: number; semana: number } {
  const { y, m, d } = partes(fecha);
  const objetivo = new Date(Date.UTC(y, m - 1, d));
  const dow = objetivo.getUTCDay() || 7;
  objetivo.setUTCDate(objetivo.getUTCDate() + 4 - dow); // jueves de esa semana
  const inicioAnio = new Date(Date.UTC(objetivo.getUTCFullYear(), 0, 1));
  const semana = Math.ceil(((objetivo.getTime() - inicioAnio.getTime()) / 86_400_000 + 1) / 7);
  return { anio: objetivo.getUTCFullYear(), semana };
}

/** Identificador estable del periodo de una fecha; junto con el concepto y el jugador evita duplicar cargos. */
export function clavePeriodo(frecuencia: Frecuencia, fecha: string): string {
  const { y, m } = partes(fecha);
  switch (frecuencia) {
    case 'mensual':
      return `${y}-${String(m).padStart(2, '0')}`;
    case 'semanal': {
      const { anio, semana } = semanaISO(fecha);
      return `${anio}-W${String(semana).padStart(2, '0')}`;
    }
    case 'trimestral':
      return `${y}-T${Math.ceil(m / 3)}`;
    case 'anual':
      return `${y}`;
    case 'unico':
      return 'unico';
  }
}

/**
 * Periodo que debe estar emitido en `hoy` para un concepto periódico, o null si todavía no toca.
 * Si el servidor estuvo apagado el día de emisión, el periodo se emite al volver (los cargos
 * ya existentes no se duplican gracias a la restricción única).
 */
export function periodoAEmitir(
  concepto: { frecuencia: Frecuencia; diaEmision: number | null },
  hoy: string,
): { clave: string; emitidoEn: string } | null {
  const { y, m, d } = partes(hoy);
  const dia = concepto.diaEmision ?? 1;

  switch (concepto.frecuencia) {
    case 'unico':
      return null;
    case 'mensual': {
      const emision = Math.min(dia, ultimoDiaDelMes(y, m));
      if (d < emision) return null;
      return { clave: clavePeriodo('mensual', hoy), emitidoEn: fechaDe(y, m, emision) };
    }
    case 'semanal': {
      const diaSemana = Math.min(Math.max(dia, 1), 7);
      const hoyDow = diaSemanaISO(hoy);
      if (hoyDow < diaSemana) return null;
      return { clave: clavePeriodo('semanal', hoy), emitidoEn: sumarDias(hoy, diaSemana - hoyDow) };
    }
    case 'trimestral': {
      const primerMes = Math.floor((m - 1) / 3) * 3 + 1;
      const emision = Math.min(dia, ultimoDiaDelMes(y, primerMes));
      const emitidoEn = fechaDe(y, primerMes, emision);
      if (hoy < emitidoEn) return null;
      return { clave: clavePeriodo('trimestral', hoy), emitidoEn };
    }
    case 'anual': {
      const emision = Math.min(dia, ultimoDiaDelMes(y, 1));
      const emitidoEn = fechaDe(y, 1, emision);
      if (hoy < emitidoEn) return null;
      return { clave: clavePeriodo('anual', hoy), emitidoEn };
    }
  }
}

function fechaDe(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Fecha de vencimiento de un cargo, o null cuando el concepto no vence.
 *  - fecha_fija: fecha específica de calendario ('YYYY-MM-DD')
 *  - dia_fijo: ese día del mes de emisión (ajustado a fin de mes); si ya pasó, el mes siguiente
 *  - dias_despues: N días después de emitir
 */
export function calcularVencimiento(
  modo: ModoVencimiento,
  valor: number | null,
  emitidoEn: string,
  fechaFija: string | null = null,
): string | null {
  if (modo === 'ninguno') return null;
  if (modo === 'fecha_fija') {
    return fechaFija && esFechaValida(fechaFija) ? fechaFija : null;
  }
  if (valor === null || valor === undefined) return null;
  if (modo === 'dias_despues') return sumarDias(emitidoEn, valor);

  const { y, m, d } = partes(emitidoEn);
  const enEsteMes = Math.min(Math.max(valor, 1), ultimoDiaDelMes(y, m));
  if (enEsteMes >= d) return fechaDe(y, m, enEsteMes);
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return fechaDe(ny, nm, Math.min(Math.max(valor, 1), ultimoDiaDelMes(ny, nm)));
}

export function comparar(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

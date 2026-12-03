// Utilidades compartidas para teléfonos venezolanos, cédulas y fechas de nacimiento.

export const PREFIJOS_TELEFONO = ['0412', '0414', '0416', '0422', '0424', '0426', '0212'] as const;

export const MAYORIA_DE_EDAD = 18;

// Convierte 04121234567 (o +584121234567) al formato internacional sin '+' que usa wa.me.
export function telefonoInternacional(telefono: string): string {
  const digitos = telefono.replace(/[^0-9]/g, '');
  if (digitos.startsWith('58')) return digitos;
  if (digitos.startsWith('0')) return `58${digitos.slice(1)}`;
  return digitos;
}

// 04121234567 → 0412-1234567
export function formatearTelefono(telefono: string | null | undefined): string {
  if (!telefono) return '';
  const digitos = telefono.replace(/[^0-9]/g, '');
  return /^0\d{10}$/.test(digitos) ? `${digitos.slice(0, 4)}-${digitos.slice(4)}` : telefono;
}

// V12345678 → V-12.345.678
export function formatearCedula(cedula: string | null | undefined): string {
  if (!cedula) return '';
  const m = /^([A-Za-z])(\d+)$/.exec(cedula);
  if (!m) return cedula;
  return `${m[1].toUpperCase()}-${Number(m[2]).toLocaleString('es-VE')}`;
}

// 'AAAA-MM-DD' → edad cumplida a hoy.
export function calcularEdad(fecha: string): number {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const hoy = new Date();
  let edad = hoy.getFullYear() - anio;
  if (hoy.getMonth() + 1 < mes || (hoy.getMonth() + 1 === mes && hoy.getDate() < dia)) edad--;
  return edad;
}

// 'AAAA-MM-DD' → 'DD/MM/AAAA' sin pasar por Date (evita el desfase de zona horaria).
export function formatearFecha(fecha: string | null | undefined): string {
  if (!fecha) return '';
  const [anio, mes, dia] = fecha.slice(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
}

export const OPCIONES_ROL = [
  { valor: 'jugador', etiqueta: 'Jugador', detalle: 'Atleta' },
  { valor: 'propietario', etiqueta: 'Propietario', detalle: 'Club' },
];

export const OPCIONES_DOCUMENTO = [
  { valor: 'V', etiqueta: 'V' },
  { valor: 'E', etiqueta: 'E' },
  { valor: 'J', etiqueta: 'J' },
  { valor: 'G', etiqueta: 'G' },
  { valor: 'C', etiqueta: 'C' },
];

export const OPCIONES_TELEFONO = PREFIJOS_TELEFONO.map((p) => ({
  valor: p,
  etiqueta: p,
}));

export const OPCIONES_MESES = [
  { valor: '01', etiqueta: 'Enero' },
  { valor: '02', etiqueta: 'Febrero' },
  { valor: '03', etiqueta: 'Marzo' },
  { valor: '04', etiqueta: 'Abril' },
  { valor: '05', etiqueta: 'Mayo' },
  { valor: '06', etiqueta: 'Junio' },
  { valor: '07', etiqueta: 'Julio' },
  { valor: '08', etiqueta: 'Agosto' },
  { valor: '09', etiqueta: 'Septiembre' },
  { valor: '10', etiqueta: 'Octubre' },
  { valor: '11', etiqueta: 'Noviembre' },
  { valor: '12', etiqueta: 'Diciembre' },
];

export function diasEnMes(mes: string, anio: string): number {
  const m = Number(mes);
  const y = Number(anio);
  if (!m) return 31;
  if (!y) return new Date(2024, m, 0).getDate();
  return new Date(y, m, 0).getDate();
}

export function generarOpcionesAnios() {
  const actual = new Date().getFullYear();
  const lista: { valor: string; etiqueta: string }[] = [];
  for (let y = actual - 3; y >= 1920; y--) {
    const s = String(y);
    lista.push({ valor: s, etiqueta: s });
  }
  return lista;
}

export function generarOpcionesDias(maxDias: number) {
  const lista: { valor: string; etiqueta: string }[] = [];
  for (let d = 1; d <= maxDias; d++) {
    const s = String(d).padStart(2, '0');
    lista.push({ valor: s, etiqueta: s });
  }
  return lista;
}

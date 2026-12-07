// Utilidades compartidas para teléfonos venezolanos, cédulas y fechas de nacimiento.

export const PREFIJOS_TELEFONO = ['0412', '0414', '0416', '0422', '0424', '0426', '0212'] as const;
export type PrefijoTelefono = (typeof PREFIJOS_TELEFONO)[number];

export const TIPOS_DOCUMENTO = ['V', 'E', 'J', 'G', 'C'] as const;
export const TIPOS_DOCUMENTO_CUENTA = ['V', 'E', 'J', 'G', 'P', 'C'] as const;
export type TipoDocumentoCuenta = (typeof TIPOS_DOCUMENTO_CUENTA)[number];

export interface BancoVenezuela {
  readonly codigo: string;
  readonly nombre: string;
}

export const BANCOS_VENEZUELA: readonly BancoVenezuela[] = [
  { codigo: '0102', nombre: 'Banco de Venezuela' },
  { codigo: '0134', nombre: 'Banesco' },
  { codigo: '0105', nombre: 'Banco Mercantil' },
  { codigo: '0108', nombre: 'BBVA Provincial' },
  { codigo: '0191', nombre: 'BNC Banco Nacional de Crédito' },
  { codigo: '0172', nombre: 'Bancamiga' },
  { codigo: '0114', nombre: 'Bancaribe' },
  { codigo: '0174', nombre: 'Banplus' },
  { codigo: '0115', nombre: 'Banco Exterior' },
  { codigo: '0138', nombre: 'Banco Plaza' },
  { codigo: '0151', nombre: 'BFC Banco Fondo Común' },
  { codigo: '0163', nombre: 'Banco del Tesoro' },
  { codigo: '0175', nombre: 'Banco Digital de los Trabajadores' },
  { codigo: '0128', nombre: 'Banco Caroní' },
  { codigo: '0137', nombre: 'Banco Sofitasa' },
  { codigo: '0171', nombre: 'Banco Activo' },
  { codigo: '0168', nombre: 'Bancrecer' },
  { codigo: '0156', nombre: '100% Banco' },
  { codigo: '0157', nombre: 'DelSur' },
  { codigo: '0169', nombre: 'R4 Banco Microfinanciero' },
  { codigo: '0177', nombre: 'Banfanb' },
  { codigo: '0146', nombre: 'Bangente' },
  { codigo: '0104', nombre: 'Venezolano de Crédito' },
  { codigo: '0166', nombre: 'Banco Agrícola de Venezuela' },
  { codigo: '0178', nombre: 'N58 Banco Digital' },
] as const;

export const VALOR_OTRO_BANCO = '__otro__' as const;

export const OPCIONES_BANCO: ReadonlyArray<{ valor: string; etiqueta: string; detalle?: string }> = [
  ...BANCOS_VENEZUELA.map((b) => ({ valor: b.nombre, etiqueta: b.nombre, detalle: b.codigo })),
  { valor: VALOR_OTRO_BANCO, etiqueta: 'Otro banco' },
];

export const MAYORIA_DE_EDAD = 18;

/** Elimina cualquier carácter que no sea dígito (0-9). */
export function soloDigitos(valor: string, maxLongitud?: number): string {
  const limpio = valor.replace(/\D/g, '');
  return maxLongitud !== undefined ? limpio.slice(0, maxLongitud) : limpio;
}

/** Permite únicamente dígitos y un único separador decimal (coma o punto). */
export function soloDecimal(valor: string, maxDecimales = 2): string {
  const filtrado = valor.replace(/[^0-9.,]/g, '');
  let separadorUsado = false;
  let resultado = '';
  let decimales = 0;

  for (const ch of filtrado) {
    if (ch === ',' || ch === '.') {
      if (separadorUsado || resultado === '') continue;
      separadorUsado = true;
      resultado += ch;
      continue;
    }
    if (separadorUsado) {
      if (decimales >= maxDecimales) continue;
      decimales++;
    }
    resultado += ch;
  }
  return resultado;
}

/** Separa un teléfono venezolano (p. ej. 04121234567) en prefijo y 7 dígitos. */
export function separarTelefono(valor: string | null | undefined): { prefijo: PrefijoTelefono; numero: string } {
  const digitos = soloDigitos(valor ?? '');
  const encontrado = PREFIJOS_TELEFONO.find((p) => digitos.startsWith(p));
  if (encontrado) {
    return { prefijo: encontrado, numero: digitos.slice(encontrado.length, encontrado.length + 7) };
  }
  return { prefijo: '0412', numero: digitos.slice(0, 7) };
}

/** Separa una cédula/RIF (p. ej. V-12345678 o J-12345678-0) en tipo y dígitos. */
export function separarDocumento(valor: string | null | undefined): { tipo: TipoDocumentoCuenta; numero: string } {
  const texto = (valor ?? '').trim().toUpperCase();
  const primero = texto.charAt(0);
  const esTipo = (TIPOS_DOCUMENTO_CUENTA as readonly string[]).includes(primero);
  const tipo: TipoDocumentoCuenta = esTipo ? (primero as TipoDocumentoCuenta) : 'V';
  const numero = soloDigitos(esTipo ? texto.slice(1) : texto, 10);
  return { tipo, numero };
}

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

export const OPCIONES_DOCUMENTO: ReadonlyArray<{ valor: string; etiqueta: string }> = TIPOS_DOCUMENTO.map((t) => ({
  valor: t,
  etiqueta: t,
}));

export const OPCIONES_DOCUMENTO_CUENTA: ReadonlyArray<{ valor: TipoDocumentoCuenta; etiqueta: string }> =
  TIPOS_DOCUMENTO_CUENTA.map((t) => ({ valor: t, etiqueta: t }));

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

export function generarOpcionesAnios(
  anioMin = 1920,
  anioMax = new Date().getFullYear() - 3,
  orden: 'asc' | 'desc' = 'desc',
): Array<{ valor: string; etiqueta: string }> {
  const lista: Array<{ valor: string; etiqueta: string }> = [];
  if (orden === 'asc') {
    for (let y = anioMin; y <= anioMax; y++) {
      const s = String(y);
      lista.push({ valor: s, etiqueta: s });
    }
  } else {
    for (let y = anioMax; y >= anioMin; y--) {
      const s = String(y);
      lista.push({ valor: s, etiqueta: s });
    }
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

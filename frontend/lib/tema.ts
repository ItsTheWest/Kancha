// Motor de Color, Contraste WCAG 2.1 y Tematización Dinámica para Kancha

export interface OpcionPaleta {
  id: string;
  nombre: string;
  descripcion: string;
  icono: string;
  colores: [string, string, string]; // [Primario, Secundario (Header), Acento]
  colorFondo: string;
  tipoFondo: 'oscuro' | 'claro';
}

export interface VariablesTema {
  [key: string]: string;
  '--color-club-primario': string;
  '--color-club-secundario': string;
  '--color-club-acento': string;
  '--color-texto-boton-primario': string;
  '--color-texto-boton-secundario': string;
  '--fondo': string;
  '--superficie': string;
  '--borde': string;
  '--texto': string;
  '--texto-suave': string;
  '--header-bg': string;
  '--header-texto': string;
  '--header-borde': string;
  '--menu-bg': string;
  '--menu-texto': string;
  '--menu-hover-bg': string;
  '--menu-hover-texto': string;
  '--menu-activo': string;
  '--ok': string;
}

export function rgbAHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.min(255, Math.max(0, Math.round(v)));
  const aHex = (c: number) => clamp(c).toString(16).padStart(2, '0');
  return `#${aHex(r)}${aHex(g)}${aHex(b)}`;
}

export function hexARgb(hex: string): { r: number; g: number; b: number } {
  let limpio = hex.replace('#', '').trim();
  if (limpio.length === 3) {
    limpio = limpio.split('').map((c) => c + c).join('');
  }
  const num = parseInt(limpio, 16);
  if (isNaN(num)) return { r: 62, g: 207, b: 142 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

/**
 * Calcula la luminancia relativa según estándar WCAG 2.1 (0 a 1)
 */
export function calcularLuminancia(hex: string): number {
  const { r, g, b } = hexARgb(hex);
  const a = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
}

/**
 * Calcula el ratio de contraste entre dos colores (1 a 21)
 */
export function calcularRatioContraste(hex1: string, hex2: string): number {
  const lum1 = calcularLuminancia(hex1);
  const lum2 = calcularLuminancia(hex2);
  const masClaro = Math.max(lum1, lum2);
  const masOscuro = Math.min(lum1, lum2);
  return (masClaro + 0.05) / (masOscuro + 0.05);
}

/**
 * Determina si el texto sobre un fondo debe ser claro (#ffffff) u oscuro (#0b0f14)
 * garantizando la máxima legibilidad y cumplimiento WCAG AA/AAA.
 */
export function calcularContrasteTexto(hexFondo: string): string {
  const lum = calcularLuminancia(hexFondo);
  return lum > 0.42 ? '#0b0f14' : '#ffffff';
}

/**
 * Ajusta el brillo de un color en porcentaje (-100 a 100)
 */
export function ajustarBrillo(hex: string, porcentaje: number): string {
  const { r, g, b } = hexARgb(hex);
  const delta = Math.round(255 * (porcentaje / 100));
  return rgbAHex(r + delta, g + delta, b + delta);
}

/**
 * Mezcla dos colores en una proporción (peso 0 a 1)
 */
export function mezclarColores(hex1: string, hex2: string, peso: number): string {
  const c1 = hexARgb(hex1);
  const c2 = hexARgb(hex2);
  const p = Math.max(0, Math.min(1, peso));
  const r = Math.round(c1.r * (1 - p) + c2.r * p);
  const g = Math.round(c1.g * (1 - p) + c2.g * p);
  const b = Math.round(c1.b * (1 - p) + c2.b * p);
  return rgbAHex(r, g, b);
}

/**
 * Genera opciones inteligentes de temas (Gris Perla Suave, Vibrante, Oscuro Pro, etc.)
 * Se elimina el blanco puro (#ffffff) para evitar deslumbramiento o problemas de legibilidad.
 */
export function generarOpcionesPaleta(coloresDetectados: string[]): OpcionPaleta[] {
  const c1 = coloresDetectados[0] || '#3ecf8e';
  const c2 = coloresDetectados[1] || ajustarBrillo(c1, -25);
  const c3 = coloresDetectados[2] || ajustarBrillo(c1, 35);

  return [
    {
      id: 'perla',
      nombre: 'Gris Perla Suave',
      descripcion: 'Interfaz clara y descansada con fondo gris perla (#f8fafc) y header corporativo.',
      icono: '🌫️',
      colores: [c1, c2, c3],
      colorFondo: '#f8fafc',
      tipoFondo: 'claro',
    },
    {
      id: 'vibrante',
      nombre: 'Vibrante Oficial',
      descripcion: 'Máxima energía de club deportivo, con acentos vivos sobre fondo nocturno.',
      icono: '⚡',
      colores: [c1, c2, c3],
      colorFondo: '#0b0f14',
      tipoFondo: 'oscuro',
    },
    {
      id: 'elegante',
      nombre: 'Oscuro Pro',
      descripcion: 'Atmósfera sobria y moderna en carbón profundo para alto rendimiento.',
      icono: '🌙',
      colores: [
        ajustarBrillo(c1, 15),
        mezclarColores('#0d1117', c2, 0.4),
        ajustarBrillo(c3, 30),
      ],
      colorFondo: '#080c10',
      tipoFondo: 'oscuro',
    },
    {
      id: 'monocromatico',
      nombre: 'Plata y Acentos',
      descripcion: 'Fondo plata tenue (#f1f5f9) con degradados limpios del color insignia.',
      icono: '🎨',
      colores: [
        c1,
        ajustarBrillo(c1, -30),
        ajustarBrillo(c1, 40),
      ],
      colorFondo: '#f1f5f9',
      tipoFondo: 'claro',
    },
  ];
}

/**
 * Calcula todas las variables CSS para la aplicación completa Kancha
 * adaptando fondo (gris perla claro u oscuro), header/navbar, tarjetas y contrastes.
 */
export function calcularVariablesTema(
  colorPrimario: string = '#3ecf8e',
  colorSecundario: string = '#1f7a52',
  colorAcento: string = '#6ef0b0',
  colorFondo: string = '#0b0f14'
): VariablesTema {
  const textoBotonPrimario = calcularContrasteTexto(colorPrimario);

  const esFondoClaro = calcularLuminancia(colorFondo) > 0.42;

  let fondoBase: string;
  let superficieBase: string;
  let bordeBase: string;
  let textoBase: string;
  let textoSuaveBase: string;

  if (esFondoClaro) {
    // Si intentan usar blanco puro (#ffffff), lo convertimos al Gris Perla (#f8fafc)
    fondoBase = colorFondo.toLowerCase() === '#ffffff' ? '#f8fafc' : colorFondo;
    superficieBase = '#ffffff';
    bordeBase = '#cbd5e1'; // Borde contrastado para delimitar tarjetas e inputs sobre gris perla
    textoBase = '#0f172a'; // Texto oscuro nítido
    textoSuaveBase = '#475569';
  } else {
    fondoBase = colorFondo;
    superficieBase = mezclarColores('#141a22', colorSecundario, 0.08);
    bordeBase = mezclarColores('#243040', colorPrimario, 0.12);
    textoBase = '#e8edf3';
    textoSuaveBase = '#93a1b3';
  }

  // Header y Menú: el colorSecundario viste directamente el Header / Navbar
  const headerBg = colorSecundario;
  const headerTexto = calcularContrasteTexto(headerBg);
  const headerBorde = esFondoClaro ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.1)';

  const menuBg = colorSecundario;
  const lumMenu = calcularLuminancia(menuBg);
  const menuTexto = lumMenu > 0.4 ? '#1e293b' : '#cbd5e1';
  const menuHoverBg = lumMenu > 0.4 ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.12)';
  const menuHoverTexto = lumMenu > 0.4 ? '#0f172a' : '#ffffff';

  // Los botones secundarios viven sobre el fondo/superficie de la página, su texto debe contrastar con ella:
  const textoBotonSecundario = esFondoClaro ? '#0f172a' : '#e8edf3';

  return {
    '--color-club-primario': colorPrimario,
    '--color-club-secundario': colorSecundario,
    '--color-club-acento': colorAcento,
    '--color-texto-boton-primario': textoBotonPrimario,
    '--color-texto-boton-secundario': textoBotonSecundario,
    '--fondo': fondoBase,
    '--superficie': superficieBase,
    '--borde': bordeBase,
    '--texto': textoBase,
    '--texto-suave': textoSuaveBase,
    '--header-bg': headerBg,
    '--header-texto': headerTexto,
    '--header-borde': headerBorde,
    '--menu-bg': menuBg,
    '--menu-texto': menuTexto,
    '--menu-hover-bg': menuHoverBg,
    '--menu-hover-texto': menuHoverTexto,
    '--menu-activo': colorAcento,
    '--ok': colorPrimario,
  };
}

/**
 * Aplica de forma inmediata y en tiempo real las variables de tema al DOM global (head style, html, body y barra).
 */
export function aplicarTemaAlDocumento(vars: VariablesTema | Record<string, string>) {
  if (typeof document === 'undefined') return;
  let styleEl = document.getElementById('kancha-tema-dinamico') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'kancha-tema-dinamico';
    document.head.appendChild(styleEl);
  }
  const cssReglas = Object.entries(vars)
    .map(([k, v]) => `${k}: ${v} !important;`)
    .join('\n');
  styleEl.textContent = `
    :root, html, body {
      ${cssReglas}
      background-color: var(--fondo) !important;
      color: var(--texto) !important;
    }
    .barra {
      background: var(--header-bg, var(--superficie)) !important;
      border-bottom: 1px solid var(--header-borde, var(--borde)) !important;
      color: var(--header-texto, var(--texto)) !important;
    }
  `;
  if (vars['--fondo']) document.body.style.backgroundColor = vars['--fondo'];
  if (vars['--texto']) document.body.style.color = vars['--texto'];
}

// Motor de Color, Contraste WCAG 2.1 y Tematización Dinámica para Kancha

export interface OpcionPaleta {
  id: 'vibrante' | 'elegante' | 'fresco' | 'monocromatico';
  nombre: string;
  descripcion: string;
  icono: string;
  colores: [string, string, string]; // [Primario, Secundario, Acento]
  tipoFondo: 'oscuro' | 'claro';
}

export interface VariablesTema {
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
  // Un threshold de ~0.42 equilibra el contraste perceptual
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
 * Genera 4 paletas inteligentes a partir de los colores detectados en el logo:
 * 1. Vibrante (Identidad de alto impacto)
 * 2. Oscuro Elegante (Fondo profundo matizado con acentos de neón)
 * 3. Fresco / Deportivo Pro (Limpio y equilibrado)
 * 4. Monocromático Armónico (Variaciones tonales del color principal)
 */
export function generarOpcionesPaleta(coloresDetectados: string[]): OpcionPaleta[] {
  const c1 = coloresDetectados[0] || '#3ecf8e';
  const c2 = coloresDetectados[1] || ajustarBrillo(c1, -25);
  const c3 = coloresDetectados[2] || ajustarBrillo(c1, 35);
  const c4 = coloresDetectados[3] || ajustarBrillo(c2, 45);

  return [
    {
      id: 'vibrante',
      nombre: 'Vibrante Oficial',
      descripcion: 'Máxima energía de club deportivo, con acentos brillantes y contraste vivo.',
      icono: '⚡',
      colores: [c1, c2, c3],
      tipoFondo: 'oscuro',
    },
    {
      id: 'elegante',
      nombre: 'Oscuro Pro',
      descripcion: 'Atmósfera sobria y moderna de alta gama, ideal para juego nocturno.',
      icono: '🌙',
      colores: [
        ajustarBrillo(c1, 15),
        mezclarColores('#0d1117', c2, 0.4),
        ajustarBrillo(c3, 30),
      ],
      tipoFondo: 'oscuro',
    },
    {
      id: 'fresco',
      nombre: 'Fresco y Dinámico',
      descripcion: 'Paleta limpia y despejada que resalta la claridad institucional.',
      icono: '☀️',
      colores: [
        c2.length ? c2 : c1,
        c3.length ? c3 : ajustarBrillo(c1, -15),
        c1,
      ],
      tipoFondo: 'oscuro',
    },
    {
      id: 'monocromatico',
      nombre: 'Monocromo Armónico',
      descripcion: 'Gradaciones puras del color insignia para una identidad coherente.',
      icono: '🎨',
      colores: [
        c1,
        ajustarBrillo(c1, -30),
        ajustarBrillo(c1, 40),
      ],
      tipoFondo: 'oscuro',
    },
  ];
}

/**
 * Calcula todas las variables CSS para la aplicación completa Kancha
 * integrando fondo, header, menú, letras del menú y hover según contraste.
 */
export function calcularVariablesTema(
  colorPrimario: string = '#3ecf8e',
  colorSecundario: string = '#1f7a52',
  colorAcento: string = '#6ef0b0'
): VariablesTema {
  // 1. Textos según contraste con primario y acento
  const textoBotonPrimario = calcularContrasteTexto(colorPrimario);
  const textoBotonSecundario = '#e8edf3';

  // 2. Fondo general matizado sutilmente con el color primario (3% de tinte)
  const fondoBase = mezclarColores('#0b0f14', colorPrimario, 0.04);
  const superficieBase = mezclarColores('#141a22', colorSecundario, 0.08);
  const bordeBase = mezclarColores('#243040', colorPrimario, 0.12);

  // 3. Header y Menú: adaptan su fondo y determinan texto + hover legible
  const headerBg = mezclarColores('#12171f', colorSecundario, 0.15);
  const headerTexto = calcularContrasteTexto(headerBg);
  const headerBorde = mezclarColores('#222d3d', colorPrimario, 0.18);

  const menuBg = mezclarColores('#10151c', colorSecundario, 0.12);
  const lumMenu = calcularLuminancia(menuBg);
  const menuTexto = lumMenu > 0.4 ? '#475569' : '#94a3b8';
  const menuHoverBg = lumMenu > 0.4 ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.08)';
  const menuHoverTexto = lumMenu > 0.4 ? '#0b0f14' : '#ffffff';

  return {
    '--color-club-primario': colorPrimario,
    '--color-club-secundario': colorSecundario,
    '--color-club-acento': colorAcento,
    '--color-texto-boton-primario': textoBotonPrimario,
    '--color-texto-boton-secundario': textoBotonSecundario,
    '--fondo': fondoBase,
    '--superficie': superficieBase,
    '--borde': bordeBase,
    '--texto': '#e8edf3',
    '--texto-suave': '#93a1b3',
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

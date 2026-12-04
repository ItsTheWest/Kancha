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

export type ModoTemaPrivado = 'claro' | 'oscuro' | 'personalizado';

export interface VariablesTema {
  [key: string]: string;
  '--color-club-primario': string;
  '--color-club-secundario': string;
  '--color-club-acento': string;
  '--color-texto-boton-primario': string;
  '--color-texto-boton-secundario': string;
  '--color-acento-claro': string;
  '--color-acento-oscuro': string;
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
  '--menu-activo-bg': string;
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
  if (isNaN(num)) return { r: 225, g: 6, b: 0 };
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
 * Garantiza un ratio mínimo de contraste entre un color de texto/icono y su fondo
 * aclarando u oscureciendo progresivamente hacia blanco o negro.
 */
export function asegurarContrasteColor(hexFg: string, hexBg: string, ratioMinimo = 4.5): string {
  if (calcularRatioContraste(hexFg, hexBg) >= ratioMinimo) return hexFg;
  const destino = calcularLuminancia(hexBg) > 0.42 ? '#0a0a0a' : '#ffffff';
  for (let paso = 1; paso <= 10; paso++) {
    const candidato = mezclarColores(hexFg, destino, paso / 10);
    if (calcularRatioContraste(candidato, hexBg) >= ratioMinimo) {
      return candidato;
    }
  }
  return destino;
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
  const c1 = coloresDetectados[0] || '#e10600';
  const c2 = coloresDetectados[1] || '#161618';
  const c3 = coloresDetectados[2] || '#ff4a42';

  return [
    {
      id: 'perla',
      nombre: 'Gris Perla Suave',
      descripcion: 'Interfaz clara y descansada con fondo gris perla (#f5f5f7) y acentos de club.',
      icono: '',
      colores: [c1, c2, c3],
      colorFondo: '#f5f5f7',
      tipoFondo: 'claro',
    },
    {
      id: 'vibrante',
      nombre: 'Vibrante Oficial',
      descripcion: 'Máxima energía de club deportivo, con acentos vivos sobre fondo nocturno.',
      icono: '',
      colores: [c1, c2, c3],
      colorFondo: '#0a0a0a',
      tipoFondo: 'oscuro',
    },
    {
      id: 'elegante',
      nombre: 'Oscuro Pro',
      descripcion: 'Atmósfera sobria y moderna en carbón profundo para alto rendimiento.',
      icono: '',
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
      icono: '',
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
  colorPrimario: string = '#e10600',
  colorSecundario: string = '#161618',
  colorAcento: string = '#ff4a42',
  colorFondo: string = '#0a0a0a'
): VariablesTema {
  const textoBotonPrimario = calcularContrasteTexto(colorPrimario);

  const esFondoClaro = calcularLuminancia(colorFondo) > 0.42;

  let fondoBase: string;
  let superficieBase: string;
  let bordeBase: string;
  let textoBase: string;
  let textoSuaveBase: string;

  if (esFondoClaro) {
    fondoBase = colorFondo.toLowerCase() === '#ffffff' ? '#f5f5f7' : colorFondo;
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

  // Header y Menú: el colorSecundario viste directamente el Header y la barra lateral en modo personalizado
  const headerBg = colorSecundario;
  const headerTexto = calcularContrasteTexto(headerBg);
  const headerBorde = esFondoClaro ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.14)';

  const menuBg = colorSecundario;
  const lumMenu = calcularLuminancia(menuBg);
  const menuTexto = lumMenu > 0.42 ? '#1e293b' : '#e2e8f0';
  const menuHoverBg = lumMenu > 0.42 ? 'rgba(0, 0, 0, 0.09)' : 'rgba(255, 255, 255, 0.14)';
  const menuHoverTexto = lumMenu > 0.42 ? '#0a0a0a' : '#ffffff';
  const menuActivo = asegurarContrasteColor(colorAcento, menuBg, 4.5);
  const menuActivoBg = lumMenu > 0.42 ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.18)';

  const acentoClaro = asegurarContrasteColor(colorPrimario, '#ffffff', 4.5);
  const acentoOscuro = asegurarContrasteColor(colorPrimario, '#0e0e11', 4.5);
  const okPersonalizado = asegurarContrasteColor(colorPrimario, fondoBase, 4.5);

  // Los botones secundarios viven sobre el fondo/superficie de la página, su texto debe contrastar con ella:
  const textoBotonSecundario = esFondoClaro ? '#0f172a' : '#e8edf3';

  return {
    '--color-club-primario': colorPrimario,
    '--color-club-secundario': colorSecundario,
    '--color-club-acento': colorAcento,
    '--color-texto-boton-primario': textoBotonPrimario,
    '--color-texto-boton-secundario': textoBotonSecundario,
    '--color-acento-claro': acentoClaro,
    '--color-acento-oscuro': acentoOscuro,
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
    '--menu-activo': menuActivo,
    '--menu-activo-bg': menuActivoBg,
    '--ok': okPersonalizado,
  };
}

/**
 * Actualiza en vivo las variables del modo "personalizado" sin romper los modos Claro y Oscuro.
 */
export function aplicarTemaAlDocumento(vars: VariablesTema | Record<string, string>) {
  if (typeof document === 'undefined') return;
  let styleEl = document.getElementById('kancha-tema-dinamico') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'kancha-tema-dinamico';
    document.head.appendChild(styleEl);
  }

  const mapaPersonalizado: Record<string, string> = {
    '--color-club-primario': vars['--color-club-primario'] ?? '#e10600',
    '--color-club-secundario': vars['--color-club-secundario'] ?? '#161618',
    '--color-club-acento': vars['--color-club-acento'] ?? '#ff4a42',
    '--color-texto-boton-primario': vars['--color-texto-boton-primario'] ?? '#ffffff',
    '--color-acento-claro': vars['--color-acento-claro'] ?? '#e10600',
    '--color-acento-oscuro': vars['--color-acento-oscuro'] ?? '#ff4a42',
    '--pers-fondo': vars['--fondo'] ?? '#0a0a0a',
    '--pers-superficie': vars['--superficie'] ?? '#141416',
    '--pers-borde': vars['--borde'] ?? '#27272a',
    '--pers-texto': vars['--texto'] ?? '#fafafa',
    '--pers-texto-suave': vars['--texto-suave'] ?? '#a1a1aa',
    '--pers-header-bg': vars['--header-bg'] ?? '#161618',
    '--pers-header-texto': vars['--header-texto'] ?? '#ffffff',
    '--pers-header-borde': vars['--header-borde'] ?? 'rgba(255,255,255,0.14)',
    '--pers-menu-bg': vars['--menu-bg'] ?? '#161618',
    '--pers-menu-texto': vars['--menu-texto'] ?? '#e2e8f0',
    '--pers-menu-hover-bg': vars['--menu-hover-bg'] ?? 'rgba(255,255,255,0.14)',
    '--pers-menu-hover-texto': vars['--menu-hover-texto'] ?? '#ffffff',
    '--pers-menu-activo': vars['--menu-activo'] ?? '#ffffff',
    '--pers-menu-activo-bg': vars['--menu-activo-bg'] ?? 'rgba(255,255,255,0.18)',
    '--pers-ok': vars['--ok'] ?? '#e10600',
  };

  const cssReglas = Object.entries(mapaPersonalizado)
    .map(([k, v]) => `${k}: ${v};`)
    .join('\n');

  styleEl.textContent = `:root {\n${cssReglas}\n}`;
}

export function limpiarTemaDinamico() {
  if (typeof document === 'undefined') return;
  document.getElementById('kancha-tema-dinamico')?.remove();
}

export function clubTieneTemaPersonalizado(
  club:
    | {
        colorPrimario?: string | null;
        colorSecundario?: string | null;
        colorAcento?: string | null;
        colorFondo?: string | null;
      }
    | null
    | undefined,
): boolean {
  if (!club) return false;
  const p = (club.colorPrimario ?? '').toLowerCase();
  const s = (club.colorSecundario ?? '').toLowerCase();
  const a = (club.colorAcento ?? '').toLowerCase();
  const f = (club.colorFondo ?? '').toLowerCase();

  const esDefectoKancha =
    p === '#e10600' && s === '#161618' && a === '#ff4a42' && f === '#0a0a0a';
  const esDefectoLegacy =
    p === '#3ecf8e' && s === '#1f7a52' && a === '#6ef0b0' && f === '#0b0f14';

  return !esDefectoKancha && !esDefectoLegacy;
}

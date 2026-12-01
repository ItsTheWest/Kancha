export interface SlotFormacion {
  etiqueta: string;
  x: number; // 0-100 porcentaje horizontal
  y: number; // 0-100 porcentaje vertical (arriba ataque, abajo portería propia)
}

export interface EsquemaTactico {
  nombre: string;
  deportes: string[];
  slots: SlotFormacion[];
}

export const ESQUEMAS_TACTICOS: EsquemaTactico[] = [
  {
    nombre: '4-3-3',
    deportes: ['futbol', 'otro'],
    slots: [
      { etiqueta: 'POR', x: 50, y: 90 },
      { etiqueta: 'LI', x: 16, y: 72 },
      { etiqueta: 'DFC', x: 38, y: 75 },
      { etiqueta: 'DFC', x: 62, y: 75 },
      { etiqueta: 'LD', x: 84, y: 72 },
      { etiqueta: 'MC', x: 26, y: 48 },
      { etiqueta: 'MCD', x: 50, y: 54 },
      { etiqueta: 'MC', x: 74, y: 48 },
      { etiqueta: 'EI', x: 20, y: 22 },
      { etiqueta: 'DC', x: 50, y: 16 },
      { etiqueta: 'ED', x: 80, y: 22 },
    ],
  },
  {
    nombre: '4-4-2',
    deportes: ['futbol', 'otro'],
    slots: [
      { etiqueta: 'POR', x: 50, y: 90 },
      { etiqueta: 'LI', x: 16, y: 73 },
      { etiqueta: 'DFC', x: 38, y: 75 },
      { etiqueta: 'DFC', x: 62, y: 75 },
      { etiqueta: 'LD', x: 84, y: 73 },
      { etiqueta: 'MI', x: 16, y: 46 },
      { etiqueta: 'MC', x: 39, y: 50 },
      { etiqueta: 'MC', x: 61, y: 50 },
      { etiqueta: 'MD', x: 84, y: 46 },
      { etiqueta: 'DC', x: 37, y: 20 },
      { etiqueta: 'DC', x: 63, y: 20 },
    ],
  },
  {
    nombre: '4-2-3-1',
    deportes: ['futbol', 'otro'],
    slots: [
      { etiqueta: 'POR', x: 50, y: 90 },
      { etiqueta: 'LI', x: 16, y: 74 },
      { etiqueta: 'DFC', x: 38, y: 76 },
      { etiqueta: 'DFC', x: 62, y: 76 },
      { etiqueta: 'LD', x: 84, y: 74 },
      { etiqueta: 'MCD', x: 37, y: 56 },
      { etiqueta: 'MCD', x: 63, y: 56 },
      { etiqueta: 'MI', x: 20, y: 36 },
      { etiqueta: 'MCO', x: 50, y: 36 },
      { etiqueta: 'MD', x: 80, y: 36 },
      { etiqueta: 'DC', x: 50, y: 16 },
    ],
  },
  {
    nombre: '3-5-2',
    deportes: ['futbol', 'otro'],
    slots: [
      { etiqueta: 'POR', x: 50, y: 90 },
      { etiqueta: 'DFC', x: 26, y: 74 },
      { etiqueta: 'DFC', x: 50, y: 76 },
      { etiqueta: 'DFC', x: 74, y: 74 },
      { etiqueta: 'CI', x: 14, y: 48 },
      { etiqueta: 'MC', x: 35, y: 52 },
      { etiqueta: 'MCO', x: 50, y: 40 },
      { etiqueta: 'MC', x: 65, y: 52 },
      { etiqueta: 'CD', x: 86, y: 48 },
      { etiqueta: 'DC', x: 38, y: 19 },
      { etiqueta: 'DC', x: 62, y: 19 },
    ],
  },
  {
    nombre: 'F7 · 2-3-1',
    deportes: ['futbol', 'otro'],
    slots: [
      { etiqueta: 'POR', x: 50, y: 88 },
      { etiqueta: 'DEF', x: 32, y: 68 },
      { etiqueta: 'DEF', x: 68, y: 68 },
      { etiqueta: 'MI', x: 20, y: 44 },
      { etiqueta: 'MC', x: 50, y: 46 },
      { etiqueta: 'MD', x: 80, y: 44 },
      { etiqueta: 'DEL', x: 50, y: 19 },
    ],
  },
  {
    nombre: 'Futsal · 1-2-1',
    deportes: ['futbol', 'otro'],
    slots: [
      { etiqueta: 'POR', x: 50, y: 88 },
      { etiqueta: 'CIE', x: 50, y: 66 },
      { etiqueta: 'ALA', x: 22, y: 44 },
      { etiqueta: 'ALA', x: 78, y: 44 },
      { etiqueta: 'PIV', x: 50, y: 20 },
    ],
  },
  {
    nombre: 'Quinteto (1-2-2)',
    deportes: ['baloncesto'],
    slots: [
      { etiqueta: 'BASE', x: 50, y: 78 },
      { etiqueta: 'ESC', x: 22, y: 56 },
      { etiqueta: 'ALE', x: 78, y: 56 },
      { etiqueta: 'AP', x: 32, y: 26 },
      { etiqueta: 'PIV', x: 68, y: 26 },
    ],
  },
  {
    nombre: 'Rotación 6',
    deportes: ['voleibol'],
    slots: [
      { etiqueta: 'ARM', x: 75, y: 32 },
      { etiqueta: 'CEN', x: 50, y: 28 },
      { etiqueta: 'PUN', x: 25, y: 32 },
      { etiqueta: 'LIB', x: 25, y: 72 },
      { etiqueta: 'CEN', x: 50, y: 74 },
      { etiqueta: 'OPU', x: 75, y: 72 },
    ],
  },
  {
    nombre: 'Diamante (9)',
    deportes: ['beisbol'],
    slots: [
      { etiqueta: 'C', x: 50, y: 88 },
      { etiqueta: 'P', x: 50, y: 64 },
      { etiqueta: '1B', x: 72, y: 58 },
      { etiqueta: '2B', x: 62, y: 44 },
      { etiqueta: 'SS', x: 38, y: 44 },
      { etiqueta: '3B', x: 28, y: 58 },
      { etiqueta: 'LF', x: 20, y: 24 },
      { etiqueta: 'CF', x: 50, y: 16 },
      { etiqueta: 'RF', x: 80, y: 24 },
    ],
  },
];

export function esquemasParaDeporte(deporte: string): EsquemaTactico[] {
  const norm = deporte.toLowerCase();
  const propios = ESQUEMAS_TACTICOS.filter((e) => e.deportes.includes(norm));
  return propios.length > 0 ? propios : ESQUEMAS_TACTICOS;
}

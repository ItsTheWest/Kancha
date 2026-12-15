export interface SlotFormacion {
  etiqueta: string;
  x: number; // 0-100 porcentaje horizontal
  y: number; // 0-100 porcentaje vertical (arriba ataque/red, abajo zona propia)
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
    deportes: ['baloncesto', 'otro'],
    slots: [
      { etiqueta: 'BASE', x: 50, y: 82 },
      { etiqueta: 'ESC', x: 20, y: 58 },
      { etiqueta: 'ALE', x: 80, y: 58 },
      { etiqueta: 'AP', x: 30, y: 28 },
      { etiqueta: 'PIV', x: 70, y: 28 },
    ],
  },
  {
    nombre: 'Zona (2-3)',
    deportes: ['baloncesto'],
    slots: [
      { etiqueta: 'BASE', x: 34, y: 74 },
      { etiqueta: 'ESC', x: 66, y: 74 },
      { etiqueta: 'ALE', x: 18, y: 36 },
      { etiqueta: 'PIV', x: 50, y: 30 },
      { etiqueta: 'AP', x: 82, y: 36 },
    ],
  },
  {
    nombre: 'Cinco Abierto (5-Out)',
    deportes: ['baloncesto'],
    slots: [
      { etiqueta: 'BASE', x: 50, y: 82 },
      { etiqueta: 'ESC', x: 16, y: 58 },
      { etiqueta: 'ALE', x: 84, y: 58 },
      { etiqueta: 'AP', x: 24, y: 22 },
      { etiqueta: 'PIV', x: 76, y: 22 },
    ],
  },
  {
    nombre: 'Rotación 6 (5-1)',
    deportes: ['voleibol'],
    slots: [
      { etiqueta: 'ARM', x: 73, y: 59 },
      { etiqueta: 'CEN', x: 50, y: 59 },
      { etiqueta: 'PUN', x: 27, y: 59 },
      { etiqueta: 'LIB', x: 27, y: 81 },
      { etiqueta: 'CEN', x: 50, y: 81 },
      { etiqueta: 'OPU', x: 73, y: 81 },
    ],
  },
  {
    nombre: 'Rotación 6 (4-2)',
    deportes: ['voleibol'],
    slots: [
      { etiqueta: 'ARM', x: 73, y: 59 },
      { etiqueta: 'CEN', x: 50, y: 59 },
      { etiqueta: 'PUN', x: 27, y: 59 },
      { etiqueta: 'DEF', x: 27, y: 81 },
      { etiqueta: 'ARM', x: 50, y: 81 },
      { etiqueta: 'OPU', x: 73, y: 81 },
    ],
  },
  {
    nombre: 'Diamante (9)',
    deportes: ['beisbol'],
    slots: [
      { etiqueta: 'C', x: 50, y: 88 },
      { etiqueta: 'P', x: 50, y: 64 },
      { etiqueta: '1B', x: 73, y: 63 },
      { etiqueta: '2B', x: 64, y: 45 },
      { etiqueta: 'SS', x: 36, y: 45 },
      { etiqueta: '3B', x: 27, y: 63 },
      { etiqueta: 'LF', x: 20, y: 28 },
      { etiqueta: 'CF', x: 50, y: 19 },
      { etiqueta: 'RF', x: 80, y: 28 },
    ],
  },
  {
    nombre: 'Individual',
    deportes: ['tenis'],
    slots: [{ etiqueta: 'JUG', x: 50, y: 74 }],
  },
  {
    nombre: 'Dobles',
    deportes: ['tenis'],
    slots: [
      { etiqueta: 'REV', x: 32, y: 74 },
      { etiqueta: 'DER', x: 68, y: 74 },
    ],
  },
  {
    nombre: 'Dobles (Red y Fondo)',
    deportes: ['tenis'],
    slots: [
      { etiqueta: 'FON', x: 33, y: 78 },
      { etiqueta: 'RED', x: 67, y: 62 },
    ],
  },
  {
    nombre: 'Pareja (Fondo)',
    deportes: ['padel', 'otro'],
    slots: [
      { etiqueta: 'REV', x: 31, y: 76 },
      { etiqueta: 'DER', x: 69, y: 76 },
    ],
  },
  {
    nombre: 'Pareja (En Red)',
    deportes: ['padel'],
    slots: [
      { etiqueta: 'REV', x: 31, y: 62 },
      { etiqueta: 'DER', x: 69, y: 62 },
    ],
  },
  {
    nombre: 'Australiana',
    deportes: ['padel'],
    slots: [
      { etiqueta: 'REV', x: 33, y: 78 },
      { etiqueta: 'DER', x: 65, y: 61 },
    ],
  },
];

export function esquemasParaDeporte(deporte: string): EsquemaTactico[] {
  const norm = deporte.toLowerCase().trim();
  const propios = ESQUEMAS_TACTICOS.filter((e) => e.deportes.includes(norm));
  return propios.length > 0 ? propios : ESQUEMAS_TACTICOS;
}

export interface TitularGuardadoMin {
  posicionTactica: string;
  posX: number;
  posY: number;
}

/**
 * Empareja los jugadores titulares guardados contra los slots exactos del esquema
 * por cercanía de coordenadas (o etiqueta de posición), manteniendo íntegra toda la formación.
 */
export function emparejarTitularesConFormacion<T extends TitularGuardadoMin>(
  slotsBase: SlotFormacion[],
  titulares: T[],
): Array<{ slot: SlotFormacion; indice: number; titular: T | null }> {
  const resultado: Array<{ slot: SlotFormacion; indice: number; titular: T | null }> =
    slotsBase.map((slot, indice) => ({ slot, indice, titular: null }));
  const usados = new Set<number>();

  // 1. Coincidencia exacta o cercana por coordenadas (distancia <= 10)
  for (let i = 0; i < titulares.length; i++) {
    const t = titulares[i];
    let mejorIdx = -1;
    let mejorDist = Infinity;
    for (let s = 0; s < resultado.length; s++) {
      if (resultado[s].titular) continue;
      const dist = Math.hypot((t.posX ?? 0) - resultado[s].slot.x, (t.posY ?? 0) - resultado[s].slot.y);
      if (dist <= 10 && dist < mejorDist) {
        mejorDist = dist;
        mejorIdx = s;
      }
    }
    if (mejorIdx !== -1) {
      resultado[mejorIdx].titular = t;
      usados.add(i);
    }
  }

  // 2. Coincidencia por etiqueta táctica si la posición fue ajustada
  for (let i = 0; i < titulares.length; i++) {
    if (usados.has(i)) continue;
    const t = titulares[i];
    const idxEtiq = resultado.findIndex(
      (r) => !r.titular && r.slot.etiqueta.toUpperCase() === (t.posicionTactica || '').toUpperCase(),
    );
    if (idxEtiq !== -1) {
      resultado[idxEtiq].titular = t;
      usados.add(i);
    }
  }

  // 3. Cualquier titular restante entra en el primer slot libre disponible
  for (let i = 0; i < titulares.length; i++) {
    if (usados.has(i)) continue;
    const idxLibre = resultado.findIndex((r) => !r.titular);
    if (idxLibre !== -1) {
      resultado[idxLibre].titular = titulares[i];
      usados.add(i);
    }
  }

  return resultado;
}

export interface EquipoParaGrupo {
  id: string;
  semilla?: number | null;
  grupo?: string | null;
}

export interface PartidoGenerado {
  fase: 'liga' | 'grupos';
  grupo: string | null;
  jornada: number;
  localEquipoId: string;
  visitaEquipoId: string;
}

/** Convierte un índice 0-based en letra de grupo ('A', 'B', ...). */
export function nombreGrupo(indice: number): string {
  const codigo = 65 + Math.max(0, Math.min(25, Math.trunc(indice)));
  return String.fromCharCode(codigo);
}

/**
 * Reparte equipos en `numGrupos` grupos equilibrados respetando grupos ya asignados
 * y distribuyendo los restantes en serpentina por semilla.
 */
export function repartirEnGrupos(equipos: EquipoParaGrupo[], numGrupos: number): Map<string, string[]> {
  if (numGrupos < 1 || numGrupos > 16) {
    throw new Error('num_grupos_invalido');
  }

  const letras = Array.from({ length: numGrupos }, (_, i) => nombreGrupo(i));
  const letrasSet = new Set(letras);
  const grupos = new Map<string, string[]>(letras.map((l) => [l, []]));

  const sinGrupo: EquipoParaGrupo[] = [];
  for (const eq of equipos) {
    const g = eq.grupo?.trim().toUpperCase();
    if (g && letrasSet.has(g)) {
      grupos.get(g)!.push(eq.id);
    } else {
      sinGrupo.push(eq);
    }
  }

  const ordenados = [...sinGrupo].sort((a, b) => {
    const sa = a.semilla ?? Number.MAX_SAFE_INTEGER;
    const sb = b.semilla ?? Number.MAX_SAFE_INTEGER;
    return sa - sb;
  });

  // Serpentina equilibrada: elige primero el grupo con menos equipos; en empate sigue el orden serpentino.
  let paso = 0;
  for (const eq of ordenados) {
    const ciclo = Math.floor(paso / numGrupos);
    const posEnCiclo = paso % numGrupos;
    const indiceSerpentina = ciclo % 2 === 0 ? posEnCiclo : numGrupos - 1 - posEnCiclo;

    let mejorLetra = letras[indiceSerpentina];
    let menorCantidad = grupos.get(mejorLetra)!.length;

    for (const letra of letras) {
      const cantidad = grupos.get(letra)!.length;
      if (cantidad < menorCantidad) {
        menorCantidad = cantidad;
        mejorLetra = letra;
      }
    }

    grupos.get(mejorLetra)!.push(eq.id);
    paso += 1;
  }

  return grupos;
}

/**
 * Genera calendario todos contra todos (método circular / Berger).
 * Soporta cantidad par o impar de equipos (descansa 1 por jornada si es impar)
 * y opción de ida y vuelta.
 */
export function generarRoundRobin(
  equipoIds: string[],
  opciones: { idaYVuelta?: boolean; grupo?: string | null; fase?: 'liga' | 'grupos' } = {},
): PartidoGenerado[] {
  const unicos = [...new Set(equipoIds.filter(Boolean))];
  if (unicos.length < 2) return [];

  const fase = opciones.fase ?? (opciones.grupo ? 'grupos' : 'liga');
  const grupo = opciones.grupo ?? null;
  const lista: Array<string | null> = [...unicos];
  if (lista.length % 2 !== 0) lista.push(null);

  const n = lista.length;
  const jornadasIda = n - 1;
  const mitad = n / 2;

  const fijo = lista[0];
  let rotables = lista.slice(1);
  const ida: PartidoGenerado[] = [];

  for (let r = 0; r < jornadasIda; r++) {
    const jornada = r + 1;
    const orden = [fijo, ...rotables];

    for (let i = 0; i < mitad; i++) {
      const a = orden[i];
      const b = orden[n - 1 - i];
      if (!a || !b) continue;

      // Alterna localía del equipo pivote y cruces para equilibrar local/visita.
      const invertir = i === 0 ? r % 2 === 1 : (r + i) % 2 === 1;
      ida.push({
        fase,
        grupo,
        jornada,
        localEquipoId: invertir ? b : a,
        visitaEquipoId: invertir ? a : b,
      });
    }

    const ultimo = rotables[rotables.length - 1];
    rotables = [ultimo, ...rotables.slice(0, rotables.length - 1)];
  }

  if (!opciones.idaYVuelta) return ida;

  const vuelta: PartidoGenerado[] = ida.map((p) => ({
    fase: p.fase,
    grupo: p.grupo,
    jornada: p.jornada + jornadasIda,
    localEquipoId: p.visitaEquipoId,
    visitaEquipoId: p.localEquipoId,
  }));

  return [...ida, ...vuelta];
}

import type { DetalleMarcadorTorneo, FasePartido } from '../../database/schema';

export interface ParticipanteLlave {
  equipoId: string | null;
  origenTexto?: string | null;
}

export interface NodoLlave {
  clave: string;
  fase: Exclude<FasePartido, 'liga' | 'grupos'>;
  jornada: number;
  ordenLlave: number;
  localEquipoId: string | null;
  visitaEquipoId: string | null;
  origenLocalTexto: string | null;
  origenVisitaTexto: string | null;
  siguienteClave: string | null;
  slotSiguiente: 'local' | 'visita' | null;
  esBye: boolean;
  estado: 'programado' | 'finalizado';
  ganadorEquipoId: string | null;
}

export function siguientePotenciaDe2(n: number): number {
  if (n <= 2) return 2;
  let p = 2;
  while (p < n) p *= 2;
  return p;
}

export function fasePorTamanoLlave(equiposEnRonda: number): Exclude<FasePartido, 'liga' | 'grupos' | 'tercer_puesto'> {
  switch (equiposEnRonda) {
    case 32:
      return 'dieciseisavos';
    case 16:
      return 'octavos';
    case 8:
      return 'cuartos';
    case 4:
      return 'semis';
    case 2:
      return 'final';
    default:
      throw new Error('tamano_llave_no_soportado');
  }
}

/** Orden estándar de siembra para que #1 y #2 solo puedan encontrarse en la final. */
export function ordenSemillasLlave(tamano: number): number[] {
  if (tamano <= 2) return [1, 2];
  const previo = ordenSemillasLlave(tamano / 2);
  const resultado: number[] = [];
  for (const s of previo) {
    resultado.push(s, tamano + 1 - s);
  }
  return resultado;
}

/**
 * Construye el árbol completo de eliminación directa (desde primera ronda hasta `final`,
 * incluyendo partido opcional de `tercer_puesto`).
 * Si la cantidad de participantes no es potencia de 2, asigna *byes* automáticos a las primeras
 * semillas y propaga su avance a la siguiente ronda.
 */
export function generarLlaveEliminatoria(
  participantes: ParticipanteLlave[],
  opciones: { tercerPuesto?: boolean } = {},
): NodoLlave[] {
  if (participantes.length < 2) return [];
  const tamano = siguientePotenciaDe2(participantes.length);
  if (tamano > 32) {
    throw new Error('maximo_32_equipos_en_llave');
  }

  const semillas = ordenSemillasLlave(tamano);
  const rondas: NodoLlave[][] = [];

  // Construimos desde primera ronda hasta la final
  let equiposEnRonda = tamano;
  let rondaIdx = 0;

  while (equiposEnRonda >= 2) {
    const fase = fasePorTamanoLlave(equiposEnRonda);
    const numPartidos = equiposEnRonda / 2;
    const jornada = rondaIdx + 1;
    const partidosRonda: NodoLlave[] = [];

    for (let i = 0; i < numPartidos; i++) {
      const ordenLlave = i + 1;
      const clave = `${fase}-${ordenLlave}`;
      let localEquipoId: string | null = null;
      let visitaEquipoId: string | null = null;
      let origenLocalTexto: string | null = null;
      let origenVisitaTexto: string | null = null;
      let esBye = false;
      let estado: 'programado' | 'finalizado' = 'programado';
      let ganadorEquipoId: string | null = null;

      if (rondaIdx === 0) {
        const sLocal = semillas[i * 2];
        const sVisita = semillas[i * 2 + 1];
        const pLocal = participantes[sLocal - 1] ?? null;
        const pVisita = participantes[sVisita - 1] ?? null;

        localEquipoId = pLocal?.equipoId ?? null;
        visitaEquipoId = pVisita?.equipoId ?? null;
        origenLocalTexto = pLocal?.origenTexto ?? (pLocal ? null : 'Bye');
        origenVisitaTexto = pVisita?.origenTexto ?? (pVisita ? null : 'Bye');

        const localEsVacioReal = !pLocal || (!pLocal.equipoId && !pLocal.origenTexto);
        const visitaEsVacioReal = !pVisita || (!pVisita.equipoId && !pVisita.origenTexto);

        if (localEquipoId && visitaEsVacioReal) {
          esBye = true;
          estado = 'finalizado';
          ganadorEquipoId = localEquipoId;
        } else if (visitaEquipoId && localEsVacioReal) {
          esBye = true;
          estado = 'finalizado';
          ganadorEquipoId = visitaEquipoId;
        }
      }

      partidosRonda.push({
        clave,
        fase,
        jornada,
        ordenLlave,
        localEquipoId,
        visitaEquipoId,
        origenLocalTexto,
        origenVisitaTexto,
        siguienteClave: null,
        slotSiguiente: null,
        esBye,
        estado,
        ganadorEquipoId,
      });
    }

    rondas.push(partidosRonda);
    equiposEnRonda /= 2;
    rondaIdx += 1;
  }

  // Enlazar cada partido con su siguiente partido y propagar byes de primera ronda
  for (let r = 0; r < rondas.length - 1; r++) {
    const actual = rondas[r];
    const siguiente = rondas[r + 1];

    for (let i = 0; i < actual.length; i++) {
      const partido = actual[i];
      const destino = siguiente[Math.floor(i / 2)];
      const slot: 'local' | 'visita' = i % 2 === 0 ? 'local' : 'visita';

      partido.siguienteClave = destino.clave;
      partido.slotSiguiente = slot;

      if (partido.esBye && partido.ganadorEquipoId) {
        if (slot === 'local') destino.localEquipoId = partido.ganadorEquipoId;
        else destino.visitaEquipoId = partido.ganadorEquipoId;
      }
    }
  }

  const nodos = rondas.flat();

  if (opciones.tercerPuesto && tamano >= 4) {
    const rondaFinal = rondas[rondas.length - 1][0];
    nodos.push({
      clave: 'tercer_puesto-1',
      fase: 'tercer_puesto',
      jornada: rondaFinal.jornada,
      ordenLlave: 2,
      localEquipoId: null,
      visitaEquipoId: null,
      origenLocalTexto: 'Perdedor Semifinal 1',
      origenVisitaTexto: 'Perdedor Semifinal 2',
      siguienteClave: null,
      slotSiguiente: null,
      esBye: false,
      estado: 'programado',
      ganadorEquipoId: null,
    });
  }

  return nodos;
}

/**
 * Ordena los clasificados de múltiples grupos para armar cruces cruzados equilibrados
 * (ej. 2 grupos: 1A vs 2B y 1B vs 2A; 4 grupos: 1A vs 2B, 1C vs 2D, 1B vs 2A, 1D vs 2C).
 * Devuelve la lista de participantes en orden de semillas lista para `generarLlaveEliminatoria`.
 */
export function ordenarClasificadosCruzados(
  clasificadosPorGrupo: Array<{ grupo: string; participantes: ParticipanteLlave[] }>,
): ParticipanteLlave[] {
  const grupos = [...clasificadosPorGrupo].sort((a, b) => a.grupo.localeCompare(b.grupo));
  if (grupos.length === 0) return [];
  if (grupos.length === 1) return [...grupos[0].participantes];

  const maxPuestos = Math.max(...grupos.map((g) => g.participantes.length));
  if (maxPuestos === 0) return [];

  // Emparejamos grupos por pares (A-B, C-D, ...) cruzando posiciones (1A vs 2B en mitad 1, 1B vs 2A en mitad 2).
  const parejasMitad1: Array<[ParticipanteLlave, ParticipanteLlave | null]> = [];
  const parejasMitad2: Array<[ParticipanteLlave, ParticipanteLlave | null]> = [];

  for (let g = 0; g < grupos.length; g += 2) {
    const g1 = grupos[g];
    const g2 = grupos[g + 1] ?? null;

    if (!g2) {
      for (let i = 0; i < g1.participantes.length; i += 2) {
        const destino = i % 4 === 0 ? parejasMitad1 : parejasMitad2;
        destino.push([g1.participantes[i], g1.participantes[i + 1] ?? null]);
      }
      continue;
    }

    const cant = Math.max(g1.participantes.length, g2.participantes.length);
    for (let pos = 0; pos < cant; pos++) {
      const opuesto = cant - 1 - pos;
      const p1 = g1.participantes[pos];
      const p2 = g2.participantes[opuesto];
      if (!p1 && !p2) continue;

      if (pos <= opuesto) {
        if (p1) parejasMitad1.push([p1, p2 ?? null]);
        else if (p2) parejasMitad1.push([p2, null]);
      } else {
        if (p2) parejasMitad2.push([p2, p1 ?? null]);
        else if (p1) parejasMitad2.push([p1, null]);
      }
    }
  }

  const parejas = [...parejasMitad1, ...parejasMitad2];

  // Reordenar para que `generarLlaveEliminatoria` coloque cada pareja `(A, B)` en el mismo cruce de ronda 1.
  const totalParejas = parejas.length;
  const tamano = siguientePotenciaDe2(totalParejas * 2);
  const semillas = ordenSemillasLlave(tamano);
  const slots: Array<ParticipanteLlave | undefined> = new Array(tamano);

  for (let i = 0; i < parejas.length; i++) {
    const s1 = semillas[i * 2];
    const s2 = semillas[i * 2 + 1];
    slots[s1 - 1] = parejas[i][0];
    if (parejas[i][1]) slots[s2 - 1] = parejas[i][1]!;
  }

  return slots.filter((p): p is ParticipanteLlave => Boolean(p));
}

export function generarCrucesDesdeGrupos(
  clasificadosPorGrupo: Array<{ grupo: string; participantes: ParticipanteLlave[] }>,
  opciones: { tercerPuesto?: boolean } = {},
): NodoLlave[] {
  const participantes = ordenarClasificadosCruzados(clasificadosPorGrupo);
  return generarLlaveEliminatoria(participantes, opciones);
}

/** Determina el equipo ganador de un partido finalizado considerando desempate por penales si aplica. */
export function resolverGanadorPartido(partido: {
  localEquipoId: string | null;
  visitaEquipoId: string | null;
  marcadorLocal: number | null;
  marcadorVisita: number | null;
  detalleMarcador?: DetalleMarcadorTorneo | null;
}): string | null {
  const { localEquipoId, visitaEquipoId, marcadorLocal, marcadorVisita, detalleMarcador } = partido;
  if (!localEquipoId || !visitaEquipoId) return null;
  if (marcadorLocal === null || marcadorVisita === null) return null;

  if (marcadorLocal > marcadorVisita) return localEquipoId;
  if (marcadorVisita > marcadorLocal) return visitaEquipoId;

  const pLocal = detalleMarcador?.penalesLocal;
  const pVisita = detalleMarcador?.penalesVisita;
  if (pLocal !== undefined && pVisita !== undefined && pLocal !== pVisita) {
    return pLocal > pVisita ? localEquipoId : visitaEquipoId;
  }

  return null;
}

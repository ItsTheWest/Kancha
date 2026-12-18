import type { CriterioDesempate, EstadoPartido } from '../../database/schema';

export interface EquipoTablaEntrada {
  id: string;
  nombre: string;
  siglas?: string | null;
  colorPrimario?: string;
  logoUrl?: string | null;
  esTemporal?: boolean;
  grupo?: string | null;
}

export interface PartidoResultado {
  id?: string;
  grupo?: string | null;
  jornada: number;
  localEquipoId: string | null;
  visitaEquipoId: string | null;
  marcadorLocal: number | null;
  marcadorVisita: number | null;
  esBye?: boolean;
  estado: EstadoPartido;
  fechaHora?: Date | string | null;
}

export interface ReglasTabla {
  ptsVictoria: number;
  ptsEmpate: number;
  ptsDerrota: number;
  criteriosDesempate?: CriterioDesempate[];
  clasifican?: number;
}

export type ResultadoRacha = 'G' | 'E' | 'P';

export interface FilaTabla {
  posicion: number;
  equipoId: string;
  nombre: string;
  siglas: string | null;
  colorPrimario: string;
  logoUrl: string | null;
  esTemporal: boolean;
  grupo: string | null;
  pj: number;
  g: number;
  e: number;
  p: number;
  gf: number;
  gc: number;
  dg: number;
  pts: number;
  racha: ResultadoRacha[];
  clasificado: boolean;
}

interface Acumulado {
  equipo: EquipoTablaEntrada;
  pj: number;
  g: number;
  e: number;
  p: number;
  gf: number;
  gc: number;
  pts: number;
  racha: ResultadoRacha[];
}

function esPartidoContable(p: PartidoResultado): p is PartidoResultado & {
  localEquipoId: string;
  visitaEquipoId: string;
  marcadorLocal: number;
  marcadorVisita: number;
} {
  return (
    p.estado === 'finalizado' &&
    !p.esBye &&
    Boolean(p.localEquipoId) &&
    Boolean(p.visitaEquipoId) &&
    p.marcadorLocal !== null &&
    p.marcadorVisita !== null
  );
}

function estadisticasDirectas(
  idsEmpatados: Set<string>,
  partidos: Array<
    PartidoResultado & {
      localEquipoId: string;
      visitaEquipoId: string;
      marcadorLocal: number;
      marcadorVisita: number;
    }
  >,
  reglas: ReglasTabla,
) {
  const mapa = new Map<string, { pts: number; dg: number; gf: number }>();
  for (const id of idsEmpatados) mapa.set(id, { pts: 0, dg: 0, gf: 0 });

  for (const p of partidos) {
    if (!idsEmpatados.has(p.localEquipoId) || !idsEmpatados.has(p.visitaEquipoId)) continue;
    const loc = mapa.get(p.localEquipoId)!;
    const vis = mapa.get(p.visitaEquipoId)!;

    loc.gf += p.marcadorLocal;
    loc.dg += p.marcadorLocal - p.marcadorVisita;
    vis.gf += p.marcadorVisita;
    vis.dg += p.marcadorVisita - p.marcadorLocal;

    if (p.marcadorLocal > p.marcadorVisita) {
      loc.pts += reglas.ptsVictoria;
      vis.pts += reglas.ptsDerrota;
    } else if (p.marcadorVisita > p.marcadorLocal) {
      vis.pts += reglas.ptsVictoria;
      loc.pts += reglas.ptsDerrota;
    } else {
      loc.pts += reglas.ptsEmpate;
      vis.pts += reglas.ptsEmpate;
    }
  }

  return mapa;
}

/**
 * Calcula la tabla de posiciones para un conjunto de equipos y sus partidos jugados.
 * Respeta criterios de desempate configurables (incluido enfrentamiento directo entre empatados).
 */
export function calcularTablaPosiciones(
  equipos: EquipoTablaEntrada[],
  partidos: PartidoResultado[],
  reglas: ReglasTabla,
): FilaTabla[] {
  const acumulados = new Map<string, Acumulado>();
  for (const eq of equipos) {
    acumulados.set(eq.id, {
      equipo: eq,
      pj: 0,
      g: 0,
      e: 0,
      p: 0,
      gf: 0,
      gc: 0,
      pts: 0,
      racha: [],
    });
  }

  const contables = partidos
    .filter(esPartidoContable)
    .sort((a, b) => a.jornada - b.jornada);

  for (const m of contables) {
    const loc = acumulados.get(m.localEquipoId);
    const vis = acumulados.get(m.visitaEquipoId);
    if (!loc || !vis) continue;

    loc.pj += 1;
    vis.pj += 1;
    loc.gf += m.marcadorLocal;
    loc.gc += m.marcadorVisita;
    vis.gf += m.marcadorVisita;
    vis.gc += m.marcadorLocal;

    if (m.marcadorLocal > m.marcadorVisita) {
      loc.g += 1;
      loc.pts += reglas.ptsVictoria;
      loc.racha.push('G');
      vis.p += 1;
      vis.pts += reglas.ptsDerrota;
      vis.racha.push('P');
    } else if (m.marcadorVisita > m.marcadorLocal) {
      vis.g += 1;
      vis.pts += reglas.ptsVictoria;
      vis.racha.push('G');
      loc.p += 1;
      loc.pts += reglas.ptsDerrota;
      loc.racha.push('P');
    } else {
      loc.e += 1;
      loc.pts += reglas.ptsEmpate;
      loc.racha.push('E');
      vis.e += 1;
      vis.pts += reglas.ptsEmpate;
      vis.racha.push('E');
    }
  }

  const criterios = reglas.criteriosDesempate?.length
    ? reglas.criteriosDesempate
    : (['puntos', 'diferencia', 'favor', 'directo'] as CriterioDesempate[]);

  const compararSinDirecto = (a: Acumulado, b: Acumulado, lista: CriterioDesempate[]): number => {
    for (const c of lista) {
      if (c === 'puntos' && b.pts !== a.pts) return b.pts - a.pts;
      if (c === 'diferencia') {
        const diff = b.gf - b.gc - (a.gf - a.gc);
        if (diff !== 0) return diff;
      }
      if (c === 'favor' && b.gf !== a.gf) return b.gf - a.gf;
    }
    return 0;
  };

  const indiceDirecto = criterios.indexOf('directo');
  const previosADirecto = indiceDirecto >= 0 ? criterios.slice(0, indiceDirecto) : criterios;
  const posterioresADirecto = indiceDirecto >= 0 ? criterios.slice(indiceDirecto + 1) : [];

  const lista = [...acumulados.values()].sort((a, b) => {
    const cmpPre = compararSinDirecto(a, b, previosADirecto);
    if (cmpPre !== 0) return cmpPre;
    return a.equipo.nombre.localeCompare(b.equipo.nombre);
  });

  // Si el criterio 'directo' está activo, resolvemos sub-grupos empatados en los criterios previos
  if (indiceDirecto >= 0 && lista.length > 1) {
    let i = 0;
    while (i < lista.length) {
      let j = i + 1;
      while (j < lista.length && compararSinDirecto(lista[i], lista[j], previosADirecto) === 0) {
        j += 1;
      }
      if (j - i > 1) {
        const bloque = lista.slice(i, j);
        const idsEmpatados = new Set(bloque.map((x) => x.equipo.id));
        const h2h = estadisticasDirectas(idsEmpatados, contables, reglas);

        bloque.sort((a, b) => {
          const ha = h2h.get(a.equipo.id)!;
          const hb = h2h.get(b.equipo.id)!;
          if (hb.pts !== ha.pts) return hb.pts - ha.pts;
          if (hb.dg !== ha.dg) return hb.dg - ha.dg;
          if (hb.gf !== ha.gf) return hb.gf - ha.gf;
          const cmpPost = compararSinDirecto(a, b, posterioresADirecto);
          if (cmpPost !== 0) return cmpPost;
          return a.equipo.nombre.localeCompare(b.equipo.nombre);
        });

        lista.splice(i, j - i, ...bloque);
      }
      i = j;
    }
  }

  const clasifican = reglas.clasifican ?? 0;

  return lista.map((item, idx) => ({
    posicion: idx + 1,
    equipoId: item.equipo.id,
    nombre: item.equipo.nombre,
    siglas: item.equipo.siglas ?? null,
    colorPrimario: item.equipo.colorPrimario ?? '#3ecf8e',
    logoUrl: item.equipo.logoUrl ?? null,
    esTemporal: Boolean(item.equipo.esTemporal),
    grupo: item.equipo.grupo ?? null,
    pj: item.pj,
    g: item.g,
    e: item.e,
    p: item.p,
    gf: item.gf,
    gc: item.gc,
    dg: item.gf - item.gc,
    pts: item.pts,
    racha: item.racha.slice(-5),
    clasificado: clasifican > 0 && idx < clasifican,
  }));
}

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { calcularTablaPosiciones } from './tabla';

describe('calcularTablaPosiciones', () => {
  const equipos = [
    { id: 'a', nombre: 'Águilas' },
    { id: 'b', nombre: 'Bravos' },
    { id: 'c', nombre: 'Cóndores' },
  ];

  it('calcula puntos, goles, diferencia, racha y zona de clasificación', () => {
    const tabla = calcularTablaPosiciones(
      equipos,
      [
        { jornada: 1, localEquipoId: 'a', visitaEquipoId: 'b', marcadorLocal: 3, marcadorVisita: 1, estado: 'finalizado' },
        { jornada: 2, localEquipoId: 'b', visitaEquipoId: 'c', marcadorLocal: 1, marcadorVisita: 1, estado: 'finalizado' },
        { jornada: 3, localEquipoId: 'c', visitaEquipoId: 'a', marcadorLocal: 0, marcadorVisita: 2, estado: 'finalizado' },
        { jornada: 4, localEquipoId: 'a', visitaEquipoId: 'b', marcadorLocal: null, marcadorVisita: null, estado: 'programado' },
      ],
      { ptsVictoria: 3, ptsEmpate: 1, ptsDerrota: 0, clasifican: 2 },
    );

    assert.equal(tabla[0].equipoId, 'a');
    assert.equal(tabla[0].pts, 6);
    assert.equal(tabla[0].dg, 4);
    assert.deepEqual(tabla[0].racha, ['G', 'G']);
    assert.equal(tabla[0].clasificado, true);

    assert.equal(tabla[1].equipoId, 'b');
    assert.equal(tabla[1].pts, 1);
    assert.equal(tabla[1].dg, -2);
    assert.equal(tabla[1].clasificado, true);

    assert.equal(tabla[2].equipoId, 'c');
    assert.equal(tabla[2].pts, 1);
    assert.equal(tabla[2].dg, -2);
    assert.equal(tabla[2].gf, 1);
    assert.equal(tabla[2].clasificado, false);
  });

  it('desempata por enfrentamiento directo cuando está configurado antes de diferencia de goles', () => {
    const tabla = calcularTablaPosiciones(
      equipos,
      [
        // B ganó a A 1-0, pero A goleó a C 5-0 mientras B empató con C 1-1 -> ambos tienen 4 pts? No: A=3pts (+4), B=4pts.
        // Caso exacto de empate en puntos:
        // A gana a C 4-0 (3 pts, +4), B gana a A 1-0 (B=3, A=3), C gana a B 1-0 (C=3) -> todos 3 pts.
        // Mejor: 2 equipos empatados en puntos (A y B con 3 pts) donde B le ganó a A pero A tiene mejor DG.
        { jornada: 1, localEquipoId: 'a', visitaEquipoId: 'c', marcadorLocal: 5, marcadorVisita: 0, estado: 'finalizado' },
        { jornada: 2, localEquipoId: 'b', visitaEquipoId: 'a', marcadorLocal: 1, marcadorVisita: 0, estado: 'finalizado' },
        { jornada: 3, localEquipoId: 'b', visitaEquipoId: 'c', marcadorLocal: 0, marcadorVisita: 1, estado: 'finalizado' },
      ],
      {
        ptsVictoria: 3,
        ptsEmpate: 1,
        ptsDerrota: 0,
        criteriosDesempate: ['puntos', 'directo', 'diferencia', 'favor'],
      },
    );

    // Todos tienen 3 pts: A (+4), B (0), C (-4) en tabla general, pero probando 2 equipos empatados:
    // Con criterios ['puntos', 'directo', ...], el bloque empatado incluye a los 3 (cada uno ganó 1 entre sí: 3 pts h2h),
    // ahí cae a diferencia en h2h: A (+4), B (0), C (-4). Probemos empate de 2 equipos donde C tiene 0 pts:
    const tabla2 = calcularTablaPosiciones(
      equipos,
      [
        { jornada: 1, localEquipoId: 'a', visitaEquipoId: 'c', marcadorLocal: 5, marcadorVisita: 0, estado: 'finalizado' },
        { jornada: 2, localEquipoId: 'b', visitaEquipoId: 'c', marcadorLocal: 1, marcadorVisita: 0, estado: 'finalizado' },
        { jornada: 3, localEquipoId: 'b', visitaEquipoId: 'a', marcadorLocal: 1, marcadorVisita: 0, estado: 'finalizado' },
        { jornada: 4, localEquipoId: 'c', visitaEquipoId: 'a', marcadorLocal: 0, marcadorVisita: 2, estado: 'finalizado' },
        { jornada: 5, localEquipoId: 'c', visitaEquipoId: 'b', marcadorLocal: 2, marcadorVisita: 1, estado: 'finalizado' },
      ],
      {
        ptsVictoria: 3,
        ptsEmpate: 1,
        ptsDerrota: 0,
        criteriosDesempate: ['puntos', 'directo', 'diferencia', 'favor'],
      },
    );
    // A: 6 pts (DG +6), B: 6 pts (DG +1), pero B le ganó el directo a A (1-0) -> B queda 1ro.
    assert.equal(tabla2[0].equipoId, 'b');
    assert.equal(tabla2[1].equipoId, 'a');
  });
});

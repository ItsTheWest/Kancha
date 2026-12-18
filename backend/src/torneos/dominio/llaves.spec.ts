import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  generarCrucesDesdeGrupos,
  generarLlaveEliminatoria,
  ordenSemillasLlave,
  resolverGanadorPartido,
} from './llaves';

describe('ordenSemillasLlave', () => {
  it('coloca a las semillas #1 y #2 en extremos opuestos del cuadro', () => {
    const orden8 = ordenSemillasLlave(8);
    assert.deepEqual(orden8, [1, 8, 4, 5, 2, 7, 3, 6]);
  });
});

describe('generarLlaveEliminatoria', () => {
  it('arma llave de 8 equipos con cuartos, semis, final y tercer puesto', () => {
    const participantes = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ equipoId: `e${n}` }));
    const nodos = generarLlaveEliminatoria(participantes, { tercerPuesto: true });

    const cuartos = nodos.filter((n) => n.fase === 'cuartos');
    const semis = nodos.filter((n) => n.fase === 'semis');
    const final = nodos.filter((n) => n.fase === 'final');
    const tercer = nodos.filter((n) => n.fase === 'tercer_puesto');

    assert.equal(cuartos.length, 4);
    assert.equal(semis.length, 2);
    assert.equal(final.length, 1);
    assert.equal(tercer.length, 1);

    // #1 vs #8 en el primer cuarto, #2 vs #7 en el tercer cuarto (mitad opuesta)
    assert.equal(cuartos[0].localEquipoId, 'e1');
    assert.equal(cuartos[0].visitaEquipoId, 'e8');
    assert.equal(cuartos[0].siguienteClave, 'semis-1');
    assert.equal(cuartos[0].slotSiguiente, 'local');

    assert.equal(cuartos[2].localEquipoId, 'e2');
    assert.equal(cuartos[2].visitaEquipoId, 'e7');
    assert.equal(cuartos[2].siguienteClave, 'semis-2');
    assert.equal(cuartos[2].slotSiguiente, 'local');
    assert.equal(cuartos[3].localEquipoId, 'e3');
    assert.equal(cuartos[3].visitaEquipoId, 'e6');
    assert.equal(cuartos[3].siguienteClave, 'semis-2');
    assert.equal(cuartos[3].slotSiguiente, 'visita');
  });

  it('asigna byes automáticos a mejores semillas cuando la cantidad no es potencia de 2', () => {
    const participantes = [1, 2, 3, 4, 5, 6].map((n) => ({ equipoId: `e${n}` }));
    const nodos = generarLlaveEliminatoria(participantes);

    const cuartos = nodos.filter((n) => n.fase === 'cuartos');
    const semis = nodos.filter((n) => n.fase === 'semis');

    // Para 6 equipos en llave de 8: #1 y #2 reciben bye
    const byes = cuartos.filter((n) => n.esBye);
    assert.equal(byes.length, 2);
    assert.deepEqual(
      byes.map((b) => b.ganadorEquipoId).sort(),
      ['e1', 'e2'],
    );
    assert.ok(byes.every((b) => b.estado === 'finalizado'));

    // #1 debe quedar pre-cargado en semis-1 (local) y #2 en semis-2 (local)
    assert.equal(semis[0].localEquipoId, 'e1');
    assert.equal(semis[1].localEquipoId, 'e2');
  });
});

describe('generarCrucesDesdeGrupos', () => {
  it('cruza 1A vs 2B y 1B vs 2A en semifinales con 2 grupos', () => {
    const nodos = generarCrucesDesdeGrupos([
      {
        grupo: 'A',
        participantes: [
          { equipoId: '1A', origenTexto: '1° Grupo A' },
          { equipoId: '2A', origenTexto: '2° Grupo A' },
        ],
      },
      {
        grupo: 'B',
        participantes: [
          { equipoId: '1B', origenTexto: '1° Grupo B' },
          { equipoId: '2B', origenTexto: '2° Grupo B' },
        ],
      },
    ]);

    const semis = nodos.filter((n) => n.fase === 'semis');
    assert.equal(semis.length, 2);
    assert.equal(semis[0].localEquipoId, '1A');
    assert.equal(semis[0].visitaEquipoId, '2B');
    assert.equal(semis[1].localEquipoId, '1B');
    assert.equal(semis[1].visitaEquipoId, '2A');
  });

  it('con 4 grupos mantiene a los ganadores de A/B y C/D en mitades opuestas', () => {
    const nodos = generarCrucesDesdeGrupos([
      { grupo: 'A', participantes: [{ equipoId: '1A' }, { equipoId: '2A' }] },
      { grupo: 'B', participantes: [{ equipoId: '1B' }, { equipoId: '2B' }] },
      { grupo: 'C', participantes: [{ equipoId: '1C' }, { equipoId: '2C' }] },
      { grupo: 'D', participantes: [{ equipoId: '1D' }, { equipoId: '2D' }] },
    ]);

    const cuartos = nodos.filter((n) => n.fase === 'cuartos');
    assert.equal(cuartos.length, 4);
    assert.deepEqual(
      cuartos.map((c) => [c.localEquipoId, c.visitaEquipoId]),
      [
        ['1A', '2B'],
        ['1C', '2D'],
        ['1B', '2A'],
        ['1D', '2C'],
      ],
    );
  });
});

describe('resolverGanadorPartido', () => {
  it('resuelve por marcador directo o por penales en empate', () => {
    assert.equal(
      resolverGanadorPartido({
        localEquipoId: 'a',
        visitaEquipoId: 'b',
        marcadorLocal: 2,
        marcadorVisita: 1,
      }),
      'a',
    );
    assert.equal(
      resolverGanadorPartido({
        localEquipoId: 'a',
        visitaEquipoId: 'b',
        marcadorLocal: 1,
        marcadorVisita: 1,
      }),
      null,
    );
    assert.equal(
      resolverGanadorPartido({
        localEquipoId: 'a',
        visitaEquipoId: 'b',
        marcadorLocal: 1,
        marcadorVisita: 1,
        detalleMarcador: { penalesLocal: 4, penalesVisita: 5 },
      }),
      'b',
    );
  });
});

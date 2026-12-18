import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generarRoundRobin, nombreGrupo, repartirEnGrupos } from './fixture';

describe('repartirEnGrupos', () => {
  it('reparte equipos en serpentina por semilla de forma equilibrada', () => {
    const equipos = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ id: `e${n}`, semilla: n }));
    const grupos = repartirEnGrupos(equipos, 2);

    assert.deepEqual(grupos.get('A'), ['e1', 'e4', 'e5', 'e8']);
    assert.deepEqual(grupos.get('B'), ['e2', 'e3', 'e6', 'e7']);
  });

  it('respeta grupos preasignados y completa los faltantes equilibrando tamaños', () => {
    const equipos = [
      { id: 'e1', grupo: 'b' },
      { id: 'e2', grupo: 'B' },
      { id: 'e3', semilla: 1 },
      { id: 'e4', semilla: 2 },
    ];
    const grupos = repartirEnGrupos(equipos, 2);

    assert.deepEqual(grupos.get('A'), ['e3', 'e4']);
    assert.deepEqual(grupos.get('B'), ['e1', 'e2']);
  });

  it('genera letras de grupo consecutivas', () => {
    assert.equal(nombreGrupo(0), 'A');
    assert.equal(nombreGrupo(3), 'D');
  });
});

describe('generarRoundRobin', () => {
  it('genera todas las combinaciones únicas para cantidad par de equipos (1 vuelta)', () => {
    const partidos = generarRoundRobin(['A', 'B', 'C', 'D']);
    assert.equal(partidos.length, 6);
    assert.equal(new Set(partidos.map((p) => p.jornada)).size, 3);

    const pares = new Set(partidos.map((p) => [p.localEquipoId, p.visitaEquipoId].sort().join('-')));
    assert.equal(pares.size, 6);
  });

  it('maneja cantidad impar descansando 1 equipo por jornada', () => {
    const partidos = generarRoundRobin(['A', 'B', 'C', 'D', 'E'], { grupo: 'A' });
    // 5 equipos -> 5*4/2 = 10 partidos en 5 jornadas de 2 partidos cada una
    assert.equal(partidos.length, 10);
    assert.equal(new Set(partidos.map((p) => p.jornada)).size, 5);
    assert.ok(partidos.every((p) => p.fase === 'grupos' && p.grupo === 'A'));

    for (let j = 1; j <= 5; j++) {
      const enJornada = partidos.filter((p) => p.jornada === j);
      assert.equal(enJornada.length, 2);
      const ids = enJornada.flatMap((p) => [p.localEquipoId, p.visitaEquipoId]);
      assert.equal(new Set(ids).size, 4);
    }
  });

  it('duplica el calendario invirtiendo localías cuando es ida y vuelta', () => {
    const partidos = generarRoundRobin(['A', 'B', 'C', 'D'], { idaYVuelta: true });
    assert.equal(partidos.length, 12);
    assert.equal(Math.max(...partidos.map((p) => p.jornada)), 6);

    const ida = partidos.filter((p) => p.jornada <= 3);
    const vuelta = partidos.filter((p) => p.jornada > 3);
    for (let i = 0; i < ida.length; i++) {
      assert.equal(vuelta[i].localEquipoId, ida[i].visitaEquipoId);
      assert.equal(vuelta[i].visitaEquipoId, ida[i].localEquipoId);
    }
  });
});

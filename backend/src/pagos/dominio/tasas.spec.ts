import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  debeSincronizarAhora,
  necesitaSincronizacionInicial,
  parsearCotizaciones,
  seleccionarTasa,
  tasaDesactualizada,
} from './tasas';

// Respuesta real de https://ve.dolarapi.com/v1/cotizaciones
const RESPUESTA_REAL = [
  { moneda: 'USD', fuente: 'oficial', nombre: 'Dólar', compra: null, venta: null, promedio: 935.4819, fechaActualizacion: '2026-12-04T00:00:00-04:00' },
  { moneda: 'EUR', fuente: 'oficial', nombre: 'Euro', compra: null, venta: null, promedio: 1012.06980315, fechaActualizacion: '2026-12-04T00:00:00-04:00' },
];

describe('parsearCotizaciones', () => {
  it('lee la respuesta real de la API', () => {
    const { validas, descartadas } = parsearCotizaciones(RESPUESTA_REAL);
    assert.equal(descartadas.length, 0);
    assert.equal(validas.length, 2);
    assert.equal(validas[0].moneda, 'USD');
    assert.equal(validas[0].promedio, 935.4819);
    assert.equal(validas[0].compra, null);
    assert.equal(validas[0].vigenteDesde.toISOString(), '2026-12-04T04:00:00.000Z');
    assert.equal(validas[1].moneda, 'EUR');
  });

  it('una respuesta que no es lista se descarta completa', () => {
    for (const malo of [null, undefined, {}, 'texto', 42]) {
      const r = parsearCotizaciones(malo);
      assert.equal(r.validas.length, 0);
      assert.deepEqual(r.descartadas, ['respuesta_no_es_lista']);
    }
  });

  it('descarta entradas inválidas sin perder las buenas', () => {
    const { validas, descartadas } = parsearCotizaciones([
      RESPUESTA_REAL[0],
      null,
      { ...RESPUESTA_REAL[1], promedio: 0 },
      { ...RESPUESTA_REAL[1], promedio: -3 },
      { ...RESPUESTA_REAL[1], promedio: 'mucho' },
      { ...RESPUESTA_REAL[1], promedio: Number.NaN },
      { ...RESPUESTA_REAL[1], moneda: 'COP' },
      { ...RESPUESTA_REAL[1], fuente: 'paralelo' },
      { ...RESPUESTA_REAL[1], fechaActualizacion: 'ayer' },
      { ...RESPUESTA_REAL[1], fechaActualizacion: undefined },
    ]);
    assert.equal(validas.length, 1);
    assert.equal(validas[0].moneda, 'USD');
    assert.equal(descartadas.length, 9);
  });

  it('compra y venta inválidas pasan a null', () => {
    const { validas } = parsearCotizaciones([{ ...RESPUESTA_REAL[0], compra: -1, venta: 'x' }]);
    assert.equal(validas[0].compra, null);
    assert.equal(validas[0].venta, null);
  });

  it('acepta compra y venta numéricas cuando la API las trae', () => {
    const { validas } = parsearCotizaciones([{ ...RESPUESTA_REAL[0], compra: 930, venta: 940 }]);
    assert.equal(validas[0].compra, 930);
    assert.equal(validas[0].venta, 940);
  });
});

describe('seleccionarTasa', () => {
  const t = (promedio: number, iso: string, fuente: 'oficial' | 'personalizada') => ({
    promedio,
    vigenteDesde: new Date(iso),
    fuente,
  });
  const oficiales = [t(900, '2026-12-01T04:00:00Z', 'oficial'), t(935, '2026-12-04T04:00:00Z', 'oficial')];
  const personalizadas = [t(1000, '2026-12-02T04:00:00Z', 'personalizada'), t(1010, '2026-12-05T04:00:00Z', 'personalizada')];

  it('BCV: la última vigente a la fecha', () => {
    const r = seleccionarTasa({ tipoTasa: 'bcv', oficiales, personalizadas, enFecha: new Date('2026-12-06T12:00:00Z') });
    assert.equal(r?.promedio, 935);
  });

  it('personalizada: la última del club, ignorando la oficial', () => {
    const r = seleccionarTasa({ tipoTasa: 'personalizada', oficiales, personalizadas, enFecha: new Date('2026-12-06T12:00:00Z') });
    assert.equal(r?.promedio, 1010);
    assert.equal(r?.fuente, 'personalizada');
  });

  it('respeta la fecha pedida (no usa tasas futuras)', () => {
    const r = seleccionarTasa({ tipoTasa: 'bcv', oficiales, personalizadas, enFecha: new Date('2026-12-03T12:00:00Z') });
    assert.equal(r?.promedio, 900);
    const antes = seleccionarTasa({ tipoTasa: 'bcv', oficiales, personalizadas, enFecha: new Date('2026-11-01T00:00:00Z') });
    assert.equal(antes, null);
  });

  it('personalizada sin valores definidos devuelve null (no cae a la oficial en silencio)', () => {
    const r = seleccionarTasa({ tipoTasa: 'personalizada', oficiales, personalizadas: [], enFecha: new Date('2026-12-06T00:00:00Z') });
    assert.equal(r, null);
  });

  it('listas desordenadas funcionan igual', () => {
    const r = seleccionarTasa({ tipoTasa: 'bcv', oficiales: [...oficiales].reverse(), personalizadas, enFecha: new Date('2026-12-06T00:00:00Z') });
    assert.equal(r?.promedio, 935);
  });
});

describe('tasaDesactualizada', () => {
  const ahora = new Date('2026-12-10T15:00:00Z');
  it('hasta 3 días no se considera vieja', () => {
    assert.equal(tasaDesactualizada(new Date('2026-12-07T04:00:00Z'), ahora), false);
    assert.equal(tasaDesactualizada(new Date('2026-12-10T04:00:00Z'), ahora), false);
  });
  it('más de 3 días sí', () => {
    assert.equal(tasaDesactualizada(new Date('2026-12-06T04:00:00Z'), ahora), true);
  });
  it('sin tasa alguna está desactualizada', () => {
    assert.equal(tasaDesactualizada(null, ahora), true);
  });
  it('un fin de semana largo (viernes a lunes) no genera falsa alarma', () => {
    assert.equal(tasaDesactualizada(new Date('2026-12-04T04:00:00Z'), new Date('2026-12-07T20:00:00Z')), false);
  });
});

describe('debeSincronizarAhora (diaria en hora Venezuela, reintentos cada hora y revisión a las 6:00 p. m.)', () => {
  const vet = (hhmm: string, dia = '2026-12-07') => new Date(`${dia}T${hhmm}:00-04:00`);
  const vacio = { ultimaVigente: null, ultimoIntento: null };

  it('sin tasa oficial sincroniza a cualquier hora del día', () => {
    assert.equal(debeSincronizarAhora(vet('00:05'), vacio), true);
    assert.equal(debeSincronizarAhora(vet('08:30'), vacio), true);
    assert.equal(debeSincronizarAhora(vet('14:00'), vacio), true);
    assert.equal(debeSincronizarAhora(vet('21:00'), vacio), true);
  });

  it('si la última tasa es de un día anterior, sincroniza en el día aunque no sean las 9 p. m.', () => {
    const estado = { ultimaVigente: vet('00:00', '2026-12-04'), ultimoIntento: vet('23:00', '2026-12-06') };
    assert.equal(debeSincronizarAhora(vet('00:05', '2026-12-07'), estado), true);
    assert.equal(debeSincronizarAhora(vet('10:00', '2026-12-07'), estado), true);
  });

  it('si ya hay tasa vigente de hoy, no vuelve a consultar antes de las 6:00 p. m.', () => {
    const estado = { ultimaVigente: vet('00:00', '2026-12-07'), ultimoIntento: vet('08:00', '2026-12-07') };
    assert.equal(debeSincronizarAhora(vet('12:00', '2026-12-07'), estado), false);
    assert.equal(debeSincronizarAhora(vet('17:59', '2026-12-07'), estado), false);
  });

  it('ya con tasa de hoy, hace una revisión adicional desde las 6:00 p. m. y no la repite', () => {
    const antesTarde = { ultimaVigente: vet('00:00', '2026-12-07'), ultimoIntento: vet('08:00', '2026-12-07') };
    assert.equal(debeSincronizarAhora(vet('18:00', '2026-12-07'), antesTarde), true);

    const yaRevisoTarde = { ultimaVigente: vet('00:00', '2026-12-07'), ultimoIntento: vet('18:05', '2026-12-07') };
    assert.equal(debeSincronizarAhora(vet('21:00', '2026-12-07'), yaRevisoTarde), false);
  });

  it('sin novedad (p. ej. fin de semana), respeta 60 min entre intentos', () => {
    const estado = { ultimaVigente: vet('00:00', '2026-12-04'), ultimoIntento: vet('10:00', '2026-12-05') };
    assert.equal(debeSincronizarAhora(vet('10:30', '2026-12-05'), estado), false);
    assert.equal(debeSincronizarAhora(vet('10:59', '2026-12-05'), estado), false);
    assert.equal(debeSincronizarAhora(vet('11:00', '2026-12-05'), estado), true);
  });

  it('un intento de ayer a las 23:50 respeta igualmente los 60 min si aún no pasan', () => {
    const estado = { ultimaVigente: vet('00:00', '2026-12-04'), ultimoIntento: vet('23:50', '2026-12-06') };
    assert.equal(debeSincronizarAhora(vet('00:10', '2026-12-07'), estado), false);
    assert.equal(debeSincronizarAhora(vet('00:50', '2026-12-07'), estado), true);
  });
});

describe('necesitaSincronizacionInicial', () => {
  it('tabla vacía: sí', () => assert.equal(necesitaSincronizacionInicial(null), true));
  it('con datos existentes: depende del tick diario', () => assert.equal(necesitaSincronizacionInicial(new Date('2026-12-10T04:00:00Z')), false));
});

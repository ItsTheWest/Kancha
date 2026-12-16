import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calcularVencimiento,
  clavePeriodo,
  diaSemanaISO,
  esFechaValida,
  fechaCaracas,
  minutosCaracas,
  periodoAEmitir,
  semanaISO,
  sumarDias,
  ultimoDiaDelMes,
} from './periodos';

describe('fechas en hora de Venezuela', () => {
  it('UTC-4: las 02:00 UTC siguen siendo el día anterior en Caracas', () => {
    assert.equal(fechaCaracas(new Date('2026-12-05T02:00:00Z')), '2026-12-04');
    assert.equal(fechaCaracas(new Date('2026-12-05T04:00:00Z')), '2026-12-05');
  });

  it('minutos desde medianoche', () => {
    assert.equal(minutosCaracas(new Date('2026-12-05T01:00:00Z')), 21 * 60); // 21:00 VET
    assert.equal(minutosCaracas(new Date('2026-12-05T04:00:00Z')), 0);
    assert.equal(minutosCaracas(new Date('2026-12-05T03:59:00Z')), 23 * 60 + 59);
  });

  it('utilidades de calendario', () => {
    assert.equal(ultimoDiaDelMes(2026, 2), 28);
    assert.equal(ultimoDiaDelMes(2028, 2), 29);
    assert.equal(sumarDias('2026-12-30', 3), '2027-01-02');
    assert.equal(sumarDias('2026-03-01', -1), '2026-02-28');
    assert.equal(diaSemanaISO('2026-12-07'), 1); // lunes
    assert.equal(diaSemanaISO('2026-12-06'), 7); // domingo
  });

  it('semana ISO en los bordes del año', () => {
    assert.deepEqual(semanaISO('2026-01-01'), { anio: 2026, semana: 1 });
    assert.deepEqual(semanaISO('2027-01-01'), { anio: 2026, semana: 53 });
    assert.deepEqual(semanaISO('2024-12-30'), { anio: 2025, semana: 1 });
  });

  it('esFechaValida distingue fechas reales de imposibles', () => {
    assert.equal(esFechaValida('2026-12-31'), true);
    assert.equal(esFechaValida('2028-02-29'), true);
    for (const mala of ['2026-02-29', '2026-02-31', '2026-13-01', '2026-00-10', '2026-12-32', '26-01-01', 'hoy', '', null, undefined, 20261201]) {
      assert.equal(esFechaValida(mala), false, String(mala));
    }
  });

  it('rechaza fechas inexistentes', () => {
    assert.throws(() => sumarDias('2026-02-30', 1));
    assert.throws(() => clavePeriodo('mensual', 'hoy'));
  });
});

describe('clavePeriodo', () => {
  it('una clave por frecuencia', () => {
    assert.equal(clavePeriodo('mensual', '2026-12-15'), '2026-12');
    assert.equal(clavePeriodo('semanal', '2026-12-07'), '2026-W50');
    assert.equal(clavePeriodo('trimestral', '2026-05-01'), '2026-T2');
    assert.equal(clavePeriodo('trimestral', '2026-12-31'), '2026-T4');
    assert.equal(clavePeriodo('anual', '2026-06-01'), '2026');
    assert.equal(clavePeriodo('unico', '2026-06-01'), 'unico');
  });

  it('mismo periodo para cualquier día del mes (idempotencia)', () => {
    assert.equal(clavePeriodo('mensual', '2026-12-01'), clavePeriodo('mensual', '2026-12-31'));
    assert.notEqual(clavePeriodo('mensual', '2026-11-30'), clavePeriodo('mensual', '2026-12-01'));
  });
});

describe('periodoAEmitir', () => {
  it('mensual: no antes del día de emisión, sí desde ese día (con recuperación)', () => {
    const c = { frecuencia: 'mensual' as const, diaEmision: 5 };
    assert.equal(periodoAEmitir(c, '2026-12-04'), null);
    assert.deepEqual(periodoAEmitir(c, '2026-12-05'), { clave: '2026-12', emitidoEn: '2026-12-05' });
    // el servidor estuvo apagado y se corre el día 20: se emite el periodo en curso
    assert.deepEqual(periodoAEmitir(c, '2026-12-20'), { clave: '2026-12', emitidoEn: '2026-12-05' });
  });

  it('mensual: día 31 se ajusta al fin de mes', () => {
    const c = { frecuencia: 'mensual' as const, diaEmision: 31 };
    assert.equal(periodoAEmitir(c, '2026-02-27'), null);
    assert.deepEqual(periodoAEmitir(c, '2026-02-28'), { clave: '2026-02', emitidoEn: '2026-02-28' });
    assert.deepEqual(periodoAEmitir(c, '2028-02-29'), { clave: '2028-02', emitidoEn: '2028-02-29' });
  });

  it('mensual: sin día configurado usa el 1', () => {
    assert.deepEqual(periodoAEmitir({ frecuencia: 'mensual', diaEmision: null }, '2026-12-01'), {
      clave: '2026-12',
      emitidoEn: '2026-12-01',
    });
  });

  it('semanal: desde el día de la semana indicado', () => {
    const c = { frecuencia: 'semanal' as const, diaEmision: 3 }; // miércoles
    assert.equal(periodoAEmitir(c, '2026-12-08'), null); // martes
    assert.deepEqual(periodoAEmitir(c, '2026-12-09'), { clave: '2026-W50', emitidoEn: '2026-12-09' });
    assert.deepEqual(periodoAEmitir(c, '2026-12-13'), { clave: '2026-W50', emitidoEn: '2026-12-09' });
  });

  it('semanal: dia fuera de rango se acota a 1..7', () => {
    assert.deepEqual(periodoAEmitir({ frecuencia: 'semanal', diaEmision: 20 }, '2026-12-13'), {
      clave: '2026-W50',
      emitidoEn: '2026-12-13',
    });
  });

  it('trimestral: se emite en el primer mes del trimestre y se recupera en los siguientes', () => {
    const c = { frecuencia: 'trimestral' as const, diaEmision: 10 };
    assert.equal(periodoAEmitir(c, '2026-04-09'), null);
    assert.deepEqual(periodoAEmitir(c, '2026-04-10'), { clave: '2026-T2', emitidoEn: '2026-04-10' });
    assert.deepEqual(periodoAEmitir(c, '2026-06-30'), { clave: '2026-T2', emitidoEn: '2026-04-10' });
  });

  it('anual: una vez al año', () => {
    const c = { frecuencia: 'anual' as const, diaEmision: 15 };
    assert.equal(periodoAEmitir(c, '2026-01-14'), null);
    assert.deepEqual(periodoAEmitir(c, '2026-01-15'), { clave: '2026', emitidoEn: '2026-01-15' });
    assert.deepEqual(periodoAEmitir(c, '2026-11-02'), { clave: '2026', emitidoEn: '2026-01-15' });
  });

  it('único: nunca se emite automáticamente', () => {
    assert.equal(periodoAEmitir({ frecuencia: 'unico', diaEmision: 1 }, '2026-12-01'), null);
  });
});

describe('calcularVencimiento', () => {
  it('ninguno o sin valor: no vence', () => {
    assert.equal(calcularVencimiento('ninguno', null, '2026-12-01'), null);
    assert.equal(calcularVencimiento('ninguno', 5, '2026-12-01'), null);
    assert.equal(calcularVencimiento('dia_fijo', null, '2026-12-01'), null);
  });

  it('día fijo dentro del mismo mes', () => {
    assert.equal(calcularVencimiento('dia_fijo', 5, '2026-12-01'), '2026-12-05');
    assert.equal(calcularVencimiento('dia_fijo', 5, '2026-12-05'), '2026-12-05');
  });

  it('día fijo ya pasado: pasa al mes siguiente (incluye cambio de año)', () => {
    assert.equal(calcularVencimiento('dia_fijo', 5, '2026-12-10'), '2027-01-05');
    assert.equal(calcularVencimiento('dia_fijo', 5, '2026-03-10'), '2026-04-05');
  });

  it('día fijo se ajusta al fin de mes', () => {
    assert.equal(calcularVencimiento('dia_fijo', 31, '2026-02-10'), '2026-02-28');
    assert.equal(calcularVencimiento('dia_fijo', 30, '2026-01-31'), '2026-02-28');
  });

  it('N días después de emitir', () => {
    assert.equal(calcularVencimiento('dias_despues', 15, '2026-12-20'), '2027-01-04');
    assert.equal(calcularVencimiento('dias_despues', 0, '2026-12-20'), '2026-12-20');
  });

  it('fecha específica (fecha_fija)', () => {
    assert.equal(calcularVencimiento('fecha_fija', null, '2026-12-07', '2026-12-20'), '2026-12-20');
    assert.equal(calcularVencimiento('fecha_fija', null, '2026-12-07', null), null);
    assert.equal(calcularVencimiento('fecha_fija', null, '2026-12-07', '2026-02-31'), null);
  });
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calcularMontoCargo,
  estaVencido,
  estadoDeCargo,
  repartirPago,
  saldoDeCargo,
  validarAplicaciones,
  type CargoAbierto,
} from './cargos';
import { ErrorDominio } from './dinero';

describe('calcularMontoCargo', () => {
  it('sin descuento', () => {
    assert.deepEqual(calcularMontoCargo(30), { bruto: 30, descuento: 0, neto: 30 });
    assert.deepEqual(calcularMontoCargo(30, { tipo: 'ninguno', valor: 50 }), { bruto: 30, descuento: 0, neto: 30 });
  });

  it('beca por porcentaje', () => {
    assert.deepEqual(calcularMontoCargo(30, { tipo: 'porcentaje', valor: 50 }), { bruto: 30, descuento: 15, neto: 15 });
    assert.deepEqual(calcularMontoCargo(33.33, { tipo: 'porcentaje', valor: 10 }), { bruto: 33.33, descuento: 3.33, neto: 30 });
  });

  it('descuento por monto fijo', () => {
    assert.deepEqual(calcularMontoCargo(30, { tipo: 'monto', valor: 12.5 }), { bruto: 30, descuento: 12.5, neto: 17.5 });
  });

  it('beca del 100% o descuento mayor al monto deja neto 0 (no genera cargo)', () => {
    assert.equal(calcularMontoCargo(30, { tipo: 'porcentaje', valor: 100 }).neto, 0);
    assert.equal(calcularMontoCargo(30, { tipo: 'monto', valor: 99 }).neto, 0);
  });

  it('monto especial: reemplaza al del concepto, sea mayor o menor', () => {
    assert.deepEqual(calcularMontoCargo(30, { tipo: 'fijo', valor: 45 }), { bruto: 45, descuento: 0, neto: 45 });
    assert.deepEqual(calcularMontoCargo(30, { tipo: 'fijo', valor: 20.5 }), { bruto: 20.5, descuento: 0, neto: 20.5 });
  });

  it('monto especial inválido (cero o negativo) no genera cargo', () => {
    assert.equal(calcularMontoCargo(30, { tipo: 'fijo', valor: 0 }).neto, 0);
    assert.equal(calcularMontoCargo(30, { tipo: 'fijo', valor: -10 }).neto, 0);
  });

  it('descuentos negativos o porcentajes absurdos se acotan', () => {
    assert.equal(calcularMontoCargo(30, { tipo: 'monto', valor: -5 }).descuento, 0);
    assert.equal(calcularMontoCargo(30, { tipo: 'porcentaje', valor: 500 }).neto, 0);
  });
});

describe('estado del cargo', () => {
  it('pendiente, parcial y pagado', () => {
    assert.equal(estadoDeCargo(30, 0), 'pendiente');
    assert.equal(estadoDeCargo(30, 0.01), 'parcial');
    assert.equal(estadoDeCargo(30, 29.99), 'parcial');
    assert.equal(estadoDeCargo(30, 30), 'pagado');
  });

  it('anulado manda sobre todo', () => {
    assert.equal(estadoDeCargo(30, 30, true), 'anulado');
    assert.equal(estadoDeCargo(30, 0, true), 'anulado');
  });

  it('saldo nunca es negativo', () => {
    assert.equal(saldoDeCargo(30, 10), 20);
    assert.equal(saldoDeCargo(30, 30), 0);
    assert.equal(saldoDeCargo(30, 31), 0);
  });
});

describe('vencimiento calculado', () => {
  const hoy = '2026-12-10';
  it('vence solo con fecha, saldo y estado abierto', () => {
    assert.equal(estaVencido('pendiente', '2026-12-05', hoy), true);
    assert.equal(estaVencido('parcial', '2026-12-05', hoy), true);
  });
  it('el mismo día de vencimiento todavía no está vencido', () => {
    assert.equal(estaVencido('pendiente', '2026-12-10', hoy), false);
    assert.equal(estaVencido('pendiente', '2026-12-11', hoy), false);
  });
  it('sin fecha de vencimiento nunca vence', () => {
    assert.equal(estaVencido('pendiente', null, hoy), false);
    assert.equal(estaVencido('parcial', null, '2099-01-01'), false);
  });
  it('pagado o anulado no vencen', () => {
    assert.equal(estaVencido('pagado', '2026-01-01', hoy), false);
    assert.equal(estaVencido('anulado', '2026-01-01', hoy), false);
  });
});

describe('repartirPago', () => {
  const cargos: CargoAbierto[] = [
    { id: 'dic', saldo: 30, emitidoEn: '2026-12-01', fechaVencimiento: '2026-12-05' },
    { id: 'oct', saldo: 30, emitidoEn: '2026-10-01', fechaVencimiento: '2026-10-05' },
    { id: 'nov', saldo: 30, emitidoEn: '2026-11-01', fechaVencimiento: '2026-11-05' },
  ];

  it('cubre primero el cargo más antiguo', () => {
    const r = repartirPago(30, cargos);
    assert.deepEqual(r.aplicaciones, [{ cargoId: 'oct', monto: 30 }]);
    assert.equal(r.sobrante, 0);
  });

  it('un pago parcial deja saldo en el cargo más antiguo', () => {
    const r = repartirPago(12.5, cargos);
    assert.deepEqual(r.aplicaciones, [{ cargoId: 'oct', monto: 12.5 }]);
    assert.equal(r.sobrante, 0);
  });

  it('un pago grande se reparte entre varios cargos', () => {
    const r = repartirPago(75, cargos);
    assert.deepEqual(r.aplicaciones, [
      { cargoId: 'oct', monto: 30 },
      { cargoId: 'nov', monto: 30 },
      { cargoId: 'dic', monto: 15 },
    ]);
    assert.equal(r.sobrante, 0);
  });

  it('respeta los cargos sugeridos por el jugador antes que la antigüedad', () => {
    const r = repartirPago(30, cargos, ['dic']);
    assert.deepEqual(r.aplicaciones, [{ cargoId: 'dic', monto: 30 }]);
  });

  it('sugeridos inexistentes se ignoran', () => {
    const r = repartirPago(10, cargos, ['no-existe']);
    assert.deepEqual(r.aplicaciones, [{ cargoId: 'oct', monto: 10 }]);
  });

  it('un cargo sin vencimiento se ordena por emisión', () => {
    const r = repartirPago(5, [
      { id: 'b', saldo: 10, emitidoEn: '2026-12-02', fechaVencimiento: null },
      { id: 'a', saldo: 10, emitidoEn: '2026-12-01', fechaVencimiento: null },
    ]);
    assert.deepEqual(r.aplicaciones, [{ cargoId: 'a', monto: 5 }]);
  });

  it('sobrepago: devuelve el sobrante sin inventar aplicaciones', () => {
    const r = repartirPago(100, cargos);
    assert.equal(r.aplicaciones.reduce((s, a) => s + a.monto, 0), 90);
    assert.equal(r.sobrante, 10);
  });

  it('sin cargos abiertos todo es sobrante', () => {
    assert.deepEqual(repartirPago(10, []), { aplicaciones: [], sobrante: 10 });
  });

  it('ignora cargos sin saldo y no pierde centavos', () => {
    const r = repartirPago(0.3, [
      { id: 'x', saldo: 0, emitidoEn: '2026-01-01', fechaVencimiento: null },
      { id: 'y', saldo: 0.1, emitidoEn: '2026-01-02', fechaVencimiento: null },
      { id: 'z', saldo: 0.2, emitidoEn: '2026-01-03', fechaVencimiento: null },
    ]);
    assert.deepEqual(r.aplicaciones, [
      { cargoId: 'y', monto: 0.1 },
      { cargoId: 'z', monto: 0.2 },
    ]);
    assert.equal(r.sobrante, 0);
  });
});

describe('validarAplicaciones (reparto manual del tesorero)', () => {
  const saldos = new Map([
    ['a', 30],
    ['b', 10],
  ]);
  const codigo = (fn: () => void) => {
    try {
      fn();
    } catch (e) {
      return e instanceof ErrorDominio ? e.codigo : 'otro';
    }
    return null;
  };

  it('acepta un reparto válido', () => {
    assert.equal(
      codigo(() => validarAplicaciones(25, [{ cargoId: 'a', monto: 15 }, { cargoId: 'b', monto: 10 }], saldos)),
      null,
    );
  });
  it('rechaza reparto vacío', () => {
    assert.equal(codigo(() => validarAplicaciones(10, [], saldos)), 'aplicaciones_vacias');
  });
  it('rechaza cargos duplicados', () => {
    assert.equal(
      codigo(() => validarAplicaciones(10, [{ cargoId: 'a', monto: 5 }, { cargoId: 'a', monto: 5 }], saldos)),
      'cargo_duplicado',
    );
  });
  it('rechaza montos cero o negativos', () => {
    assert.equal(codigo(() => validarAplicaciones(10, [{ cargoId: 'a', monto: 0 }], saldos)), 'monto_aplicado_invalido');
    assert.equal(codigo(() => validarAplicaciones(10, [{ cargoId: 'a', monto: -1 }], saldos)), 'monto_aplicado_invalido');
  });
  it('rechaza cargos que no son del jugador o ya están cerrados', () => {
    assert.equal(codigo(() => validarAplicaciones(5, [{ cargoId: 'zzz', monto: 5 }], saldos)), 'cargo_no_disponible');
  });
  it('rechaza exceder el saldo de un cargo', () => {
    assert.equal(codigo(() => validarAplicaciones(11, [{ cargoId: 'b', monto: 11 }], saldos)), 'excede_saldo_del_cargo');
  });
  it('rechaza si el reparto no suma exactamente el pago', () => {
    assert.equal(codigo(() => validarAplicaciones(20, [{ cargoId: 'a', monto: 15 }], saldos)), 'reparto_no_coincide_con_el_pago');
    assert.equal(codigo(() => validarAplicaciones(10, [{ cargoId: 'a', monto: 15 }], saldos)), 'reparto_no_coincide_con_el_pago');
  });
});

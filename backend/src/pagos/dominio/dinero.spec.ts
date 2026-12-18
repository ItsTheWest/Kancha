import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ErrorDominio,
  aBolivares,
  aCentimos,
  aMonedaBase,
  aNumero,
  redondear,
  restar,
  sumar,
  tasaDePago,
} from './dinero';

describe('aritmética monetaria', () => {
  it('redondea a 2 decimales sin errores de coma flotante', () => {
    assert.equal(redondear(1.005), 1.01);
    assert.equal(redondear(2.675), 2.68);
    assert.equal(redondear(0.1 + 0.2), 0.3);
    assert.equal(redondear(-1.005), -1.01);
    assert.equal(redondear(10), 10);
  });

  it('suma y resta exactas en centavos', () => {
    assert.equal(sumar(0.1, 0.2), 0.3);
    assert.equal(sumar(19.99, 0.01), 20);
    assert.equal(restar(10, 0.01), 9.99);
    assert.equal(restar(0.3, 0.1), 0.2);
  });

  it('aCentimos devuelve enteros', () => {
    assert.equal(aCentimos(19.99), 1999);
    assert.equal(aCentimos(0.1 + 0.2), 30);
  });

  it('aNumero tolera strings de numeric, nulos y basura', () => {
    assert.equal(aNumero('12.50'), 12.5);
    assert.equal(aNumero(null), 0);
    assert.equal(aNumero(undefined), 0);
    assert.equal(aNumero(''), 0);
    assert.equal(aNumero('abc'), 0);
    assert.equal(aNumero(7), 7);
  });
});

describe('tasaDePago', () => {
  const oficiales = { USD: 935.4819, EUR: 1012.0698 };

  it('misma moneda: tasa 1', () => {
    assert.equal(tasaDePago({ monedaPago: 'USD', monedaBase: 'USD', tasaBaseEnBs: null, oficiales: {} }), 1);
    assert.equal(tasaDePago({ monedaPago: 'EUR', monedaBase: 'EUR', tasaBaseEnBs: null, oficiales: {} }), 1);
  });

  it('bolívares: usa la tasa de la moneda base del club (BCV o personalizada)', () => {
    assert.equal(tasaDePago({ monedaPago: 'VES', monedaBase: 'USD', tasaBaseEnBs: 950, oficiales }), 950);
  });

  it('bolívares sin tasa disponible falla con código claro', () => {
    assert.throws(
      () => tasaDePago({ monedaPago: 'VES', monedaBase: 'USD', tasaBaseEnBs: null, oficiales }),
      (e: unknown) => e instanceof ErrorDominio && e.codigo === 'sin_tasa_disponible',
    );
    assert.throws(
      () => tasaDePago({ monedaPago: 'VES', monedaBase: 'USD', tasaBaseEnBs: 0, oficiales }),
      ErrorDominio,
    );
  });

  it('otra divisa: cruce entre tasas oficiales (USD pagado a un club en EUR)', () => {
    const tasa = tasaDePago({ monedaPago: 'USD', monedaBase: 'EUR', tasaBaseEnBs: 1100, oficiales });
    assert.ok(Math.abs(tasa - 1012.0698 / 935.4819) < 1e-9);
    // 1 EUR vale más que 1 USD: 100 USD son menos de 100 EUR
    assert.equal(aMonedaBase(108.19, tasa), 100);
    assert.ok(aMonedaBase(100, tasa) < 100);
  });

  it('cruce sin tasas oficiales falla', () => {
    assert.throws(
      () => tasaDePago({ monedaPago: 'USD', monedaBase: 'EUR', tasaBaseEnBs: null, oficiales: { EUR: 1000 } }),
      ErrorDominio,
    );
  });
});

describe('conversiones', () => {
  it('bolívares a moneda base', () => {
    assert.equal(aMonedaBase(9354.82, 935.4819), 10);
    assert.equal(aMonedaBase(4677.41, 935.4819), 5);
  });

  it('pago en la misma moneda no se altera', () => {
    assert.equal(aMonedaBase(25.5, 1), 25.5);
  });

  it('rechaza tasas y montos inválidos', () => {
    for (const tasa of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.throws(() => aMonedaBase(10, tasa), ErrorDominio);
    }
    for (const monto of [0, -5, Number.NaN]) {
      assert.throws(() => aMonedaBase(monto, 1), ErrorDominio);
    }
  });

  it('base a bolívares', () => {
    assert.equal(aBolivares(10, 935.4819), 9354.82);
    assert.throws(() => aBolivares(10, 0), ErrorDominio);
  });
});

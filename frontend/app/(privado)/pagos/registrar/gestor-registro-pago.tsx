'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MiembroPlantilla } from '../../../../lib/api';
import { soloDecimal } from '../../../../lib/datos-personales';
import {
  ETIQUETA_FRECUENCIA,
  ETIQUETA_METODO,
  convertirABase,
  convertirDesdeBase,
  formatearFechaCorta,
  formatearMonto,
  formatearPeriodoCargo,
  formatearTasa,
  hoyCaracas,
  simularRepartoCargos,
  type CargoPago,
  type ConceptoPago,
  type Frecuencia,
  type MetodoPago,
  type MonedaPago,
  type ResumenTasas,
} from '../../../../lib/pagos';
import { consultarCargosAction, registrarPagoAction } from '../../../acciones/pagos';
import { BotonDeportivo } from '../../../componentes/ui/boton-deportivo';
import { SelectorFecha } from '../../../componentes/ui/selector-fecha';
import { SelectorPersonalizado } from '../../../componentes/ui/selector-personalizado';
import { ContenedorCarga, Skeleton } from '../../../componentes/ui/skeleton';
import { useToast } from '../../../componentes/ui/toast-deportivo';

interface Props {
  clubId: string;
  jugadores: MiembroPlantilla[];
  conceptos: ConceptoPago[];
  tasas: ResumenTasas | null;
  jugadorIdInicial: string;
  cargosIniciales: CargoPago[];
}

type FiltroEstadoCargo = 'todos' | 'abiertos' | 'pagados';

const TAMANO_MAXIMO = 7 * 1024 * 1024;
const ORDEN_FRECUENCIA: Record<Frecuencia, number> = {
  mensual: 1,
  semanal: 2,
  trimestral: 3,
  anual: 4,
  unico: 5,
};

function aBase64(archivo: File): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result).split(',')[1] ?? '');
    lector.onerror = () => rechazar(lector.error);
    lector.readAsDataURL(archivo);
  });
}

function esCargoAbierto(c: CargoPago): boolean {
  return c.estado === 'pendiente' || c.estado === 'parcial';
}

function formatearParaInput(n: number): string {
  return n.toFixed(2).replace('.', ',');
}

export function GestorRegistroPago({
  clubId,
  jugadores,
  conceptos,
  tasas,
  jugadorIdInicial,
  cargosIniciales,
}: Props) {
  const { mostrarToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const peticionRef = useRef(0);

  const [miembroId, setMiembroId] = useState(jugadorIdInicial);
  const [cargos, setCargos] = useState<CargoPago[]>(() => cargosIniciales.filter((c) => c.estado !== 'anulado'));
  const [cargandoCargos, setCargandoCargos] = useState(false);
  const [errorCargos, setErrorCargos] = useState<string | null>(null);

  const [filtroEstado, setFiltroEstado] = useState<FiltroEstadoCargo>('todos');
  const [filtroConcepto, setFiltroConcepto] = useState('todos');
  const [seleccionados, setSeleccionados] = useState<string[]>([]);
  const [montoSincronizado, setMontoSincronizado] = useState(true);

  const [metodo, setMetodo] = useState<MetodoPago>('pago_movil');
  const [monedaPago, setMonedaPago] = useState<MonedaPago>('VES');
  const [monto, setMonto] = useState('');
  const [referencia, setReferencia] = useState('');
  const [fecha, setFecha] = useState(hoyCaracas());
  const [notas, setNotas] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [aprobar, setAprobar] = useState(true);
  const [tasaManual, setTasaManual] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const monedaBase = tasas?.monedaCobro ?? 'USD';
  const anioActual = Number(hoyCaracas().slice(0, 4));

  const conceptosPorId = useMemo(() => {
    const mapa = new Map<string, ConceptoPago>();
    conceptos.forEach((c) => mapa.set(c.id, c));
    return mapa;
  }, [conceptos]);

  const frecuenciaDe = useCallback(
    (c: CargoPago): Frecuencia => c.conceptoFrecuencia ?? conceptosPorId.get(c.conceptoId)?.frecuencia ?? 'unico',
    [conceptosPorId],
  );

  const cargarCargosJugador = useCallback(
    async (idJugador: string) => {
      const peticionId = ++peticionRef.current;
      if (!idJugador) {
        setCargos([]);
        setCargandoCargos(false);
        setErrorCargos(null);
        return;
      }
      setCargandoCargos(true);
      setErrorCargos(null);
      const res = await consultarCargosAction(clubId, { miembroId: idJugador, porPagina: 100 });
      if (peticionId !== peticionRef.current) return;
      setCargandoCargos(false);
      if (!res.ok) {
        setErrorCargos(res.error);
        setCargos([]);
        return;
      }
      setCargos(res.datos.items.filter((c) => c.estado !== 'anulado'));
    },
    [clubId],
  );

  const cambiarJugador = useCallback(
    (nuevoId: string) => {
      setMiembroId(nuevoId);
      setSeleccionados([]);
      setMonto('');
      setMontoSincronizado(true);
      setFiltroEstado('todos');
      setFiltroConcepto('todos');
      setError(null);
      void cargarCargosJugador(nuevoId);
    },
    [cargarCargosJugador],
  );

  const tasaManualNumero = useMemo(
    () => (tasaManual.trim() ? Number(tasaManual.replace(',', '.')) : undefined),
    [tasaManual],
  );

  const oficiales = useMemo(
    () => ({ USD: tasas?.oficiales.USD?.promedio ?? null, EUR: tasas?.oficiales.EUR?.promedio ?? null }),
    [tasas],
  );

  const sumaSeleccionadaBase = useMemo(() => {
    if (seleccionados.length === 0) return 0;
    const elegidos = new Set(seleccionados);
    const cent = cargos
      .filter((c) => elegidos.has(c.id) && esCargoAbierto(c))
      .reduce((s, c) => s + Math.round(c.saldoBase * 100), 0);
    return cent / 100;
  }, [cargos, seleccionados]);

  // Cuando hay periodos seleccionados y el monto está sincronizado, recalcula al cambiar moneda o tasa.
  useEffect(() => {
    if (!montoSincronizado || seleccionados.length === 0 || sumaSeleccionadaBase <= 0) return;
    const convertido = convertirDesdeBase({
      montoBase: sumaSeleccionadaBase,
      monedaPago,
      monedaBase,
      tasaBaseEnBs: tasas?.tasaVigente?.promedio ?? null,
      oficiales,
      tasaManual: tasaManualNumero,
    });
    if (convertido !== null) setMonto(formatearParaInput(convertido));
  }, [montoSincronizado, seleccionados, sumaSeleccionadaBase, monedaPago, monedaBase, tasas, oficiales, tasaManualNumero]);

  function alternarCargo(cargo: CargoPago) {
    if (!esCargoAbierto(cargo)) return;
    setSeleccionados((prev) => {
      const existe = prev.includes(cargo.id);
      const siguiente = existe ? prev.filter((id) => id !== cargo.id) : [...prev, cargo.id];
      if (siguiente.length === 0 && montoSincronizado) {
        setMonto('');
      }
      return siguiente;
    });
  }

  function seleccionarTodosAbiertos() {
    const ids = cargos.filter(esCargoAbierto).map((c) => c.id);
    if (ids.length === 0) return;
    setMontoSincronizado(true);
    setSeleccionados(ids);
  }

  function limpiarSeleccion() {
    setSeleccionados([]);
    if (montoSincronizado) setMonto('');
  }

  function igualarMontoASeleccion() {
    if (sumaSeleccionadaBase <= 0) return;
    const convertido = convertirDesdeBase({
      montoBase: sumaSeleccionadaBase,
      monedaPago,
      monedaBase,
      tasaBaseEnBs: tasas?.tasaVigente?.promedio ?? null,
      oficiales,
      tasaManual: tasaManualNumero,
    });
    if (convertido !== null) {
      setMontoSincronizado(true);
      setMonto(formatearParaInput(convertido));
    }
  }

  const jugadorActual = useMemo(() => jugadores.find((j) => j.id === miembroId) ?? null, [jugadores, miembroId]);

  const numero = Number(monto.replace(',', '.'));
  const vista = useMemo(
    () =>
      convertirABase({
        monto: numero,
        monedaPago,
        monedaBase,
        tasaBaseEnBs: tasas?.tasaVigente?.promedio ?? null,
        oficiales,
        tasaManual: tasaManualNumero,
      }),
    [numero, monedaPago, monedaBase, tasas, oficiales, tasaManualNumero],
  );

  const resumenJugador = useMemo(() => {
    let pagadoCent = 0;
    let pendienteCent = 0;
    let vencidoCent = 0;
    let cantPagados = 0;
    let cantParciales = 0;
    let cantPendientes = 0;
    let cantVencidos = 0;

    for (const c of cargos) {
      pagadoCent += Math.round(c.montoPagadoBase * 100);
      if (c.estado === 'pagado') {
        cantPagados += 1;
      } else if (esCargoAbierto(c)) {
        const saldoCent = Math.round(c.saldoBase * 100);
        pendienteCent += saldoCent;
        if (c.estado === 'parcial') cantParciales += 1;
        else cantPendientes += 1;
        if (c.vencido) {
          vencidoCent += saldoCent;
          cantVencidos += 1;
        }
      }
    }
    return {
      totalPagado: pagadoCent / 100,
      totalDeuda: pendienteCent / 100,
      totalVencido: vencidoCent / 100,
      cantPagados,
      cantParciales,
      cantPendientes,
      cantVencidos,
      cantAbiertos: cantParciales + cantPendientes,
    };
  }, [cargos]);

  const previewReparto = useMemo(() => {
    if (!vista || vista.montoBase <= 0 || cargos.length === 0) {
      return { aplicaciones: {} as Record<string, number>, sobrante: 0 };
    }
    return simularRepartoCargos(vista.montoBase, cargos, seleccionados);
  }, [vista, cargos, seleccionados]);

  const resumenPreview = useMemo(() => {
    const entries = Object.entries(previewReparto.aplicaciones);
    if (entries.length === 0) return null;
    let completos = 0;
    let parciales = 0;
    for (const [cargoId, aplicado] of entries) {
      const c = cargos.find((x) => x.id === cargoId);
      if (!c) continue;
      if (Math.round(aplicado * 100) >= Math.round(c.saldoBase * 100)) completos += 1;
      else parciales += 1;
    }
    return { completos, parciales, excede: previewReparto.sobrante > 0 };
  }, [previewReparto, cargos]);

  const conceptosPresentes = useMemo(() => {
    const porId = new Map<string, { conceptoId: string; nombre: string; frecuencia: Frecuencia }>();
    for (const c of cargos) {
      if (!porId.has(c.conceptoId)) {
        porId.set(c.conceptoId, {
          conceptoId: c.conceptoId,
          nombre: c.conceptoNombre,
          frecuencia: frecuenciaDe(c),
        });
      }
    }
    return [...porId.values()].sort(
      (a, b) => ORDEN_FRECUENCIA[a.frecuencia] - ORDEN_FRECUENCIA[b.frecuencia] || a.nombre.localeCompare(b.nombre),
    );
  }, [cargos, frecuenciaDe]);

  const grupos = useMemo(() => {
    const filtrados = cargos.filter((c) => {
      if (filtroEstado === 'abiertos' && !esCargoAbierto(c)) return false;
      if (filtroEstado === 'pagados' && c.estado !== 'pagado') return false;
      if (filtroConcepto !== 'todos' && c.conceptoId !== filtroConcepto) return false;
      return true;
    });

    const porConcepto = new Map<
      string,
      { conceptoId: string; nombre: string; frecuencia: Frecuencia; items: CargoPago[] }
    >();

    for (const c of filtrados) {
      const frec = frecuenciaDe(c);
      const existente = porConcepto.get(c.conceptoId);
      if (existente) {
        existente.items.push(c);
      } else {
        porConcepto.set(c.conceptoId, {
          conceptoId: c.conceptoId,
          nombre: c.conceptoNombre,
          frecuencia: frec,
          items: [c],
        });
      }
    }

    const lista = [...porConcepto.values()];
    lista.sort((a, b) => ORDEN_FRECUENCIA[a.frecuencia] - ORDEN_FRECUENCIA[b.frecuencia] || a.nombre.localeCompare(b.nombre));
    for (const g of lista) {
      g.items.sort((a, b) => {
        if (a.periodo !== b.periodo) return a.periodo < b.periodo ? -1 : 1;
        return a.emitidoEn < b.emitidoEn ? -1 : a.emitidoEn > b.emitidoEn ? 1 : 0;
      });
    }
    return lista;
  }, [cargos, filtroEstado, filtroConcepto, frecuenciaDe]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!miembroId) return setError('Elige el jugador que realizó el pago.');
    if (!(numero > 0)) return setError('Indica un monto mayor a cero.');
    if (archivo && archivo.size > TAMANO_MAXIMO) return setError('El comprobante supera los 7 MB.');
    if (['pago_movil', 'transferencia', 'zelle'].includes(metodo) && !referencia.trim()) {
      return setError('Indica el número de referencia del pago.');
    }

    setGuardando(true);
    try {
      const res = await registrarPagoAction(clubId, {
        miembroId,
        metodo,
        monedaPago,
        montoPagado: numero,
        referencia: referencia.trim() || undefined,
        fechaPago: fecha || undefined,
        cargoIds: seleccionados.length > 0 ? seleccionados : undefined,
        notas: notas.trim() || undefined,
        aprobar,
        tasaManual: monedaPago !== monedaBase && tasaManualNumero ? tasaManualNumero : undefined,
        comprobante: archivo
          ? { nombreArchivo: archivo.name, tipoMime: archivo.type, contenidoBase64: await aBase64(archivo) }
          : undefined,
      });
      if (!res.ok) return setError(res.error);

      mostrarToast({
        tipo: 'exito',
        titulo: res.datos.estado === 'aprobado' ? 'PAGO REGISTRADO Y APROBADO' : 'PAGO REGISTRADO',
        mensaje: `${res.datos.miembroNombre} · ${formatearMonto(res.datos.montoPagado, res.datos.monedaPago)}`,
      });

      setMonto('');
      setReferencia('');
      setNotas('');
      setArchivo(null);
      setTasaManual('');
      setSeleccionados([]);
      setMontoSincronizado(true);
      await cargarCargosJugador(miembroId);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="grid gap-3 lg:h-[calc(100dvh-104px-1.55rem)] lg:min-h-0 lg:grid-cols-[minmax(22rem,27rem)_minmax(0,1fr)] lg:overflow-hidden">
      {/* Lado izquierdo: contenedor fijo con scroll interno */}
      <aside className="kancha-panel kancha-panel--scroll-interno">
        <div className="mb-3 flex shrink-0 items-start justify-between gap-2">
          <div>
            <span className="kancha-panel__etiqueta">TESORERÍA</span>
            <h1 className="kancha-titulo-equipo kancha-panel__titulo">Registrar pago</h1>
          </div>
          <Link href="/pagos" className="boton boton-secundario boton-chico shrink-0">
            ← Volver
          </Link>
        </div>

        <form onSubmit={enviar} className="flex min-h-0 flex-1 flex-col" noValidate>
          <div className="kancha-scroll-interno kancha-scroll-interno--libre-movil formulario content-start pb-1">
            {error && (
              <div role="alert" className="border border-[#ef4444] bg-[rgba(239,68,68,0.1)] px-3 py-2 text-sm text-[#ef4444]">
                {error}
              </div>
            )}

            <label>
              Jugador *
              <SelectorPersonalizado
                ariaLabel="Jugador"
                valor={miembroId}
                alCambiar={cambiarJugador}
                placeholder="Elige un jugador…"
                buscable
                placeholderBusqueda="Buscar jugador o división…"
                opciones={jugadores.map((j) => ({
                  valor: j.id,
                  etiqueta: `${j.nombres} ${j.apellidos}`.trim(),
                  detalle: j.categoriaNombre,
                }))}
              />
            </label>

            <div className="par">
              <label>
                Método *
                <SelectorPersonalizado
                  ariaLabel="Método de pago"
                  valor={metodo}
                  alCambiar={(v) => {
                    setMetodo(v as MetodoPago);
                    if (v === 'zelle') setMonedaPago('USD');
                    if (v === 'pago_movil') setMonedaPago('VES');
                  }}
                  opciones={(Object.keys(ETIQUETA_METODO) as MetodoPago[]).map((m) => ({
                    valor: m,
                    etiqueta: ETIQUETA_METODO[m],
                  }))}
                />
              </label>
              <label>
                Moneda del pago *
                <SelectorPersonalizado
                  ariaLabel="Moneda del pago"
                  valor={monedaPago}
                  alCambiar={(v) => setMonedaPago(v as MonedaPago)}
                  opciones={[
                    { valor: 'VES', etiqueta: 'Bolívares (Bs.)' },
                    { valor: 'USD', etiqueta: 'Dólares ($)' },
                    { valor: 'EUR', etiqueta: 'Euros (€)' },
                  ]}
                />
              </label>
            </div>

            <div className="par">
              <label>
                <span className="flex items-center justify-between gap-2">
                  <span>Monto *</span>
                  {seleccionados.length > 0 && !montoSincronizado && (
                    <button
                      type="button"
                      className="kancha-btn-inline text-xs"
                      onClick={igualarMontoASeleccion}
                    >
                      Igualar selección
                    </button>
                  )}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={monto}
                  onChange={(e) => {
                    setMontoSincronizado(false);
                    setMonto(soloDecimal(e.target.value, 2));
                  }}
                  placeholder="0,00"
                />
              </label>
              <label>
                Referencia {['pago_movil', 'transferencia', 'zelle'].includes(metodo) ? '*' : '(opcional)'}
                <input
                  type="text"
                  value={referencia}
                  onChange={(e) => setReferencia(e.target.value)}
                  maxLength={60}
                  placeholder="Nº de referencia"
                />
              </label>
            </div>

            {monto && (
              <div className="border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2 text-sm">
                {vista ? (
                  <div className="flex flex-col gap-1">
                    <div>
                      {monedaPago === monedaBase ? (
                        <>
                          Se abonará <strong>{formatearMonto(vista.montoBase, monedaBase)}</strong> a la deuda del jugador.
                        </>
                      ) : (
                        <>
                          Equivale a <strong>{formatearMonto(vista.montoBase, monedaBase)}</strong>{' '}
                          <span className="suave">
                            (tasa {formatearTasa(vista.tasa)}
                            {monedaPago === 'VES' && tasas?.tasaVigente
                              ? ` · ${tasas.tasaVigente.fuente === 'oficial' ? 'BCV' : 'del club'}`
                              : ''}
                            )
                          </span>
                        </>
                      )}
                    </div>
                    {miembroId && resumenJugador.cantAbiertos > 0 && resumenPreview && (
                      <small className={resumenPreview.excede ? 'text-[#ef4444]' : 'suave'}>
                        {resumenPreview.excede
                          ? `El monto supera la deuda abierta (${formatearMonto(resumenJugador.totalDeuda, monedaBase)}).`
                          : [
                              resumenPreview.completos > 0 ? `${resumenPreview.completos} periodo(s) completos` : '',
                              resumenPreview.parciales > 0 ? `${resumenPreview.parciales} abono parcial` : '',
                            ]
                              .filter(Boolean)
                              .join(' + ')}
                      </small>
                    )}
                    {miembroId && !cargandoCargos && resumenJugador.cantAbiertos === 0 && (
                      <small className="text-[#f59e0b]">Este jugador no tiene cargos pendientes para aplicar el pago.</small>
                    )}
                  </div>
                ) : (
                  <span className="text-[#f59e0b]">No hay tasa disponible para convertir este pago.</span>
                )}
              </div>
            )}

            {monedaPago !== monedaBase && (
              <label>
                Tasa acordada (opcional)
                <input
                  type="text"
                  inputMode="decimal"
                  value={tasaManual}
                  onChange={(e) => setTasaManual(soloDecimal(e.target.value, 6))}
                  placeholder="Solo si difiere de la vigente"
                />
              </label>
            )}

            <label>
              Fecha del pago
              <SelectorFecha
                valor={fecha}
                alCambiar={setFecha}
                anioMin={2020}
                anioMax={anioActual}
              />
            </label>

            <label>
              Notas (opcional)
              <input
                type="text"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                maxLength={300}
                placeholder="Observaciones del pago…"
              />
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                className="boton boton-secundario boton-chico"
                onClick={() => inputRef.current?.click()}
                disabled={guardando}
              >
                {archivo ? 'Cambiar comprobante' : 'Adjuntar comprobante'}
              </button>
              {archivo && (
                <span className="text-sm">
                  {archivo.name}{' '}
                  <button type="button" className="kancha-btn-inline" onClick={() => setArchivo(null)}>
                    Quitar
                  </button>
                </span>
              )}
            </div>

            <label className="kancha-check-compacto">
              <input type="checkbox" checked={aprobar} onChange={(e) => setAprobar(e.target.checked)} />
              <span>Aprobar al registrar (el pago ya está verificado)</span>
            </label>
          </div>

          <div className="mt-2.5 flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[var(--borde)] pt-2.5">
            <Link href="/pagos" className="boton boton-secundario boton-chico">
              Cancelar
            </Link>
            <BotonDeportivo
              type="submit"
              cargando={guardando}
              texto="Registrar pago"
              textoCargando="Registrando"
              className="boton boton-chico"
            />
          </div>
        </form>
      </aside>

      {/* Lado derecho: contenedor fijo con scroll interno de meses/periodos */}
      <section className="kancha-panel kancha-panel--scroll-interno">
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-2 pb-2.5">
          <div>
            <span className="kancha-panel__etiqueta">ESTADO DE CUENTA Y PERIODOS</span>
            <h2 className="kancha-titulo-equipo kancha-panel__titulo">
              {jugadorActual ? `${jugadorActual.nombres} ${jugadorActual.apellidos}`.trim() : 'Selecciona un jugador'}
            </h2>
          </div>
          {jugadorActual && (
            <span className="kancha-badge base">{jugadorActual.categoriaNombre.toUpperCase()}</span>
          )}
        </div>

        {!miembroId ? (
          <div className="kancha-scroll-interno kancha-scroll-interno--libre-movil">
            <div className="kancha-vacio">
              Elige un jugador en el formulario de la izquierda para ver qué periodos ya tiene pagados, cuáles debe y
              seleccionar meses completos o registrar un abono parcial.
            </div>
          </div>
        ) : cargandoCargos ? (
          <div className="kancha-scroll-interno kancha-scroll-interno--libre-movil">
            <ContenedorCarga etiqueta="Cargando periodos del jugador">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} alto="4.25rem" />
                ))}
              </div>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} alto="6.5rem" />
                ))}
              </div>
            </ContenedorCarga>
          </div>
        ) : errorCargos ? (
          <div className="kancha-scroll-interno kancha-scroll-interno--libre-movil">
            <div role="alert" className="border border-[#ef4444] bg-[rgba(239,68,68,0.1)] px-3 py-2 text-sm text-[#ef4444]">
              {errorCargos}
            </div>
          </div>
        ) : cargos.length === 0 ? (
          <div className="kancha-scroll-interno kancha-scroll-interno--libre-movil">
            <div className="kancha-vacio">
              Este jugador aún no tiene cargos emitidos. Puedes generarle cargos desde{' '}
              <Link href="/pagos/conceptos" className="kancha-btn-inline">
                Conceptos de pagos
              </Link>
              .
            </div>
          </div>
        ) : (
          <>
            {/* Resumen y filtros fijos en la cabecera del panel derecho */}
            <div className="flex shrink-0 flex-col gap-2.5 border-b border-[var(--borde)] pb-2.5">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="border border-[var(--borde)] bg-[var(--fondo)] p-2.5">
                  <span className="kancha-panel__etiqueta">PAGADO</span>
                  <strong className="kancha-titulo-equipo block text-lg text-[#10b981]">
                    {formatearMonto(resumenJugador.totalPagado, monedaBase)}
                  </strong>
                  <small className="suave">{resumenJugador.cantPagados} periodo(s) pagado(s)</small>
                </div>
                <div className="border border-[var(--borde)] bg-[var(--fondo)] p-2.5">
                  <span className="kancha-panel__etiqueta">DEUDA PENDIENTE</span>
                  <strong className="kancha-titulo-equipo block text-lg">
                    {formatearMonto(resumenJugador.totalDeuda, monedaBase)}
                  </strong>
                  <small className="suave">{resumenJugador.cantAbiertos} periodo(s) por pagar</small>
                </div>
                <div className="border border-[var(--borde)] bg-[var(--fondo)] p-2.5">
                  <span className="kancha-panel__etiqueta">VENCIDO</span>
                  <strong
                    className={`kancha-titulo-equipo block text-lg ${
                      resumenJugador.totalVencido > 0 ? 'text-[#ef4444]' : ''
                    }`}
                  >
                    {formatearMonto(resumenJugador.totalVencido, monedaBase)}
                  </strong>
                  <small className="suave">{resumenJugador.cantVencidos} vencido(s)</small>
                </div>
                <div className="border border-[var(--borde)] bg-[var(--fondo)] p-2.5">
                  <span className="kancha-panel__etiqueta">SELECCIONADO</span>
                  <strong className="kancha-titulo-equipo block text-lg">
                    {formatearMonto(sumaSeleccionadaBase, monedaBase)}
                  </strong>
                  <small className="suave">
                    {seleccionados.length > 0 ? `${seleccionados.length} elegido(s)` : 'Reparto automático'}
                  </small>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'todos', etiqueta: `Todos (${cargos.length})` },
                      { id: 'abiertos', etiqueta: `Por pagar (${resumenJugador.cantAbiertos})` },
                      { id: 'pagados', etiqueta: `Pagados (${resumenJugador.cantPagados})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFiltroEstado(tab.id)}
                      className={`boton boton-chico ${filtroEstado === tab.id ? '' : 'boton-secundario'}`}
                    >
                      {tab.etiqueta}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {conceptosPresentes.length > 0 && (
                    <SelectorPersonalizado
                      ariaLabel="Filtrar por concepto"
                      barra
                      valor={filtroConcepto}
                      alCambiar={setFiltroConcepto}
                      buscable={conceptosPresentes.length > 6}
                      placeholderBusqueda="Buscar concepto…"
                      opciones={[
                        { valor: 'todos', etiqueta: 'Todos los conceptos' },
                        ...conceptosPresentes.map((c) => ({
                          valor: c.conceptoId,
                          etiqueta: c.nombre,
                          detalle: ETIQUETA_FRECUENCIA[c.frecuencia],
                        })),
                      ]}
                    />
                  )}

                  {resumenJugador.cantAbiertos > 0 && (
                    <div className="flex items-center gap-2 text-xs">
                      {seleccionados.length < resumenJugador.cantAbiertos && (
                        <button type="button" className="kancha-btn-inline" onClick={seleccionarTodosAbiertos}>
                          Seleccionar deuda
                        </button>
                      )}
                      {seleccionados.length > 0 && (
                        <button type="button" className="kancha-btn-inline" onClick={limpiarSeleccion}>
                          Limpiar ({seleccionados.length})
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <p className="suave m-0 text-xs">
                Haz clic en los periodos pendientes para pagar meses/periodos directos, o escribe cualquier monto a la
                izquierda para registrar un pago por partes.
              </p>
            </div>

            {/* Listado scrollable dentro del contenedor derecho */}
            <div className="kancha-scroll-interno kancha-scroll-interno--libre-movil pt-2.5">
              {grupos.length === 0 ? (
                <div className="kancha-vacio">No hay periodos que coincidan con el filtro elegido.</div>
              ) : (
                <div className="flex flex-col gap-4 pb-1">
                  {grupos.map((grupo) => {
                    const pagadosGrupo = grupo.items.filter((i) => i.estado === 'pagado').length;
                    const abiertosGrupo = grupo.items.filter(esCargoAbierto).length;

                    return (
                      <div key={grupo.conceptoId} className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <h3 className="kancha-titulo-equipo m-0 text-[1.08rem]">{grupo.nombre}</h3>
                            <span className="kancha-badge base">{ETIQUETA_FRECUENCIA[grupo.frecuencia].toUpperCase()}</span>
                          </div>
                          <small className="suave">
                            {pagadosGrupo} pagado(s) · {abiertosGrupo} pendiente(s)
                          </small>
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                          {grupo.items.map((c) => {
                            const abierto = esCargoAbierto(c);
                            const elegido = seleccionados.includes(c.id);
                            const aplicado = previewReparto.aplicaciones[c.id] ?? 0;
                            const porcentajePagado =
                              c.montoBase > 0 ? Math.min(100, Math.round((c.montoPagadoBase / c.montoBase) * 100)) : 0;
                            const cubreTodo =
                              aplicado > 0 && Math.round(aplicado * 100) >= Math.round(c.saldoBase * 100);
                            const restanteTrasPago = Math.max(0, Math.round((c.saldoBase - aplicado) * 100) / 100);

                            return (
                              <div
                                key={c.id}
                                role={abierto ? 'checkbox' : undefined}
                                aria-checked={abierto ? elegido : undefined}
                                tabIndex={abierto ? 0 : undefined}
                                onClick={abierto ? () => alternarCargo(c) : undefined}
                                onKeyDown={
                                  abierto
                                    ? (ev) => {
                                        if (ev.key === ' ' || ev.key === 'Enter') {
                                          ev.preventDefault();
                                          alternarCargo(c);
                                        }
                                      }
                                    : undefined
                                }
                                className={`flex flex-col justify-between gap-2 border p-3 transition-colors ${
                                  c.estado === 'pagado'
                                    ? 'border-[rgba(16,185,129,0.3)] bg-[rgba(16,185,129,0.05)]'
                                    : elegido
                                      ? 'cursor-pointer border-[var(--color-club-primario,#e10600)] bg-[color-mix(in_srgb,var(--color-club-primario,#e10600)_8%,var(--fondo))]'
                                      : c.vencido
                                        ? 'cursor-pointer border-[rgba(239,68,68,0.45)] bg-[var(--fondo)] hover:border-[var(--texto-suave)]'
                                        : 'cursor-pointer border-[var(--borde)] bg-[var(--fondo)] hover:border-[var(--texto-suave)]'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-start gap-2">
                                    {abierto && (
                                      <input
                                        type="checkbox"
                                        checked={elegido}
                                        onChange={() => alternarCargo(c)}
                                        onClick={(ev) => ev.stopPropagation()}
                                        aria-label={`Seleccionar ${c.descripcion}`}
                                        className="mt-1 w-auto shrink-0"
                                      />
                                    )}
                                    <div>
                                      <strong className="kancha-titulo-equipo block text-[0.98rem] leading-snug">
                                        {formatearPeriodoCargo(c.periodo, grupo.frecuencia)}
                                      </strong>
                                      <small className="suave block text-xs">
                                        {c.estado === 'pagado'
                                          ? `Emitido ${formatearFechaCorta(c.emitidoEn)}`
                                          : c.fechaVencimiento
                                            ? `Vence ${formatearFechaCorta(c.fechaVencimiento)}`
                                            : 'Sin vencimiento'}
                                      </small>
                                    </div>
                                  </div>

                                  {c.estado === 'pagado' ? (
                                    <span className="kancha-badge ok">PAGADO</span>
                                  ) : c.estado === 'parcial' ? (
                                    <span className="kancha-badge alerta">PARCIAL</span>
                                  ) : c.vencido ? (
                                    <span className="kancha-badge border-[rgba(239,68,68,0.4)] bg-[rgba(239,68,68,0.12)] text-[#ef4444]">
                                      VENCIDO
                                    </span>
                                  ) : (
                                    <span className="kancha-badge">PENDIENTE</span>
                                  )}
                                </div>

                                <div className="flex flex-col gap-1 text-xs">
                                  {c.estado === 'pagado' ? (
                                    <div className="flex items-baseline justify-between">
                                      <span className="suave">Cubierto</span>
                                      <strong className="text-sm text-[#10b981]">
                                        {formatearMonto(c.montoBase, c.moneda)}
                                      </strong>
                                    </div>
                                  ) : (
                                    <>
                                      <div className="flex items-baseline justify-between">
                                        <span className="suave">{c.estado === 'parcial' ? 'Saldo restante' : 'Monto'}</span>
                                        <strong className="text-sm">{formatearMonto(c.saldoBase, c.moneda)}</strong>
                                      </div>
                                      {c.estado === 'parcial' && (
                                        <>
                                          <div className="flex items-center justify-between text-[11px] suave">
                                            <span>Abonado {formatearMonto(c.montoPagadoBase, c.moneda)}</span>
                                            <span>de {formatearMonto(c.montoBase, c.moneda)}</span>
                                          </div>
                                          <div className="h-1.5 w-full overflow-hidden bg-[var(--borde)]">
                                            <div
                                              className="h-full bg-[#f59e0b]"
                                              style={{ width: `${porcentajePagado}%` }}
                                            />
                                          </div>
                                        </>
                                      )}
                                    </>
                                  )}

                                  {c.notaAjuste && <small className="suave truncate">Ajuste: {c.notaAjuste}</small>}

                                  {aplicado > 0 && (
                                    <div
                                      className={`mt-1 border px-2 py-1 text-[11px] font-semibold ${
                                        cubreTodo
                                          ? 'border-[rgba(16,185,129,0.35)] bg-[rgba(16,185,129,0.12)] text-[#10b981]'
                                          : 'border-[rgba(245,158,11,0.35)] bg-[rgba(245,158,11,0.12)] text-[#f59e0b]'
                                      }`}
                                    >
                                      {cubreTodo
                                        ? `Aplica ${formatearMonto(aplicado, c.moneda)} · Quedará PAGADO`
                                        : `Abona ${formatearMonto(aplicado, c.moneda)} · Restará ${formatearMonto(restanteTrasPago, c.moneda)}`}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

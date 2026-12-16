'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CategoriaClub } from '../../../lib/api';
import { soloDecimal } from '../../../lib/datos-personales';
import {
  ETIQUETA_FRECUENCIA,
  ETIQUETA_METODO,
  formatearFechaCorta,
  formatearFechaHora,
  formatearMonto,
  formatearTasa,
  type ConceptoPago,
  type EstadisticasPagos,
  type Pagina,
  type PagoRegistro,
  type ResumenTasas,
} from '../../../lib/pagos';
import {
  aprobarPagoAction,
  consultarPagosAction,
  obtenerEstadisticasPagos,
  rechazarPagoAction,
  reversarPagoAction,
} from '../../acciones/pagos';
import { IconoArchivo, IconoBuscar, IconoVer } from '../../componentes/deporte/iconos-deporte';
import { BotonDeportivo } from '../../componentes/ui/boton-deportivo';
import { ModalKancha } from '../../componentes/ui/modal-kancha';
import { PaginacionTabla } from '../../componentes/ui/paginacion-tabla';
import { SelectorPersonalizado } from '../../componentes/ui/selector-personalizado';
import { ContenedorCarga, SkeletonFilasTabla } from '../../componentes/ui/skeleton';
import { useToast } from '../../componentes/ui/toast-deportivo';

interface Props {
  clubId: string;
  estadisticasIniciales: EstadisticasPagos | null;
  pagosIniciales: Pagina<PagoRegistro>;
  tasas: ResumenTasas | null;
  categorias: CategoriaClub[];
  conceptos: ConceptoPago[];
}

const POR_PAGINA = 10;

const CLASE_ESTADO: Record<PagoRegistro['estado'], string> = {
  pendiente: 'kancha-badge alerta',
  aprobado: 'kancha-badge ok',
  rechazado: 'kancha-badge text-[#ef4444]',
};
const ETIQUETA_ESTADO: Record<PagoRegistro['estado'], string> = {
  pendiente: 'POR VERIFICAR',
  aprobado: 'APROBADO',
  rechazado: 'RECHAZADO',
};

function TarjetaEstadistica({
  titulo,
  valor,
  sub,
  tono = 'normal',
}: {
  titulo: string;
  valor: string;
  sub?: string | null;
  tono?: 'normal' | 'ok' | 'alerta' | 'peligro';
}) {
  const color =
    tono === 'ok' ? 'text-[#10b981]' : tono === 'alerta' ? 'text-[#f59e0b]' : tono === 'peligro' ? 'text-[#ef4444]' : '';
  return (
    <div className="kancha-panel flex flex-col gap-1 !p-3">
      <span className="kancha-panel__etiqueta">{titulo}</span>
      <strong className={`kancha-titulo-equipo text-[1.35rem] leading-tight ${color}`}>{valor}</strong>
      {sub && <small className="suave">{sub}</small>}
    </div>
  );
}

export function GestorPagos({ clubId, estadisticasIniciales, pagosIniciales, tasas, categorias, conceptos }: Props) {
  const { mostrarToast } = useToast();

  const [estadisticas, setEstadisticas] = useState(estadisticasIniciales);
  const [datos, setDatos] = useState(pagosIniciales);
  const [cargando, setCargando] = useState(false);

  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [filtroConcepto, setFiltroConcepto] = useState('todos');
  const [filtroCategoria, setFiltroCategoria] = useState('todas');
  const [pagina, setPagina] = useState(1);

  const [detalle, setDetalle] = useState<PagoRegistro | null>(null);

  const moneda = estadisticas?.moneda ?? tasas?.monedaCobro ?? 'USD';
  const primeraCarga = useRef(true);
  const peticion = useRef(0);

  const recargar = useCallback(
    async (paginaPedida: number) => {
      const id = ++peticion.current;
      setCargando(true);
      const res = await consultarPagosAction(clubId, {
        q: busqueda.trim() || undefined,
        estado: filtroEstado,
        conceptoId: filtroConcepto,
        categoriaId: filtroCategoria,
        pagina: paginaPedida,
        porPagina: POR_PAGINA,
      });
      if (id !== peticion.current) return; // respuesta vieja
      setCargando(false);
      if (res.ok) setDatos(res.datos);
      else mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO CARGAR', mensaje: res.error });
    },
    [clubId, busqueda, filtroEstado, filtroConcepto, filtroCategoria, mostrarToast],
  );

  // Cambiar un filtro vuelve a la primera página; la búsqueda espera a que se deje de escribir.
  useEffect(() => {
    if (primeraCarga.current) {
      primeraCarga.current = false;
      return;
    }
    const t = setTimeout(() => {
      setPagina(1);
      void recargar(1);
    }, 300);
    return () => clearTimeout(t);
  }, [busqueda, filtroEstado, filtroConcepto, filtroCategoria, recargar]);

  async function cambiarPagina(nueva: number) {
    setPagina(nueva);
    await recargar(nueva);
  }

  async function refrescarTodo(paginaActual = pagina) {
    const [, est] = await Promise.all([recargar(paginaActual), obtenerEstadisticasPagos(clubId)]);
    if (est) setEstadisticas(est);
  }

  const bs = (v: number | null | undefined) => (v === null || v === undefined ? null : `≈ ${formatearMonto(v, 'VES')}`);

  return (
    <section className="flex flex-col gap-3">
      {/* Aviso de tasa */}
      {tasas && (tasas.sinTasa || (tasas.tipoTasa === 'bcv' && tasas.desactualizada)) && (
        <div className="aviso" role="alert">
          {tasas.sinTasa
            ? 'No hay una tasa de cambio vigente: no se podrán registrar pagos en bolívares.'
            : 'La tasa del BCV lleva varios días sin actualizarse.'}{' '}
          <Link href="/pagos/cobro">Revisa «Cuentas y tasas»</Link>.
        </div>
      )}

      {/* Cards de estadísticas */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <TarjetaEstadistica
          titulo="RECAUDADO DEL MES"
          valor={estadisticas ? formatearMonto(estadisticas.recaudado, moneda) : '—'}
          sub={
            estadisticas?.cobranzaPorcentaje !== null && estadisticas?.cobranzaPorcentaje !== undefined
              ? `${estadisticas.cobranzaPorcentaje}% de lo emitido`
              : bs(estadisticas?.equivalenteBs.recaudado)
          }
          tono="ok"
        />
        <TarjetaEstadistica
          titulo="POR COBRAR"
          valor={estadisticas ? formatearMonto(estadisticas.porCobrar, moneda) : '—'}
          sub={bs(estadisticas?.equivalenteBs.porCobrar)}
        />
        <TarjetaEstadistica
          titulo="VENCIDO"
          valor={estadisticas ? formatearMonto(estadisticas.vencido, moneda) : '—'}
          sub={estadisticas ? `${estadisticas.cargosVencidos} cargo(s) vencido(s)` : null}
          tono={estadisticas && estadisticas.vencido > 0 ? 'peligro' : 'normal'}
        />
        <TarjetaEstadistica
          titulo="POR VERIFICAR"
          valor={estadisticas ? String(estadisticas.pagosPorVerificar) : '—'}
          sub={estadisticas ? formatearMonto(estadisticas.montoPorVerificar, moneda) : null}
          tono={estadisticas && estadisticas.pagosPorVerificar > 0 ? 'alerta' : 'normal'}
        />
        <TarjetaEstadistica
          titulo="GASTOS DEL MES"
          valor={estadisticas ? formatearMonto(estadisticas.gastos, moneda) : '—'}
          sub={bs(estadisticas?.equivalenteBs.gastos)}
        />
        <TarjetaEstadistica
          titulo="BALANCE"
          valor={estadisticas ? formatearMonto(estadisticas.balance, moneda) : '—'}
          sub={tasas?.tasaVigente ? `Tasa ${formatearTasa(tasas.tasaVigente.promedio)} Bs · ${tasas.tasaVigente.fuente === 'oficial' ? 'BCV' : 'del club'}` : null}
          tono={estadisticas && estadisticas.balance < 0 ? 'peligro' : 'normal'}
        />
      </div>

      <div className="kancha-panel kancha-crud-panel">
        <div className="kancha-crud-barra">
          <div className="kancha-crud-filtros">
            <div className="kancha-buscador-wrap">
              <IconoBuscar className="kancha-buscador-icono" />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar jugador o referencia…"
                className="kancha-buscador"
              />
            </div>
            <SelectorPersonalizado
              ariaLabel="Filtrar por estado"
              barra
              valor={filtroEstado}
              alCambiar={setFiltroEstado}
              opciones={[
                { valor: 'todos', etiqueta: 'Todos los estados' },
                { valor: 'pendiente', etiqueta: 'Por verificar' },
                { valor: 'aprobado', etiqueta: 'Aprobados' },
                { valor: 'rechazado', etiqueta: 'Rechazados' },
              ]}
            />
            <SelectorPersonalizado
              ariaLabel="Filtrar por concepto"
              barra
              valor={filtroConcepto}
              alCambiar={setFiltroConcepto}
              buscable={conceptos.length > 6}
              placeholderBusqueda="Buscar concepto…"
              opciones={[
                { valor: 'todos', etiqueta: 'Todos los conceptos' },
                ...conceptos.map((c) => ({
                  valor: c.id,
                  etiqueta: c.nombre,
                  detalle: c.activo ? ETIQUETA_FRECUENCIA[c.frecuencia] : 'Inactivo',
                })),
              ]}
            />
            <SelectorPersonalizado
              ariaLabel="Filtrar por división"
              barra
              valor={filtroCategoria}
              alCambiar={setFiltroCategoria}
              opciones={[
                { valor: 'todas', etiqueta: 'Todas las divisiones' },
                ...categorias.map((c) => ({ valor: c.id, etiqueta: c.nombre })),
              ]}
            />
          </div>
          <Link href="/pagos/registrar" className="boton boton-chico kancha-btn-crear-rapido">
            + Registrar pago
          </Link>
        </div>

        {cargando && datos.items.length === 0 ? (
          <ContenedorCarga etiqueta="Cargando pagos">
            <SkeletonFilasTabla filas={5} columnas={7} />
          </ContenedorCarga>
        ) : datos.items.length === 0 ? (
          <div className="kancha-vacio">
            {busqueda || filtroEstado !== 'todos' || filtroConcepto !== 'todos' || filtroCategoria !== 'todas'
              ? 'Ningún pago coincide con los filtros.'
              : 'Todavía no hay pagos. Cuando un jugador reporte uno, o tú registres un pago, aparecerá aquí.'}
          </div>
        ) : (
          <div className={`kancha-tabla-wrap${cargando ? ' opacity-60' : ''}`}>
            <table className="kancha-tabla">
              <thead>
                <tr>
                  <th>JUGADOR</th>
                  <th>CONCEPTO</th>
                  <th>MONTO</th>
                  <th>MÉTODO</th>
                  <th>FECHA</th>
                  <th>ESTADO</th>
                  <th className="text-right">VER</th>
                </tr>
              </thead>
              <tbody>
                {datos.items.map((p) => (
                  <tr key={p.id} onClick={() => setDetalle(p)} className="cursor-pointer">
                    <td>
                      <div className="flex flex-col gap-0.5">
                        <strong className="kancha-titulo-equipo">{p.miembroNombre}</strong>
                        <span className="kancha-badge w-fit">{p.categoriaNombre.toUpperCase()}</span>
                      </div>
                    </td>
                    <td className="suave">
                      {p.aplicaciones.length > 0
                        ? p.aplicaciones.map((a) => a.descripcion).join(', ')
                        : p.estado === 'pendiente'
                          ? 'Sin aplicar todavía'
                          : '—'}
                    </td>
                    <td>
                      <div className="flex flex-col">
                        <strong>{formatearMonto(p.montoPagado, p.monedaPago)}</strong>
                        {p.monedaPago !== p.monedaBase && (
                          <small className="suave">≈ {formatearMonto(p.montoBase, p.monedaBase)}</small>
                        )}
                      </div>
                    </td>
                    <td>
                      {ETIQUETA_METODO[p.metodo]}
                      {p.referencia && <small className="suave block">Ref. {p.referencia}</small>}
                    </td>
                    <td className="suave">{formatearFechaCorta(p.fechaPago)}</td>
                    <td>
                      <span className={CLASE_ESTADO[p.estado]}>{ETIQUETA_ESTADO[p.estado]}</span>
                    </td>
                    <td className="text-right">
                      <div className="kancha-tabla__acciones">
                        <button
                          type="button"
                          className="kancha-btn-icono"
                          title="Vista previa del pago"
                          aria-label={`Ver pago de ${p.miembroNombre}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDetalle(p);
                          }}
                        >
                          <IconoVer />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <PaginacionTabla totalItems={datos.total} paginaActual={pagina} porPagina={POR_PAGINA} alCambiarPagina={cambiarPagina} />
      </div>

      <ModalVistaPrevia
        clubId={clubId}
        pago={detalle}
        alCerrar={() => setDetalle(null)}
        alCambiar={async (actualizado) => {
          setDetalle(actualizado);
          await refrescarTodo();
        }}
      />
    </section>
  );
}

// ============================================================================
// Vista previa del pago con su comprobante
// ============================================================================
function ModalVistaPrevia({
  clubId,
  pago,
  alCerrar,
  alCambiar,
}: {
  clubId: string;
  pago: PagoRegistro | null;
  alCerrar: () => void;
  alCambiar: (p: PagoRegistro) => Promise<void>;
}) {
  const { mostrarToast } = useToast();
  const [modo, setModo] = useState<null | 'aprobar' | 'rechazar' | 'reversar'>(null);
  const [motivo, setMotivo] = useState('');
  const [tasaManual, setTasaManual] = useState('');
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setModo(null);
    setMotivo('');
    setTasaManual('');
    setError(null);
  }, [pago?.id]);

  if (!pago) {
    return <ModalKancha abierto={false} alCerrar={alCerrar} titulo="Pago" ancho="ancha">{null}</ModalKancha>;
  }

  async function ejecutar() {
    if (!pago) return;
    setError(null);
    setProcesando(true);
    try {
      let res;
      if (modo === 'aprobar') {
        const tasa = tasaManual.trim() ? Number(tasaManual.replace(',', '.')) : undefined;
        if (tasa !== undefined && !(tasa > 0)) {
          setError('La tasa debe ser un número mayor a cero.');
          return;
        }
        res = await aprobarPagoAction(clubId, pago.id, tasa);
      } else if (modo === 'rechazar') {
        if (!motivo.trim()) {
          setError('Escribe el motivo del rechazo.');
          return;
        }
        res = await rechazarPagoAction(clubId, pago.id, motivo.trim());
      } else if (modo === 'reversar') {
        if (!motivo.trim()) {
          setError('Escribe el motivo de la reversa.');
          return;
        }
        res = await reversarPagoAction(clubId, pago.id, motivo.trim());
      } else {
        return;
      }
      if (!res.ok) {
        setError(res.error);
        return;
      }
      mostrarToast({
        tipo: 'exito',
        titulo: modo === 'aprobar' ? 'PAGO APROBADO' : modo === 'rechazar' ? 'PAGO RECHAZADO' : 'PAGO REVERTIDO',
        mensaje: `${res.datos.miembroNombre} · ${formatearMonto(res.datos.montoPagado, res.datos.monedaPago)}`,
      });
      setModo(null);
      setMotivo('');
      await alCambiar(res.datos);
    } finally {
      setProcesando(false);
    }
  }

  const esImagen = pago.comprobanteTipo?.startsWith('image/');
  const distintaMoneda = pago.monedaPago !== pago.monedaBase;

  return (
    <ModalKancha
      abierto
      alCerrar={procesando ? () => undefined : alCerrar}
      etiqueta="VERIFICACIÓN DE PAGO"
      titulo={`Pago de ${pago.miembroNombre}`}
      ariaLabel="Vista previa del pago"
      ancho="ancha"
      deshabilitarCerrar={procesando}
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* Comprobante */}
        <div className="flex min-h-[16rem] items-center justify-center border border-[var(--borde)] bg-[var(--fondo)] p-2">
          {pago.comprobanteUrl && esImagen ? (
            <a href={pago.comprobanteUrl} target="_blank" rel="noopener noreferrer" title="Abrir en tamaño completo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pago.comprobanteUrl} alt={`Comprobante de ${pago.miembroNombre}`} className="max-h-[26rem] w-full object-contain" />
            </a>
          ) : pago.comprobanteUrl ? (
            <a href={pago.comprobanteUrl} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-2 text-center">
              <IconoArchivo width={48} height={48} />
              <span className="kancha-btn-inline">Abrir comprobante (PDF)</span>
            </a>
          ) : (
            <div className="kancha-vacio">Este pago no tiene comprobante adjunto.</div>
          )}
        </div>

        {/* Datos */}
        <div className="flex flex-col gap-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className={CLASE_ESTADO[pago.estado]}>{ETIQUETA_ESTADO[pago.estado]}</span>
            <span className="kancha-badge">{pago.categoriaNombre.toUpperCase()}</span>
          </div>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5">
            <dt className="suave">Monto pagado</dt>
            <dd><strong>{formatearMonto(pago.montoPagado, pago.monedaPago)}</strong></dd>
            {distintaMoneda && (
              <>
                <dt className="suave">Equivale a</dt>
                <dd><strong>{formatearMonto(pago.montoBase, pago.monedaBase)}</strong> <span className="suave">a tasa {formatearTasa(pago.tasaAplicada)}</span></dd>
              </>
            )}
            <dt className="suave">Método</dt>
            <dd>{ETIQUETA_METODO[pago.metodo]}</dd>
            <dt className="suave">Referencia</dt>
            <dd>{pago.referencia ?? '—'}</dd>
            <dt className="suave">Fecha del pago</dt>
            <dd>{formatearFechaCorta(pago.fechaPago)}</dd>
            <dt className="suave">Registrado</dt>
            <dd>{formatearFechaHora(pago.creadoEn)}</dd>
            {pago.verificadoEn && (
              <>
                <dt className="suave">Verificado</dt>
                <dd>{formatearFechaHora(pago.verificadoEn)}</dd>
              </>
            )}
            {pago.notas && (
              <>
                <dt className="suave">Notas</dt>
                <dd>{pago.notas}</dd>
              </>
            )}
            {pago.motivoRechazo && (
              <>
                <dt className="suave">Motivo</dt>
                <dd className="text-[#ef4444]">{pago.motivoRechazo}</dd>
              </>
            )}
          </dl>

          {pago.aplicaciones.length > 0 && (
            <div className="border border-[var(--borde)] p-2">
              <span className="kancha-panel__etiqueta">APLICADO A</span>
              <ul className="m-0 mt-1 list-none p-0">
                {pago.aplicaciones.map((a) => (
                  <li key={a.cargoId} className="flex justify-between gap-2">
                    <span>{a.descripcion}</span>
                    <strong>{formatearMonto(a.monto, pago.monedaBase)}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="mt-3 border border-[#ef4444] bg-[rgba(239,68,68,0.1)] px-3 py-2 text-sm text-[#ef4444]">
          {error}
        </div>
      )}

      {modo === 'aprobar' && distintaMoneda && (
        <label className="mt-3 block text-sm">
          Tasa acordada (opcional)
          <input
            type="text"
            inputMode="decimal"
            value={tasaManual}
            onChange={(e) => setTasaManual(soloDecimal(e.target.value, 6))}
            placeholder={`Actual: ${formatearTasa(pago.tasaAplicada)}`}
            className="campo mt-1 w-full"
          />
          <small className="suave">Úsala solo si se acordó una tasa distinta a la vigente.</small>
        </label>
      )}
      {(modo === 'rechazar' || modo === 'reversar') && (
        <label className="mt-3 block text-sm">
          {modo === 'rechazar' ? 'Motivo del rechazo *' : 'Motivo de la reversa *'}
          <textarea
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={300}
            rows={2}
            className="campo mt-1 w-full"
            placeholder={modo === 'rechazar' ? 'Ej: el comprobante no se lee' : 'Ej: se verificó contra el banco equivocado'}
          />
        </label>
      )}

      <div className="kancha-modal-pie">
        <button type="button" className="boton boton-secundario boton-chico" onClick={alCerrar} disabled={procesando}>
          Cerrar
        </button>
        {modo === null && pago.estado === 'pendiente' && (
          <>
            <button type="button" className="boton boton-secundario boton-chico" onClick={() => setModo('rechazar')}>
              Rechazar
            </button>
            <BotonDeportivo type="button" onClick={() => setModo('aprobar')} cargando={false} texto="Aprobar" className="boton boton-chico" />
          </>
        )}
        {modo === null && pago.estado === 'aprobado' && (
          <button type="button" className="boton boton-secundario boton-chico" onClick={() => setModo('reversar')}>
            Revertir pago
          </button>
        )}
        {modo !== null && (
          <>
            <button type="button" className="boton boton-secundario boton-chico" onClick={() => { setModo(null); setError(null); }} disabled={procesando}>
              Volver
            </button>
            <BotonDeportivo
              type="button"
              onClick={ejecutar}
              cargando={procesando}
              texto={modo === 'aprobar' ? 'Confirmar aprobación' : modo === 'rechazar' ? 'Confirmar rechazo' : 'Confirmar reversa'}
              textoCargando="Procesando"
              className="boton boton-chico"
            />
          </>
        )}
      </div>
    </ModalKancha>
  );
}

'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CategoriaClub, MiembroPlantilla } from '../../../../lib/api';
import { soloDecimal, soloDigitos } from '../../../../lib/datos-personales';
import {
  ETIQUETA_ALCANCE,
  ETIQUETA_CATEGORIA_GASTO,
  ETIQUETA_FRECUENCIA,
  describirFrecuencia,
  describirVencimiento,
  formatearFechaCorta,
  formatearMonto,
  formatearTasa,
  hoyCaracas,
  type AlcanceConcepto,
  type CategoriaGasto,
  type ConceptoPago,
  type Destinatario,
  type Frecuencia,
  type GastoClub,
  type ModoVencimiento,
  type MonedaBase,
  type MonedaPago,
  type Pagina,
  type ResumenTasas,
} from '../../../../lib/pagos';
import {
  anularGastoAction,
  consultarGastosAction,
  crearGastoAction,
  definirDestinatariosAction,
  eliminarConceptoAction,
  emitirPeriodicosAction,
  generarCargosAction,
  guardarConceptoAction,
  obtenerDestinatariosAction,
} from '../../../acciones/pagos';
import { IconoBuscar, IconoEditar, IconoEliminar, IconoVer } from '../../../componentes/deporte/iconos-deporte';
import { BotonDeportivo } from '../../../componentes/ui/boton-deportivo';
import { ModalConfirmacion } from '../../../componentes/ui/modal-confirmacion';
import { ModalKancha } from '../../../componentes/ui/modal-kancha';
import { PaginacionTabla } from '../../../componentes/ui/paginacion-tabla';
import { SelectorFecha } from '../../../componentes/ui/selector-fecha';
import { SelectorPersonalizado } from '../../../componentes/ui/selector-personalizado';
import { ContenedorCarga, SkeletonFilasTabla } from '../../../componentes/ui/skeleton';
import { useToast } from '../../../componentes/ui/toast-deportivo';

export type PestanaConceptos = 'generales' | 'jugadores' | 'gastos';

interface Props {
  clubId: string;
  pestanaInicial: PestanaConceptos;
  conceptosIniciales: ConceptoPago[];
  tasas: ResumenTasas | null;
  gastosIniciales: Pagina<GastoClub>;
  categorias: CategoriaClub[];
  jugadores: MiembroPlantilla[];
}

const TAMANO_MAXIMO = 7 * 1024 * 1024;
const num = (texto: string) => Number(texto.trim().replace(',', '.'));

function aBase64(archivo: File): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result).split(',')[1] ?? '');
    lector.onerror = () => rechazar(lector.error);
    lector.readAsDataURL(archivo);
  });
}

const CajaError = ({ texto }: { texto: string | null }) =>
  texto ? (
    <div role="alert" className="border border-[#ef4444] bg-[rgba(239,68,68,0.1)] px-3 py-2 text-sm text-[#ef4444]">
      {texto}
    </div>
  ) : null;

export function GestorConceptos({
  clubId,
  pestanaInicial,
  conceptosIniciales,
  tasas,
  gastosIniciales,
  categorias,
  jugadores,
}: Props) {
  const { mostrarToast } = useToast();
  const [pestana, setPestana] = useState<PestanaConceptos>(pestanaInicial);
  const [conceptos, setConceptos] = useState(conceptosIniciales);

  const [modalConcepto, setModalConcepto] = useState<{ concepto: ConceptoPago | null; alcance: AlcanceConcepto } | null>(null);
  const [destinatariosDe, setDestinatariosDe] = useState<ConceptoPago | null>(null);
  const [generarDe, setGenerarDe] = useState<ConceptoPago | null>(null);
  const [porEliminar, setPorEliminar] = useState<ConceptoPago | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [emitiendo, setEmitiendo] = useState(false);

  const moneda: MonedaBase = tasas?.monedaCobro ?? 'USD';
  const generales = conceptos.filter((c) => c.alcance !== 'jugadores');
  const porJugador = conceptos.filter((c) => c.alcance === 'jugadores');

  function actualizarLista(c: ConceptoPago) {
    setConceptos((prev) => (prev.some((x) => x.id === c.id) ? prev.map((x) => (x.id === c.id ? { ...x, ...c } : x)) : [...prev, c]));
  }

  async function alternarActivo(c: ConceptoPago) {
    const res = await guardarConceptoAction(clubId, c.id, { nombre: c.nombre, montoBase: c.montoBase, frecuencia: c.frecuencia, activo: !c.activo });
    if (!res.ok) return mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO ACTUALIZAR', mensaje: res.error });
    actualizarLista({ ...c, ...res.datos, totalCargos: c.totalCargos, totalDestinatarios: c.totalDestinatarios });
  }

  async function confirmarEliminar() {
    if (!porEliminar) return;
    setEliminando(true);
    const res = await eliminarConceptoAction(clubId, porEliminar.id);
    setEliminando(false);
    if (!res.ok) {
      mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO ELIMINAR', mensaje: res.error });
      return;
    }
    setConceptos((prev) => prev.filter((c) => c.id !== porEliminar.id));
    setPorEliminar(null);
    mostrarToast({ tipo: 'exito', titulo: 'CONCEPTO ELIMINADO', mensaje: porEliminar.nombre });
  }

  async function emitirPeriodicos() {
    setEmitiendo(true);
    const res = await emitirPeriodicosAction(clubId);
    setEmitiendo(false);
    if (!res.ok) return mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO EMITIR', mensaje: res.error });
    mostrarToast({
      tipo: 'exito',
      titulo: 'CARGOS EMITIDOS',
      mensaje:
        res.datos.creados > 0
          ? `Se crearon ${res.datos.creados} cargo(s) nuevos${res.datos.yaExistian ? ` (${res.datos.yaExistian} ya existían)` : ''}.`
          : 'No había cargos nuevos por emitir: todos los jugadores ya los tienen.',
    });
    setConceptos((prev) => prev.map((c) => ({ ...c })));
  }

  const PESTANAS: Array<{ id: PestanaConceptos; etiqueta: string }> = [
    { id: 'generales', etiqueta: 'Conceptos generales' },
    { id: 'jugadores', etiqueta: 'Por jugador' },
    { id: 'gastos', etiqueta: 'Gastos del club' },
  ];

  return (
    <section className="kancha-panel kancha-crud-panel">
      <div role="tablist" aria-label="Secciones de conceptos" className="mb-3 flex flex-wrap gap-2">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={pestana === p.id}
            onClick={() => setPestana(p.id)}
            className={`boton boton-chico ${pestana === p.id ? '' : 'boton-secundario'}`}
          >
            {p.etiqueta}
          </button>
        ))}
      </div>

      {(pestana === 'generales' || pestana === 'jugadores') && (
        <>
          <div className="kancha-crud-barra">
            <p className="suave m-0 max-w-[40rem] text-sm">
              {pestana === 'generales'
                ? 'Lo que el club cobra a todos sus jugadores o a una categoría: mensualidad, inscripción, uniforme… Cada concepto define su monto, cada cuánto se cobra y si vence.'
                : 'Cobros que aplican solo a jugadores elegidos (un arbitraje, un uniforme, una multa). También puedes dar becas y descuentos por jugador.'}
            </p>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {pestana === 'generales' && (
                <button type="button" className="boton boton-secundario boton-chico" onClick={emitirPeriodicos} disabled={emitiendo}>
                  {emitiendo ? 'Emitiendo…' : 'Emitir cargos del periodo'}
                </button>
              )}
              <BotonDeportivo
                type="button"
                onClick={() => setModalConcepto({ concepto: null, alcance: pestana === 'jugadores' ? 'jugadores' : 'club' })}
                cargando={false}
                texto="+ Nuevo concepto"
                className="boton boton-chico kancha-btn-crear-rapido"
              />
            </div>
          </div>

          <TablaConceptos
            lista={pestana === 'generales' ? generales : porJugador}
            moneda={moneda}
            vacio={
              pestana === 'generales'
                ? 'Aún no hay conceptos generales.'
                : 'Aún no hay conceptos por jugador. Crea uno para cobrar algo solo a ciertos jugadores.'
            }
            alEditar={(c) => setModalConcepto({ concepto: c, alcance: c.alcance })}
            alGenerar={setGenerarDe}
            alDestinatarios={setDestinatariosDe}
            alAlternar={alternarActivo}
            alEliminar={setPorEliminar}
          />
        </>
      )}

      {pestana === 'gastos' && (
        <PanelGastos clubId={clubId} moneda={moneda} tasas={tasas} gastosIniciales={gastosIniciales} />
      )}

      <ModalConcepto
        datos={modalConcepto}
        clubId={clubId}
        moneda={moneda}
        categorias={categorias}
        jugadores={jugadores}
        alCerrar={() => setModalConcepto(null)}
        alGuardar={(c) => {
          actualizarLista(c);
          setModalConcepto(null);
        }}
      />

      <ModalDestinatarios
        concepto={destinatariosDe}
        clubId={clubId}
        jugadores={jugadores}
        alCerrar={() => setDestinatariosDe(null)}
        alGuardar={(id, total) => {
          setConceptos((prev) => prev.map((c) => (c.id === id ? { ...c, totalDestinatarios: total } : c)));
          setDestinatariosDe(null);
        }}
      />

      <ModalGenerar
        concepto={generarDe}
        clubId={clubId}
        moneda={moneda}
        jugadores={jugadores}
        alCerrar={() => setGenerarDe(null)}
        alGenerar={(id) => {
          setConceptos((prev) => prev.map((c) => (c.id === id ? { ...c } : c)));
          setGenerarDe(null);
        }}
      />

      <ModalConfirmacion
        abierto={Boolean(porEliminar)}
        alCerrar={() => setPorEliminar(null)}
        alConfirmar={confirmarEliminar}
        titulo="Eliminar concepto"
        mensaje={<>¿Eliminar <strong>{porEliminar?.nombre}</strong>? Solo se pueden eliminar conceptos que aún no generaron cargos.</>}
        textoConfirmar="Eliminar"
        textoCargando="Eliminando"
        cargando={eliminando}
        variante="peligro"
      />
    </section>
  );
}

// ============================================================================
// Tabla de conceptos
// ============================================================================
function TablaConceptos({
  lista,
  moneda,
  vacio,
  alEditar,
  alGenerar,
  alDestinatarios,
  alAlternar,
  alEliminar,
}: {
  lista: ConceptoPago[];
  moneda: MonedaBase;
  vacio: string;
  alEditar: (c: ConceptoPago) => void;
  alGenerar: (c: ConceptoPago) => void;
  alDestinatarios: (c: ConceptoPago) => void;
  alAlternar: (c: ConceptoPago) => void;
  alEliminar: (c: ConceptoPago) => void;
}) {
  if (lista.length === 0) return <div className="kancha-vacio">{vacio}</div>;
  return (
    <div className="kancha-tabla-wrap">
      <table className="kancha-tabla">
        <thead>
          <tr>
            <th>CONCEPTO</th>
            <th>MONTO</th>
            <th>CUÁNDO SE COBRA</th>
            <th>VENCIMIENTO</th>
            <th>APLICA A</th>
            <th>ESTADO</th>
            <th className="text-right">ACCIONES</th>
          </tr>
        </thead>
        <tbody>
          {lista.map((c) => (
            <tr key={c.id}>
              <td>
                <div className="flex flex-col gap-0.5">
                  <strong className="kancha-titulo-equipo">{c.nombre}</strong>
                  {c.esSistema && <span className="kancha-badge base w-fit">PREDEFINIDO</span>}
                  {c.totalCargos > 0 && <small className="suave">{c.totalCargos} cargo(s) generados</small>}
                </div>
              </td>
              <td>
                {c.montoBase > 0 ? (
                  <strong>{formatearMonto(c.montoBase, moneda)}</strong>
                ) : (
                  <span className="kancha-badge alerta">DEFINIR MONTO</span>
                )}
              </td>
              <td className="suave">{describirFrecuencia(c)}</td>
              <td className="suave">{describirVencimiento(c)}</td>
              <td className="suave">
                {c.alcance === 'categoria' ? `Categoría ${c.categoriaNombre ?? ''}`.trim() : ETIQUETA_ALCANCE[c.alcance]}
                {c.totalDestinatarios > 0 && (
                  <small className="block">
                    {c.alcance === 'jugadores' ? `${c.totalDestinatarios} jugador(es)` : `${c.totalDestinatarios} con monto distinto`}
                  </small>
                )}
              </td>
              <td>
                <button
                  type="button"
                  onClick={() => alAlternar(c)}
                  className={`kancha-badge ${c.activo ? 'ok' : 'alerta'} cursor-pointer`}
                  title={c.activo ? 'Clic para desactivar' : 'Clic para activar'}
                >
                  {c.activo ? 'ACTIVO' : 'INACTIVO'}
                </button>
              </td>
              <td className="text-right">
                <div className="kancha-tabla__acciones">
                  <button
                    type="button"
                    className="kancha-btn-accion-tabla"
                    onClick={() => alGenerar(c)}
                    disabled={!c.activo || c.montoBase <= 0}
                  >
                    Generar
                  </button>
                  <button type="button" className="kancha-btn-icono" title={c.alcance === 'jugadores' ? 'Jugadores y montos' : 'Montos especiales y becas'} aria-label={`Jugadores y montos de ${c.nombre}`} onClick={() => alDestinatarios(c)}>
                    <IconoVer />
                  </button>
                  <button type="button" className="kancha-btn-icono" title="Editar" aria-label={`Editar ${c.nombre}`} onClick={() => alEditar(c)}>
                    <IconoEditar />
                  </button>
                  {!c.esSistema && (
                    <button type="button" className="kancha-btn-icono peligro" title="Eliminar" aria-label={`Eliminar ${c.nombre}`} onClick={() => alEliminar(c)}>
                      <IconoEliminar />
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ============================================================================
// Crear / editar concepto
// ============================================================================
const TIPOS_CONCEPTO = [
  { valor: 'mensualidad', etiqueta: 'Mensualidad' },
  { valor: 'inscripcion', etiqueta: 'Inscripción' },
  { valor: 'uniforme', etiqueta: 'Uniforme' },
  { valor: 'arbitraje', etiqueta: 'Arbitraje' },
  { valor: 'torneo', etiqueta: 'Torneo' },
  { valor: 'otro', etiqueta: 'Otro' },
];
const DIAS_SEMANA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

interface DestinatarioGuardado {
  descuentoTipo: Destinatario['descuentoTipo'];
  descuentoValor: number;
  motivo?: string;
}

function ModalConcepto({
  datos,
  clubId,
  moneda,
  categorias,
  jugadores,
  alCerrar,
  alGuardar,
}: {
  datos: { concepto: ConceptoPago | null; alcance: AlcanceConcepto } | null;
  clubId: string;
  moneda: MonedaBase;
  categorias: CategoriaClub[];
  jugadores: MiembroPlantilla[];
  alCerrar: () => void;
  alGuardar: (c: ConceptoPago) => void;
}) {
  const { mostrarToast } = useToast();
  const editando = datos?.concepto ?? null;

  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [tipo, setTipo] = useState('otro');
  const [monto, setMonto] = useState('');
  const [frecuencia, setFrecuencia] = useState<Frecuencia>('unico');
  const [dia, setDia] = useState('1');
  const [vencModo, setVencModo] = useState<ModoVencimiento>('ninguno');
  const [vencValor, setVencValor] = useState('');
  const [vencFecha, setVencFecha] = useState('');
  const [alcance, setAlcance] = useState<AlcanceConcepto>('club');
  const [categoriaId, setCategoriaId] = useState('');
  const [activo, setActivo] = useState(true);
  const [jugadoresElegidos, setJugadoresElegidos] = useState<Set<string>>(new Set());
  const [ajustesPrevios, setAjustesPrevios] = useState<Record<string, DestinatarioGuardado>>({});
  const [busquedaJugador, setBusquedaJugador] = useState('');
  const [cargandoJugadores, setCargandoJugadores] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const anioActual = Number(hoyCaracas().slice(0, 4));

  useEffect(() => {
    if (!datos) return;
    const c = datos.concepto;
    const frecInicial: Frecuencia = c?.frecuencia ?? (datos.alcance === 'jugadores' ? 'unico' : 'mensual');
    setNombre(c?.nombre ?? '');
    setDescripcion(c?.descripcion ?? '');
    setTipo(c?.tipo ?? 'otro');
    setMonto(c && c.montoBase > 0 ? String(c.montoBase) : '');
    setFrecuencia(frecInicial);
    setDia(String(c?.diaEmision ?? 1));
    const modoInicial: ModoVencimiento =
      c?.vencimientoModo ?? 'ninguno';
    setVencModo(frecInicial === 'unico' && modoInicial === 'dia_fijo' ? 'fecha_fija' : modoInicial);
    setVencValor(c?.vencimientoValor !== null && c?.vencimientoValor !== undefined ? String(c.vencimientoValor) : '');
    setVencFecha(c?.vencimientoFecha ? c.vencimientoFecha.slice(0, 10) : '');
    setAlcance(c?.alcance ?? datos.alcance);
    setCategoriaId(c?.categoriaId ?? categorias[0]?.id ?? '');
    setActivo(c?.activo ?? true);
    setJugadoresElegidos(new Set());
    setAjustesPrevios({});
    setBusquedaJugador('');
    setError(null);

    if (!c) {
      setCargandoJugadores(false);
      return;
    }

    let vigente = true;
    setCargandoJugadores(true);
    void obtenerDestinatariosAction(clubId, c.id).then((res) => {
      if (!vigente) return;
      setCargandoJugadores(false);
      if (!res.ok) return;
      const seleccionados = new Set<string>();
      const mapaAjustes: Record<string, DestinatarioGuardado> = {};
      res.datos.forEach((d: Destinatario) => {
        seleccionados.add(d.miembroId);
        mapaAjustes[d.miembroId] = {
          descuentoTipo: d.descuentoTipo,
          descuentoValor: d.descuentoValor,
          motivo: d.motivo ?? undefined,
        };
      });
      setJugadoresElegidos(seleccionados);
      setAjustesPrevios(mapaAjustes);
    });
    return () => {
      vigente = false;
    };
  }, [datos, categorias, clubId]);

  const jugadoresVisibles = useMemo(() => {
    const q = busquedaJugador.trim().toLowerCase();
    return jugadores.filter((j) => !q || `${j.nombres} ${j.apellidos} ${j.categoriaNombre}`.toLowerCase().includes(q));
  }, [jugadores, busquedaJugador]);

  function alternarJugador(miembroId: string, marcado: boolean): void {
    setJugadoresElegidos((prev) => {
      const siguiente = new Set(prev);
      if (marcado) siguiente.add(miembroId);
      else siguiente.delete(miembroId);
      return siguiente;
    });
  }

  function seleccionarTodosVisibles(): void {
    setJugadoresElegidos((prev) => {
      const siguiente = new Set(prev);
      jugadoresVisibles.forEach((j) => siguiente.add(j.id));
      return siguiente;
    });
  }

  function limpiarSeleccion(): void {
    setJugadoresElegidos(new Set());
  }

  function alCambiarFrecuencia(nueva: Frecuencia): void {
    setFrecuencia(nueva);
    if (nueva === 'unico' && vencModo === 'dia_fijo') {
      setVencModo('fecha_fija');
    } else if (nueva !== 'unico' && vencModo === 'fecha_fija') {
      setVencModo('dia_fijo');
    }
  }

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const montoNum = monto.trim() ? num(monto) : 0;
    if (!nombre.trim()) return setError('Ponle un nombre al concepto.');
    if (!(montoNum >= 0) || Number.isNaN(montoNum)) return setError('El monto no es válido.');
    if (frecuencia !== 'unico' && frecuencia !== 'semanal') {
      const diaNum = Math.trunc(num(dia));
      if (!dia.trim() || Number.isNaN(diaNum) || diaNum < 1 || diaNum > 31) {
        return setError('El día de emisión debe estar entre 1 y 31.');
      }
    }
    if (vencModo === 'fecha_fija') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(vencFecha)) {
        return setError('Selecciona una fecha específica de vencimiento (día, mes y año).');
      }
    } else if (vencModo === 'dia_fijo') {
      const val = Math.trunc(num(vencValor));
      if (!vencValor.trim() || Number.isNaN(val) || val < 1 || val > 31) {
        return setError('El día de vencimiento debe estar entre 1 y 31.');
      }
    } else if (vencModo === 'dias_despues') {
      const val = Math.trunc(num(vencValor));
      if (!vencValor.trim() || Number.isNaN(val) || val < 0 || val > 366) {
        return setError('Los días para pagar deben estar entre 0 y 366.');
      }
    }
    if (alcance === 'categoria' && !categoriaId) return setError('Elige la categoría.');
    if (alcance === 'jugadores' && jugadores.length > 0 && jugadoresElegidos.size === 0) {
      return setError('Selecciona al menos un jugador al que aplica este cobro.');
    }

    setGuardando(true);
    try {
      const res = await guardarConceptoAction(clubId, editando?.id ?? null, {
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || undefined,
        tipo: editando?.esSistema ? undefined : tipo,
        montoBase: montoNum,
        frecuencia,
        diaEmision: frecuencia === 'unico' ? undefined : Math.trunc(num(dia) || 1),
        vencimientoModo: vencModo,
        vencimientoValor:
          vencModo === 'dia_fijo' || vencModo === 'dias_despues' ? Math.trunc(num(vencValor)) : undefined,
        vencimientoFecha: vencModo === 'fecha_fija' ? vencFecha : undefined,
        alcance,
        categoriaId: alcance === 'categoria' ? categoriaId : undefined,
        activo,
      });
      if (!res.ok) return setError(res.error);

      let totalDestinatarios = editando?.totalDestinatarios ?? 0;
      if (alcance === 'jugadores') {
        const entradas = [...jugadoresElegidos].map((miembroId) => {
          const previo = ajustesPrevios[miembroId];
          return {
            miembroId,
            descuentoTipo: previo?.descuentoTipo ?? 'ninguno',
            descuentoValor: previo?.descuentoValor ?? 0,
            motivo: previo?.motivo,
          };
        });
        const resDest = await definirDestinatariosAction(clubId, res.datos.id, entradas);
        if (!resDest.ok) {
          return setError(`El concepto se guardó, pero no se pudieron guardar los jugadores: ${resDest.error}`);
        }
        totalDestinatarios = entradas.length;
      }

      mostrarToast({ tipo: 'exito', titulo: editando ? 'CONCEPTO ACTUALIZADO' : 'CONCEPTO CREADO', mensaje: res.datos.nombre });
      alGuardar({ ...res.datos, totalCargos: editando?.totalCargos ?? 0, totalDestinatarios });
    } finally {
      setGuardando(false);
    }
  }

  const etiquetaDia = frecuencia === 'semanal' ? 'Día de la semana' : frecuencia === 'anual' ? 'Día de enero' : 'Día del mes';

  return (
    <ModalKancha
      abierto={Boolean(datos)}
      alCerrar={alCerrar}
      etiqueta="CONCEPTO DE PAGO"
      titulo={editando ? `Editar: ${editando.nombre}` : 'Nuevo concepto'}
      ariaLabel="Concepto de pago"
      ancho="ancha"
      deshabilitarCerrar={guardando}
    >
      <form onSubmit={enviar} className="formulario" noValidate>
        <CajaError texto={error} />

        <p className="kancha-form-seccion">Datos del concepto</p>
        <div className="par">
          <label>
            Nombre *
            <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={100} placeholder="Ej: Mensualidad, Uniforme 2027" autoFocus />
          </label>
          <label>
            Tipo
            <SelectorPersonalizado ariaLabel="Tipo de concepto" valor={tipo} alCambiar={setTipo} deshabilitado={Boolean(editando?.esSistema)} opciones={TIPOS_CONCEPTO} />
          </label>
        </div>
        <label>
          Descripción (opcional)
          <input type="text" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={300} placeholder="Para qué se cobra" />
        </label>

        <p className="kancha-form-seccion">Monto y frecuencia</p>
        <div className="par">
          <label>
            Monto ({moneda === 'USD' ? '$ dólares' : '€ euros'})
            <input type="text" inputMode="decimal" value={monto} onChange={(e) => setMonto(soloDecimal(e.target.value, 2))} placeholder="0,00" />
          </label>
          <label>
            Frecuencia
            <SelectorPersonalizado
              ariaLabel="Frecuencia de cobro"
              valor={frecuencia}
              alCambiar={(v) => alCambiarFrecuencia(v as Frecuencia)}
              opciones={(Object.keys(ETIQUETA_FRECUENCIA) as Frecuencia[]).map((f) => ({ valor: f, etiqueta: ETIQUETA_FRECUENCIA[f] }))}
            />
          </label>
        </div>
        {frecuencia !== 'unico' && (
          <label>
            {etiquetaDia} en que se genera el cargo
            {frecuencia === 'semanal' ? (
              <SelectorPersonalizado
                ariaLabel="Día de la semana"
                valor={dia}
                alCambiar={setDia}
                opciones={DIAS_SEMANA.map((d, i) => ({ valor: String(i + 1), etiqueta: d }))}
              />
            ) : (
              <input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={2} value={dia} onChange={(e) => setDia(soloDigitos(e.target.value, 2))} placeholder="1 - 31" />
            )}
          </label>
        )}
        <small className="suave -mt-2">El monto se convierte a bolívares con la tasa del día en que el jugador paga.</small>

        <p className="kancha-form-seccion">Vencimiento</p>
        <div className="par">
          <label>
            ¿Vence?
            <SelectorPersonalizado
              ariaLabel="Modo de vencimiento"
              valor={vencModo}
              alCambiar={(v) => setVencModo(v as ModoVencimiento)}
              opciones={
                frecuencia === 'unico'
                  ? [
                      { valor: 'ninguno', etiqueta: 'Sin vencimiento' },
                      { valor: 'fecha_fija', etiqueta: 'Fecha específica' },
                      { valor: 'dias_despues', etiqueta: 'N días después de emitir' },
                    ]
                  : [
                      { valor: 'ninguno', etiqueta: 'Sin vencimiento' },
                      { valor: 'dia_fijo', etiqueta: 'Día fijo del mes' },
                      { valor: 'dias_despues', etiqueta: 'N días después de emitir' },
                    ]
              }
            />
          </label>
          {vencModo === 'fecha_fija' ? (
            <div className="campo-grupo">
              <span className="campo-etiqueta">Fecha de vencimiento *</span>
              <SelectorFecha
                valor={vencFecha}
                alCambiar={setVencFecha}
                anioMin={anioActual}
                anioMax={anioActual + 5}
                ordenAnios="asc"
              />
            </div>
          ) : vencModo !== 'ninguno' ? (
            <label>
              {vencModo === 'dia_fijo' ? 'Día del mes en que vence' : 'Días para pagar'}
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={vencModo === 'dia_fijo' ? 2 : 3}
                value={vencValor}
                onChange={(e) => setVencValor(soloDigitos(e.target.value, vencModo === 'dia_fijo' ? 2 : 3))}
                placeholder={vencModo === 'dia_fijo' ? '1 - 31' : 'Ej: 15'}
              />
            </label>
          ) : (
            <span className="suave self-end pb-2 text-xs">Sin fecha límite: nunca figurará como vencido.</span>
          )}
        </div>

        <p className="kancha-form-seccion">A quién se cobra</p>
        <div className="par">
          <label>
            Aplica a
            <SelectorPersonalizado
              ariaLabel="A quién aplica"
              valor={alcance}
              alCambiar={(v) => setAlcance(v as AlcanceConcepto)}
              opciones={(Object.keys(ETIQUETA_ALCANCE) as AlcanceConcepto[]).map((a) => ({ valor: a, etiqueta: ETIQUETA_ALCANCE[a] }))}
            />
          </label>
          {alcance === 'categoria' && (
            <label>
              Categoría
              <SelectorPersonalizado ariaLabel="Categoría" valor={categoriaId} alCambiar={setCategoriaId} opciones={categorias.map((c) => ({ valor: c.id, etiqueta: c.nombre }))} />
            </label>
          )}
        </div>
        {alcance === 'jugadores' && (
          <div className="flex flex-col gap-2 border border-[var(--borde)] bg-[var(--fondo)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="kancha-panel__etiqueta">
                JUGADORES SELECCIONADOS ({jugadoresElegidos.size})
              </span>
              {jugadores.length > 0 && (
                <div className="flex items-center gap-2">
                  <button type="button" className="kancha-btn-inline" onClick={seleccionarTodosVisibles}>
                    Seleccionar todos
                  </button>
                  {jugadoresElegidos.size > 0 && (
                    <button type="button" className="kancha-btn-inline" onClick={limpiarSeleccion}>
                      Quitar todos
                    </button>
                  )}
                </div>
              )}
            </div>

            {cargandoJugadores ? (
              <ContenedorCarga etiqueta="Cargando jugadores seleccionados">
                <SkeletonFilasTabla filas={3} columnas={2} />
              </ContenedorCarga>
            ) : jugadores.length === 0 ? (
              <p className="suave m-0 text-xs">Aún no hay jugadores activos en el club.</p>
            ) : (
              <>
                <div className="kancha-buscador-wrap">
                  <IconoBuscar className="kancha-buscador-icono" />
                  <input
                    type="search"
                    value={busquedaJugador}
                    onChange={(e) => setBusquedaJugador(e.target.value)}
                    placeholder="Buscar jugador o división…"
                    className="kancha-buscador"
                  />
                </div>
                <div className="max-h-[12rem] overflow-y-auto border border-[var(--borde)] bg-[var(--superficie)]">
                  {jugadoresVisibles.length === 0 ? (
                    <div className="p-3 text-center text-xs suave">Ningún jugador coincide con la búsqueda.</div>
                  ) : (
                    jugadoresVisibles.map((j) => {
                      const ajuste = ajustesPrevios[j.id];
                      const tieneAjuste = ajuste && ajuste.descuentoTipo !== 'ninguno';
                      return (
                        <label
                          key={j.id}
                          className="flex cursor-pointer items-center justify-between gap-2 border-b border-[var(--borde)] px-3 py-1.5 text-sm last:border-b-0"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={jugadoresElegidos.has(j.id)}
                              onChange={(e) => alternarJugador(j.id, e.target.checked)}
                            />
                            <span>
                              <strong>{j.nombres} {j.apellidos}</strong>
                              <small className="suave ml-2">{j.categoriaNombre}</small>
                            </span>
                          </span>
                          {tieneAjuste && (
                            <span className="kancha-badge base">
                              {ajuste.descuentoTipo === 'fijo'
                                ? `Especial: ${formatearMonto(ajuste.descuentoValor, moneda)}`
                                : ajuste.descuentoTipo === 'porcentaje'
                                  ? `-${ajuste.descuentoValor}%`
                                  : `-${formatearMonto(ajuste.descuentoValor, moneda)}`}
                            </span>
                          )}
                        </label>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        )}

        <small className="suave -mt-2">
          {alcance === 'jugadores'
            ? 'Puedes ajustar becas o montos especiales por jugador luego desde «Jugadores y montos».'
            : 'Si algún jugador debe pagar un monto distinto (más o menos), asígnalo luego con «Jugadores y montos» sin cambiar el monto general.'}
        </small>

        <div className="border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2 text-sm">
          {monto.trim() && num(monto) > 0 ? (
            <>
              Se cobrará <strong>{formatearMonto(num(monto), moneda)}</strong> · {describirFrecuencia({ frecuencia, diaEmision: Math.trunc(num(dia) || 1) }).toLowerCase()} ·{' '}
              {describirVencimiento({
                vencimientoModo: vencModo,
                vencimientoValor: vencValor.trim() === '' ? null : Math.trunc(num(vencValor)),
                vencimientoFecha: vencModo === 'fecha_fija' ? (vencFecha || null) : null,
              }).toLowerCase()}.
            </>
          ) : (
            <span className="suave">Define el monto para ver el resumen del cobro.</span>
          )}
        </div>

        <label className="kancha-check-compacto">
          <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
          <span>Concepto activo (genera cargos)</span>
        </label>

        <div className="kancha-modal-pie">
          <button type="button" className="boton boton-secundario boton-chico" onClick={alCerrar} disabled={guardando}>
            Cancelar
          </button>
          <BotonDeportivo
            type="submit"
            cargando={guardando}
            disabled={cargandoJugadores}
            texto={editando ? 'Guardar cambios' : 'Crear concepto'}
            textoCargando="Guardando"
            className="boton boton-chico"
          />
        </div>
      </form>
    </ModalKancha>
  );
}

// ============================================================================
// Destinatarios y becas
// ============================================================================
interface FilaDestinatario {
  incluido: boolean;
  tipo: 'ninguno' | 'porcentaje' | 'monto' | 'fijo';
  valor: string;
  motivo: string;
}

function ModalDestinatarios({
  concepto,
  clubId,
  jugadores,
  alCerrar,
  alGuardar,
}: {
  concepto: ConceptoPago | null;
  clubId: string;
  jugadores: MiembroPlantilla[];
  alCerrar: () => void;
  alGuardar: (conceptoId: string, total: number) => void;
}) {
  const { mostrarToast } = useToast();
  const [filas, setFilas] = useState<Record<string, FilaDestinatario>>({});
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const soloJugadores = concepto?.alcance === 'jugadores';

  useEffect(() => {
    if (!concepto) return;
    setBusqueda('');
    setError(null);
    setFilas({});
    setCargando(true);
    let vigente = true;
    void obtenerDestinatariosAction(clubId, concepto.id).then((res) => {
      if (!vigente) return;
      setCargando(false);
      if (!res.ok) return setError(res.error);
      const mapa: Record<string, FilaDestinatario> = {};
      res.datos.forEach((d: Destinatario) => {
        mapa[d.miembroId] = { incluido: true, tipo: d.descuentoTipo, valor: d.descuentoValor ? String(d.descuentoValor) : '', motivo: d.motivo ?? '' };
      });
      setFilas(mapa);
    });
    return () => {
      vigente = false;
    };
  }, [concepto, clubId]);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return jugadores.filter((j) => !q || `${j.nombres} ${j.apellidos} ${j.categoriaNombre}`.toLowerCase().includes(q));
  }, [jugadores, busqueda]);

  const fila = (id: string): FilaDestinatario => filas[id] ?? { incluido: false, tipo: 'ninguno', valor: '', motivo: '' };
  const cambiar = (id: string, parte: Partial<FilaDestinatario>) => setFilas((prev) => ({ ...prev, [id]: { ...fila(id), ...parte } }));

  async function guardar() {
    if (!concepto) return;
    setError(null);
    const entradas: Array<{ miembroId: string; descuentoTipo: string; descuentoValor: number; motivo?: string }> = [];
    for (const j of jugadores) {
      const f = fila(j.id);
      const tieneDescuento = f.tipo !== 'ninguno';
      if (soloJugadores ? !f.incluido : !tieneDescuento) continue;
      const valor = tieneDescuento ? num(f.valor || '0') : 0;
      if (tieneDescuento && !(valor > 0)) return setError(`Indica el ${f.tipo === 'fijo' ? 'monto especial' : 'descuento'} de ${j.nombres} ${j.apellidos}.`);
      if (f.tipo === 'porcentaje' && valor > 100) return setError('Un porcentaje no puede superar 100.');
      entradas.push({ miembroId: j.id, descuentoTipo: f.tipo, descuentoValor: valor, motivo: tieneDescuento && f.motivo.trim() ? f.motivo.trim() : undefined });
    }
    setGuardando(true);
    try {
      const res = await definirDestinatariosAction(clubId, concepto.id, entradas);
      if (!res.ok) return setError(res.error);
      const ajustados = res.datos.cargosActualizados;
      mostrarToast({
        tipo: 'exito',
        titulo: 'GUARDADO',
        mensaje: `${soloJugadores ? `${entradas.length} jugador(es) elegidos` : `${entradas.length} monto(s) especial(es) o beca(s)`}${ajustados > 0 ? ` · ${ajustados} cargo(s) del periodo actualizados` : ''}.`,
      });
      alGuardar(concepto.id, entradas.length);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalKancha
      abierto={Boolean(concepto)}
      alCerrar={alCerrar}
      etiqueta={soloJugadores ? 'JUGADORES DEL CONCEPTO' : 'MONTOS ESPECIALES Y BECAS'}
      titulo={concepto?.nombre ?? ''}
      ariaLabel="Jugadores y montos"
      ancho="ancha"
      deshabilitarCerrar={guardando}
    >
      <p className="suave mt-0 text-sm">
        {soloJugadores
          ? 'Marca los jugadores a quienes se les cobra este concepto. A cada uno puedes darle un descuento o un monto distinto.'
          : 'Todos pagan el monto general del concepto. Aquí defines excepciones: un descuento, una beca (100% = no se cobra) o un monto especial, que puede ser mayor o menor. Se actualizan los cargos de este periodo que aún no tienen pagos; los ya abonados y los de meses anteriores no cambian.'}
      </p>
      <CajaError texto={error} />
      <div className="kancha-buscador-wrap my-2">
        <IconoBuscar className="kancha-buscador-icono" />
        <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar jugador…" className="kancha-buscador" />
      </div>

      {cargando ? (
        <ContenedorCarga etiqueta="Cargando jugadores"><SkeletonFilasTabla filas={4} columnas={4} /></ContenedorCarga>
      ) : visibles.length === 0 ? (
        <div className="kancha-vacio">No hay jugadores activos para mostrar.</div>
      ) : (
        <div className="max-h-[22rem] overflow-y-auto">
          <table className="kancha-tabla">
            <thead>
              <tr>
                {soloJugadores && <th>INCLUIR</th>}
                <th>JUGADOR</th>
                <th>AJUSTE</th>
                <th>VALOR</th>
                <th>MOTIVO</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((j) => {
                const f = fila(j.id);
                return (
                  <tr key={j.id}>
                    {soloJugadores && (
                      <td>
                        <input type="checkbox" checked={f.incluido} onChange={(e) => cambiar(j.id, { incluido: e.target.checked })} aria-label={`Incluir a ${j.nombres} ${j.apellidos}`} />
                      </td>
                    )}
                    <td>
                      <strong>{j.nombres} {j.apellidos}</strong>
                      <small className="suave block">{j.categoriaNombre}</small>
                    </td>
                    <td style={{ minWidth: '10rem' }}>
                      <SelectorPersonalizado
                        ariaLabel={`Ajuste de ${j.nombres}`}
                        compacto
                        valor={f.tipo}
                        alCambiar={(v) => cambiar(j.id, { tipo: v as FilaDestinatario['tipo'], incluido: f.incluido || v !== 'ninguno' })}
                        opciones={[
                          { valor: 'ninguno', etiqueta: 'Monto normal' },
                          { valor: 'fijo', etiqueta: 'Monto especial' },
                          { valor: 'porcentaje', etiqueta: 'Descuento (%)' },
                          { valor: 'monto', etiqueta: 'Descuento (monto)' },
                        ]}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        inputMode="decimal"
                        className="campo w-24"
                        disabled={f.tipo === 'ninguno'}
                        value={f.valor}
                        onChange={(e) => cambiar(j.id, { valor: soloDecimal(e.target.value, 2) })}
                        aria-label={`Valor del ajuste de ${j.nombres}`}
                        placeholder={f.tipo === 'porcentaje' ? '25' : f.tipo === 'fijo' ? '45,00' : '5,00'}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="campo w-44"
                        disabled={f.tipo === 'ninguno'}
                        value={f.motivo}
                        maxLength={200}
                        onChange={(e) => cambiar(j.id, { motivo: e.target.value })}
                        aria-label={`Motivo del ajuste de ${j.nombres}`}
                        placeholder="Ej: categoría superior"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="kancha-modal-pie">
        <button type="button" className="boton boton-secundario boton-chico" onClick={alCerrar} disabled={guardando}>
          Cancelar
        </button>
        <BotonDeportivo type="button" onClick={guardar} cargando={guardando} texto="Guardar" textoCargando="Guardando" className="boton boton-chico" disabled={cargando} />
      </div>
    </ModalKancha>
  );
}

// ============================================================================
// Generar cargos ahora
// ============================================================================
function ModalGenerar({
  concepto,
  clubId,
  moneda,
  jugadores,
  alCerrar,
  alGenerar,
}: {
  concepto: ConceptoPago | null;
  clubId: string;
  moneda: MonedaBase;
  jugadores: MiembroPlantilla[];
  alCerrar: () => void;
  alGenerar: (conceptoId: string) => void;
}) {
  const { mostrarToast } = useToast();
  const [soloElegidos, setSoloElegidos] = useState(false);
  const [elegidos, setElegidos] = useState<Set<string>>(new Set());
  const [busqueda, setBusqueda] = useState('');
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSoloElegidos(false);
    setElegidos(new Set());
    setBusqueda('');
    setError(null);
  }, [concepto]);

  const visibles = jugadores.filter((j) => {
    const q = busqueda.trim().toLowerCase();
    return !q || `${j.nombres} ${j.apellidos}`.toLowerCase().includes(q);
  });

  async function generar() {
    if (!concepto) return;
    setError(null);
    if (soloElegidos && elegidos.size === 0) return setError('Elige al menos un jugador.');
    setProcesando(true);
    try {
      const res = await generarCargosAction(clubId, concepto.id, soloElegidos ? [...elegidos] : undefined);
      if (!res.ok) return setError(res.error);
      const r = res.datos;
      mostrarToast({
        tipo: r.creados > 0 ? 'exito' : 'info',
        titulo: r.creados > 0 ? 'CARGOS GENERADOS' : 'SIN CARGOS NUEVOS',
        mensaje: r.sinDestinatarios
          ? 'El concepto no tiene jugadores a quienes cobrar. Revisa su alcance o sus destinatarios.'
          : `${r.creados} nuevo(s)${r.yaExistian ? ` · ${r.yaExistian} ya existían` : ''}${r.omitidosPorBeca ? ` · ${r.omitidosPorBeca} con beca total` : ''}.`,
      });
      alGenerar(concepto.id);
    } finally {
      setProcesando(false);
    }
  }

  return (
    <ModalKancha
      abierto={Boolean(concepto)}
      alCerrar={alCerrar}
      etiqueta="GENERAR CARGOS"
      titulo={concepto ? `${concepto.nombre} · ${formatearMonto(concepto.montoBase, moneda)}` : ''}
      ariaLabel="Generar cargos"
      ancho="ancha"
      deshabilitarCerrar={procesando}
    >
      <p className="suave mt-0 text-sm">
        Se crea un cargo por jugador para el periodo en curso. Si un jugador ya lo tiene, no se duplica.
      </p>
      <CajaError texto={error} />
      <label className="kancha-check-compacto">
        <input type="checkbox" checked={soloElegidos} onChange={(e) => setSoloElegidos(e.target.checked)} />
        <span>Solo a jugadores que elija (en vez de a todos los del concepto)</span>
      </label>
      {soloElegidos && (
        <>
          <div className="kancha-buscador-wrap my-2">
            <IconoBuscar className="kancha-buscador-icono" />
            <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar jugador…" className="kancha-buscador" />
          </div>
          <div className="max-h-[16rem] overflow-y-auto border border-[var(--borde)]">
            {visibles.map((j) => (
              <label key={j.id} className="flex cursor-pointer items-center gap-2 border-b border-[var(--borde)] px-3 py-1.5 text-sm last:border-b-0">
                <input
                  type="checkbox"
                  checked={elegidos.has(j.id)}
                  onChange={(e) =>
                    setElegidos((prev) => {
                      const nuevo = new Set(prev);
                      if (e.target.checked) nuevo.add(j.id);
                      else nuevo.delete(j.id);
                      return nuevo;
                    })
                  }
                />
                <span>{j.nombres} {j.apellidos}</span>
                <small className="suave">{j.categoriaNombre}</small>
              </label>
            ))}
          </div>
        </>
      )}
      <div className="kancha-modal-pie">
        <button type="button" className="boton boton-secundario boton-chico" onClick={alCerrar} disabled={procesando}>
          Cancelar
        </button>
        <BotonDeportivo type="button" onClick={generar} cargando={procesando} texto="Generar cargos" textoCargando="Generando" className="boton boton-chico" />
      </div>
    </ModalKancha>
  );
}

// ============================================================================
// Gastos del club
// ============================================================================
function PanelGastos({
  clubId,
  moneda,
  tasas,
  gastosIniciales,
}: {
  clubId: string;
  moneda: MonedaBase;
  tasas: ResumenTasas | null;
  gastosIniciales: Pagina<GastoClub>;
}) {
  const { mostrarToast } = useToast();
  const [datos, setDatos] = useState(gastosIniciales);
  const [busqueda, setBusqueda] = useState('');
  const [categoria, setCategoria] = useState('todas');
  const [pagina, setPagina] = useState(1);
  const [cargando, setCargando] = useState(false);
  const [creando, setCreando] = useState(false);
  const [porAnular, setPorAnular] = useState<GastoClub | null>(null);
  const [anulando, setAnulando] = useState(false);
  const primera = useRef(true);
  const peticion = useRef(0);

  const recargar = useCallback(
    async (paginaPedida: number) => {
      const id = ++peticion.current;
      setCargando(true);
      const res = await consultarGastosAction(clubId, { q: busqueda.trim() || undefined, categoria, pagina: paginaPedida, porPagina: 10 });
      if (id !== peticion.current) return;
      setCargando(false);
      if (res.ok) setDatos(res.datos);
      else mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO CARGAR', mensaje: res.error });
    },
    [clubId, busqueda, categoria, mostrarToast],
  );

  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    const t = setTimeout(() => {
      setPagina(1);
      void recargar(1);
    }, 300);
    return () => clearTimeout(t);
  }, [busqueda, categoria, recargar]);

  async function confirmarAnular() {
    if (!porAnular) return;
    setAnulando(true);
    const res = await anularGastoAction(clubId, porAnular.id);
    setAnulando(false);
    if (!res.ok) return mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO ANULAR', mensaje: res.error });
    mostrarToast({ tipo: 'exito', titulo: 'GASTO ANULADO', mensaje: porAnular.concepto });
    setPorAnular(null);
    await recargar(pagina);
  }

  return (
    <>
      <div className="kancha-crud-barra">
        <div className="kancha-crud-filtros">
          <div className="kancha-buscador-wrap">
            <IconoBuscar className="kancha-buscador-icono" />
            <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar gasto…" className="kancha-buscador" />
          </div>
          <SelectorPersonalizado
            ariaLabel="Filtrar por categoría de gasto"
            barra
            valor={categoria}
            alCambiar={setCategoria}
            opciones={[{ valor: 'todas', etiqueta: 'Todas las categorías' }, ...(Object.keys(ETIQUETA_CATEGORIA_GASTO) as CategoriaGasto[]).map((c) => ({ valor: c, etiqueta: ETIQUETA_CATEGORIA_GASTO[c] }))]}
          />
        </div>
        <BotonDeportivo type="button" onClick={() => setCreando(true)} cargando={false} texto="+ Registrar gasto" className="boton boton-chico kancha-btn-crear-rapido" />
      </div>

      {cargando && datos.items.length === 0 ? (
        <ContenedorCarga etiqueta="Cargando gastos"><SkeletonFilasTabla filas={4} columnas={5} /></ContenedorCarga>
      ) : datos.items.length === 0 ? (
        <div className="kancha-vacio">{busqueda || categoria !== 'todas' ? 'Ningún gasto coincide con los filtros.' : 'Aún no hay gastos registrados (arbitraje, cancha, uniformes…).'}</div>
      ) : (
        <div className={`kancha-tabla-wrap${cargando ? ' opacity-60' : ''}`}>
          <table className="kancha-tabla">
            <thead>
              <tr>
                <th>GASTO</th>
                <th>CATEGORÍA</th>
                <th>MONTO</th>
                <th>FECHA</th>
                <th>COMPROBANTE</th>
                <th className="text-right">ACCIONES</th>
              </tr>
            </thead>
            <tbody>
              {datos.items.map((g) => (
                <tr key={g.id}>
                  <td><strong className="kancha-titulo-equipo">{g.concepto}</strong>{g.notas && <small className="suave block">{g.notas}</small>}</td>
                  <td><span className="kancha-badge">{ETIQUETA_CATEGORIA_GASTO[g.categoriaGasto].toUpperCase()}</span></td>
                  <td>
                    <strong>{formatearMonto(g.monto, g.moneda)}</strong>
                    {g.moneda !== g.monedaBase && <small className="suave block">≈ {formatearMonto(g.montoBase, g.monedaBase)}</small>}
                  </td>
                  <td className="suave">{formatearFechaCorta(g.fechaGasto)}</td>
                  <td>
                    {g.comprobanteUrl ? (
                      <a href={g.comprobanteUrl} target="_blank" rel="noopener noreferrer" className="kancha-btn-inline">Ver</a>
                    ) : (
                      <span className="suave">—</span>
                    )}
                  </td>
                  <td className="text-right">
                    <div className="kancha-tabla__acciones">
                      <button type="button" className="kancha-btn-icono peligro" title="Anular gasto" aria-label={`Anular ${g.concepto}`} onClick={() => setPorAnular(g)}>
                        <IconoEliminar />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <PaginacionTabla totalItems={datos.total} paginaActual={pagina} porPagina={10} alCambiarPagina={(p) => { setPagina(p); void recargar(p); }} />

      <ModalGasto
        abierto={creando}
        clubId={clubId}
        moneda={moneda}
        tasas={tasas}
        alCerrar={() => setCreando(false)}
        alCrear={async () => {
          setCreando(false);
          setPagina(1);
          await recargar(1);
        }}
      />
      <ModalConfirmacion
        abierto={Boolean(porAnular)}
        alCerrar={() => setPorAnular(null)}
        alConfirmar={confirmarAnular}
        titulo="Anular gasto"
        mensaje={<>¿Anular el gasto <strong>{porAnular?.concepto}</strong>? Quedará registrado como anulado y dejará de sumar en las estadísticas.</>}
        textoConfirmar="Anular"
        textoCargando="Anulando"
        cargando={anulando}
        variante="peligro"
      />
    </>
  );
}

function ModalGasto({
  abierto,
  clubId,
  moneda,
  tasas,
  alCerrar,
  alCrear,
}: {
  abierto: boolean;
  clubId: string;
  moneda: MonedaBase;
  tasas: ResumenTasas | null;
  alCerrar: () => void;
  alCrear: () => Promise<void>;
}) {
  const { mostrarToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [concepto, setConcepto] = useState('');
  const [categoria, setCategoria] = useState<CategoriaGasto>('otro');
  const [monedaGasto, setMonedaGasto] = useState<MonedaPago>('VES');
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState(hoyCaracas());
  const [notas, setNotas] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setConcepto('');
    setCategoria('otro');
    setMonedaGasto('VES');
    setMonto('');
    setFecha(hoyCaracas());
    setNotas('');
    setArchivo(null);
    setError(null);
  }, [abierto]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const montoNum = num(monto);
    if (!concepto.trim()) return setError('Describe el gasto.');
    if (!(montoNum > 0)) return setError('Indica un monto mayor a cero.');
    if (archivo && archivo.size > TAMANO_MAXIMO) return setError('El comprobante supera los 7 MB.');
    setGuardando(true);
    try {
      const res = await crearGastoAction(clubId, {
        concepto: concepto.trim(),
        categoriaGasto: categoria,
        moneda: monedaGasto,
        monto: montoNum,
        fechaGasto: fecha || undefined,
        notas: notas.trim() || undefined,
        comprobante: archivo ? { nombreArchivo: archivo.name, tipoMime: archivo.type, contenidoBase64: await aBase64(archivo) } : undefined,
      });
      if (!res.ok) return setError(res.error);
      mostrarToast({ tipo: 'exito', titulo: 'GASTO REGISTRADO', mensaje: `${res.datos.concepto} · ${formatearMonto(res.datos.monto, res.datos.moneda)}` });
      await alCrear();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalKancha abierto={abierto} alCerrar={alCerrar} etiqueta="TESORERÍA" titulo="Registrar gasto" ariaLabel="Registrar gasto" ancho="ancha" deshabilitarCerrar={guardando}>
      <form onSubmit={enviar} className="formulario" noValidate>
        <CajaError texto={error} />
        <div className="par">
          <label>
            Concepto *
            <input type="text" value={concepto} onChange={(e) => setConcepto(e.target.value)} maxLength={150} placeholder="Ej: Pago de árbitro, fecha 3" autoFocus />
          </label>
          <label>
            Categoría
            <SelectorPersonalizado
              ariaLabel="Categoría del gasto"
              valor={categoria}
              alCambiar={(v) => setCategoria(v as CategoriaGasto)}
              opciones={(Object.keys(ETIQUETA_CATEGORIA_GASTO) as CategoriaGasto[]).map((c) => ({ valor: c, etiqueta: ETIQUETA_CATEGORIA_GASTO[c] }))}
            />
          </label>
        </div>
        <div className="par">
          <label>
            Moneda *
            <SelectorPersonalizado
              ariaLabel="Moneda del gasto"
              valor={monedaGasto}
              alCambiar={(v) => setMonedaGasto(v as MonedaPago)}
              opciones={[{ valor: 'VES', etiqueta: 'Bolívares (Bs.)' }, { valor: 'USD', etiqueta: 'Dólares ($)' }, { valor: 'EUR', etiqueta: 'Euros (€)' }]}
            />
          </label>
          <label>
            Monto *
            <input type="text" inputMode="decimal" value={monto} onChange={(e) => setMonto(soloDecimal(e.target.value, 2))} placeholder="0,00" />
            {monedaGasto !== moneda && tasas?.tasaVigente && monedaGasto === 'VES' && num(monto) > 0 && (
              <small className="suave">≈ {formatearMonto(Math.round((num(monto) / tasas.tasaVigente.promedio) * 100) / 100, moneda)} a tasa {formatearTasa(tasas.tasaVigente.promedio)}</small>
            )}
          </label>
        </div>
        <label>
          Fecha del gasto
          <SelectorFecha
            valor={fecha}
            alCambiar={setFecha}
            anioMin={2020}
            anioMax={Number(hoyCaracas().slice(0, 4))}
          />
        </label>
        <label>
          Notas (opcional)
          <input type="text" value={notas} onChange={(e) => setNotas(e.target.value)} maxLength={300} />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} />
          <button type="button" className="boton boton-secundario boton-chico" onClick={() => inputRef.current?.click()} disabled={guardando}>
            {archivo ? 'Cambiar comprobante' : 'Adjuntar comprobante'}
          </button>
          {archivo && <span className="text-sm">{archivo.name} <button type="button" className="kancha-btn-inline" onClick={() => setArchivo(null)}>Quitar</button></span>}
        </div>
        <div className="kancha-modal-pie">
          <button type="button" className="boton boton-secundario boton-chico" onClick={alCerrar} disabled={guardando}>Cancelar</button>
          <BotonDeportivo type="submit" cargando={guardando} texto="Registrar gasto" textoCargando="Registrando" className="boton boton-chico" />
        </div>
      </form>
    </ModalKancha>
  );
}

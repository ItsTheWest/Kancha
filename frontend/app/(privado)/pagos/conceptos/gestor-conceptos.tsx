'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CategoriaClub, MiembroPlantilla } from '../../../../lib/api';
import {
  ETIQUETA_ALCANCE,
  ETIQUETA_CATEGORIA_GASTO,
  ETIQUETA_FRECUENCIA,
  ETIQUETA_METODO,
  describirFrecuencia,
  describirVencimiento,
  formatearFechaCorta,
  formatearFechaHora,
  formatearMonto,
  formatearTasa,
  hoyCaracas,
  type AlcanceConcepto,
  type CategoriaGasto,
  type ConceptoPago,
  type CuentaCobro,
  type Destinatario,
  type Frecuencia,
  type GastoClub,
  type MetodoPago,
  type ModoVencimiento,
  type MonedaBase,
  type MonedaPago,
  type Pagina,
  type ResumenTasas,
} from '../../../../lib/pagos';
import {
  actualizarConfiguracionAction,
  anularGastoAction,
  consultarGastosAction,
  crearGastoAction,
  definirDestinatariosAction,
  definirTasaPersonalizadaAction,
  eliminarConceptoAction,
  eliminarCuentaAction,
  emitirPeriodicosAction,
  generarCargosAction,
  guardarConceptoAction,
  guardarCuentaAction,
  obtenerDestinatariosAction,
  sincronizarTasasAction,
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

export type PestanaConceptos = 'generales' | 'jugadores' | 'gastos' | 'cobro';

interface Props {
  clubId: string;
  pestanaInicial: PestanaConceptos;
  conceptosIniciales: ConceptoPago[];
  tasasIniciales: ResumenTasas | null;
  cuentasIniciales: CuentaCobro[];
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
  tasasIniciales,
  cuentasIniciales,
  gastosIniciales,
  categorias,
  jugadores,
}: Props) {
  const { mostrarToast } = useToast();
  const [pestana, setPestana] = useState<PestanaConceptos>(pestanaInicial);
  const [conceptos, setConceptos] = useState(conceptosIniciales);
  const [tasas, setTasas] = useState(tasasIniciales);
  const [cuentas, setCuentas] = useState(cuentasIniciales);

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
    { id: 'cobro', etiqueta: 'Cómo cobramos' },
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

      {pestana === 'cobro' && (
        <PanelCobro
          clubId={clubId}
          tasas={tasas}
          alCambiarTasas={setTasas}
          cuentas={cuentas}
          alCambiarCuentas={setCuentas}
          hayConceptos={conceptos.length > 0}
        />
      )}

      <ModalConcepto
        datos={modalConcepto}
        clubId={clubId}
        moneda={moneda}
        categorias={categorias}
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
                    {c.alcance === 'jugadores' ? `${c.totalDestinatarios} jugador(es)` : `${c.totalDestinatarios} con beca`}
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
                  <button type="button" className="boton boton-secundario boton-chico" onClick={() => alGenerar(c)} disabled={!c.activo || c.montoBase <= 0}>
                    Generar
                  </button>
                  <button type="button" className="kancha-btn-icono" title={c.alcance === 'jugadores' ? 'Jugadores y becas' : 'Becas y descuentos'} aria-label={`Jugadores y becas de ${c.nombre}`} onClick={() => alDestinatarios(c)}>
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

function ModalConcepto({
  datos,
  clubId,
  moneda,
  categorias,
  alCerrar,
  alGuardar,
}: {
  datos: { concepto: ConceptoPago | null; alcance: AlcanceConcepto } | null;
  clubId: string;
  moneda: MonedaBase;
  categorias: CategoriaClub[];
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
  const [alcance, setAlcance] = useState<AlcanceConcepto>('club');
  const [categoriaId, setCategoriaId] = useState('');
  const [activo, setActivo] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!datos) return;
    const c = datos.concepto;
    setNombre(c?.nombre ?? '');
    setDescripcion(c?.descripcion ?? '');
    setTipo(c?.tipo ?? 'otro');
    setMonto(c && c.montoBase > 0 ? String(c.montoBase) : '');
    setFrecuencia(c?.frecuencia ?? (datos.alcance === 'jugadores' ? 'unico' : 'mensual'));
    setDia(String(c?.diaEmision ?? 1));
    setVencModo(c?.vencimientoModo ?? 'ninguno');
    setVencValor(c?.vencimientoValor !== null && c?.vencimientoValor !== undefined ? String(c.vencimientoValor) : '');
    setAlcance(c?.alcance ?? datos.alcance);
    setCategoriaId(c?.categoriaId ?? categorias[0]?.id ?? '');
    setActivo(c?.activo ?? true);
    setError(null);
  }, [datos, categorias]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const montoNum = monto.trim() ? num(monto) : 0;
    if (!nombre.trim()) return setError('Ponle un nombre al concepto.');
    if (!(montoNum >= 0) || Number.isNaN(montoNum)) return setError('El monto no es válido.');
    if (vencModo !== 'ninguno' && (vencValor.trim() === '' || Number.isNaN(num(vencValor)))) {
      return setError('Indica el día o la cantidad de días para el vencimiento.');
    }
    if (alcance === 'categoria' && !categoriaId) return setError('Elige la categoría.');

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
        vencimientoValor: vencModo === 'ninguno' ? undefined : Math.trunc(num(vencValor)),
        alcance,
        categoriaId: alcance === 'categoria' ? categoriaId : undefined,
        activo,
      });
      if (!res.ok) return setError(res.error);
      mostrarToast({ tipo: 'exito', titulo: editando ? 'CONCEPTO ACTUALIZADO' : 'CONCEPTO CREADO', mensaje: res.datos.nombre });
      alGuardar({ ...res.datos, totalCargos: editando?.totalCargos ?? 0, totalDestinatarios: editando?.totalDestinatarios ?? 0 });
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

        <div className="par">
          <label>
            Monto ({moneda === 'USD' ? '$ dólares' : '€ euros'})
            <input type="text" inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder="0,00" />
            <small className="suave">Moneda de cobro del club. Se convierte a bolívares con la tasa del día de pago.</small>
          </label>
          <label>
            Frecuencia
            <SelectorPersonalizado
              ariaLabel="Frecuencia de cobro"
              valor={frecuencia}
              alCambiar={(v) => setFrecuencia(v as Frecuencia)}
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
              <input type="number" min={1} max={31} value={dia} onChange={(e) => setDia(e.target.value)} />
            )}
          </label>
        )}

        <div className="par">
          <label>
            Vencimiento
            <SelectorPersonalizado
              ariaLabel="Modo de vencimiento"
              valor={vencModo}
              alCambiar={(v) => setVencModo(v as ModoVencimiento)}
              opciones={[
                { valor: 'ninguno', etiqueta: 'Sin vencimiento' },
                { valor: 'dia_fijo', etiqueta: 'Día fijo del mes' },
                { valor: 'dias_despues', etiqueta: 'N días después de emitir' },
              ]}
            />
          </label>
          {vencModo !== 'ninguno' && (
            <label>
              {vencModo === 'dia_fijo' ? 'Día del mes en que vence' : 'Días para pagar'}
              <input type="number" min={vencModo === 'dia_fijo' ? 1 : 0} max={vencModo === 'dia_fijo' ? 31 : 366} value={vencValor} onChange={(e) => setVencValor(e.target.value)} />
            </label>
          )}
        </div>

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

        <label>
          Descripción (opcional)
          <input type="text" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={300} />
        </label>
        <label className="kancha-check-compacto">
          <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
          <span>Concepto activo (genera cargos)</span>
        </label>

        <div className="kancha-modal-pie">
          <button type="button" className="boton boton-secundario boton-chico" onClick={alCerrar} disabled={guardando}>
            Cancelar
          </button>
          <BotonDeportivo type="submit" cargando={guardando} texto={editando ? 'Guardar cambios' : 'Crear concepto'} textoCargando="Guardando" className="boton boton-chico" />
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
  tipo: 'ninguno' | 'porcentaje' | 'monto';
  valor: string;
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
        mapa[d.miembroId] = { incluido: true, tipo: d.descuentoTipo, valor: d.descuentoValor ? String(d.descuentoValor) : '' };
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

  const fila = (id: string): FilaDestinatario => filas[id] ?? { incluido: false, tipo: 'ninguno', valor: '' };
  const cambiar = (id: string, parte: Partial<FilaDestinatario>) => setFilas((prev) => ({ ...prev, [id]: { ...fila(id), ...parte } }));

  async function guardar() {
    if (!concepto) return;
    setError(null);
    const entradas: Array<{ miembroId: string; descuentoTipo: string; descuentoValor: number }> = [];
    for (const j of jugadores) {
      const f = fila(j.id);
      const tieneDescuento = f.tipo !== 'ninguno';
      if (soloJugadores ? !f.incluido : !tieneDescuento) continue;
      const valor = tieneDescuento ? num(f.valor || '0') : 0;
      if (tieneDescuento && !(valor > 0)) return setError(`Indica el descuento de ${j.nombres} ${j.apellidos}.`);
      if (f.tipo === 'porcentaje' && valor > 100) return setError('Un porcentaje no puede superar 100.');
      entradas.push({ miembroId: j.id, descuentoTipo: f.tipo, descuentoValor: valor });
    }
    setGuardando(true);
    try {
      const res = await definirDestinatariosAction(clubId, concepto.id, entradas);
      if (!res.ok) return setError(res.error);
      mostrarToast({ tipo: 'exito', titulo: 'GUARDADO', mensaje: soloJugadores ? `${entradas.length} jugador(es) elegidos.` : `${entradas.length} beca(s) o descuento(s).` });
      alGuardar(concepto.id, entradas.length);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalKancha
      abierto={Boolean(concepto)}
      alCerrar={alCerrar}
      etiqueta={soloJugadores ? 'JUGADORES DEL CONCEPTO' : 'BECAS Y DESCUENTOS'}
      titulo={concepto?.nombre ?? ''}
      ariaLabel="Destinatarios y becas"
      ancho="ancha"
      deshabilitarCerrar={guardando}
    >
      <p className="suave mt-0 text-sm">
        {soloJugadores
          ? 'Marca los jugadores a quienes se les cobra este concepto. Opcionalmente asigna un descuento a cada uno.'
          : 'El concepto se cobra a todos los jugadores del alcance elegido. Aquí asignas becas o descuentos a jugadores concretos; un descuento del 100% no genera cargo.'}
      </p>
      <CajaError texto={error} />
      <div className="kancha-buscador-wrap my-2">
        <IconoBuscar className="kancha-buscador-icono" />
        <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar jugador…" className="kancha-buscador" />
      </div>

      {cargando ? (
        <ContenedorCarga etiqueta="Cargando jugadores"><SkeletonFilasTabla filas={4} columnas={3} /></ContenedorCarga>
      ) : visibles.length === 0 ? (
        <div className="kancha-vacio">No hay jugadores activos para mostrar.</div>
      ) : (
        <div className="max-h-[22rem] overflow-y-auto">
          <table className="kancha-tabla">
            <thead>
              <tr>
                {soloJugadores && <th>INCLUIR</th>}
                <th>JUGADOR</th>
                <th>DESCUENTO</th>
                <th>VALOR</th>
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
                        ariaLabel={`Descuento de ${j.nombres}`}
                        compacto
                        valor={f.tipo}
                        alCambiar={(v) => cambiar(j.id, { tipo: v as FilaDestinatario['tipo'], incluido: f.incluido || v !== 'ninguno' })}
                        opciones={[
                          { valor: 'ninguno', etiqueta: 'Sin descuento' },
                          { valor: 'porcentaje', etiqueta: 'Porcentaje (%)' },
                          { valor: 'monto', etiqueta: 'Monto fijo' },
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
                        onChange={(e) => cambiar(j.id, { valor: e.target.value })}
                        aria-label={`Valor del descuento de ${j.nombres}`}
                        placeholder={f.tipo === 'porcentaje' ? '25' : '5,00'}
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
            <input type="text" inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder="0,00" />
            {monedaGasto !== moneda && tasas?.tasaVigente && monedaGasto === 'VES' && num(monto) > 0 && (
              <small className="suave">≈ {formatearMonto(Math.round((num(monto) / tasas.tasaVigente.promedio) * 100) / 100, moneda)} a tasa {formatearTasa(tasas.tasaVigente.promedio)}</small>
            )}
          </label>
        </div>
        <div className="par">
          <label>
            Fecha del gasto
            <SelectorFecha valor={fecha} alCambiar={setFecha} />
          </label>
          <label>
            Notas (opcional)
            <input type="text" value={notas} onChange={(e) => setNotas(e.target.value)} maxLength={300} />
          </label>
        </div>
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

// ============================================================================
// Cómo cobramos: moneda, tasa y cuentas de cobro
// ============================================================================
function PanelCobro({
  clubId,
  tasas,
  alCambiarTasas,
  cuentas,
  alCambiarCuentas,
  hayConceptos,
}: {
  clubId: string;
  tasas: ResumenTasas | null;
  alCambiarTasas: (t: ResumenTasas) => void;
  cuentas: CuentaCobro[];
  alCambiarCuentas: (c: CuentaCobro[]) => void;
  hayConceptos: boolean;
}) {
  const { mostrarToast } = useToast();
  const [tasaPropia, setTasaPropia] = useState(tasas?.personalizada ? String(tasas.personalizada.promedio) : '');
  const [guardando, setGuardando] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const [modalCuenta, setModalCuenta] = useState<{ cuenta: CuentaCobro | null } | null>(null);
  const [cuentaPorEliminar, setCuentaPorEliminar] = useState<CuentaCobro | null>(null);
  const [eliminando, setEliminando] = useState(false);

  async function cambiarConfig(cambios: { monedaCobro?: MonedaBase; tipoTasa?: 'bcv' | 'personalizada' }) {
    setGuardando(true);
    const res = await actualizarConfiguracionAction(clubId, cambios);
    setGuardando(false);
    if (!res.ok) return mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO CAMBIAR', mensaje: res.error });
    alCambiarTasas(res.datos);
    mostrarToast({ tipo: 'exito', titulo: 'CONFIGURACIÓN GUARDADA', mensaje: 'La forma de cobro del club fue actualizada.' });
  }

  async function guardarTasa() {
    const valor = num(tasaPropia);
    if (!(valor > 0)) return mostrarToast({ tipo: 'error', titulo: 'TASA NO VÁLIDA', mensaje: 'Ingresa un número mayor a cero.' });
    setGuardando(true);
    const res = await definirTasaPersonalizadaAction(clubId, valor);
    setGuardando(false);
    if (!res.ok) return mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO GUARDAR', mensaje: res.error });
    alCambiarTasas(res.datos);
    mostrarToast({ tipo: 'exito', titulo: 'TASA DEL CLUB GUARDADA', mensaje: `${formatearTasa(valor)} Bs por ${res.datos.monedaCobro}.` });
  }

  async function sincronizar() {
    setSincronizando(true);
    const res = await sincronizarTasasAction(clubId);
    setSincronizando(false);
    if (!res.ok) return mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO ACTUALIZAR', mensaje: res.error });
    alCambiarTasas(res.datos.resumen);
    mostrarToast({
      tipo: res.datos.nuevas > 0 ? 'exito' : 'info',
      titulo: res.datos.nuevas > 0 ? 'TASA ACTUALIZADA' : 'SIN NOVEDADES',
      mensaje: res.datos.nuevas > 0 ? 'Se guardó la nueva cotización del BCV.' : 'El BCV todavía no publicó una cotización nueva.',
    });
  }

  async function confirmarEliminarCuenta() {
    if (!cuentaPorEliminar) return;
    setEliminando(true);
    const res = await eliminarCuentaAction(clubId, cuentaPorEliminar.id);
    setEliminando(false);
    if (!res.ok) return mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO ELIMINAR', mensaje: res.error });
    alCambiarCuentas(cuentas.filter((c) => c.id !== cuentaPorEliminar.id));
    setCuentaPorEliminar(null);
  }

  const oficial = (m: MonedaBase) => tasas?.oficiales[m] ?? null;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Moneda y tasa */}
      <div className="flex flex-col gap-3 border border-[var(--borde)] p-4">
        <span className="kancha-panel__etiqueta">MONEDA Y TASA DE CAMBIO</span>
        {!tasas ? (
          <div className="kancha-vacio">No se pudo cargar la configuración.</div>
        ) : (
          <>
            {tasas.sinTasa && <div className="aviso" role="alert">No hay una tasa vigente. {tasas.tipoTasa === 'personalizada' ? 'Define la tasa del club.' : 'Pulsa «Actualizar tasa ahora».'}</div>}
            {tasas.desactualizada && !tasas.sinTasa && <div className="aviso" role="alert">La tasa del BCV lleva varios días sin actualizarse.</div>}

            <label className="text-sm">
              El club cobra en
              <SelectorPersonalizado
                ariaLabel="Moneda de cobro"
                valor={tasas.monedaCobro}
                alCambiar={(v) => v !== tasas.monedaCobro && void cambiarConfig({ monedaCobro: v as MonedaBase })}
                deshabilitado={guardando}
                opciones={[{ valor: 'USD', etiqueta: 'Dólares ($)' }, { valor: 'EUR', etiqueta: 'Euros (€)' }]}
              />
              {hayConceptos && <small className="suave">No se puede cambiar mientras haya cargos pendientes o parciales.</small>}
            </label>

            <label className="text-sm">
              Tasa para convertir a bolívares
              <SelectorPersonalizado
                ariaLabel="Tipo de tasa"
                valor={tasas.tipoTasa}
                alCambiar={(v) => v !== tasas.tipoTasa && void cambiarConfig({ tipoTasa: v as 'bcv' | 'personalizada' })}
                deshabilitado={guardando}
                opciones={[{ valor: 'bcv', etiqueta: 'Tasa oficial del BCV' }, { valor: 'personalizada', etiqueta: 'Tasa del club (personalizada)' }]}
              />
            </label>

            <div className="flex flex-wrap items-end gap-2 text-sm">
              <label className="flex-1">
                Tasa del club (Bs. por {tasas.monedaCobro})
                <input type="text" inputMode="decimal" className="campo mt-1 w-full" value={tasaPropia} onChange={(e) => setTasaPropia(e.target.value)} placeholder="Ej: 950,00" />
              </label>
              <button type="button" className="boton boton-secundario boton-chico" onClick={guardarTasa} disabled={guardando}>Guardar tasa</button>
            </div>
            {tasas.personalizada && <small className="suave">Última tasa del club: {formatearTasa(tasas.personalizada.promedio)} Bs · {formatearFechaHora(tasas.personalizada.vigenteDesde)}</small>}

            <div className="border-t border-[var(--borde)] pt-3">
              <span className="kancha-panel__etiqueta">TASA OFICIAL DEL BCV</span>
              <ul className="m-0 mt-1 list-none p-0 text-sm">
                {(['USD', 'EUR'] as MonedaBase[]).map((m) => (
                  <li key={m} className="flex justify-between gap-2">
                    <span>1 {m === 'USD' ? 'dólar' : 'euro'}</span>
                    <strong>{oficial(m) ? `${formatearTasa(oficial(m)!.promedio)} Bs` : 'Sin datos'}</strong>
                    <small className="suave">{oficial(m) ? `vigente ${formatearFechaCorta(oficial(m)!.vigenteDesde)}` : ''}</small>
                  </li>
                ))}
              </ul>
              <p className="suave mb-2 text-xs">Se actualiza sola cada noche (9:00 p. m., hora de Venezuela) desde ve.dolarapi.com.</p>
              <button type="button" className="boton boton-secundario boton-chico" onClick={sincronizar} disabled={sincronizando}>
                {sincronizando ? 'Actualizando…' : 'Actualizar tasa ahora'}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Cuentas de cobro */}
      <div className="flex flex-col gap-3 border border-[var(--borde)] p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="kancha-panel__etiqueta">CUENTAS DE COBRO</span>
          <button type="button" className="boton boton-chico kancha-btn-crear-rapido" onClick={() => setModalCuenta({ cuenta: null })}>+ Agregar cuenta</button>
        </div>
        <p className="suave m-0 text-sm">Los jugadores ven estas cuentas para saber a dónde pagar.</p>
        {cuentas.length === 0 ? (
          <div className="kancha-vacio">Aún no hay cuentas. Agrega tu pago móvil, transferencia, Zelle o efectivo.</div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {cuentas.map((c) => (
              <li key={c.id} className="flex items-start justify-between gap-2 border border-[var(--borde)] bg-[var(--fondo)] p-2.5 text-sm">
                <div className="flex flex-col gap-0.5">
                  <span className="flex items-center gap-2">
                    <strong>{ETIQUETA_METODO[c.metodo]}</strong>
                    {!c.activa && <span className="kancha-badge alerta">INACTIVA</span>}
                  </span>
                  <span>{c.titular}{c.banco ? ` · ${c.banco}` : ''}</span>
                  <span className="suave">{c.identificador}{c.documentoTitular ? ` · ${c.documentoTitular}` : ''}</span>
                  {c.instrucciones && <small className="suave">{c.instrucciones}</small>}
                </div>
                <div className="kancha-tabla__acciones">
                  <button type="button" className="kancha-btn-icono" title="Editar" aria-label={`Editar cuenta ${c.titular}`} onClick={() => setModalCuenta({ cuenta: c })}><IconoEditar /></button>
                  <button type="button" className="kancha-btn-icono peligro" title="Eliminar" aria-label={`Eliminar cuenta ${c.titular}`} onClick={() => setCuentaPorEliminar(c)}><IconoEliminar /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ModalCuenta
        datos={modalCuenta}
        clubId={clubId}
        alCerrar={() => setModalCuenta(null)}
        alGuardar={(c) => {
          alCambiarCuentas(cuentas.some((x) => x.id === c.id) ? cuentas.map((x) => (x.id === c.id ? c : x)) : [...cuentas, c]);
          setModalCuenta(null);
        }}
      />
      <ModalConfirmacion
        abierto={Boolean(cuentaPorEliminar)}
        alCerrar={() => setCuentaPorEliminar(null)}
        alConfirmar={confirmarEliminarCuenta}
        titulo="Eliminar cuenta de cobro"
        mensaje={<>¿Eliminar la cuenta de <strong>{cuentaPorEliminar?.titular}</strong>? Los jugadores dejarán de verla.</>}
        textoConfirmar="Eliminar"
        textoCargando="Eliminando"
        cargando={eliminando}
        variante="peligro"
      />
    </div>
  );
}

function ModalCuenta({
  datos,
  clubId,
  alCerrar,
  alGuardar,
}: {
  datos: { cuenta: CuentaCobro | null } | null;
  clubId: string;
  alCerrar: () => void;
  alGuardar: (c: CuentaCobro) => void;
}) {
  const { mostrarToast } = useToast();
  const [metodo, setMetodo] = useState<MetodoPago>('pago_movil');
  const [titular, setTitular] = useState('');
  const [banco, setBanco] = useState('');
  const [identificador, setIdentificador] = useState('');
  const [documento, setDocumento] = useState('');
  const [instrucciones, setInstrucciones] = useState('');
  const [activa, setActiva] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editando = datos?.cuenta ?? null;

  useEffect(() => {
    if (!datos) return;
    const c = datos.cuenta;
    setMetodo(c?.metodo ?? 'pago_movil');
    setTitular(c?.titular ?? '');
    setBanco(c?.banco ?? '');
    setIdentificador(c?.identificador ?? '');
    setDocumento(c?.documentoTitular ?? '');
    setInstrucciones(c?.instrucciones ?? '');
    setActiva(c?.activa ?? true);
    setError(null);
  }, [datos]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!titular.trim()) return setError('Indica el titular de la cuenta.');
    if (!identificador.trim()) return setError('Indica el teléfono, la cuenta o el correo para pagar.');
    setGuardando(true);
    try {
      const res = await guardarCuentaAction(clubId, editando?.id ?? null, {
        metodo,
        titular: titular.trim(),
        banco: banco.trim() || undefined,
        identificador: identificador.trim(),
        documentoTitular: documento.trim() || undefined,
        instrucciones: instrucciones.trim() || undefined,
        activa,
      });
      if (!res.ok) return setError(res.error);
      mostrarToast({ tipo: 'exito', titulo: editando ? 'CUENTA ACTUALIZADA' : 'CUENTA AGREGADA', mensaje: res.datos.titular });
      alGuardar(res.datos);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalKancha abierto={Boolean(datos)} alCerrar={alCerrar} etiqueta="CÓMO COBRAMOS" titulo={editando ? 'Editar cuenta de cobro' : 'Nueva cuenta de cobro'} ariaLabel="Cuenta de cobro" ancho="ancha" deshabilitarCerrar={guardando}>
      <form onSubmit={enviar} className="formulario" noValidate>
        <CajaError texto={error} />
        <div className="par">
          <label>
            Método
            <SelectorPersonalizado
              ariaLabel="Método de cobro"
              valor={metodo}
              alCambiar={(v) => setMetodo(v as MetodoPago)}
              opciones={(Object.keys(ETIQUETA_METODO) as MetodoPago[]).map((m) => ({ valor: m, etiqueta: ETIQUETA_METODO[m] }))}
            />
          </label>
          <label>
            Titular *
            <input type="text" value={titular} onChange={(e) => setTitular(e.target.value)} maxLength={120} autoFocus />
          </label>
        </div>
        <div className="par">
          <label>
            Banco (opcional)
            <input type="text" value={banco} onChange={(e) => setBanco(e.target.value)} maxLength={80} />
          </label>
          <label>
            {metodo === 'pago_movil' ? 'Teléfono *' : metodo === 'zelle' ? 'Correo de Zelle *' : metodo === 'efectivo' ? 'Dónde pagar *' : 'Nº de cuenta o dato *'}
            <input type="text" value={identificador} onChange={(e) => setIdentificador(e.target.value)} maxLength={120} />
          </label>
        </div>
        <div className="par">
          <label>
            Cédula o RIF del titular (opcional)
            <input type="text" value={documento} onChange={(e) => setDocumento(e.target.value)} maxLength={40} />
          </label>
          <label>
            Instrucciones (opcional)
            <input type="text" value={instrucciones} onChange={(e) => setInstrucciones(e.target.value)} maxLength={300} />
          </label>
        </div>
        <label className="kancha-check-compacto">
          <input type="checkbox" checked={activa} onChange={(e) => setActiva(e.target.checked)} />
          <span>Cuenta activa (visible para los jugadores)</span>
        </label>
        <div className="kancha-modal-pie">
          <button type="button" className="boton boton-secundario boton-chico" onClick={alCerrar} disabled={guardando}>Cancelar</button>
          <BotonDeportivo type="submit" cargando={guardando} texto={editando ? 'Guardar cambios' : 'Agregar cuenta'} textoCargando="Guardando" className="boton boton-chico" />
        </div>
      </form>
    </ModalKancha>
  );
}

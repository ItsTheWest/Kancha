'use client';

import { useEffect, useState } from 'react';
import { soloDigitos } from '../../../../lib/datos-personales';
import {
  ETIQUETA_DEPORTE,
  type DeporteTorneo,
  type EquipoSistemaClub,
  type JugadorTemporalTorneo,
  type TorneoDetalle,
  type TorneoEquipo,
} from '../../../../lib/torneos';
import {
  actualizarEquipoTorneoAction,
  agregarEquipoTorneoAction,
  buscarEquiposSistemaAction,
  retirarEquipoTorneoAction,
} from '../../../acciones/torneos';
import { IconoBuscar, IconoEditar, IconoEliminar } from '../../../componentes/deporte/iconos-deporte';
import { BotonDeportivo } from '../../../componentes/ui/boton-deportivo';
import { ModalConfirmacion } from '../../../componentes/ui/modal-confirmacion';
import { ModalKancha } from '../../../componentes/ui/modal-kancha';
import { SelectorPersonalizado } from '../../../componentes/ui/selector-personalizado';
import { useToast } from '../../../componentes/ui/toast-deportivo';

interface Props {
  clubId: string;
  torneo: TorneoDetalle;
  alActualizar: () => Promise<void>;
}

const COLORES_SUGERIDOS = ['#3ecf8e', '#e10600', '#2563eb', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

function letrasGrupos(numGrupos: number | null): string[] {
  const n = numGrupos ?? 0;
  return Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
}

export function GestorEquiposTorneo({ clubId, torneo, alActualizar }: Props) {
  const { mostrarToast } = useToast();
  const inscripcionAbierta = torneo.puedeEditar && torneo.estado !== 'en_curso' && torneo.estado !== 'finalizado';
  const cupoLleno = torneo.equipos.length >= torneo.cantidadEquipos;
  const gruposDisponibles = torneo.modalidad === 'grupos_eliminatoria' ? letrasGrupos(torneo.numGrupos) : [];

  const [modalSistema, setModalSistema] = useState(false);
  const [modalTemporal, setModalTemporal] = useState(false);
  const [editando, setEditando] = useState<TorneoEquipo | null>(null);
  const [porRetirar, setPorRetirar] = useState<TorneoEquipo | null>(null);
  const [retirando, setRetirando] = useState(false);

  async function confirmarRetirar() {
    if (!porRetirar) return;
    setRetirando(true);
    const res = await retirarEquipoTorneoAction(clubId, torneo.id, porRetirar.id);
    setRetirando(false);
    if (!res.ok) {
      mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO RETIRAR', mensaje: res.error });
      return;
    }
    mostrarToast({ tipo: 'exito', titulo: 'EQUIPO RETIRADO', mensaje: porRetirar.nombre });
    setPorRetirar(null);
    await alActualizar();
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="kancha-panel__etiqueta">
            EQUIPOS PARTICIPANTES ({torneo.equipos.length} / {torneo.cantidadEquipos})
          </span>
          <p className="suave m-0 mt-0.5 text-xs">
            {torneo.puedeEditar
              ? 'Inscribe clubes o categorías registradas en Kancha, o crea equipos temporales exclusivos para este torneo.'
              : 'Listado oficial de clubes y equipos participantes en el torneo.'}
          </p>
        </div>

        {inscripcionAbierta && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={cupoLleno}
              onClick={() => setModalSistema(true)}
              className="boton boton-secundario boton-chico"
            >
              + Equipo del sistema
            </button>
            <BotonDeportivo
              type="button"
              disabled={cupoLleno}
              onClick={() => setModalTemporal(true)}
              cargando={false}
              texto="+ Equipo temporal"
              className="boton boton-chico"
            />
          </div>
        )}
      </div>

      {torneo.equipos.length === 0 ? (
        <div className="kancha-vacio">
          {inscripcionAbierta
            ? 'Todavía no hay equipos inscritos. Agrega equipos existentes en Kancha o crea equipos temporales.'
            : 'Este torneo aún no tiene equipos inscritos.'}
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {torneo.equipos.map((eq) => (
            <div
              key={eq.id}
              className="flex flex-col justify-between gap-2 border border-[var(--borde)] bg-[var(--fondo)] p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  {eq.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={eq.logoUrl}
                      alt={eq.nombre}
                      className="h-9 w-9 shrink-0 border border-[var(--borde)] object-cover"
                    />
                  ) : (
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center border border-[var(--borde)] text-xs font-extrabold text-white"
                      style={{ background: eq.colorPrimario }}
                    >
                      {(eq.siglas || eq.nombre.slice(0, 2)).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <strong className="kancha-titulo-equipo block truncate text-sm">{eq.nombre}</strong>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1">
                      <span className={`kancha-badge ${eq.esTemporal ? 'alerta' : 'ok'}`}>
                        {eq.esTemporal ? 'TEMPORAL' : 'SISTEMA'}
                      </span>
                      {eq.grupo && <span className="kancha-badge base">GRUPO {eq.grupo}</span>}
                      {eq.semilla && <span className="kancha-badge">#{eq.semilla}</span>}
                    </div>
                  </div>
                </div>

                {torneo.puedeEditar && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      className="kancha-btn-icono"
                      title="Editar equipo"
                      aria-label={`Editar ${eq.nombre}`}
                      onClick={() => setEditando(eq)}
                    >
                      <IconoEditar />
                    </button>
                    {inscripcionAbierta && (
                      <button
                        type="button"
                        className="kancha-btn-icono peligro"
                        title="Retirar equipo"
                        aria-label={`Retirar ${eq.nombre}`}
                        onClick={() => setPorRetirar(eq)}
                      >
                        <IconoEliminar />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {(eq.contactoDelegado || eq.jugadoresTemporales.length > 0 || eq.categoriaNombre) && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--borde)] pt-2 text-[11px] suave">
                  <span>
                    {eq.categoriaNombre ? `Categoría: ${eq.categoriaNombre}` : eq.contactoDelegado || 'Sin delegado'}
                  </span>
                  {eq.esTemporal && eq.jugadoresTemporales.length > 0 && (
                    <span>{eq.jugadoresTemporales.length} jugador(es)</span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ModalInscribirSistema
        abierto={modalSistema}
        clubId={clubId}
        torneo={torneo}
        grupos={gruposDisponibles}
        alCerrar={() => setModalSistema(false)}
        alGuardar={async () => {
          setModalSistema(false);
          await alActualizar();
        }}
      />

      <ModalEquipoTemporal
        abierto={modalTemporal}
        clubId={clubId}
        torneoId={torneo.id}
        grupos={gruposDisponibles}
        alCerrar={() => setModalTemporal(false)}
        alGuardar={async () => {
          setModalTemporal(false);
          await alActualizar();
        }}
      />

      <ModalEditarEquipo
        equipo={editando}
        clubId={clubId}
        torneo={torneo}
        grupos={gruposDisponibles}
        alCerrar={() => setEditando(null)}
        alGuardar={async () => {
          setEditando(null);
          await alActualizar();
        }}
      />

      <ModalConfirmacion
        abierto={Boolean(porRetirar)}
        alCerrar={() => setPorRetirar(null)}
        alConfirmar={confirmarRetirar}
        titulo="Retirar equipo"
        mensaje={
          <>
            ¿Retirar a <strong>{porRetirar?.nombre}</strong> de este torneo?
          </>
        }
        textoConfirmar="Retirar"
        textoCargando="Retirando"
        cargando={retirando}
        variante="peligro"
      />
    </div>
  );
}

// ============================================================================
// Modal: inscribir equipo existente del sistema
// ============================================================================
function ModalInscribirSistema({
  abierto,
  clubId,
  torneo,
  grupos,
  alCerrar,
  alGuardar,
}: {
  abierto: boolean;
  clubId: string;
  torneo: TorneoDetalle;
  grupos: string[];
  alCerrar: () => void;
  alGuardar: () => Promise<void>;
}) {
  const { mostrarToast } = useToast();
  const [busqueda, setBusqueda] = useState('');
  const [resultados, setResultados] = useState<EquipoSistemaClub[]>([]);
  const [cargando, setCargando] = useState(false);
  const [clubSeleccionado, setClubSeleccionado] = useState<EquipoSistemaClub | null>(null);
  const [categoriaId, setCategoriaId] = useState('');
  const [grupo, setGrupo] = useState('');
  const [semilla, setSemilla] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setError(null);
    setClubSeleccionado(null);
    setCategoriaId('');
    setGrupo('');
    setSemilla('');
    let activo = true;
    const t = setTimeout(async () => {
      setCargando(true);
      const res = await buscarEquiposSistemaAction(clubId, busqueda);
      if (!activo) return;
      setCargando(false);
      if (res.ok) setResultados(res.datos);
    }, 250);
    return () => {
      activo = false;
      clearTimeout(t);
    };
  }, [abierto, clubId, busqueda]);

  async function inscribir() {
    if (!clubSeleccionado) return setError('Elige un club del listado.');
    setError(null);
    setGuardando(true);
    try {
      const res = await agregarEquipoTorneoAction(clubId, torneo.id, {
        esTemporal: false,
        equipoClubId: clubSeleccionado.id,
        categoriaId: categoriaId || undefined,
        grupo: grupo || undefined,
        semilla: semilla ? Number(semilla) : undefined,
      });
      if (!res.ok) return setError(res.error);
      mostrarToast({ tipo: 'exito', titulo: 'EQUIPO INSCRITO', mensaje: res.datos.nombre });
      await alGuardar();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalKancha
      abierto={abierto}
      alCerrar={guardando ? () => undefined : alCerrar}
      etiqueta="INSCRIPCIÓN"
      titulo="Inscribir equipo del sistema"
      ariaLabel="Inscribir equipo del sistema"
      ancho="ancha"
      deshabilitarCerrar={guardando}
    >
      <div className="formulario">
        {error && (
          <div role="alert" className="border border-[#ef4444] bg-[rgba(239,68,68,0.1)] px-3 py-2 text-sm text-[#ef4444]">
            {error}
          </div>
        )}

        <div className="kancha-buscador-wrap">
          <IconoBuscar className="kancha-buscador-icono" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar club por nombre o ciudad…"
            className="kancha-buscador"
          />
        </div>

        <div className="max-h-[14rem] overflow-y-auto border border-[var(--borde)]">
          {cargando ? (
            <div className="p-3 text-sm suave">Buscando clubes…</div>
          ) : resultados.length === 0 ? (
            <div className="p-3 text-sm suave">No se encontraron clubes activos.</div>
          ) : (
            resultados.map((c) => {
              const elegido = clubSeleccionado?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setClubSeleccionado(c);
                    setCategoriaId('');
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 border-b border-[var(--borde)] px-3 py-2 text-left text-sm last:border-b-0 ${
                    elegido
                      ? 'bg-[color-mix(in_srgb,var(--color-club-primario,#e10600)_12%,var(--fondo))]'
                      : 'hover:bg-[var(--fondo)]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-3 w-3 shrink-0"
                      style={{ background: c.colorPrimario }}
                    />
                    <strong>{c.nombre}</strong>
                    {c.ciudad && <small className="suave">· {c.ciudad}</small>}
                  </div>
                  <span className="kancha-badge">
                    {ETIQUETA_DEPORTE[c.deporte as DeporteTorneo] ?? c.deporte}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {clubSeleccionado && (
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="sm:col-span-1">
              Categoría (opcional)
              <SelectorPersonalizado
                ariaLabel="Categoría del club"
                valor={categoriaId}
                alCambiar={setCategoriaId}
                opciones={[
                  { valor: '', etiqueta: 'Todo el club' },
                  ...clubSeleccionado.categorias.map((cat) => ({ valor: cat.id, etiqueta: cat.nombre })),
                ]}
              />
            </label>
            {grupos.length > 0 && (
              <label>
                Grupo (opcional)
                <SelectorPersonalizado
                  ariaLabel="Grupo asignado"
                  valor={grupo}
                  alCambiar={setGrupo}
                  opciones={[
                    { valor: '', etiqueta: 'Automático' },
                    ...grupos.map((g) => ({ valor: g, etiqueta: `Grupo ${g}` })),
                  ]}
                />
              </label>
            )}
            <label>
              Semilla / Cabeza (opc.)
              <input
                type="text"
                inputMode="numeric"
                value={semilla}
                onChange={(e) => setSemilla(soloDigitos(e.target.value, 2))}
                placeholder="Ej: 1"
              />
            </label>
          </div>
        )}

        <div className="kancha-modal-pie">
          <button type="button" className="boton boton-secundario boton-chico" onClick={alCerrar} disabled={guardando}>
            Cancelar
          </button>
          <BotonDeportivo
            type="button"
            onClick={inscribir}
            cargando={guardando}
            texto="Inscribir equipo"
            textoCargando="Inscribiendo"
            className="boton boton-chico"
          />
        </div>
      </div>
    </ModalKancha>
  );
}

// ============================================================================
// Modal: crear equipo temporal
// ============================================================================
function ModalEquipoTemporal({
  abierto,
  clubId,
  torneoId,
  grupos,
  alCerrar,
  alGuardar,
}: {
  abierto: boolean;
  clubId: string;
  torneoId: string;
  grupos: string[];
  alCerrar: () => void;
  alGuardar: () => Promise<void>;
}) {
  const { mostrarToast } = useToast();
  const [nombre, setNombre] = useState('');
  const [siglas, setSiglas] = useState('');
  const [color, setColor] = useState('#3ecf8e');
  const [contacto, setContacto] = useState('');
  const [grupo, setGrupo] = useState('');
  const [semilla, setSemilla] = useState('');
  const [jugadores, setJugadores] = useState<JugadorTemporalTorneo[]>([]);
  const [nuevoJugador, setNuevoJugador] = useState('');
  const [nuevoDorsal, setNuevoDorsal] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setNombre('');
    setSiglas('');
    setColor('#3ecf8e');
    setContacto('');
    setGrupo('');
    setSemilla('');
    setJugadores([]);
    setNuevoJugador('');
    setNuevoDorsal('');
    setError(null);
  }, [abierto]);

  function agregarJugadorLista() {
    if (!nuevoJugador.trim()) return;
    setJugadores((prev) => [
      ...prev,
      {
        nombre: nuevoJugador.trim(),
        dorsal: nuevoDorsal ? Number(nuevoDorsal) : undefined,
      },
    ]);
    setNuevoJugador('');
    setNuevoDorsal('');
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!nombre.trim()) return setError('Indica el nombre del equipo temporal.');
    setGuardando(true);
    try {
      const res = await agregarEquipoTorneoAction(clubId, torneoId, {
        esTemporal: true,
        nombre: nombre.trim(),
        siglas: siglas.trim() || undefined,
        colorPrimario: color,
        contactoDelegado: contacto.trim() || undefined,
        grupo: grupo || undefined,
        semilla: semilla ? Number(semilla) : undefined,
        jugadoresTemporales: jugadores,
      });
      if (!res.ok) return setError(res.error);
      mostrarToast({ tipo: 'exito', titulo: 'EQUIPO TEMPORAL CREADO', mensaje: res.datos.nombre });
      await alGuardar();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalKancha
      abierto={abierto}
      alCerrar={guardando ? () => undefined : alCerrar}
      etiqueta="EQUIPO INVITADO"
      titulo="Crear equipo temporal"
      ariaLabel="Crear equipo temporal"
      ancho="ancha"
      deshabilitarCerrar={guardando}
    >
      <form onSubmit={enviar} className="formulario" noValidate>
        {error && (
          <div role="alert" className="border border-[#ef4444] bg-[rgba(239,68,68,0.1)] px-3 py-2 text-sm text-[#ef4444]">
            {error}
          </div>
        )}

        <div className="par">
          <label>
            Nombre del equipo *
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              maxLength={100}
              placeholder="Ej: Atlético Invitado FC"
              autoFocus
            />
          </label>
          <label>
            Siglas (opcional)
            <input
              type="text"
              value={siglas}
              onChange={(e) => setSiglas(e.target.value.toUpperCase())}
              maxLength={8}
              placeholder="Ej: AIFC"
            />
          </label>
        </div>

        <div className="par">
          <div>
            <span className="mb-1.5 block text-xs font-bold tracking-[0.06em] uppercase text-[var(--texto-suave)]">
              Color identificativo
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {COLORES_SUGERIDOS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Color ${c}`}
                  className={`h-7 w-7 cursor-pointer border-2 ${
                    color === c ? 'border-[var(--texto)] scale-110' : 'border-transparent'
                  }`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
          <label>
            Contacto / Delegado (opcional)
            <input
              type="text"
              value={contacto}
              onChange={(e) => setContacto(e.target.value)}
              maxLength={120}
              placeholder="Nombre o teléfono"
            />
          </label>
        </div>

        <div className="par">
          {grupos.length > 0 && (
            <label>
              Grupo (opcional)
              <SelectorPersonalizado
                ariaLabel="Grupo del equipo"
                valor={grupo}
                alCambiar={setGrupo}
                opciones={[
                  { valor: '', etiqueta: 'Automático' },
                  ...grupos.map((g) => ({ valor: g, etiqueta: `Grupo ${g}` })),
                ]}
              />
            </label>
          )}
          <label>
            Semilla / Cabeza de serie (opcional)
            <input
              type="text"
              inputMode="numeric"
              value={semilla}
              onChange={(e) => setSemilla(soloDigitos(e.target.value, 2))}
              placeholder="Ej: 1"
            />
          </label>
        </div>

        <div className="border border-[var(--borde)] bg-[var(--fondo)] p-3">
          <span className="kancha-panel__etiqueta">PLANTILLA RÁPIDA (OPCIONAL)</span>
          <div className="mt-2 flex gap-2">
            <input
              type="text"
              value={nuevoJugador}
              onChange={(e) => setNuevoJugador(e.target.value)}
              placeholder="Nombre del jugador"
              maxLength={80}
              className="flex-1"
            />
            <input
              type="text"
              inputMode="numeric"
              value={nuevoDorsal}
              onChange={(e) => setNuevoDorsal(soloDigitos(e.target.value, 3))}
              placeholder="N°"
              className="w-16"
            />
            <button type="button" onClick={agregarJugadorLista} className="boton boton-secundario boton-chico shrink-0">
              Agregar
            </button>
          </div>
          {jugadores.length > 0 && (
            <ul className="m-0 mt-2 flex max-h-[8rem] list-none flex-wrap gap-1.5 overflow-y-auto p-0">
              {jugadores.map((j, idx) => (
                <li key={`${j.nombre}-${idx}`} className="kancha-badge gap-1.5">
                  <span>
                    {j.dorsal !== undefined ? `#${j.dorsal} ` : ''}
                    {j.nombre}
                  </span>
                  <button
                    type="button"
                    className="cursor-pointer font-bold text-[#ef4444]"
                    onClick={() => setJugadores((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label={`Quitar ${j.nombre}`}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="kancha-modal-pie">
          <button type="button" className="boton boton-secundario boton-chico" onClick={alCerrar} disabled={guardando}>
            Cancelar
          </button>
          <BotonDeportivo
            type="submit"
            cargando={guardando}
            texto="Crear equipo"
            textoCargando="Creando"
            className="boton boton-chico"
          />
        </div>
      </form>
    </ModalKancha>
  );
}

// ============================================================================
// Modal: editar equipo inscrito
// ============================================================================
function ModalEditarEquipo({
  equipo,
  clubId,
  torneo,
  grupos,
  alCerrar,
  alGuardar,
}: {
  equipo: TorneoEquipo | null;
  clubId: string;
  torneo: TorneoDetalle;
  grupos: string[];
  alCerrar: () => void;
  alGuardar: () => Promise<void>;
}) {
  const { mostrarToast } = useToast();
  const bloqueado = torneo.estado === 'en_curso' || torneo.estado === 'finalizado';
  const [nombre, setNombre] = useState('');
  const [siglas, setSiglas] = useState('');
  const [contacto, setContacto] = useState('');
  const [grupo, setGrupo] = useState('');
  const [semilla, setSemilla] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!equipo) return;
    setNombre(equipo.nombre);
    setSiglas(equipo.siglas ?? '');
    setContacto(equipo.contactoDelegado ?? '');
    setGrupo(equipo.grupo ?? '');
    setSemilla(equipo.semilla ? String(equipo.semilla) : '');
    setError(null);
  }, [equipo]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!equipo) return;
    if (!nombre.trim()) return setError('Indica el nombre.');
    setError(null);
    setGuardando(true);
    try {
      const res = await actualizarEquipoTorneoAction(clubId, torneo.id, equipo.id, {
        nombre: nombre.trim(),
        siglas: siglas.trim() || undefined,
        contactoDelegado: contacto.trim() || undefined,
        ...(bloqueado ? {} : { grupo: grupo || null, semilla: semilla ? Number(semilla) : null }),
      });
      if (!res.ok) return setError(res.error);
      mostrarToast({ tipo: 'exito', titulo: 'EQUIPO ACTUALIZADO', mensaje: res.datos.nombre });
      await alGuardar();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalKancha
      abierto={Boolean(equipo)}
      alCerrar={guardando ? () => undefined : alCerrar}
      etiqueta="EQUIPO"
      titulo={equipo ? `Editar ${equipo.nombre}` : 'Editar equipo'}
      ariaLabel="Editar equipo"
      deshabilitarCerrar={guardando}
    >
      <form onSubmit={enviar} className="formulario" noValidate>
        {error && (
          <div role="alert" className="border border-[#ef4444] bg-[rgba(239,68,68,0.1)] px-3 py-2 text-sm text-[#ef4444]">
            {error}
          </div>
        )}
        <div className="par">
          <label>
            Nombre *
            <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={100} />
          </label>
          <label>
            Siglas
            <input type="text" value={siglas} onChange={(e) => setSiglas(e.target.value.toUpperCase())} maxLength={8} />
          </label>
        </div>
        <label>
          Contacto / Delegado
          <input type="text" value={contacto} onChange={(e) => setContacto(e.target.value)} maxLength={120} />
        </label>
        {!bloqueado && (
          <div className="par">
            {grupos.length > 0 && (
              <label>
                Grupo
                <SelectorPersonalizado
                  ariaLabel="Grupo"
                  valor={grupo}
                  alCambiar={setGrupo}
                  opciones={[
                    { valor: '', etiqueta: 'Automático' },
                    ...grupos.map((g) => ({ valor: g, etiqueta: `Grupo ${g}` })),
                  ]}
                />
              </label>
            )}
            <label>
              Semilla
              <input
                type="text"
                inputMode="numeric"
                value={semilla}
                onChange={(e) => setSemilla(soloDigitos(e.target.value, 2))}
              />
            </label>
          </div>
        )}
        <div className="kancha-modal-pie">
          <button type="button" className="boton boton-secundario boton-chico" onClick={alCerrar} disabled={guardando}>
            Cancelar
          </button>
          <BotonDeportivo
            type="submit"
            cargando={guardando}
            texto="Guardar"
            textoCargando="Guardando"
            className="boton boton-chico"
          />
        </div>
      </form>
    </ModalKancha>
  );
}

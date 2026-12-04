'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type {
  AlineacionClub,
  CategoriaClub,
  MiembroPlantilla,
} from '../../../../lib/api';
import {
  actualizarAlineacionAction,
  crearAlineacionAction,
  eliminarAlineacionAction,
  marcarAlineacionPrincipalAction,
} from '../../../acciones/clubes';
import {
  emparejarTitularesConFormacion,
  esquemasParaDeporte,
  type SlotFormacion,
} from './esquemas-tacticos';
import {
  CanchaDeporteSVG,
  claseCanchaDeporte,
  IconoJugadorCancha,
} from '../../../componentes/cancha-deporte';

interface Props {
  clubId: string;
  deporte: string;
  colorPrimario: string;
  categorias: CategoriaClub[];
  miembros: MiembroPlantilla[];
  alineacionesIniciales: AlineacionClub[];
  puedeGestionar: boolean;
}

interface SlotEnCancha {
  indice: number;
  etiqueta: string;
  x: number;
  y: number;
  miembroId: string | null;
  esCapitan: boolean;
}

function construirSlotsDesdeEsquema(esquemaNombre: string, deporte: string): SlotEnCancha[] {
  const disponibles = esquemasParaDeporte(deporte);
  const encontrado = disponibles.find((e) => e.nombre === esquemaNombre) ?? disponibles[0];
  return encontrado.slots.map((s: SlotFormacion, idx: number) => ({
    indice: idx,
    etiqueta: s.etiqueta,
    x: s.x,
    y: s.y,
    miembroId: null,
    esCapitan: false,
  }));
}

function hidratarEstadoAlineacion(alineacion: AlineacionClub, deporte: string) {
  const titulares = alineacion.jugadores
    .filter((j) => j.rolConvocatoria === 'titular')
    .sort((a, b) => a.orden - b.orden);

  const slotsBase = construirSlotsDesdeEsquema(alineacion.esquema, deporte);
  const slots: SlotEnCancha[] =
    titulares.length > slotsBase.length
      ? titulares.map((j, idx) => ({
          indice: idx,
          etiqueta: j.posicionTactica,
          x: j.posX,
          y: j.posY,
          miembroId: j.miembroId,
          esCapitan: j.esCapitan,
        }))
      : emparejarTitularesConFormacion(slotsBase, titulares).map(({ slot, indice, titular }) =>
          titular
            ? {
                indice,
                etiqueta: titular.posicionTactica || slot.etiqueta,
                x: titular.posX ?? slot.x,
                y: titular.posY ?? slot.y,
                miembroId: titular.miembroId,
                esCapitan: titular.esCapitan,
              }
            : slotsBase[indice],
        );

  const suplentes = alineacion.jugadores
    .filter((j) => j.rolConvocatoria === 'suplente')
    .map((j) => j.miembroId);

  return { slots, suplentes };
}

export function GestorAlineaciones({
  clubId,
  deporte,
  categorias,
  miembros,
  alineacionesIniciales,
  puedeGestionar,
}: Props) {
  const esquemas = useMemo(() => esquemasParaDeporte(deporte), [deporte]);
  const [alineaciones, setAlineaciones] = useState<AlineacionClub[]>(alineacionesIniciales);

  const primera = alineacionesIniciales.find((a) => a.esPrincipal) ?? alineacionesIniciales[0] ?? null;
  const estadoInicial = primera
    ? hidratarEstadoAlineacion(primera, deporte)
    : { slots: construirSlotsDesdeEsquema(esquemas[0].nombre, deporte), suplentes: [] };

  const [alineacionActivaId, setAlineacionActivaId] = useState<string | null>(primera?.id ?? null);
  const [nombre, setNombre] = useState(primera?.nombre ?? 'Alineación Titular');
  const [categoriaId, setCategoriaId] = useState(primera?.categoriaId ?? categorias[0]?.id ?? '');
  const [esquema, setEsquema] = useState(primera?.esquema ?? esquemas[0].nombre);
  const [notas, setNotas] = useState(primera?.notas ?? '');
  const [esPrincipal, setEsPrincipal] = useState<boolean>(
    primera ? Boolean(primera.esPrincipal) : alineacionesIniciales.length === 0,
  );
  const [slots, setSlots] = useState<SlotEnCancha[]>(estadoInicial.slots);
  const [suplentes, setSuplentes] = useState<string[]>(estadoInicial.suplentes);

  const [slotSeleccionado, setSlotSeleccionado] = useState<number | null>(null);
  const [mostrarTodaPlantilla, setMostrarTodaPlantilla] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [fijandoPrincipal, setFijandoPrincipal] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const mapaMiembros = useMemo(() => {
    const m = new Map<string, MiembroPlantilla>();
    for (const item of miembros) m.set(item.id, item);
    return m;
  }, [miembros]);

  const idsEnUso = useMemo(() => {
    const set = new Set<string>(suplentes);
    for (const s of slots) {
      if (s.miembroId) set.add(s.miembroId);
    }
    return set;
  }, [slots, suplentes]);

  const jugadoresElegibles = useMemo(() => {
    return miembros.filter((m) => {
      if (m.estado !== 'activo') return false;
      if (mostrarTodaPlantilla || !categoriaId) return true;
      return m.categoriaId === categoriaId;
    });
  }, [miembros, mostrarTodaPlantilla, categoriaId]);

  function cargarAlineacion(a: AlineacionClub) {
    setError(null);
    setMensaje(null);
    setAlineacionActivaId(a.id);
    setNombre(a.nombre);
    setCategoriaId(a.categoriaId ?? categorias[0]?.id ?? '');
    setEsquema(a.esquema);
    setNotas(a.notas ?? '');
    setEsPrincipal(Boolean(a.esPrincipal));
    const hid = hidratarEstadoAlineacion(a, deporte);
    setSlots(hid.slots);
    setSuplentes(hid.suplentes);
    setSlotSeleccionado(null);
  }

  function iniciarNueva() {
    setError(null);
    setMensaje(null);
    setAlineacionActivaId(null);
    setNombre('Nueva Alineación');
    const esq = esquemas[0].nombre;
    setEsquema(esq);
    setNotas('');
    setEsPrincipal(alineaciones.length === 0);
    setSlots(construirSlotsDesdeEsquema(esq, deporte));
    setSuplentes([]);
    setSlotSeleccionado(null);
  }

  function cambiarEsquema(nuevoEsquema: string) {
    setEsquema(nuevoEsquema);
    const nuevos = construirSlotsDesdeEsquema(nuevoEsquema, deporte);
    const asignadosPrevios = slots.filter((s) => s.miembroId);
    const combinados = nuevos.map((slot, idx) => {
      const previo = asignadosPrevios[idx];
      return previo
        ? { ...slot, miembroId: previo.miembroId, esCapitan: previo.esCapitan }
        : slot;
    });
    setSlots(combinados);
    setSlotSeleccionado(null);
  }

  function asignarJugadorASlot(indiceSlot: number, miembroId: string) {
    setSlots((prev) =>
      prev.map((s) => {
        if (s.indice === indiceSlot) {
          return { ...s, miembroId };
        }
        if (s.miembroId === miembroId) {
          return { ...s, miembroId: null, esCapitan: false };
        }
        return s;
      }),
    );
    setSuplentes((prev) => prev.filter((id) => id !== miembroId));
    setSlotSeleccionado(null);
  }

  function limpiarSlot(indiceSlot: number) {
    setSlots((prev) =>
      prev.map((s) => (s.indice === indiceSlot ? { ...s, miembroId: null, esCapitan: false } : s)),
    );
  }

  function alternarCapitan(indiceSlot: number) {
    setSlots((prev) =>
      prev.map((s) =>
        s.indice === indiceSlot
          ? { ...s, esCapitan: !s.esCapitan }
          : { ...s, esCapitan: false },
      ),
    );
  }

  function agregarSuplente(miembroId: string) {
    if (!miembroId) return;
    if (idsEnUso.has(miembroId)) return;
    setSuplentes((prev) => [...prev, miembroId]);
  }

  function quitarSuplente(miembroId: string) {
    setSuplentes((prev) => prev.filter((id) => id !== miembroId));
  }

  async function manejarGuardar() {
    setError(null);
    setMensaje(null);

    if (!nombre.trim()) {
      setError('Ingresa un nombre para esta alineación.');
      return;
    }

    const jugadoresPayload = [
      ...slots
        .filter((s) => s.miembroId)
        .map((s, idx) => ({
          miembroId: s.miembroId as string,
          rolConvocatoria: 'titular' as const,
          posicionTactica: s.etiqueta,
          posX: s.x,
          posY: s.y,
          orden: idx,
          esCapitan: s.esCapitan,
        })),
      ...suplentes.map((miembroId, idx) => ({
        miembroId,
        rolConvocatoria: 'suplente' as const,
        posicionTactica: 'SUP',
        posX: 50,
        posY: 98,
        orden: 100 + idx,
        esCapitan: false,
      })),
    ];

    const payload = {
      nombre: nombre.trim(),
      categoriaId: categoriaId || undefined,
      esquema,
      notas: notas.trim() || undefined,
      esPrincipal,
      jugadores: jugadoresPayload,
    };

    setGuardando(true);
    try {
      const res = alineacionActivaId
        ? await actualizarAlineacionAction(clubId, alineacionActivaId, payload)
        : await crearAlineacionAction(clubId, payload);

      if (!res.ok) {
        setError(res.error);
      } else {
        setAlineacionActivaId(res.alineacion.id);
        setEsPrincipal(Boolean(res.alineacion.esPrincipal));
        setAlineaciones((prev) => {
          const base = res.alineacion.esPrincipal
            ? prev.map((a) => ({ ...a, esPrincipal: false }))
            : prev;
          const existe = base.some((a) => a.id === res.alineacion.id);
          return existe
            ? base.map((a) => (a.id === res.alineacion.id ? res.alineacion : a))
            : [res.alineacion, ...base];
        });
        setMensaje(
          res.alineacion.esPrincipal
            ? `Alineación "${res.alineacion.nombre}" guardada como principal en Inicio.`
            : `Alineación "${res.alineacion.nombre}" guardada.`,
        );
      }
    } finally {
      setGuardando(false);
    }
  }

  async function manejarFijarPrincipal() {
    if (!alineacionActivaId) return;
    setError(null);
    setMensaje(null);
    setFijandoPrincipal(true);
    try {
      const res = await marcarAlineacionPrincipalAction(clubId, alineacionActivaId);
      if (!res.ok) {
        setError(res.error);
      } else {
        setEsPrincipal(true);
        setAlineaciones((prev) =>
          prev.map((a) =>
            a.id === res.alineacion.id
              ? { ...res.alineacion, esPrincipal: true }
              : { ...a, esPrincipal: false },
          ),
        );
        setMensaje(`"${res.alineacion.nombre}" ahora es la alineación principal en Inicio.`);
      }
    } finally {
      setFijandoPrincipal(false);
    }
  }

  async function manejarEliminar() {
    if (!alineacionActivaId) return;
    setError(null);
    setMensaje(null);
    setEliminando(true);
    try {
      const res = await eliminarAlineacionAction(clubId, alineacionActivaId);
      if (!res.ok) {
        setError(res.error);
      } else {
        const restantes = alineaciones.filter((a) => a.id !== alineacionActivaId);
        const promovida =
          esPrincipal && restantes.length > 0 && !restantes.some((a) => a.esPrincipal)
            ? restantes.map((a, i) => (i === 0 ? { ...a, esPrincipal: true } : a))
            : restantes;
        setAlineaciones(promovida);
        if (promovida[0]) {
          cargarAlineacion(promovida.find((a) => a.esPrincipal) ?? promovida[0]);
        } else {
          iniciarNueva();
        }
        setMensaje('Alineación eliminada.');
      }
    } finally {
      setEliminando(false);
    }
  }

  const titularesAsignados = slots.filter((s) => s.miembroId).length;
  const slotActivo = slotSeleccionado !== null ? slots[slotSeleccionado] ?? null : null;

  return (
    <div className="fifa-mod-stack">
      {error && (
        <div className="aviso" role="alert" style={{ margin: 0 }}>
          {error}
        </div>
      )}

      {mensaje && (
        <div className="fifa-aviso-ok" role="status">
          {mensaje}
        </div>
      )}

      {/* Barra HUD Superior: Plantillas Tácticas Guardadas + Parámetros */}
      <section className="fifa-panel">
        <div className="fifa-panel__cabecera fifa-panel__cabecera--fila">
          <div>
            <span className="fifa-panel__etiqueta">PLANTILLAS TÁCTICAS</span>
            <h2 className="kancha-titulo-equipo fifa-panel__titulo">
              Alineaciones Guardadas ({alineaciones.length})
            </h2>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {alineacionActivaId && puedeGestionar && !esPrincipal && (
              <button
                type="button"
                onClick={manejarFijarPrincipal}
                className="fifa-btn-inline"
                disabled={fijandoPrincipal || guardando || eliminando}
              >
                {fijandoPrincipal ? 'Aplicando…' : '★ Fijar en Inicio'}
              </button>
            )}
            {puedeGestionar && (
              <button type="button" onClick={iniciarNueva} className="boton boton-chico">
                + Nueva alineación
              </button>
            )}
          </div>
        </div>

        <div className="fifa-tactica-selector">
          {alineaciones.length === 0 ? (
            <span className="suave" style={{ fontSize: '0.82rem' }}>
              Aún no hay alineaciones guardadas. Diseña tu formación y presiona Guardar.
            </span>
          ) : (
            alineaciones.map((a) => {
              const activa = alineacionActivaId === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => cargarAlineacion(a)}
                  className={`fifa-tactica-chip${activa ? ' activo' : ''}`}
                >
                  <span className="fifa-tactica-chip__nombre">
                    {a.esPrincipal && <span className="fifa-tactica-chip__estrella">★</span>}
                    {a.nombre}
                  </span>
                  <span className="fifa-tactica-chip__meta">
                    {a.esquema} · {a.categoriaNombre}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="fifa-tactica-campos">
          <label>
            Nombre
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              disabled={!puedeGestionar}
              placeholder="Ej: 11 Inicial Jornada 1"
              maxLength={80}
            />
          </label>

          <label>
            Categoría / Equipo
            <select
              value={categoriaId}
              onChange={(e) => setCategoriaId(e.target.value)}
              disabled={!puedeGestionar}
            >
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </label>

          <label>
            Formación / Esquema
            <select
              value={esquema}
              onChange={(e) => cambiarEsquema(e.target.value)}
              disabled={!puedeGestionar}
            >
              {esquemas.map((e) => (
                <option key={e.nombre} value={e.nombre}>
                  {e.nombre} ({e.slots.length})
                </option>
              ))}
            </select>
          </label>

          <label>
            Notas tácticas
            <input
              type="text"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              disabled={!puedeGestionar}
              placeholder="Ej: Presión alta 15 min"
              maxLength={300}
            />
          </label>
        </div>

        {puedeGestionar && (
          <label className="fifa-check-principal">
            <input
              type="checkbox"
              checked={esPrincipal}
              onChange={(e) => setEsPrincipal(e.target.checked)}
            />
            <span>Mostrar esta alineación como principal en la cancha de Inicio</span>
          </label>
        )}
      </section>

      {/* Escenario Principal: Cancha a la izquierda + Convocatoria/Suplentes a la derecha */}
      <div className="fifa-tactica-grid">
        <section className="fifa-panel fifa-panel--cancha">
          <div className="fifa-panel__cabecera fifa-panel__cabecera--fila">
            <div>
              <span className="fifa-panel__etiqueta">PIZARRA INTERACTIVA</span>
              <h2 className="kancha-titulo-equipo fifa-panel__titulo">{esquema}</h2>
            </div>
            <span className="fifa-pill-estado">
              {titularesAsignados}/{slots.length} TITULARES
            </span>
          </div>

          <div className={`pizarra-cancha ${claseCanchaDeporte(deporte)}`}>
            <CanchaDeporteSVG deporte={deporte} />

            {slots.map((slot) => {
              const jugador = slot.miembroId ? mapaMiembros.get(slot.miembroId) : null;
              const seleccionado = slotSeleccionado === slot.indice;
              const nombreSolo = jugador ? jugador.nombres.trim().split(/\s+/)[0] : '';

              return (
                <button
                  key={`${slot.indice}-${slot.etiqueta}`}
                  type="button"
                  onClick={() => puedeGestionar && setSlotSeleccionado(slot.indice)}
                  className={`pizarra-slot${seleccionado ? ' seleccionado' : ''}${jugador ? ' asignado' : ''}`}
                  style={{
                    left: `${slot.x}%`,
                    top: `${slot.y}%`,
                    cursor: puedeGestionar ? 'pointer' : 'default',
                  }}
                >
                  <span className="pizarra-slot__icono">
                    <IconoJugadorCancha
                      asignado={Boolean(jugador)}
                      dorsal={
                        jugador
                          ? jugador.numeroCamiseta !== null
                            ? String(jugador.numeroCamiseta)
                            : jugador.nombres[0]?.toUpperCase()
                          : null
                      }
                      size={38}
                    />
                    {slot.esCapitan && (
                      <span title="Capitán" className="fifa-nodo-jugador__cap">
                        C
                      </span>
                    )}
                  </span>

                  {nombreSolo && <span className="fifa-nodo-jugador__nombre">{nombreSolo}</span>}
                  <span
                    className={`fifa-nodo-jugador__pos${jugador ? '' : ' fifa-nodo-jugador__pos--vacante'}`}
                  >
                    {slot.etiqueta}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="fifa-mod-stack">
          <section className="fifa-panel">
            <div className="fifa-panel__cabecera fifa-panel__cabecera--fila">
              <div>
                <span className="fifa-panel__etiqueta">ASIGNACIÓN EN CANCHA</span>
                <h2 className="kancha-titulo-equipo fifa-panel__titulo">
                  {slotActivo ? `Posición: ${slotActivo.etiqueta}` : 'Selecciona una camiseta'}
                </h2>
              </div>

              <label className="fifa-check-compacto">
                <input
                  type="checkbox"
                  checked={mostrarTodaPlantilla}
                  onChange={(e) => setMostrarTodaPlantilla(e.target.checked)}
                />
                <span>Ver todo el club</span>
              </label>
            </div>

            {miembros.length === 0 ? (
              <div className="fifa-vacio">
                Tu club todavía no tiene jugadores en plantilla.{' '}
                <Link href="/clubes/plantilla">Agrega jugadores aquí</Link>.
              </div>
            ) : !slotActivo ? (
              <div className="fifa-vacio">
                Toca cualquier dorsal en la pizarra para asignar un jugador, cambiarlo o asignarle la cinta de capitán.
              </div>
            ) : (
              <div className="fifa-mod-stack">
                {slotActivo.miembroId && (
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => alternarCapitan(slotActivo.indice)}
                      className={`boton boton-chico ${slotActivo.esCapitan ? '' : 'boton-secundario'}`}
                    >
                      {slotActivo.esCapitan ? '★ Capitán asignado' : 'Designar Capitán (C)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => limpiarSlot(slotActivo.indice)}
                      className="fifa-btn-inline peligro"
                    >
                      Vaciar posición
                    </button>
                  </div>
                )}

                <div className="fifa-elegibles-grid">
                  {jugadoresElegibles.length === 0 ? (
                    <div className="fifa-vacio">
                      No hay atletas activos en esta categoría. Marca &quot;Ver todo el club&quot; o agrega en{' '}
                      <Link href="/clubes/plantilla">Plantilla</Link>.
                    </div>
                  ) : (
                    jugadoresElegibles.map((j) => {
                      const asignadoAqui = slotActivo.miembroId === j.id;
                      const asignadoOtro = idsEnUso.has(j.id) && !asignadoAqui;

                      return (
                        <button
                          key={j.id}
                          type="button"
                          onClick={() => asignarJugadorASlot(slotActivo.indice, j.id)}
                          className={`fifa-elegible-card${asignadoAqui ? ' activo' : ''}`}
                        >
                          <span className="fifa-elegible-card__dorsal">
                            {j.numeroCamiseta !== null ? `#${j.numeroCamiseta}` : '—'}
                          </span>
                          <span className="fifa-elegible-card__datos">
                            <strong>
                              {j.nombres} {j.apellidos}
                            </strong>
                            <small>
                              {asignadoAqui
                                ? 'EN ESTA POSICIÓN'
                                : asignadoOtro
                                  ? 'MOVER DE POSICIÓN'
                                  : j.posicion || j.categoriaNombre}
                            </small>
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </section>

          <section className="fifa-panel">
            <div className="fifa-panel__cabecera fifa-panel__cabecera--fila">
              <div>
                <span className="fifa-panel__etiqueta">BANQUILLO</span>
                <h2 className="kancha-titulo-equipo fifa-panel__titulo">
                  Suplentes ({suplentes.length})
                </h2>
              </div>
            </div>

            {puedeGestionar && jugadoresElegibles.filter((j) => !idsEnUso.has(j.id)).length > 0 && (
              <select
                value=""
                onChange={(e) => agregarSuplente(e.target.value)}
                style={{ marginBottom: '0.75rem' }}
              >
                <option value="">+ Convocar suplente al banquillo…</option>
                {jugadoresElegibles
                  .filter((j) => !idsEnUso.has(j.id))
                  .map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.numeroCamiseta !== null ? `#${j.numeroCamiseta} ` : ''}
                      {j.nombres} {j.apellidos} ({j.posicion || j.categoriaNombre})
                    </option>
                  ))}
              </select>
            )}

            {suplentes.length === 0 ? (
              <div className="fifa-vacio">Sin suplentes convocados todavía.</div>
            ) : (
              <div className="fifa-suplentes-grid">
                {suplentes.map((id) => {
                  const j = mapaMiembros.get(id);
                  if (!j) return null;
                  return (
                    <div key={id} className="fifa-suplente-chip">
                      <span>
                        <strong>{j.numeroCamiseta !== null ? `#${j.numeroCamiseta}` : '—'}</strong>{' '}
                        {j.nombres} {j.apellidos}
                        <small> · {j.posicion || 'Suplente'}</small>
                      </span>
                      {puedeGestionar && (
                        <button
                          type="button"
                          onClick={() => quitarSuplente(id)}
                          aria-label={`Quitar a ${j.nombres}`}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {puedeGestionar && (
            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={manejarGuardar}
                className="boton"
                style={{ flex: 1 }}
                disabled={guardando || eliminando}
              >
                {guardando
                  ? 'Guardando alineación…'
                  : alineacionActivaId
                    ? 'Guardar cambios tácticos'
                    : 'Guardar alineación'}
              </button>
              {alineacionActivaId && (
                <button
                  type="button"
                  onClick={manejarEliminar}
                  className="fifa-btn-inline peligro"
                  style={{ padding: '0 1.15rem' }}
                  disabled={guardando || eliminando}
                >
                  {eliminando ? 'Eliminando…' : 'Eliminar'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

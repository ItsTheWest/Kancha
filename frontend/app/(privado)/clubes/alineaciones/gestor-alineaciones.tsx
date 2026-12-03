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
import { esquemasParaDeporte, type SlotFormacion } from './esquemas-tacticos';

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
      : slotsBase.map((slot, idx) => {
          const asignado = titulares[idx];
          if (!asignado) return slot;
          return {
            indice: idx,
            etiqueta: asignado.posicionTactica || slot.etiqueta,
            x: asignado.posX ?? slot.x,
            y: asignado.posY ?? slot.y,
            miembroId: asignado.miembroId,
            esCapitan: asignado.esCapitan,
          };
        });

  const suplentes = alineacion.jugadores
    .filter((j) => j.rolConvocatoria === 'suplente')
    .map((j) => j.miembroId);

  return { slots, suplentes };
}

export function GestorAlineaciones({
  clubId,
  deporte,
  colorPrimario,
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
    // Conservar los jugadores ya asignados en orden hasta donde quepan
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
        // Si ya estaba en otro slot, quitarlo de ahí para evitar duplicado
        if (s.miembroId === miembroId) {
          return { ...s, miembroId: null, esCapitan: false };
        }
        return s;
      }),
    );
    // Si estaba en suplentes, sacarlo del banco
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {error && (
        <div className="aviso" role="alert" style={{ margin: 0 }}>
          {error}
        </div>
      )}

      {mensaje && (
        <div
          role="status"
          style={{
            padding: '0.65rem 0.85rem',
            borderRadius: '0.5rem',
            border: '1px solid var(--ok)',
            color: 'var(--ok)',
            fontSize: '0.85rem',
          }}
        >
          {mensaje}
        </div>
      )}

      {/* Selector de Alineaciones Guardadas */}
      <section className="tarjeta" style={{ padding: '1rem 1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.65rem' }}>
          <h2 style={{ margin: 0 }}>Alineaciones guardadas ({alineaciones.length})</h2>
          {puedeGestionar && (
            <button type="button" onClick={iniciarNueva} className="boton boton-chico">
              + Nueva alineación
            </button>
          )}
        </div>

        {alineaciones.length === 0 ? (
          <p className="suave" style={{ fontSize: '0.82rem', margin: 0 }}>
            Aún no has guardado alineaciones. Arma tu formación abajo y presiona Guardar.
          </p>
        ) : (
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {alineaciones.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => cargarAlineacion(a)}
                className={`boton boton-chico ${alineacionActivaId === a.id ? '' : 'boton-secundario'}`}
              >
                {a.esPrincipal ? '★ ' : ''}
                {a.nombre} · {a.esquema} ({a.categoriaNombre})
              </button>
            ))}
          </div>
        )}

        {alineacionActivaId && puedeGestionar && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--borde)' }}>
            {esPrincipal ? (
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ok)' }}>
                ★ Esta alineación se muestra en la pantalla de Inicio
              </span>
            ) : (
              <>
                <span className="suave" style={{ fontSize: '0.8rem' }}>
                  ¿Quieres que esta formación aparezca en la pantalla de Inicio?
                </span>
                <button
                  type="button"
                  onClick={manejarFijarPrincipal}
                  className="boton boton-secundario boton-chico"
                  disabled={fijandoPrincipal || guardando || eliminando}
                >
                  {fijandoPrincipal ? 'Aplicando…' : '★ Fijar como principal en Inicio'}
                </button>
              </>
            )}
          </div>
        )}
      </section>

      {/* Configuración de la Alineación */}
      <section className="tarjeta" style={{ padding: '1.25rem' }}>
        <div className="formulario">
          <div className="par">
            <label>
              Nombre de la alineación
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
          </div>

          <div className="par">
            <label>
              Formación / Esquema
              <select
                value={esquema}
                onChange={(e) => cambiarEsquema(e.target.value)}
                disabled={!puedeGestionar}
              >
                {esquemas.map((e) => (
                  <option key={e.nombre} value={e.nombre}>
                    {e.nombre} ({e.slots.length} jugadores)
                  </option>
                ))}
              </select>
            </label>

            <label>
              Notas tácticas (opcional)
              <input
                type="text"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                disabled={!puedeGestionar}
                placeholder="Ej: Presión alta primeros 15 min"
                maxLength={300}
              />
            </label>
          </div>

          {puedeGestionar && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.85rem', width: 'fit-content' }}>
              <input
                type="checkbox"
                checked={esPrincipal}
                onChange={(e) => setEsPrincipal(e.target.checked)}
                style={{ width: 'auto' }}
              />
              <span>Alineación principal (mostrar en la pantalla de Inicio)</span>
            </label>
          )}
        </div>
      </section>

      {/* Tablero Táctico + Panel de Asignación */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '1.25rem',
          alignItems: 'start',
        }}
      >
        {/* Cancha Táctica Visual */}
        <section className="tarjeta" style={{ padding: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h2 style={{ margin: 0 }}>
              Pizarra · {esquema}
            </h2>
            <span className="suave" style={{ fontSize: '0.78rem' }}>
              {titularesAsignados}/{slots.length} titulares
            </span>
          </div>

          <div
            style={{
              position: 'relative',
              width: '100%',
              aspectRatio: '3 / 4',
              borderRadius: '0.85rem',
              overflow: 'hidden',
              background:
                'repeating-linear-gradient(0deg, #114b2f 0px, #114b2f 38px, #145636 38px, #145636 76px)',
              border: '2px solid rgba(255,255,255,0.28)',
              boxShadow: 'inset 0 0 35px rgba(0,0,0,0.35)',
              userSelect: 'none',
            }}
          >
            {/* Líneas SVG de la cancha */}
            <svg
              viewBox="0 0 300 400"
              preserveAspectRatio="none"
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
                opacity: 0.45,
              }}
            >
              <rect x="10" y="10" width="280" height="380" fill="none" stroke="#ffffff" strokeWidth="2" />
              <line x1="10" y1="200" x2="290" y2="200" stroke="#ffffff" strokeWidth="2" />
              <circle cx="150" cy="200" r="38" fill="none" stroke="#ffffff" strokeWidth="2" />
              <circle cx="150" cy="200" r="3" fill="#ffffff" />
              <rect x="75" y="10" width="150" height="58" fill="none" stroke="#ffffff" strokeWidth="2" />
              <rect x="110" y="10" width="80" height="22" fill="none" stroke="#ffffff" strokeWidth="2" />
              <rect x="75" y="332" width="150" height="58" fill="none" stroke="#ffffff" strokeWidth="2" />
              <rect x="110" y="368" width="80" height="22" fill="none" stroke="#ffffff" strokeWidth="2" />
            </svg>

            {/* Slots de jugadores */}
            {slots.map((slot) => {
              const jugador = slot.miembroId ? mapaMiembros.get(slot.miembroId) : null;
              const seleccionado = slotSeleccionado === slot.indice;

              return (
                <button
                  key={`${slot.indice}-${slot.etiqueta}`}
                  type="button"
                  onClick={() => puedeGestionar && setSlotSeleccionado(slot.indice)}
                  style={{
                    position: 'absolute',
                    left: `${slot.x}%`,
                    top: `${slot.y}%`,
                    transform: 'translate(-50%, -50%)',
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    cursor: puedeGestionar ? 'pointer' : 'default',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.2rem',
                    zIndex: seleccionado ? 10 : 2,
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
                      width: '42px',
                      height: '42px',
                      borderRadius: '50%',
                      backgroundColor: jugador ? colorPrimario : 'rgba(15, 23, 42, 0.8)',
                      color: jugador ? '#04130c' : '#e2e8f0',
                      border: seleccionado
                        ? '3px solid #facc15'
                        : jugador
                          ? '2px solid #ffffff'
                          : '2px dashed rgba(255,255,255,0.65)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      fontSize: jugador ? '0.9rem' : '0.68rem',
                      boxShadow: '0 4px 10px rgba(0,0,0,0.45)',
                    }}
                  >
                    {jugador
                      ? jugador.numeroCamiseta !== null
                        ? jugador.numeroCamiseta
                        : jugador.nombres[0]?.toUpperCase()
                      : slot.etiqueta}

                    {slot.esCapitan && (
                      <span
                        title="Capitán"
                        style={{
                          position: 'absolute',
                          top: '-4px',
                          right: '-4px',
                          width: '16px',
                          height: '16px',
                          borderRadius: '50%',
                          backgroundColor: '#facc15',
                          color: '#000',
                          fontSize: '0.62rem',
                          fontWeight: 900,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        C
                      </span>
                    )}
                  </div>

                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      color: '#ffffff',
                      backgroundColor: 'rgba(11, 15, 20, 0.82)',
                      padding: '0.1rem 0.4rem',
                      borderRadius: '0.3rem',
                      maxWidth: '86px',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {jugador ? `${jugador.nombres.split(' ')[0]} ${jugador.apellidos[0] ?? ''}.` : slot.etiqueta}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Columna derecha: Selector de posición + Suplentes */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Panel de Slot Seleccionado */}
          <section className="tarjeta" style={{ padding: '1.15rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
              <h2 style={{ margin: 0 }}>
                {slotActivo ? `Posición: ${slotActivo.etiqueta}` : 'Selecciona una posición'}
              </h2>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={mostrarTodaPlantilla}
                  onChange={(e) => setMostrarTodaPlantilla(e.target.checked)}
                  style={{ width: 'auto' }}
                />
                <span>Ver todo el club</span>
              </label>
            </div>

            {miembros.length === 0 ? (
              <p className="suave" style={{ fontSize: '0.84rem', margin: 0 }}>
                Tu club todavía no tiene jugadores en plantilla.{' '}
                <Link href="/clubes/plantilla">Agrega jugadores aquí</Link> (puedes crearlos sin usuario).
              </p>
            ) : !slotActivo ? (
              <p className="suave" style={{ fontSize: '0.84rem', margin: 0 }}>
                Toca cualquier círculo en la cancha para asignar un jugador, cambiarlo o nombrarlo capitán.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {slotActivo.miembroId && (
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => alternarCapitan(slotActivo.indice)}
                      className={`boton boton-chico ${slotActivo.esCapitan ? '' : 'boton-secundario'}`}
                    >
                      {slotActivo.esCapitan ? '★ Es Capitán' : 'Hacer Capitán (C)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => limpiarSlot(slotActivo.indice)}
                      className="boton boton-secundario boton-chico"
                      style={{ color: 'var(--error)' }}
                    >
                      Vaciar posición
                    </button>
                  </div>
                )}

                <div style={{ maxHeight: '260px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {jugadoresElegibles.length === 0 ? (
                    <p className="suave" style={{ fontSize: '0.8rem', margin: 0 }}>
                      No hay jugadores activos en esta categoría. Marca &quot;Ver todo el club&quot; o agrega jugadores en{' '}
                      <Link href="/clubes/plantilla">Plantilla</Link>.
                    </p>
                  ) : (
                    jugadoresElegibles.map((j) => {
                      const asignadoAqui = slotActivo.miembroId === j.id;
                      const asignadoOtro = idsEnUso.has(j.id) && !asignadoAqui;

                      return (
                        <button
                          key={j.id}
                          type="button"
                          onClick={() => asignarJugadorASlot(slotActivo.indice, j.id)}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            width: '100%',
                            padding: '0.5rem 0.65rem',
                            borderRadius: '0.5rem',
                            border: asignadoAqui ? '1px solid var(--ok)' : '1px solid var(--borde)',
                            backgroundColor: asignadoAqui ? 'rgba(62, 207, 142, 0.12)' : 'var(--fondo)',
                            color: 'var(--texto)',
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                            {j.numeroCamiseta !== null ? `#${j.numeroCamiseta} ` : ''}
                            {j.nombres} {j.apellidos}
                          </span>
                          <span className="suave" style={{ fontSize: '0.72rem' }}>
                            {asignadoAqui
                              ? 'Asignado'
                              : asignadoOtro
                                ? 'En uso (mover)'
                                : j.posicion || j.categoriaNombre}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Banquillo de Suplentes */}
          <section className="tarjeta" style={{ padding: '1.15rem' }}>
            <h2 style={{ marginBottom: '0.65rem' }}>Suplentes / Banquillo ({suplentes.length})</h2>

            {puedeGestionar && jugadoresElegibles.filter((j) => !idsEnUso.has(j.id)).length > 0 && (
              <select
                value=""
                onChange={(e) => agregarSuplente(e.target.value)}
                style={{ marginBottom: '0.75rem' }}
              >
                <option value="">+ Agregar suplente al banquillo…</option>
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
              <p className="suave" style={{ fontSize: '0.8rem', margin: 0 }}>
                Sin suplentes agregados todavía.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {suplentes.map((id) => {
                  const j = mapaMiembros.get(id);
                  if (!j) return null;
                  return (
                    <div
                      key={id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '0.45rem 0.65rem',
                        borderRadius: '0.45rem',
                        backgroundColor: 'var(--fondo)',
                        border: '1px solid var(--borde)',
                        fontSize: '0.84rem',
                      }}
                    >
                      <span>
                        <strong>{j.numeroCamiseta !== null ? `#${j.numeroCamiseta}` : '—'}</strong>{' '}
                        {j.nombres} {j.apellidos}
                        <span className="suave"> · {j.posicion || 'Suplente'}</span>
                      </span>
                      {puedeGestionar && (
                        <button
                          type="button"
                          onClick={() => quitarSuplente(id)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--error)',
                            cursor: 'pointer',
                            fontSize: '0.78rem',
                          }}
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Acciones de guardado */}
          {puedeGestionar && (
            <div style={{ display: 'flex', gap: '0.6rem' }}>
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
                    ? 'Guardar cambios'
                    : 'Guardar alineación'}
              </button>
              {alineacionActivaId && (
                <button
                  type="button"
                  onClick={manejarEliminar}
                  className="boton boton-secundario boton-chico"
                  style={{ color: 'var(--error)', borderColor: 'rgba(255, 107, 107, 0.4)' }}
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

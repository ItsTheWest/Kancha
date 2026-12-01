'use client';

import { useMemo, useState } from 'react';
import type { CategoriaClub, MiembroPlantilla, RolClubItem } from '../../../../lib/api';
import {
  actualizarMiembroAction,
  crearMiembroManualAction,
  eliminarMiembroAction,
  vincularUsuarioClubAction,
} from '../../../acciones/clubes';

interface Props {
  clubId: string;
  deporte: string;
  categorias: CategoriaClub[];
  miembrosIniciales: MiembroPlantilla[];
  rolesDisponibles: RolClubItem[];
  puedeGestionar: boolean;
}

const POSICIONES_POR_DEPORTE: Record<string, string[]> = {
  futbol: ['Portero', 'Defensa Central', 'Lateral', 'Mediocentro', 'Extremo', 'Delantero'],
  baloncesto: ['Base', 'Escolta', 'Alero', 'Ala-Pívot', 'Pívot'],
  beisbol: ['Lanzador', 'Receptor', 'Primera Base', 'Segunda Base', 'Tercera Base', 'Campocorto', 'Jardinero'],
  voleibol: ['Armador', 'Opuesto', 'Punta', 'Central', 'Líbero'],
};

export function GestorPlantilla({
  clubId,
  deporte,
  categorias,
  miembrosIniciales,
  rolesDisponibles,
  puedeGestionar,
}: Props) {
  const [miembros, setMiembros] = useState<MiembroPlantilla[]>(miembrosIniciales);
  const [filtroCategoria, setFiltroCategoria] = useState<string>('todas');
  const [busqueda, setBusqueda] = useState('');

  // Formulario de alta: 'manual' (sin usuario Kancha) o 'usuario' (vincular existente)
  const [modoAlta, setModoAlta] = useState<'manual' | 'usuario'>('manual');
  const [nombres, setNombres] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [identificadorUsuario, setIdentificadorUsuario] = useState('');
  const [miembroManualParaVincular, setMiembroManualParaVincular] = useState('');
  const [categoriaId, setCategoriaId] = useState(categorias[0]?.id ?? '');
  const [numeroCamiseta, setNumeroCamiseta] = useState('');
  const [posicion, setPosicion] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [telefonoContacto, setTelefonoContacto] = useState('');
  const [cedulaReferencia, setCedulaReferencia] = useState('');
  const [rolNombre, setRolNombre] = useState('Jugador');
  const [enviando, setEnviando] = useState(false);

  // Edición inline
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [editNombres, setEditNombres] = useState('');
  const [editApellidos, setEditApellidos] = useState('');
  const [editCategoriaId, setEditCategoriaId] = useState('');
  const [editDorsal, setEditDorsal] = useState('');
  const [editPosicion, setEditPosicion] = useState('');
  const [editRol, setEditRol] = useState('Jugador');
  const [editEstado, setEditEstado] = useState<'activo' | 'inactivo' | 'suspendido'>('activo');
  const [ocupadoId, setOcupadoId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [codigoCopiadoId, setCodigoCopiadoId] = useState<string | null>(null);

  const posicionesSugeridas = POSICIONES_POR_DEPORTE[deporte] ?? [];
  const fichasManualesSinVincular = useMemo(
    () => miembros.filter((m) => !m.vinculado),
    [miembros],
  );

  const miembrosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return miembros.filter((m) => {
      if (filtroCategoria !== 'todas' && m.categoriaId !== filtroCategoria) return false;
      if (!q) return true;
      const texto = `${m.nombres} ${m.apellidos} ${m.posicion ?? ''} ${m.numeroCamiseta ?? ''}`.toLowerCase();
      return texto.includes(q);
    });
  }, [miembros, filtroCategoria, busqueda]);

  async function manejarAlta(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMensaje(null);

    const dorsalNum = numeroCamiseta !== '' ? Number(numeroCamiseta) : undefined;

    if (modoAlta === 'manual') {
      if (!nombres.trim() || !apellidos.trim()) {
        setError('Ingresa nombres y apellidos del jugador.');
        return;
      }
      setEnviando(true);
      try {
        const res = await crearMiembroManualAction(clubId, {
          nombres: nombres.trim(),
          apellidos: apellidos.trim(),
          categoriaId: categoriaId || undefined,
          numeroCamiseta: dorsalNum,
          posicion: posicion.trim() || undefined,
          fechaNacimiento: fechaNacimiento || undefined,
          telefonoContacto: telefonoContacto.trim() || undefined,
          cedulaReferencia: cedulaReferencia.trim() || undefined,
          rolNombre,
        });
        if (!res.ok) {
          setError(res.error);
        } else {
          setMiembros((prev) => [...prev, res.miembro]);
          setNombres('');
          setApellidos('');
          setNumeroCamiseta('');
          setPosicion('');
          setFechaNacimiento('');
          setTelefonoContacto('');
          setCedulaReferencia('');
          setMensaje(
            `Jugador "${res.miembro.nombres} ${res.miembro.apellidos}" agregado. Código de enlace: ${res.miembro.codigoVinculacion}`,
          );
        }
      } finally {
        setEnviando(false);
      }
      return;
    }

    if (!identificadorUsuario.trim()) {
      setError('Ingresa el correo o código público del usuario en Kancha.');
      return;
    }

    setEnviando(true);
    try {
      const res = await vincularUsuarioClubAction(clubId, {
        identificador: identificadorUsuario.trim(),
        miembroManualId: miembroManualParaVincular || undefined,
        categoriaId: categoriaId || undefined,
        numeroCamiseta: dorsalNum,
        posicion: posicion.trim() || undefined,
        rolNombre,
      });

      if (!res.ok) {
        setError(res.error);
      } else {
        setMiembros((prev) => {
          const existe = prev.some((m) => m.id === res.miembro.id);
          return existe
            ? prev.map((m) => (m.id === res.miembro.id ? res.miembro : m))
            : [...prev, res.miembro];
        });
        setIdentificadorUsuario('');
        setMiembroManualParaVincular('');
        setNumeroCamiseta('');
        setPosicion('');
        setMensaje(`Usuario "${res.miembro.nombres} ${res.miembro.apellidos}" vinculado al club.`);
      }
    } finally {
      setEnviando(false);
    }
  }

  function iniciarEdicion(m: MiembroPlantilla) {
    setError(null);
    setMensaje(null);
    setEditandoId(m.id);
    setEditNombres(m.nombres);
    setEditApellidos(m.apellidos);
    setEditCategoriaId(m.categoriaId ?? '');
    setEditDorsal(m.numeroCamiseta !== null ? String(m.numeroCamiseta) : '');
    setEditPosicion(m.posicion ?? '');
    setEditRol(m.roles[0] ?? 'Jugador');
    setEditEstado(m.estado === 'invitado' ? 'activo' : m.estado);
  }

  async function guardarEdicion(m: MiembroPlantilla) {
    setError(null);
    setMensaje(null);
    setOcupadoId(m.id);
    try {
      const res = await actualizarMiembroAction(clubId, m.id, {
        ...(!m.vinculado ? { nombres: editNombres.trim(), apellidos: editApellidos.trim() } : {}),
        categoriaId: editCategoriaId || undefined,
        numeroCamiseta: editDorsal === '' ? null : Number(editDorsal),
        posicion: editPosicion.trim() || null,
        rolNombre: editRol,
        estado: editEstado,
      });
      if (!res.ok) {
        setError(res.error);
      } else {
        setMiembros((prev) => prev.map((x) => (x.id === m.id ? res.miembro : x)));
        setEditandoId(null);
        setMensaje('Ficha actualizada.');
      }
    } finally {
      setOcupadoId(null);
    }
  }

  async function manejarEliminar(m: MiembroPlantilla) {
    setError(null);
    setMensaje(null);
    setOcupadoId(m.id);
    try {
      const res = await eliminarMiembroAction(clubId, m.id);
      if (!res.ok) {
        setError(res.error);
      } else {
        setMiembros((prev) => prev.filter((x) => x.id !== m.id));
        setMensaje(`"${m.nombres} ${m.apellidos}" fue retirado de la plantilla.`);
      }
    } finally {
      setOcupadoId(null);
    }
  }

  async function copiarCodigo(m: MiembroPlantilla) {
    if (!m.codigoVinculacion) return;
    try {
      await navigator.clipboard.writeText(m.codigoVinculacion);
      setCodigoCopiadoId(m.id);
      setTimeout(() => setCodigoCopiadoId(null), 2000);
    } catch {
      // Silencioso si el navegador bloquea clipboard
    }
  }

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

      {/* Alta de Jugador o Miembro */}
      {puedeGestionar && (
        <section className="tarjeta" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
            <h2 style={{ margin: 0 }}>Agregar a la plantilla</h2>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <button
                type="button"
                onClick={() => setModoAlta('manual')}
                className={`boton boton-chico ${modoAlta === 'manual' ? '' : 'boton-secundario'}`}
              >
                Registro rápido (sin cuenta)
              </button>
              <button
                type="button"
                onClick={() => setModoAlta('usuario')}
                className={`boton boton-chico ${modoAlta === 'usuario' ? '' : 'boton-secundario'}`}
              >
                Vincular usuario Kancha
              </button>
            </div>
          </div>

          <form onSubmit={manejarAlta} className="formulario">
            {modoAlta === 'manual' ? (
              <>
                <div className="par">
                  <label>
                    Nombres *
                    <input
                      type="text"
                      value={nombres}
                      onChange={(e) => setNombres(e.target.value)}
                      placeholder="Ej: Mateo"
                      maxLength={100}
                      required
                    />
                  </label>
                  <label>
                    Apellidos *
                    <input
                      type="text"
                      value={apellidos}
                      onChange={(e) => setApellidos(e.target.value)}
                      placeholder="Ej: Rojas"
                      maxLength={100}
                      required
                    />
                  </label>
                </div>
                <small className="suave" style={{ marginTop: '-0.5rem' }}>
                  No necesita usuario en el sistema: se genera un código por si luego crea su cuenta y quiere reclamar su ficha.
                </small>
              </>
            ) : (
              <>
                <div className="par">
                  <label>
                    Correo o Código Público *
                    <input
                      type="text"
                      value={identificadorUsuario}
                      onChange={(e) => setIdentificadorUsuario(e.target.value)}
                      placeholder="correo@ejemplo.com o ABC123..."
                      required
                    />
                  </label>
                  <label>
                    Reclamar ficha manual (opcional)
                    <select
                      value={miembroManualParaVincular}
                      onChange={(e) => setMiembroManualParaVincular(e.target.value)}
                    >
                      <option value="">Crear ficha nueva</option>
                      {fichasManualesSinVincular.map((fm) => (
                        <option key={fm.id} value={fm.id}>
                          #{fm.numeroCamiseta ?? '—'} {fm.nombres} {fm.apellidos} ({fm.categoriaNombre})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </>
            )}

            <div className="par">
              <label>
                Categoría / Equipo
                <select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Rol en el club
                <select value={rolNombre} onChange={(e) => setRolNombre(e.target.value)}>
                  {rolesDisponibles.length > 0 ? (
                    rolesDisponibles.map((r) => (
                      <option key={r.id} value={r.nombre}>
                        {r.nombre}
                      </option>
                    ))
                  ) : (
                    <option value="Jugador">Jugador</option>
                  )}
                </select>
              </label>
            </div>

            {!miembroManualParaVincular && (
              <div className="par">
                <label>
                  Dorsal / Camiseta
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={numeroCamiseta}
                    onChange={(e) => setNumeroCamiseta(e.target.value)}
                    placeholder="Ej: 10"
                  />
                </label>

                <label>
                  Posición
                  <input
                    type="text"
                    list="kancha-posiciones-sugeridas"
                    value={posicion}
                    onChange={(e) => setPosicion(e.target.value)}
                    placeholder="Ej: Delantero / Base"
                    maxLength={60}
                  />
                  <datalist id="kancha-posiciones-sugeridas">
                    {posicionesSugeridas.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </label>
              </div>
            )}

            {modoAlta === 'manual' && (
              <div className="par">
                <label>
                  Fecha de nacimiento (opcional)
                  <input
                    type="date"
                    value={fechaNacimiento}
                    onChange={(e) => setFechaNacimiento(e.target.value)}
                  />
                </label>
                <label>
                  Teléfono / Representante (opcional)
                  <input
                    type="text"
                    value={telefonoContacto}
                    onChange={(e) => setTelefonoContacto(e.target.value)}
                    placeholder="04121234567"
                    maxLength={30}
                  />
                </label>
              </div>
            )}

            <button className="boton" type="submit" disabled={enviando}>
              {enviando
                ? 'Guardando…'
                : modoAlta === 'manual'
                  ? '+ Agregar jugador sin cuenta'
                  : 'Vincular usuario al club'}
            </button>
          </form>
        </section>
      )}

      {/* Filtros y Listado de Plantilla */}
      <section className="tarjeta" style={{ padding: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
          <h2 style={{ margin: 0 }}>Plantilla ({miembrosFiltrados.length})</h2>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar jugador, dorsal o posición…"
            style={{ maxWidth: '16rem', padding: '0.4rem 0.65rem', fontSize: '0.85rem' }}
          />
        </div>

        {/* Filtro por Categoría */}
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          <button
            type="button"
            onClick={() => setFiltroCategoria('todas')}
            className={`boton boton-chico ${filtroCategoria === 'todas' ? '' : 'boton-secundario'}`}
          >
            Todas ({miembros.length})
          </button>
          {categorias.map((c) => {
            const count = miembros.filter((m) => m.categoriaId === c.id).length;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setFiltroCategoria(c.id)}
                className={`boton boton-chico ${filtroCategoria === c.id ? '' : 'boton-secundario'}`}
              >
                {c.nombre} ({count})
              </button>
            );
          })}
        </div>

        {miembrosFiltrados.length === 0 ? (
          <p className="suave" style={{ fontSize: '0.85rem', margin: 0 }}>
            No hay miembros en esta categoría todavía. Agrega jugadores arriba para armar tus alineaciones.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            {miembrosFiltrados.map((m) => {
              const enEdicion = editandoId === m.id;
              const ocupado = ocupadoId === m.id;

              return (
                <div
                  key={m.id}
                  style={{
                    padding: '0.85rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--fondo)',
                    border: '1px solid var(--borde)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.65rem',
                  }}
                >
                  {enEdicion ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                      {!m.vinculado && (
                        <div className="par">
                          <input
                            type="text"
                            value={editNombres}
                            onChange={(e) => setEditNombres(e.target.value)}
                            placeholder="Nombres"
                          />
                          <input
                            type="text"
                            value={editApellidos}
                            onChange={(e) => setEditApellidos(e.target.value)}
                            placeholder="Apellidos"
                          />
                        </div>
                      )}
                      <div className="par">
                        <select value={editCategoriaId} onChange={(e) => setEditCategoriaId(e.target.value)}>
                          {categorias.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.nombre}
                            </option>
                          ))}
                        </select>
                        <select value={editRol} onChange={(e) => setEditRol(e.target.value)}>
                          {rolesDisponibles.map((r) => (
                            <option key={r.id} value={r.nombre}>
                              {r.nombre}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="par">
                        <input
                          type="number"
                          min={0}
                          max={999}
                          value={editDorsal}
                          onChange={(e) => setEditDorsal(e.target.value)}
                          placeholder="Dorsal #"
                        />
                        <input
                          type="text"
                          value={editPosicion}
                          onChange={(e) => setEditPosicion(e.target.value)}
                          placeholder="Posición"
                          list="kancha-posiciones-sugeridas"
                        />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <select
                          value={editEstado}
                          onChange={(e) => setEditEstado(e.target.value as 'activo' | 'inactivo' | 'suspendido')}
                          style={{ maxWidth: '10rem' }}
                        >
                          <option value="activo">Activo</option>
                          <option value="inactivo">Inactivo</option>
                          <option value="suspendido">Suspendido</option>
                        </select>
                        <div style={{ display: 'flex', gap: '0.45rem' }}>
                          <button
                            type="button"
                            onClick={() => setEditandoId(null)}
                            className="boton boton-secundario boton-chico"
                            disabled={ocupado}
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => guardarEdicion(m)}
                            className="boton boton-chico"
                            disabled={ocupado}
                          >
                            {ocupado ? 'Guardando…' : 'Guardar'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div
                          style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '0.55rem',
                            backgroundColor: 'var(--superficie)',
                            border: '1px solid var(--borde)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 800,
                            fontSize: '0.95rem',
                            color: 'var(--ok)',
                            flexShrink: 0,
                          }}
                        >
                          {m.numeroCamiseta !== null ? `#${m.numeroCamiseta}` : '—'}
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.95rem' }}>
                              {m.nombres} {m.apellidos}
                            </strong>
                            <span
                              style={{
                                fontSize: '0.68rem',
                                padding: '0.12rem 0.45rem',
                                borderRadius: '999px',
                                border: '1px solid var(--borde)',
                                color: 'var(--texto-suave)',
                              }}
                            >
                              {m.categoriaNombre}
                            </span>
                            {m.verificado ? (
                              <span style={{ fontSize: '0.68rem', padding: '0.12rem 0.45rem', borderRadius: '999px', backgroundColor: 'rgba(16, 185, 129, 0.15)', color: '#10b981', fontWeight: 600 }}>
                                🛡️ Verificado
                              </span>
                            ) : m.vinculado ? (
                              <span style={{ fontSize: '0.68rem', padding: '0.12rem 0.45rem', borderRadius: '999px', backgroundColor: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', fontWeight: 600 }}>
                                ⚠️ Sin verificar
                              </span>
                            ) : (
                              <span style={{ fontSize: '0.68rem', padding: '0.12rem 0.45rem', borderRadius: '999px', backgroundColor: 'rgba(148, 163, 184, 0.14)', color: 'var(--texto-suave)', fontWeight: 600 }}>
                                📝 Ficha local
                              </span>
                            )}
                          </div>
                          <div className="suave" style={{ fontSize: '0.78rem', marginTop: '0.2rem' }}>
                            {m.posicion || 'Sin posición'} · {m.roles.join(', ') || 'Jugador'}
                            {m.estado !== 'activo' ? ` · ${m.estado.toUpperCase()}` : ''}
                          </div>
                          {!m.vinculado && m.codigoVinculacion && (
                            <div style={{ marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.74rem' }}>
                              <span className="suave">Código enlace:</span>
                              <code style={{ fontWeight: 700, color: 'var(--ok)' }}>{m.codigoVinculacion}</code>
                              <button
                                type="button"
                                onClick={() => copiarCodigo(m)}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: 'var(--texto-suave)',
                                  cursor: 'pointer',
                                  fontSize: '0.72rem',
                                  textDecoration: 'underline',
                                  padding: 0,
                                }}
                              >
                                {codigoCopiadoId === m.id ? '¡Copiado!' : 'Copiar'}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {puedeGestionar && (
                        <div style={{ display: 'flex', gap: '0.45rem' }}>
                          <button
                            type="button"
                            onClick={() => iniciarEdicion(m)}
                            className="boton boton-secundario boton-chico"
                            disabled={ocupado}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => manejarEliminar(m)}
                            className="boton boton-secundario boton-chico"
                            style={{ color: 'var(--error)', borderColor: 'rgba(255, 107, 107, 0.4)' }}
                            disabled={ocupado}
                          >
                            Quitar
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

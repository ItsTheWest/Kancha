'use client';

import { useMemo, useState } from 'react';
import type { CategoriaClub, MiembroPlantilla, RolClubItem } from '../../../../lib/api';
import {
  actualizarMiembroAction,
  crearMiembroManualAction,
  eliminarMiembroAction,
  vincularUsuarioClubAction,
} from '../../../acciones/clubes';
import { IconoJugadorCancha } from '../../../componentes/cancha-deporte';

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
  tenis: ['Jugador', 'Revés', 'Derecha', 'Red', 'Fondo'],
  padel: ['Revés', 'Derecha'],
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

      <div className={puedeGestionar ? 'fifa-split-izquierda' : 'fifa-mod-stack'}>
        {puedeGestionar && (
          <aside className="fifa-panel">
            <div className="fifa-panel__cabecera">
              <span className="fifa-panel__etiqueta">SCOUTING Y ALTAS</span>
              <h2 className="kancha-titulo-equipo fifa-panel__titulo">Incorporar Atleta</h2>
            </div>

            <div className="fifa-tabs-modo">
              <button
                type="button"
                onClick={() => setModoAlta('manual')}
                className={`fifa-tabs-modo__btn${modoAlta === 'manual' ? ' activo' : ''}`}
              >
                Registro rápido
              </button>
              <button
                type="button"
                onClick={() => setModoAlta('usuario')}
                className={`fifa-tabs-modo__btn${modoAlta === 'usuario' ? ' activo' : ''}`}
              >
                Vincular cuenta
              </button>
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
                  <small>
                    Sin cuenta en Kancha: se genera un código único para que luego pueda reclamar su ficha.
                  </small>
                </>
              ) : (
                <div className="par">
                  <label>
                    Correo o Código Público *
                    <input
                      type="text"
                      value={identificadorUsuario}
                      onChange={(e) => setIdentificadorUsuario(e.target.value)}
                      placeholder="correo@ejemplo.com o #ABC123"
                      required
                    />
                  </label>
                  <label>
                    Reclamar ficha local (opcional)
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
              )}

              <div className="par">
                <label>
                  División / Equipo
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
                    Nacimiento (opcional)
                    <input
                      type="date"
                      value={fechaNacimiento}
                      onChange={(e) => setFechaNacimiento(e.target.value)}
                    />
                  </label>
                  <label>
                    Teléfono / Rep. (opcional)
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
                    ? '+ Incorporar a plantilla'
                    : 'Vincular usuario Kancha'}
              </button>
            </form>
          </aside>
        )}

        <section className="fifa-panel">
          <div className="fifa-panel__cabecera fifa-panel__cabecera--fila">
            <div>
              <span className="fifa-panel__etiqueta">EQUIPO ACTUAL</span>
              <h2 className="kancha-titulo-equipo fifa-panel__titulo">
                Convocatoria ({miembrosFiltrados.length})
              </h2>
            </div>

            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar nombre, dorsal o posición…"
              className="fifa-buscador"
            />
          </div>

          <div className="fifa-tabs-barra" role="tablist" aria-label="Filtrar por división">
            <button
              type="button"
              onClick={() => setFiltroCategoria('todas')}
              className={`fifa-tabs-barra__tab${filtroCategoria === 'todas' ? ' activo' : ''}`}
            >
              TODAS ({miembros.length})
            </button>
            {categorias.map((c) => {
              const count = miembros.filter((m) => m.categoriaId === c.id).length;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setFiltroCategoria(c.id)}
                  className={`fifa-tabs-barra__tab${filtroCategoria === c.id ? ' activo' : ''}`}
                >
                  {c.nombre.toUpperCase()} ({count})
                </button>
              );
            })}
          </div>

          {miembrosFiltrados.length === 0 ? (
            <div className="fifa-vacio">
              No hay atletas registrados en esta división todavía.
            </div>
          ) : (
            <div className="fifa-cards-grid">
              {miembrosFiltrados.map((m) => {
                const enEdicion = editandoId === m.id;
                const ocupado = ocupadoId === m.id;
                const dorsalTexto =
                  m.numeroCamiseta !== null ? String(m.numeroCamiseta) : m.nombres[0]?.toUpperCase() ?? '';

                return (
                  <article key={m.id} className="fifa-jugador-card">
                    {enEdicion ? (
                      <div className="fifa-div-card__edicion">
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
                        <div className="fifa-div-card__acciones" style={{ justifyContent: 'space-between' }}>
                          <select
                            value={editEstado}
                            onChange={(e) => setEditEstado(e.target.value as 'activo' | 'inactivo' | 'suspendido')}
                            style={{ maxWidth: '8.5rem' }}
                          >
                            <option value="activo">Activo</option>
                            <option value="inactivo">Inactivo</option>
                            <option value="suspendido">Suspendido</option>
                          </select>
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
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
                      <>
                        <div className="fifa-jugador-card__top">
                          <div className="fifa-jugador-card__dorsal">
                            <IconoJugadorCancha asignado dorsal={dorsalTexto} size={34} />
                          </div>
                          <div className="fifa-jugador-card__badges">
                            <span className="fifa-badge">{m.categoriaNombre.toUpperCase()}</span>
                            {m.verificado ? (
                              <span className="fifa-badge ok">VERIFICADO</span>
                            ) : m.vinculado ? (
                              <span className="fifa-badge alerta">SIN VERIFICAR</span>
                            ) : (
                              <span className="fifa-badge base">LOCAL</span>
                            )}
                          </div>
                        </div>

                        <div className="fifa-jugador-card__cuerpo">
                          <h3 className="kancha-titulo-equipo fifa-jugador-card__nombre">
                            {m.nombres} {m.apellidos}
                          </h3>
                          <p className="fifa-jugador-card__meta">
                            <strong>{m.posicion || 'Sin posición'}</strong> · {m.roles.join(', ') || 'Jugador'}
                            {m.estado !== 'activo' ? ` · ${m.estado.toUpperCase()}` : ''}
                          </p>
                        </div>

                        {!m.vinculado && m.codigoVinculacion && (
                          <div className="fifa-jugador-card__codigo">
                            <span>ENLACE</span>
                            <code>{m.codigoVinculacion}</code>
                            <button type="button" onClick={() => copiarCodigo(m)}>
                              {codigoCopiadoId === m.id ? 'COPIADO' : 'COPIAR'}
                            </button>
                          </div>
                        )}

                        {puedeGestionar && (
                          <div className="fifa-div-card__acciones">
                            <button
                              type="button"
                              onClick={() => iniciarEdicion(m)}
                              className="fifa-btn-inline"
                              disabled={ocupado}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => manejarEliminar(m)}
                              className="fifa-btn-inline peligro"
                              disabled={ocupado}
                            >
                              Quitar
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import type { CategoriaClub } from '../../../../lib/api';
import {
  actualizarCategoriaAction,
  crearCategoriaAction,
  eliminarCategoriaAction,
} from '../../../acciones/clubes';

interface Props {
  clubId: string;
  categoriasIniciales: CategoriaClub[];
  puedeGestionar: boolean;
}

const SUGERENCIAS_RAPIDAS = ['Sub-10', 'Sub-12', 'Sub-14', 'Sub-16', 'Sub-18', 'Libre', 'Femenino'];

export function GestorCategorias({ clubId, categoriasIniciales, puedeGestionar }: Props) {
  const [categorias, setCategorias] = useState<CategoriaClub[]>(categoriasIniciales);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [creando, setCreando] = useState(false);

  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [editNombre, setEditNombre] = useState('');
  const [editDescripcion, setEditDescripcion] = useState('');
  const [guardandoId, setGuardandoId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  async function manejarCrear(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMensaje(null);

    if (!nombre.trim()) {
      setError('Ingresa un nombre para la categoría.');
      return;
    }

    setCreando(true);
    try {
      const res = await crearCategoriaAction(clubId, {
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || undefined,
      });
      if (!res.ok) {
        setError(res.error);
      } else {
        setCategorias((prev) => [...prev, res.categoria]);
        setNombre('');
        setDescripcion('');
        setMensaje(`Categoría "${res.categoria.nombre}" creada.`);
      }
    } finally {
      setCreando(false);
    }
  }

  function iniciarEdicion(cat: CategoriaClub) {
    setError(null);
    setMensaje(null);
    setEditandoId(cat.id);
    setEditNombre(cat.nombre);
    setEditDescripcion(cat.descripcion ?? '');
  }

  async function guardarEdicion(cat: CategoriaClub) {
    setError(null);
    setMensaje(null);

    if (!cat.esGeneral && !editNombre.trim()) {
      setError('El nombre de la categoría no puede estar vacío.');
      return;
    }

    setGuardandoId(cat.id);
    try {
      const res = await actualizarCategoriaAction(clubId, cat.id, {
        ...(cat.esGeneral ? {} : { nombre: editNombre.trim() }),
        descripcion: editDescripcion.trim(),
      });

      if (!res.ok) {
        setError(res.error);
      } else {
        setCategorias((prev) =>
          prev.map((c) => (c.id === cat.id ? { ...c, ...res.categoria } : c)),
        );
        setEditandoId(null);
        setMensaje('Categoría actualizada.');
      }
    } finally {
      setGuardandoId(null);
    }
  }

  async function manejarEliminar(cat: CategoriaClub) {
    setError(null);
    setMensaje(null);
    setGuardandoId(cat.id);
    try {
      const res = await eliminarCategoriaAction(clubId, cat.id);
      if (!res.ok) {
        setError(res.error);
      } else {
        setCategorias((prev) => prev.filter((c) => c.id !== cat.id));
        setMensaje(`Categoría "${cat.nombre}" eliminada.`);
      }
    } finally {
      setGuardandoId(null);
    }
  }

  const nombresExistentes = new Set(categorias.map((c) => c.nombre.toLowerCase()));
  const maxAtletas = Math.max(1, ...categorias.map((c) => c.totalMiembros));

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
              <span className="fifa-panel__etiqueta">ESTRUCTURA</span>
              <h2 className="kancha-titulo-equipo fifa-panel__titulo">Nueva División</h2>
            </div>

            <form onSubmit={manejarCrear} className="formulario">
              <label>
                Nombre de categoría
                <input
                  type="text"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej: Sub-15"
                  maxLength={60}
                  required
                />
              </label>

              <label>
                Descripción (opcional)
                <input
                  type="text"
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Ej: Nacidos 2011-2012"
                  maxLength={200}
                />
              </label>

              <div className="fifa-chips-wrap">
                <span className="fifa-chips-label">SUGERENCIAS RÁPIDAS</span>
                <div className="fifa-chips-lista">
                  {SUGERENCIAS_RAPIDAS.filter((s) => !nombresExistentes.has(s.toLowerCase())).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setNombre(s)}
                      className="fifa-chip-btn"
                    >
                      + {s}
                    </button>
                  ))}
                </div>
              </div>

              <button className="boton" type="submit" disabled={creando}>
                {creando ? 'Creando categoría…' : '+ Crear categoría'}
              </button>
            </form>
          </aside>
        )}

        <section className="fifa-panel">
          <div className="fifa-panel__cabecera fifa-panel__cabecera--fila">
            <div>
              <span className="fifa-panel__etiqueta">EQUIPOS ACTIVOS</span>
              <h2 className="kancha-titulo-equipo fifa-panel__titulo">
                Divisiones del Club ({categorias.length})
              </h2>
            </div>
          </div>

          <div className="fifa-cards-grid">
            {categorias.map((cat) => {
              const enEdicion = editandoId === cat.id;
              const ocupado = guardandoId === cat.id;
              const porcentaje = Math.round((cat.totalMiembros / maxAtletas) * 100);

              return (
                <article key={cat.id} className="fifa-div-card">
                  {enEdicion ? (
                    <div className="fifa-div-card__edicion">
                      <input
                        type="text"
                        value={editNombre}
                        onChange={(e) => setEditNombre(e.target.value)}
                        disabled={cat.esGeneral}
                        maxLength={60}
                        placeholder="Nombre"
                      />
                      <input
                        type="text"
                        value={editDescripcion}
                        onChange={(e) => setEditDescripcion(e.target.value)}
                        maxLength={200}
                        placeholder="Descripción opcional"
                      />
                      <div className="fifa-div-card__acciones">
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
                          onClick={() => guardarEdicion(cat)}
                          className="boton boton-chico"
                          disabled={ocupado}
                        >
                          {ocupado ? 'Guardando…' : 'Guardar'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="fifa-div-card__top">
                        <span className={`fifa-badge${cat.esGeneral ? ' base' : ''}`}>
                          {cat.esGeneral ? 'POR DEFECTO' : 'DIVISIÓN'}
                        </span>
                        <div className="fifa-div-card__metrica">
                          <strong>{String(cat.totalMiembros).padStart(2, '0')}</strong>
                          <span>{cat.totalMiembros === 1 ? 'ATLETA' : 'ATLETAS'}</span>
                        </div>
                      </div>

                      <div className="fifa-div-card__cuerpo">
                        <h3 className="kancha-titulo-equipo fifa-div-card__nombre">{cat.nombre}</h3>
                        <p className="fifa-div-card__desc">
                          {cat.descripcion || 'Sin descripción registrada.'}
                        </p>
                      </div>

                      <div className="fifa-div-card__barra">
                        <div className="fifa-div-card__barra-fill" style={{ width: `${porcentaje}%` }} />
                      </div>

                      {puedeGestionar && (
                        <div className="fifa-div-card__acciones">
                          <button
                            type="button"
                            onClick={() => iniciarEdicion(cat)}
                            className="fifa-btn-inline"
                            disabled={ocupado}
                          >
                            Editar
                          </button>
                          {!cat.esGeneral && (
                            <button
                              type="button"
                              onClick={() => manejarEliminar(cat)}
                              className="fifa-btn-inline peligro"
                              disabled={ocupado}
                            >
                              Eliminar
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

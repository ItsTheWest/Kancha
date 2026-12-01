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

      {/* Formulario de Creación */}
      {puedeGestionar && (
        <section className="tarjeta" style={{ padding: '1.25rem' }}>
          <h2 style={{ marginBottom: '0.75rem' }}>Nueva categoría</h2>
          <form onSubmit={manejarCrear} className="formulario">
            <div className="par">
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
            </div>

            {/* Sugerencias rápidas */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
              <span className="suave" style={{ fontSize: '0.75rem', marginRight: '0.25rem' }}>
                Sugerencias:
              </span>
              {SUGERENCIAS_RAPIDAS.filter((s) => !nombresExistentes.has(s.toLowerCase())).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setNombre(s)}
                  className="boton boton-secundario boton-chico"
                  style={{ fontSize: '0.74rem', padding: '0.2rem 0.55rem' }}
                >
                  + {s}
                </button>
              ))}
            </div>

            <button className="boton" type="submit" disabled={creando}>
              {creando ? 'Creando categoría…' : '+ Crear categoría'}
            </button>
          </form>
        </section>
      )}

      {/* Listado de Categorías */}
      <section className="tarjeta" style={{ padding: '1.25rem' }}>
        <h2>Categorías del club ({categorias.length})</h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {categorias.map((cat) => {
            const enEdicion = editandoId === cat.id;
            const ocupado = guardandoId === cat.id;

            return (
              <div
                key={cat.id}
                style={{
                  padding: '0.9rem',
                  borderRadius: '0.65rem',
                  backgroundColor: 'var(--fondo)',
                  border: '1px solid var(--borde)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem',
                }}
              >
                {enEdicion ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    <div className="par">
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
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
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
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.75rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '0.98rem' }}>{cat.nombre}</strong>
                        {cat.esGeneral && (
                          <span
                            style={{
                              fontSize: '0.68rem',
                              padding: '0.12rem 0.45rem',
                              borderRadius: '999px',
                              border: '1px solid var(--borde)',
                              color: 'var(--texto-suave)',
                            }}
                          >
                            Por defecto
                          </span>
                        )}
                        <span
                          style={{
                            fontSize: '0.72rem',
                            padding: '0.12rem 0.5rem',
                            borderRadius: '999px',
                            backgroundColor: 'rgba(62, 207, 142, 0.12)',
                            color: 'var(--ok)',
                            fontWeight: 600,
                          }}
                        >
                          {cat.totalMiembros} {cat.totalMiembros === 1 ? 'jugador' : 'jugadores'}
                        </span>
                      </div>
                      {cat.descripcion && (
                        <p className="suave" style={{ margin: '0.25rem 0 0', fontSize: '0.8rem' }}>
                          {cat.descripcion}
                        </p>
                      )}
                    </div>

                    {puedeGestionar && (
                      <div style={{ display: 'flex', gap: '0.45rem' }}>
                        <button
                          type="button"
                          onClick={() => iniciarEdicion(cat)}
                          className="boton boton-secundario boton-chico"
                          disabled={ocupado}
                        >
                          Editar
                        </button>
                        {!cat.esGeneral && (
                          <button
                            type="button"
                            onClick={() => manejarEliminar(cat)}
                            className="boton boton-secundario boton-chico"
                            style={{ color: 'var(--error)', borderColor: 'rgba(255, 107, 107, 0.4)' }}
                            disabled={ocupado}
                          >
                            Eliminar
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

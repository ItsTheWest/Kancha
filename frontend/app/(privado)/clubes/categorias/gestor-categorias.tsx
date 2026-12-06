'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { CategoriaClub, MiembroPlantilla } from '../../../../lib/api';
import {
  actualizarCategoriaAction,
  crearCategoriaAction,
  eliminarCategoriaAction,
} from '../../../acciones/clubes';
import { BotonDeportivo } from '../../../componentes/ui/boton-deportivo';
import { IconoBuscar, IconoEditar, IconoEliminar } from '../../../componentes/deporte/iconos-deporte';
import { ModalConfirmacion } from '../../../componentes/ui/modal-confirmacion';
import { ModalKancha } from '../../../componentes/ui/modal-kancha';
import { PaginacionTabla } from '../../../componentes/ui/paginacion-tabla';
import { SelectorPersonalizado } from '../../../componentes/ui/selector-personalizado';
import { useToast } from '../../../componentes/ui/toast-deportivo';

interface Props {
  clubId: string;
  categoriasIniciales: CategoriaClub[];
  miembros: MiembroPlantilla[];
  puedeGestionar: boolean;
}

const SUGERENCIAS_RAPIDAS = ['Sub-10', 'Sub-12', 'Sub-14', 'Sub-16', 'Sub-18', 'Libre', 'Femenino'];
const POR_PAGINA = 10;

export function GestorCategorias({
  clubId,
  categoriasIniciales,
  miembros,
  puedeGestionar,
}: Props) {
  const { mostrarToast } = useToast();
  const [categorias, setCategorias] = useState<CategoriaClub[]>(categoriasIniciales);
  const [busqueda, setBusqueda] = useState('');
  const [filtroOcupacion, setFiltroOcupacion] = useState<'todas' | 'con_atletas' | 'sin_atletas'>('todas');

  // Modal Crear / Editar
  const [modalAbierto, setModalAbierto] = useState(false);
  const [categoriaEditando, setCategoriaEditando] = useState<CategoriaClub | null>(null);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);
  const [categoriaPorEliminar, setCategoriaPorEliminar] = useState<CategoriaClub | null>(null);
  const [pagina, setPagina] = useState(1);

  const conteoPorCategoria = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const m of miembros) {
      if (!m.categoriaId) continue;
      mapa.set(m.categoriaId, (mapa.get(m.categoriaId) ?? 0) + 1);
    }
    return mapa;
  }, [miembros]);

  const totalAtletas = useMemo(
    () =>
      Math.max(
        miembros.length,
        categorias.reduce(
          (acc, c) => acc + Math.max(c.totalMiembros, conteoPorCategoria.get(c.id) ?? 0),
          0,
        ),
      ),
    [miembros.length, categorias, conteoPorCategoria],
  );

  const categoriasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return categorias.filter((c) => {
      const cantidad = Math.max(c.totalMiembros, conteoPorCategoria.get(c.id) ?? 0);
      if (filtroOcupacion === 'con_atletas' && cantidad === 0) return false;
      if (filtroOcupacion === 'sin_atletas' && cantidad > 0) return false;
      if (!q) return true;
      return (
        c.nombre.toLowerCase().includes(q) ||
        (c.descripcion ?? '').toLowerCase().includes(q)
      );
    });
  }, [categorias, busqueda, filtroOcupacion, conteoPorCategoria]);

  const nombresExistentes = new Set(categorias.map((c) => c.nombre.toLowerCase()));

  useEffect(() => {
    setPagina(1);
  }, [busqueda, filtroOcupacion]);

  const totalPaginas = Math.max(1, Math.ceil(categoriasFiltradas.length / POR_PAGINA));
  const paginaSegura = Math.min(pagina, totalPaginas);
  const categoriasPaginadas = useMemo(() => {
    const inicio = (paginaSegura - 1) * POR_PAGINA;
    return categoriasFiltradas.slice(inicio, inicio + POR_PAGINA);
  }, [categoriasFiltradas, paginaSegura]);

  function abrirModalCrear() {
    setCategoriaEditando(null);
    setNombre('');
    setDescripcion('');
    setModalAbierto(true);
  }

  function abrirModalEditar(cat: CategoriaClub) {
    setCategoriaEditando(cat);
    setNombre(cat.nombre);
    setDescripcion(cat.descripcion ?? '');
    setModalAbierto(true);
  }

  function cerrarModal() {
    if (guardando) return;
    setModalAbierto(false);
  }

  async function manejarGuardarModal(e: React.FormEvent) {
    e.preventDefault();

    if (!categoriaEditando) {
      if (!nombre.trim()) {
        mostrarToast({
          tipo: 'error',
          titulo: 'NOMBRE REQUERIDO',
          mensaje: 'Ingresa un nombre para la categoría.',
        });
        return;
      }

      setGuardando(true);
      try {
        const res = await crearCategoriaAction(clubId, {
          nombre: nombre.trim(),
          descripcion: descripcion.trim() || undefined,
        });
        if (!res.ok) {
          mostrarToast({
            tipo: 'error',
            titulo: 'NO SE PUDO CREAR',
            mensaje: res.error,
          });
        } else {
          setCategorias((prev) => [...prev, res.categoria]);
          setModalAbierto(false);
          mostrarToast({
            tipo: 'exito',
            titulo: 'CATEGORÍA CREADA',
            mensaje: `La división "${res.categoria.nombre}" ya está disponible.`,
          });
        }
      } finally {
        setGuardando(false);
      }
      return;
    }

    if (!categoriaEditando.esGeneral && !nombre.trim()) {
      mostrarToast({
        tipo: 'error',
        titulo: 'NOMBRE REQUERIDO',
        mensaje: 'El nombre de la categoría no puede estar vacío.',
      });
      return;
    }

    setGuardando(true);
    try {
      const res = await actualizarCategoriaAction(clubId, categoriaEditando.id, {
        ...(categoriaEditando.esGeneral ? {} : { nombre: nombre.trim() }),
        descripcion: descripcion.trim(),
      });

      if (!res.ok) {
        mostrarToast({
          tipo: 'error',
          titulo: 'NO SE PUDO ACTUALIZAR',
          mensaje: res.error,
        });
      } else {
        setCategorias((prev) =>
          prev.map((c) => (c.id === categoriaEditando.id ? { ...c, ...res.categoria } : c)),
        );
        setModalAbierto(false);
        mostrarToast({
          tipo: 'exito',
          titulo: 'CATEGORÍA ACTUALIZADA',
          mensaje: `Cambios guardados en "${res.categoria.nombre}".`,
        });
      }
    } finally {
      setGuardando(false);
    }
  }

  async function confirmarEliminar() {
    const cat = categoriaPorEliminar;
    if (!cat) return;
    setEliminandoId(cat.id);
    try {
      const res = await eliminarCategoriaAction(clubId, cat.id);
      if (!res.ok) {
        mostrarToast({
          tipo: 'error',
          titulo: 'NO SE PUDO ELIMINAR',
          mensaje: res.error,
        });
      } else {
        setCategorias((prev) => prev.filter((c) => c.id !== cat.id));
        setCategoriaPorEliminar(null);
        mostrarToast({
          tipo: 'exito',
          titulo: 'CATEGORÍA ELIMINADA',
          mensaje: `Se eliminó la división "${cat.nombre}".`,
        });
      }
    } finally {
      setEliminandoId(null);
    }
  }

  return (
    <section className="kancha-panel kancha-crud-panel">
      {/* BARRA SUPERIOR CRUD: Búsqueda + Filtros a la izquierda | Botón Agregar a la derecha */}
      <div className="kancha-crud-barra">
        <div className="kancha-crud-filtros">
          <div className="kancha-buscador-wrap">
            <IconoBuscar className="kancha-buscador-icono" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar categoría o descripción…"
              className="kancha-buscador"
            />
          </div>

          <SelectorPersonalizado
            ariaLabel="Filtrar por ocupación"
            barra
            valor={filtroOcupacion}
            alCambiar={(v) =>
              setFiltroOcupacion(v as 'todas' | 'con_atletas' | 'sin_atletas')
            }
            opciones={[
              { valor: 'todas', etiqueta: 'Todas las divisiones' },
              { valor: 'con_atletas', etiqueta: 'Con atletas' },
              { valor: 'sin_atletas', etiqueta: 'Sin atletas' },
            ]}
          />
        </div>

        {puedeGestionar && (
          <BotonDeportivo
            type="button"
            onClick={abrirModalCrear}
            cargando={false}
            texto="+ Agregar categoría"
            className="boton boton-chico kancha-btn-crear-rapido"
          />
        )}
      </div>

      {/* SOLO TABLA CRUD */}
      {categoriasFiltradas.length === 0 ? (
        <div className="kancha-vacio">
          No hay categorías que coincidan con los filtros actuales.
        </div>
      ) : (
        <div className="kancha-tabla-wrap">
          <table className="kancha-tabla">
            <thead>
              <tr>
                <th>CATEGORÍA</th>
                <th>TIPO</th>
                <th>DESCRIPCIÓN</th>
                <th>ATLETAS</th>
                <th>OCUPACIÓN</th>
                <th className="text-right">ACCIONES</th>
              </tr>
            </thead>
            <tbody>
              {categoriasPaginadas.map((cat) => {
                const cantidad = Math.max(cat.totalMiembros, conteoPorCategoria.get(cat.id) ?? 0);
                const pct = totalAtletas > 0 ? Math.round((cantidad / totalAtletas) * 100) : 0;
                const ocupado = eliminandoId === cat.id;

                return (
                  <tr key={cat.id} className="cursor-default">
                    <td>
                      <strong className="kancha-titulo-equipo text-[1.08rem]">
                        {cat.nombre}
                      </strong>
                    </td>
                    <td>
                      <span className={`kancha-badge${cat.esGeneral ? ' base' : ''}`}>
                        {cat.esGeneral ? 'POR DEFECTO' : 'DIVISIÓN'}
                      </span>
                    </td>
                    <td className="suave">{cat.descripcion || '—'}</td>
                    <td>
                      <strong className="kancha-tabla__num">{cantidad}</strong>
                    </td>
                    <td>
                      <div className="kancha-tabla__barra-celda">
                        <div className="kancha-div-card__barra">
                          <div className="kancha-div-card__barra-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <span>{pct}%</span>
                      </div>
                    </td>
                    <td className="text-right">
                      <div className="kancha-tabla__acciones">
                        <Link
                          href={`/clubes/plantilla?categoria=${cat.id}`}
                          className="kancha-btn-inline no-underline"
                        >
                          Plantilla
                        </Link>
                        {puedeGestionar && (
                          <>
                            <button
                              type="button"
                              onClick={() => abrirModalEditar(cat)}
                              className="kancha-btn-icono"
                              title={`Editar ${cat.nombre}`}
                              aria-label={`Editar ${cat.nombre}`}
                              disabled={ocupado}
                            >
                              <IconoEditar />
                            </button>
                            {!cat.esGeneral && (
                              <button
                                type="button"
                                onClick={() => setCategoriaPorEliminar(cat)}
                                className="kancha-btn-icono peligro"
                                title={`Eliminar ${cat.nombre}`}
                                aria-label={`Eliminar ${cat.nombre}`}
                                disabled={ocupado}
                              >
                                {ocupado ? '…' : <IconoEliminar />}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <PaginacionTabla
        totalItems={categoriasFiltradas.length}
        paginaActual={paginaSegura}
        porPagina={POR_PAGINA}
        alCambiarPagina={setPagina}
      />

      {/* MODAL CREAR / EDITAR CATEGORÍA */}
      <ModalKancha
        abierto={modalAbierto}
        alCerrar={cerrarModal}
        etiqueta="ESTRUCTURA DEPORTIVA"
        titulo={categoriaEditando ? `Editar: ${categoriaEditando.nombre}` : 'Nueva Categoría'}
        ariaLabel={categoriaEditando ? 'Editar categoría' : 'Nueva categoría'}
        deshabilitarCerrar={guardando}
      >
        <form onSubmit={manejarGuardarModal} className="formulario" noValidate>
          <label>
            Nombre de categoría *
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Sub-15"
              maxLength={60}
              disabled={Boolean(categoriaEditando?.esGeneral)}
              autoFocus={!categoriaEditando?.esGeneral}
            />
            {categoriaEditando?.esGeneral && (
              <small className="suave">La categoría General es fija y no se puede renombrar.</small>
            )}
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

          {!categoriaEditando && (
            <div className="kancha-chips-wrap">
              <span className="kancha-chips-label">SUGERENCIAS RÁPIDAS</span>
              <div className="kancha-chips-lista">
                {SUGERENCIAS_RAPIDAS.filter((s) => !nombresExistentes.has(s.toLowerCase())).map(
                  (s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setNombre(s)}
                      className="kancha-chip-btn"
                    >
                      + {s}
                    </button>
                  ),
                )}
              </div>
            </div>
          )}

          <div className="kancha-modal-pie">
            <button
              type="button"
              onClick={cerrarModal}
              className="boton boton-secundario boton-chico"
              disabled={guardando}
            >
              Cancelar
            </button>
            <BotonDeportivo
              type="submit"
              cargando={guardando}
              texto={categoriaEditando ? 'Guardar cambios' : '+ Crear categoría'}
              textoCargando="Guardando"
              className="boton boton-chico"
            />
          </div>
        </form>
      </ModalKancha>

      <ModalConfirmacion
        abierto={Boolean(categoriaPorEliminar)}
        alCerrar={() => {
          if (!eliminandoId) setCategoriaPorEliminar(null);
        }}
        alConfirmar={confirmarEliminar}
        etiqueta="ELIMINAR DIVISIÓN"
        titulo="Confirmar eliminación"
        mensaje={
          categoriaPorEliminar ? (
            <>
              ¿Seguro que deseas eliminar la categoría{' '}
              <strong>{categoriaPorEliminar.nombre}</strong>?
            </>
          ) : (
            ''
          )
        }
        detalle="Los jugadores asignados a esta división conservarán su historial en el club."
        textoConfirmar="Eliminar categoría"
        textoCargando="Eliminando"
        cargando={Boolean(eliminandoId)}
      />
    </section>
  );
}

'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  ArchivoJugador,
  CarpetaJugadorResumen,
  CategoriaClub,
  SubcarpetaJugador,
} from '../../../../lib/api';
import {
  eliminarArchivoClubAction,
  obtenerArchivosJugadorAction,
  obtenerCarpetasClub,
  subirArchivoJugadorAction,
} from '../../../acciones/archivos';
import {
  IconoArchivo,
  IconoBuscar,
  IconoCarpeta,
  IconoEliminar,
  IconoVer,
} from '../../../componentes/deporte/iconos-deporte';
import { ModalConfirmacion } from '../../../componentes/ui/modal-confirmacion';
import { SelectorPersonalizado } from '../../../componentes/ui/selector-personalizado';
import { ContenedorCarga, Skeleton, SkeletonFilasTabla } from '../../../componentes/ui/skeleton';
import { useToast } from '../../../componentes/ui/toast-deportivo';

interface Props {
  clubId: string;
  carpetasIniciales: CarpetaJugadorResumen[];
  categorias: CategoriaClub[];
}

const ETIQUETA_SUBCARPETA: Record<SubcarpetaJugador, string> = {
  documentos: 'Documentos del jugador',
  comprobantes: 'Comprobantes de pagos',
};

const DESCRIPCION_SUBCARPETA: Record<SubcarpetaJugador, string> = {
  documentos: 'Cédula, partida de nacimiento y otros documentos.',
  comprobantes: 'Pago móvil, transferencia, Zelle y efectivo.',
};

// Documentos de identidad de la cuenta: se gestionan desde el perfil del dueño.
const PROPOSITOS_IDENTIDAD = ['cedula_frontal', 'cedula_trasera', 'partida_nacimiento'];

const formatoFecha = new Intl.DateTimeFormat('es-VE', { dateStyle: 'medium', timeStyle: 'short' });

function formatearTamano(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function aBase64(archivo: File): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result).split(',')[1] ?? '');
    lector.onerror = () => rechazar(lector.error);
    lector.readAsDataURL(archivo);
  });
}

const nombreDe = (c: CarpetaJugadorResumen) => `${c.nombres} ${c.apellidos}`.trim() || 'Sin nombre';

export function ExploradorArchivos({ clubId, carpetasIniciales, categorias }: Props) {
  const { mostrarToast } = useToast();
  const inputArchivoRef = useRef<HTMLInputElement>(null);

  const [carpetas, setCarpetas] = useState(carpetasIniciales);
  const [jugador, setJugador] = useState<CarpetaJugadorResumen | null>(null);
  const [subcarpeta, setSubcarpeta] = useState<SubcarpetaJugador | null>(null);
  const [archivos, setArchivos] = useState<ArchivoJugador[]>([]);
  const [cargando, setCargando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [porEliminar, setPorEliminar] = useState<ArchivoJugador | null>(null);
  const [eliminando, setEliminando] = useState(false);

  const [busqueda, setBusqueda] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('todas');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [orden, setOrden] = useState('nombre');
  const [vista, setVista] = useState<'iconos' | 'lista'>('iconos');

  // Al cambiar de nivel se limpian los filtros del nivel anterior.
  useEffect(() => {
    setBusqueda('');
    setFiltroTipo('todos');
  }, [jugador?.miembroId, subcarpeta]);

  async function cargarArchivos(miembroId: string) {
    setCargando(true);
    const res = await obtenerArchivosJugadorAction(clubId, miembroId);
    setCargando(false);
    if (res.ok) {
      setArchivos(res.archivos);
    } else {
      mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO CARGAR', mensaje: res.error });
    }
  }

  async function refrescarRaiz() {
    setCarpetas(await obtenerCarpetasClub(clubId));
  }

  function abrirJugador(c: CarpetaJugadorResumen) {
    setJugador(c);
    setSubcarpeta(null);
    setArchivos([]);
    void cargarArchivos(c.miembroId);
  }

  function irARaiz() {
    setJugador(null);
    setSubcarpeta(null);
    void refrescarRaiz();
  }

  async function manejarSubida(e: React.ChangeEvent<HTMLInputElement>) {
    const lista = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!jugador || !subcarpeta || lista.length === 0) return;

    setSubiendo(true);
    let fallos = 0;
    for (const archivo of lista) {
      const res = await subirArchivoJugadorAction(clubId, jugador.miembroId, {
        carpeta: subcarpeta,
        nombreArchivo: archivo.name,
        tipoMime: archivo.type,
        contenidoBase64: await aBase64(archivo),
      });
      if (!res.ok) {
        fallos += 1;
        mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO SUBIR', mensaje: `${archivo.name}: ${res.error}` });
      }
    }
    await cargarArchivos(jugador.miembroId);
    setSubiendo(false);
    if (fallos < lista.length) {
      mostrarToast({
        tipo: 'exito',
        titulo: 'ARCHIVOS SUBIDOS',
        mensaje: `${lista.length - fallos} archivo(s) agregados a ${ETIQUETA_SUBCARPETA[subcarpeta]}.`,
      });
    }
  }

  async function confirmarEliminar() {
    if (!porEliminar || !jugador) return;
    setEliminando(true);
    const res = await eliminarArchivoClubAction(clubId, porEliminar.id);
    setEliminando(false);
    if (!res.ok) {
      mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO ELIMINAR', mensaje: res.error });
      return;
    }
    setPorEliminar(null);
    mostrarToast({ tipo: 'exito', titulo: 'ARCHIVO ELIMINADO', mensaje: porEliminar.nombre });
    await cargarArchivos(jugador.miembroId);
  }

  // --- Nivel 1: carpetas de jugadores -------------------------------------
  const carpetasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const lista = carpetas.filter((c) => {
      if (filtroCategoria !== 'todas' && c.categoriaId !== filtroCategoria) return false;
      if (!q) return true;
      return `${nombreDe(c)} ${c.categoriaNombre} ${c.numeroCamiseta ?? ''}`.toLowerCase().includes(q);
    });
    return lista.sort((a, b) => {
      if (orden === 'reciente') return b.ultimoArchivoEn.localeCompare(a.ultimoArchivoEn);
      if (orden === 'archivos') return b.totalArchivos - a.totalArchivos;
      return nombreDe(a).localeCompare(nombreDe(b), 'es');
    });
  }, [carpetas, busqueda, filtroCategoria, orden]);

  // --- Nivel 3: archivos de una subcarpeta ---------------------------------
  const conteoSub = useMemo(
    () => ({
      documentos: archivos.filter((a) => a.carpeta === 'documentos').length,
      comprobantes: archivos.filter((a) => a.carpeta === 'comprobantes').length,
    }),
    [archivos],
  );

  const archivosFiltrados = useMemo(() => {
    if (!subcarpeta) return [];
    const q = busqueda.trim().toLowerCase();
    const lista = archivos.filter((a) => {
      if (a.carpeta !== subcarpeta) return false;
      if (filtroTipo === 'imagenes' && !a.tipoMime.startsWith('image/')) return false;
      if (filtroTipo === 'pdf' && a.tipoMime !== 'application/pdf') return false;
      return !q || a.nombre.toLowerCase().includes(q);
    });
    return lista.sort((a, b) => {
      if (orden === 'nombre') return a.nombre.localeCompare(b.nombre, 'es');
      if (orden === 'tamano') return b.tamanoBytes - a.tamanoBytes;
      return b.creadoEn.localeCompare(a.creadoEn);
    });
  }, [archivos, subcarpeta, busqueda, filtroTipo, orden]);

  const nivel = !jugador ? 'raiz' : !subcarpeta ? 'jugador' : 'archivos';

  return (
    <section className="kancha-panel kancha-crud-panel">
      {/* Ruta tipo explorador de Windows */}
      <nav aria-label="Ruta de carpetas" className="mb-3 flex flex-wrap items-center gap-1 text-sm">
        <button type="button" onClick={irARaiz} className="kancha-btn-inline" disabled={nivel === 'raiz'}>
          Archivos del club
        </button>
        {jugador && (
          <>
            <span className="suave">›</span>
            <button
              type="button"
              onClick={() => setSubcarpeta(null)}
              className="kancha-btn-inline"
              disabled={nivel === 'jugador'}
            >
              {nombreDe(jugador)}
            </button>
          </>
        )}
        {subcarpeta && (
          <>
            <span className="suave">›</span>
            <strong>{ETIQUETA_SUBCARPETA[subcarpeta]}</strong>
          </>
        )}
      </nav>

      {/* Barra: búsqueda + filtros según el nivel */}
      {nivel !== 'jugador' && (
        <div className="kancha-crud-barra">
          <div className="kancha-crud-filtros">
            <div className="kancha-buscador-wrap">
              <IconoBuscar className="kancha-buscador-icono" />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder={nivel === 'raiz' ? 'Buscar jugador, dorsal o categoría…' : 'Buscar archivo por nombre…'}
                className="kancha-buscador"
              />
            </div>

            {nivel === 'raiz' ? (
              <>
                <SelectorPersonalizado
                  ariaLabel="Filtrar por división"
                  barra
                  valor={filtroCategoria}
                  alCambiar={setFiltroCategoria}
                  opciones={[
                    { valor: 'todas', etiqueta: 'Todas las divisiones' },
                    ...categorias.map((c) => ({ valor: c.id, etiqueta: c.nombre })),
                  ]}
                />
                <SelectorPersonalizado
                  ariaLabel="Ordenar carpetas"
                  barra
                  valor={orden}
                  alCambiar={setOrden}
                  opciones={[
                    { valor: 'nombre', etiqueta: 'Nombre (A-Z)' },
                    { valor: 'reciente', etiqueta: 'Más recientes' },
                    { valor: 'archivos', etiqueta: 'Más archivos' },
                  ]}
                />
              </>
            ) : (
              <>
                <SelectorPersonalizado
                  ariaLabel="Filtrar por tipo de archivo"
                  barra
                  valor={filtroTipo}
                  alCambiar={setFiltroTipo}
                  opciones={[
                    { valor: 'todos', etiqueta: 'Todos los tipos' },
                    { valor: 'imagenes', etiqueta: 'Imágenes' },
                    { valor: 'pdf', etiqueta: 'PDF' },
                  ]}
                />
                <SelectorPersonalizado
                  ariaLabel="Ordenar archivos"
                  barra
                  valor={orden === 'archivos' || orden === 'reciente' ? 'reciente' : orden}
                  alCambiar={setOrden}
                  opciones={[
                    { valor: 'reciente', etiqueta: 'Más recientes' },
                    { valor: 'nombre', etiqueta: 'Nombre (A-Z)' },
                    { valor: 'tamano', etiqueta: 'Tamaño' },
                  ]}
                />
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {nivel === 'raiz' && (
              <div role="group" aria-label="Tipo de vista" className="flex">
                {(['iconos', 'lista'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVista(v)}
                    aria-pressed={vista === v}
                    className={`boton boton-chico ${vista === v ? '' : 'boton-secundario'}`}
                  >
                    {v === 'iconos' ? 'Iconos' : 'Lista'}
                  </button>
                ))}
              </div>
            )}
            {nivel === 'archivos' && (
              <>
                <input
                  ref={inputArchivoRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="hidden"
                  onChange={manejarSubida}
                />
                <button
                  type="button"
                  onClick={() => inputArchivoRef.current?.click()}
                  disabled={subiendo}
                  className="boton boton-chico kancha-btn-crear-rapido"
                >
                  {subiendo ? 'Subiendo…' : '+ Subir archivo'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* NIVEL 1: carpetas de jugadores con archivos */}
      {nivel === 'raiz' &&
        (carpetas.length === 0 ? (
          <div className="kancha-vacio">
            Aún no hay archivos. Las carpetas de los jugadores aparecen aquí cuando suben documentos o
            comprobantes de pago.
          </div>
        ) : carpetasFiltradas.length === 0 ? (
          <div className="kancha-vacio">Ninguna carpeta coincide con la búsqueda.</div>
        ) : vista === 'iconos' ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 pt-3">
            {carpetasFiltradas.map((c) => (
              <button
                key={c.miembroId}
                type="button"
                onDoubleClick={() => abrirJugador(c)}
                onClick={() => abrirJugador(c)}
                title={`${nombreDe(c)} · ${c.totalArchivos} archivo(s)`}
                className="flex flex-col items-center gap-1.5 border border-transparent p-3 text-center transition-colors hover:border-[var(--borde)] hover:bg-[var(--fondo)] focus-visible:border-[var(--primario)]"
              >
                <IconoCarpeta width={52} height={52} className="text-[var(--primario)]" />
                <strong className="kancha-titulo-equipo line-clamp-2 text-sm">{nombreDe(c)}</strong>
                <span className="kancha-badge">{c.categoriaNombre.toUpperCase()}</span>
                <small className="suave">{c.totalArchivos} archivo(s)</small>
              </button>
            ))}
          </div>
        ) : (
          <div className="kancha-tabla-wrap">
            <table className="kancha-tabla">
              <thead>
                <tr>
                  <th>CARPETA</th>
                  <th>DIVISIÓN</th>
                  <th>DOCUMENTOS</th>
                  <th>COMPROBANTES</th>
                  <th>ÚLTIMO ARCHIVO</th>
                </tr>
              </thead>
              <tbody>
                {carpetasFiltradas.map((c) => (
                  <tr key={c.miembroId} onClick={() => abrirJugador(c)} className="cursor-pointer">
                    <td>
                      <span className="flex items-center gap-2">
                        <IconoCarpeta className="text-[var(--primario)]" />
                        <strong className="kancha-titulo-equipo">{nombreDe(c)}</strong>
                      </span>
                    </td>
                    <td>
                      <span className="kancha-badge">{c.categoriaNombre.toUpperCase()}</span>
                    </td>
                    <td>{c.totalDocumentos}</td>
                    <td>{c.totalComprobantes}</td>
                    <td className="suave">{formatoFecha.format(new Date(c.ultimoArchivoEn))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

      {/* NIVEL 2: las dos subcarpetas del jugador */}
      {nivel === 'jugador' && jugador && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3 pt-2">
          {(['documentos', 'comprobantes'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSubcarpeta(s)}
              className="flex items-center gap-3 border border-[var(--borde)] p-4 text-left transition-colors hover:bg-[var(--fondo)] focus-visible:border-[var(--primario)]"
            >
              <IconoCarpeta width={44} height={44} className="shrink-0 text-[var(--primario)]" />
              <span className="flex flex-col gap-0.5">
                <strong className="kancha-titulo-equipo">{ETIQUETA_SUBCARPETA[s]}</strong>
                <small className="suave">{DESCRIPCION_SUBCARPETA[s]}</small>
                {cargando && archivos.length === 0 ? (
                  <Skeleton ancho="5rem" alto="0.7rem" />
                ) : (
                  <small>{conteoSub[s]} archivo(s)</small>
                )}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* NIVEL 3: archivos */}
      {nivel === 'archivos' &&
        (cargando ? (
          <ContenedorCarga etiqueta="Cargando archivos">
            <SkeletonFilasTabla filas={4} columnas={5} />
          </ContenedorCarga>
        ) : archivosFiltrados.length === 0 ? (
          <div className="kancha-vacio">
            {busqueda || filtroTipo !== 'todos'
              ? 'Ningún archivo coincide con los filtros.'
              : 'Esta carpeta está vacía. Sube el primer archivo con «+ Subir archivo».'}
          </div>
        ) : (
          <div className="kancha-tabla-wrap">
            <table className="kancha-tabla">
              <thead>
                <tr>
                  <th>NOMBRE</th>
                  <th>TIPO</th>
                  <th>TAMAÑO</th>
                  <th>FECHA</th>
                  <th className="text-right">ACCIONES</th>
                </tr>
              </thead>
              <tbody>
                {archivosFiltrados.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <span className="flex items-center gap-2.5">
                        {a.tipoMime.startsWith('image/') ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={a.urlPublica}
                            alt=""
                            loading="lazy"
                            className="h-9 w-9 shrink-0 border border-[var(--borde)] object-cover"
                          />
                        ) : (
                          <IconoArchivo width={28} height={28} className="shrink-0" />
                        )}
                        <strong className="break-all">{a.nombre}</strong>
                      </span>
                    </td>
                    <td className="suave">{a.tipoMime === 'application/pdf' ? 'PDF' : 'Imagen'}</td>
                    <td className="suave">{formatearTamano(a.tamanoBytes)}</td>
                    <td className="suave">{formatoFecha.format(new Date(a.creadoEn))}</td>
                    <td className="text-right">
                      <div className="kancha-tabla__acciones">
                        <a
                          href={a.urlPublica}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="kancha-btn-icono"
                          title="Abrir"
                          aria-label={`Abrir ${a.nombre}`}
                        >
                          <IconoVer />
                        </a>
                        {!PROPOSITOS_IDENTIDAD.includes(a.proposito) && (
                          <button
                            type="button"
                            onClick={() => setPorEliminar(a)}
                            className="kancha-btn-icono peligro"
                            title="Eliminar"
                            aria-label={`Eliminar ${a.nombre}`}
                          >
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
        ))}

      <ModalConfirmacion
        abierto={Boolean(porEliminar)}
        alCerrar={() => setPorEliminar(null)}
        alConfirmar={confirmarEliminar}
        titulo="Eliminar archivo"
        mensaje={
          <>
            ¿Eliminar <strong>{porEliminar?.nombre}</strong>? Esta acción no se puede deshacer.
          </>
        }
        textoConfirmar="Eliminar"
        textoCargando="Eliminando"
        cargando={eliminando}
        variante="peligro"
      />
    </section>
  );
}

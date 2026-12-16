'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CategoriaClub, MiembroPlantilla, RolClubItem } from '../../../../lib/api';
import {
  actualizarMiembroAction,
  crearMiembroManualAction,
  eliminarMiembroAction,
  vincularUsuarioClubAction,
} from '../../../acciones/clubes';
import { subirFotoJugadorAction } from '../../../acciones/archivos';
import { prepararFotoCuadrada, type FotoPreparada } from '../../../../lib/imagen';
import { BotonDeportivo } from '../../../componentes/ui/boton-deportivo';
import { IconoJugadorCancha } from '../../../componentes/deporte/cancha-deporte';
import {
  IconoBuscar,
  IconoEditar,
  IconoEliminar,
  IconoVer,
} from '../../../componentes/deporte/iconos-deporte';
import { ModalConfirmacion } from '../../../componentes/ui/modal-confirmacion';
import { ModalKancha } from '../../../componentes/ui/modal-kancha';
import { PaginacionTabla } from '../../../componentes/ui/paginacion-tabla';
import { SelectorFecha } from '../../../componentes/ui/selector-fecha';
import { SelectorPersonalizado } from '../../../componentes/ui/selector-personalizado';
import { useToast } from '../../../componentes/ui/toast-deportivo';

interface Props {
  clubId: string;
  deporte: string;
  categorias: CategoriaClub[];
  miembrosIniciales: MiembroPlantilla[];
  rolesDisponibles: RolClubItem[];
  puedeGestionar: boolean;
  categoriaInicial?: string;
}

const POSICIONES_POR_DEPORTE: Record<string, string[]> = {
  futbol: ['Portero', 'Defensa Central', 'Lateral', 'Mediocentro', 'Extremo', 'Delantero'],
  baloncesto: ['Base', 'Escolta', 'Alero', 'Ala-Pívot', 'Pívot'],
  beisbol: ['Lanzador', 'Receptor', 'Primera Base', 'Segunda Base', 'Tercera Base', 'Campocorto', 'Jardinero'],
  voleibol: ['Armador', 'Opuesto', 'Punta', 'Central', 'Líbero'],
  tenis: ['Jugador', 'Revés', 'Derecha', 'Red', 'Fondo'],
  padel: ['Revés', 'Derecha'],
};

const POR_PAGINA = 10;

function esAdminProtegido(m: MiembroPlantilla): boolean {
  return Boolean(m.esCreador) || m.roles.includes('Administrador');
}

export function GestorPlantilla({
  clubId,
  deporte,
  categorias,
  miembrosIniciales,
  rolesDisponibles,
  puedeGestionar,
  categoriaInicial,
}: Props) {
  const { mostrarToast } = useToast();
  const [miembros, setMiembros] = useState<MiembroPlantilla[]>(miembrosIniciales);

  // Barra de búsqueda + filtros específicos
  const [busqueda, setBusqueda] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState<string>(categoriaInicial ?? 'todas');
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [filtroVinculacion, setFiltroVinculacion] = useState<string>('todos');

  // Modales: 1) Agregar / Editar ficha  2) Vincular cuenta real  3) Ver detalles
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modalVincularAbierto, setModalVincularAbierto] = useState(false);
  const [miembroDetalle, setMiembroDetalle] = useState<MiembroPlantilla | null>(null);
  const [miembroEditando, setMiembroEditando] = useState<MiembroPlantilla | null>(null);

  const [nombres, setNombres] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [identificadorUsuario, setIdentificadorUsuario] = useState('');
  const [miembroManualParaVincular, setMiembroManualParaVincular] = useState('');
  const [categoriaId, setCategoriaId] = useState(categoriaInicial ?? categorias[0]?.id ?? '');
  const [numeroCamiseta, setNumeroCamiseta] = useState('');
  const [posicion, setPosicion] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [telefonoContacto, setTelefonoContacto] = useState('');
  const [rolNombre, setRolNombre] = useState('Jugador');
  const [estadoJugador, setEstadoJugador] = useState<'activo' | 'inactivo' | 'suspendido'>('activo');

  const [fotoPendiente, setFotoPendiente] = useState<FotoPreparada | null>(null);
  const [procesandoFoto, setProcesandoFoto] = useState(false);
  const inputFotoRef = useRef<HTMLInputElement>(null);
  const [guardando, setGuardando] = useState(false);
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);
  const [miembroPorEliminar, setMiembroPorEliminar] = useState<MiembroPlantilla | null>(null);
  const [codigoCopiadoId, setCodigoCopiadoId] = useState<string | null>(null);
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    setPagina(1);
  }, [busqueda, filtroCategoria, filtroEstado, filtroVinculacion]);

  const posicionesSugeridas = POSICIONES_POR_DEPORTE[deporte] ?? [];
  const fichasManualesSinVincular = useMemo(
    () => miembros.filter((m) => !m.vinculado),
    [miembros],
  );

  const miembrosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return miembros.filter((m) => {
      if (filtroCategoria !== 'todas' && m.categoriaId !== filtroCategoria) return false;
      if (filtroEstado !== 'todos' && m.estado !== filtroEstado) return false;
      if (filtroVinculacion === 'vinculados' && !m.vinculado) return false;
      if (filtroVinculacion === 'locales' && m.vinculado) return false;
      if (!q) return true;
      const texto = `${m.nombres} ${m.apellidos} ${m.posicion ?? ''} ${m.numeroCamiseta ?? ''} ${m.codigoVinculacion ?? ''}`.toLowerCase();
      return texto.includes(q);
    });
  }, [miembros, filtroCategoria, filtroEstado, filtroVinculacion, busqueda]);

  const totalPaginas = Math.max(1, Math.ceil(miembrosFiltrados.length / POR_PAGINA));
  const paginaSegura = Math.min(pagina, totalPaginas);
  const miembrosPaginados = useMemo(() => {
    const inicio = (paginaSegura - 1) * POR_PAGINA;
    return miembrosFiltrados.slice(inicio, inicio + POR_PAGINA);
  }, [miembrosFiltrados, paginaSegura]);

  function abrirModalCrear() {
    setFotoPendiente(null);
    setMiembroEditando(null);
    setNombres('');
    setApellidos('');
    setCategoriaId(
      filtroCategoria !== 'todas' ? filtroCategoria : categorias[0]?.id ?? '',
    );
    setNumeroCamiseta('');
    setPosicion('');
    setFechaNacimiento('');
    setTelefonoContacto('');
    setRolNombre('Jugador');
    setEstadoJugador('activo');
    setModalAbierto(true);
  }

  function abrirModalVincular(m?: MiembroPlantilla) {
    setIdentificadorUsuario('');
    setMiembroManualParaVincular(m?.id ?? fichasManualesSinVincular[0]?.id ?? '');
    setCategoriaId(
      m?.categoriaId ?? (filtroCategoria !== 'todas' ? filtroCategoria : categorias[0]?.id ?? ''),
    );
    setNumeroCamiseta(
      m?.numeroCamiseta !== null && m?.numeroCamiseta !== undefined ? String(m.numeroCamiseta) : '',
    );
    setPosicion(m?.posicion ?? '');
    setRolNombre(m?.roles[0] ?? 'Jugador');
    setModalVincularAbierto(true);
  }

  function abrirModalEditar(m: MiembroPlantilla) {
    setFotoPendiente(null);
    setMiembroEditando(m);
    setNombres(m.nombres);
    setApellidos(m.apellidos);
    setCategoriaId(m.categoriaId ?? categorias[0]?.id ?? '');
    setNumeroCamiseta(m.numeroCamiseta !== null ? String(m.numeroCamiseta) : '');
    setPosicion(m.posicion ?? '');
    setRolNombre(m.roles[0] ?? 'Jugador');
    setEstadoJugador(m.estado === 'invitado' ? 'activo' : m.estado);
    setModalAbierto(true);
  }

  async function manejarElegirFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    setProcesandoFoto(true);
    try {
      setFotoPendiente(await prepararFotoCuadrada(archivo));
    } catch {
      mostrarToast({
        tipo: 'error',
        titulo: 'FOTO NO VÁLIDA',
        mensaje: 'Elige una imagen JPG, PNG o WebP.',
      });
    } finally {
      setProcesandoFoto(false);
    }
  }

  // Sube la foto elegida (si hay) y devuelve la ficha con la foto ya aplicada.
  async function aplicarFotoPendiente(m: MiembroPlantilla): Promise<MiembroPlantilla> {
    if (!fotoPendiente) return m;
    const res = await subirFotoJugadorAction(clubId, m.id, {
      nombreArchivo: fotoPendiente.nombreArchivo,
      tipoMime: fotoPendiente.tipoMime,
      contenidoBase64: fotoPendiente.base64,
    });
    if (!res.ok) {
      mostrarToast({ tipo: 'error', titulo: 'FOTO NO GUARDADA', mensaje: res.error });
      return m;
    }
    // La foto de la cuenta vinculada manda sobre la de plantilla.
    const propia = Boolean(m.avatarUrl && m.avatarUrl !== m.fotoClubUrl);
    return { ...m, fotoClubUrl: res.urlPublica, avatarUrl: propia ? m.avatarUrl : res.urlPublica };
  }

  function cerrarModal() {
    if (guardando) return;
    setModalAbierto(false);
  }

  function cerrarModalVincular() {
    if (guardando) return;
    setModalVincularAbierto(false);
  }

  async function manejarGuardarModal(e: React.FormEvent) {
    e.preventDefault();
    const dorsalNum = numeroCamiseta !== '' ? Number(numeroCamiseta) : undefined;

    if (miembroEditando) {
      if (!miembroEditando.vinculado && (!nombres.trim() || !apellidos.trim())) {
        mostrarToast({
          tipo: 'error',
          titulo: 'DATOS INCOMPLETOS',
          mensaje: 'Nombres y apellidos son obligatorios.',
        });
        return;
      }

      setGuardando(true);
      try {
        const protegido = esAdminProtegido(miembroEditando);
        const res = await actualizarMiembroAction(clubId, miembroEditando.id, {
          ...(!miembroEditando.vinculado
            ? { nombres: nombres.trim(), apellidos: apellidos.trim() }
            : {}),
          categoriaId: categoriaId || undefined,
          numeroCamiseta: numeroCamiseta === '' ? null : Number(numeroCamiseta),
          posicion: posicion.trim() || null,
          ...(!protegido ? { rolNombre } : {}),
          estado: estadoJugador,
        });
        if (!res.ok) {
          mostrarToast({
            tipo: 'error',
            titulo: 'NO SE PUDO ACTUALIZAR',
            mensaje: res.error,
          });
        } else {
          const conFoto = await aplicarFotoPendiente(res.miembro);
          setMiembros((prev) => prev.map((x) => (x.id === miembroEditando.id ? conFoto : x)));
          setModalAbierto(false);
          mostrarToast({
            tipo: 'exito',
            titulo: 'FICHA ACTUALIZADA',
            mensaje: `Se guardaron los cambios de ${res.miembro.nombres} ${res.miembro.apellidos}.`,
          });
        }
      } finally {
        setGuardando(false);
      }
      return;
    }

    if (!nombres.trim() || !apellidos.trim()) {
      mostrarToast({
        tipo: 'error',
        titulo: 'CAMPOS OBLIGATORIOS',
        mensaje: 'Ingresa nombres y apellidos del jugador.',
      });
      return;
    }

    setGuardando(true);
    try {
      const res = await crearMiembroManualAction(clubId, {
        nombres: nombres.trim(),
        apellidos: apellidos.trim(),
        categoriaId: categoriaId || undefined,
        numeroCamiseta: dorsalNum,
        posicion: posicion.trim() || undefined,
        fechaNacimiento: fechaNacimiento || undefined,
        telefonoContacto: telefonoContacto.trim() || undefined,
        rolNombre,
      });
      if (!res.ok) {
        mostrarToast({
          tipo: 'error',
          titulo: 'NO SE PUDO AGREGAR',
          mensaje: res.error,
        });
      } else {
        const conFoto = await aplicarFotoPendiente(res.miembro);
        setMiembros((prev) => [...prev, conFoto]);
        setModalAbierto(false);
        mostrarToast({
          tipo: 'exito',
          titulo: 'JUGADOR INCORPORADO',
          mensaje: `${res.miembro.nombres} ${res.miembro.apellidos} agregado · Código: ${res.miembro.codigoVinculacion ?? '—'}`,
        });
      }
    } finally {
      setGuardando(false);
    }
  }

  async function manejarVincularSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!identificadorUsuario.trim()) {
      mostrarToast({
        tipo: 'error',
        titulo: 'FALTA IDENTIFICADOR',
        mensaje: 'Ingresa el correo o código público del usuario en Kancha.',
      });
      return;
    }

    const dorsalNum = numeroCamiseta !== '' ? Number(numeroCamiseta) : undefined;
    setGuardando(true);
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
        mostrarToast({
          tipo: 'error',
          titulo: 'NO SE PUDO VINCULAR',
          mensaje: res.error,
        });
      } else {
        setMiembros((prev) => {
          const existe = prev.some((m) => m.id === res.miembro.id);
          return existe
            ? prev.map((m) => (m.id === res.miembro.id ? res.miembro : m))
            : [...prev, res.miembro];
        });
        setModalVincularAbierto(false);
        mostrarToast({
          tipo: 'exito',
          titulo: 'CUENTA VINCULADA',
          mensaje: `${res.miembro.nombres} ${res.miembro.apellidos} quedó vinculado al club.`,
        });
      }
    } finally {
      setGuardando(false);
    }
  }

  async function confirmarEliminar() {
    const m = miembroPorEliminar;
    if (!m) return;
    setEliminandoId(m.id);
    try {
      const res = await eliminarMiembroAction(clubId, m.id);
      if (!res.ok) {
        mostrarToast({
          tipo: 'error',
          titulo: 'NO SE PUDO RETIRAR',
          mensaje: res.error,
        });
      } else {
        setMiembros((prev) => prev.filter((x) => x.id !== m.id));
        setMiembroPorEliminar(null);
        mostrarToast({
          tipo: 'exito',
          titulo: 'JUGADOR RETIRADO',
          mensaje: `${m.nombres} ${m.apellidos} fue retirado de la plantilla.`,
        });
      }
    } finally {
      setEliminandoId(null);
    }
  }

  async function copiarCodigo(m: MiembroPlantilla) {
    if (!m.codigoVinculacion) return;
    try {
      await navigator.clipboard.writeText(m.codigoVinculacion);
      setCodigoCopiadoId(m.id);
      setTimeout(() => setCodigoCopiadoId(null), 2000);
      mostrarToast({
        tipo: 'info',
        titulo: 'CÓDIGO COPIADO',
        mensaje: `Código ${m.codigoVinculacion} copiado para ${m.nombres}.`,
      });
    } catch {
      // Silencioso si el navegador bloquea clipboard
    }
  }

  return (
    <section className="kancha-panel kancha-crud-panel">
      {/* BARRA SUPERIOR CRUD: Búsqueda + Filtros específicos | Botón Agregar jugador a la derecha */}
      <div className="kancha-crud-barra">
        <div className="kancha-crud-filtros">
          <div className="kancha-buscador-wrap">
            <IconoBuscar className="kancha-buscador-icono" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar nombre, dorsal, posición o código…"
              className="kancha-buscador"
            />
          </div>

          <SelectorPersonalizado
            ariaLabel="Filtrar por división"
            barra
            valor={filtroCategoria}
            alCambiar={setFiltroCategoria}
            opciones={[
              { valor: 'todas', etiqueta: 'Todas las divisiones' },
              ...categorias.map((c) => ({
                valor: c.id,
                etiqueta: c.nombre,
              })),
            ]}
          />

          <SelectorPersonalizado
            ariaLabel="Filtrar por estado"
            barra
            valor={filtroEstado}
            alCambiar={setFiltroEstado}
            opciones={[
              { valor: 'todos', etiqueta: 'Todos los estados' },
              { valor: 'activo', etiqueta: 'Activos' },
              { valor: 'inactivo', etiqueta: 'Inactivos' },
              { valor: 'suspendido', etiqueta: 'Suspendidos' },
            ]}
          />

          <SelectorPersonalizado
            ariaLabel="Filtrar por vinculación"
            barra
            valor={filtroVinculacion}
            alCambiar={setFiltroVinculacion}
            opciones={[
              { valor: 'todos', etiqueta: 'Toda vinculación' },
              { valor: 'vinculados', etiqueta: 'Vinculados' },
              { valor: 'locales', etiqueta: 'Locales' },
            ]}
          />
        </div>

        {puedeGestionar && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => abrirModalVincular()}
              className="boton boton-secundario boton-chico"
            >
              Vincular real
            </button>
            <BotonDeportivo
              type="button"
              onClick={abrirModalCrear}
              cargando={false}
              texto="+ Agregar jugador"
              className="boton boton-chico kancha-btn-crear-rapido"
            />
          </div>
        )}
      </div>

      {/* SOLO TABLA DE JUGADORES */}
      {miembrosFiltrados.length === 0 ? (
        <div className="kancha-vacio">
          No hay jugadores que coincidan con los filtros seleccionados.
        </div>
      ) : (
        <div className="kancha-tabla-wrap">
          <table className="kancha-tabla">
            <thead>
              <tr>
                <th>DORSAL</th>
                <th>JUGADOR</th>
                <th>DIVISIÓN</th>
                <th>POSICIÓN</th>
                <th>ROL</th>
                <th>ESTADO</th>
                <th>VINCULACIÓN</th>
                <th className="text-right">ACCIONES</th>
              </tr>
            </thead>
            <tbody>
              {miembrosPaginados.map((m) => {
                const ocupado = eliminandoId === m.id;
                const protegido = esAdminProtegido(m);
                const dorsalTexto =
                  m.numeroCamiseta !== null
                    ? String(m.numeroCamiseta)
                    : m.nombres[0]?.toUpperCase() ?? '';

                return (
                  <tr key={m.id} style={{ cursor: 'default' }}>
                    <td>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                        <IconoJugadorCancha asignado dorsal={dorsalTexto} size={28} />
                        <strong className="kancha-tabla__num">
                          {m.numeroCamiseta !== null ? `#${m.numeroCamiseta}` : '—'}
                        </strong>
                      </div>
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-2">
                        {m.avatarUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={m.avatarUrl}
                            alt=""
                            loading="lazy"
                            className="h-8 w-8 shrink-0 rounded-full border border-[var(--borde)] object-cover"
                          />
                        )}
                        <strong className="kancha-titulo-equipo" style={{ fontSize: '1.02rem' }}>
                          {m.nombres} {m.apellidos}
                        </strong>
                      </span>
                    </td>
                    <td>
                      <span className="kancha-badge">{m.categoriaNombre.toUpperCase()}</span>
                    </td>
                    <td>{m.posicion || <span className="suave">Sin posición</span>}</td>
                    <td className="suave">{m.roles.join(', ') || 'Jugador'}</td>
                    <td>
                      <span
                        className={`kancha-badge${m.estado === 'activo' ? ' ok' : ' alerta'}`}
                      >
                        {m.estado.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      {m.vinculado ? (
                        <span className="kancha-badge ok">VINCULADO</span>
                      ) : (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <span className="kancha-badge base">LOCAL</span>
                          {m.codigoVinculacion && (
                            <span className="kancha-codigo-inline">
                              <code>{m.codigoVinculacion}</code>
                              <button type="button" onClick={() => copiarCodigo(m)}>
                                {codigoCopiadoId === m.id ? 'COPIADO' : 'COPIAR'}
                              </button>
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="text-right">
                      <div className="kancha-tabla__acciones">
                        <button
                          type="button"
                          onClick={() => setMiembroDetalle(m)}
                          className="kancha-btn-icono"
                          title={`Ver detalles de ${m.nombres} ${m.apellidos}`}
                          aria-label={`Ver detalles de ${m.nombres} ${m.apellidos}`}
                          disabled={ocupado}
                        >
                          <IconoVer />
                        </button>
                        {puedeGestionar && (
                          <button
                            type="button"
                            onClick={() => abrirModalEditar(m)}
                            className="kancha-btn-icono"
                            title={`Editar a ${m.nombres} ${m.apellidos}`}
                            aria-label={`Editar a ${m.nombres} ${m.apellidos}`}
                            disabled={ocupado}
                          >
                            <IconoEditar />
                          </button>
                        )}
                        {puedeGestionar && !protegido && (
                          <button
                            type="button"
                            onClick={() => setMiembroPorEliminar(m)}
                            className="kancha-btn-icono peligro"
                            title={`Retirar a ${m.nombres} ${m.apellidos}`}
                            aria-label={`Retirar a ${m.nombres} ${m.apellidos}`}
                            disabled={ocupado}
                          >
                            {ocupado ? '…' : <IconoEliminar />}
                          </button>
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
        totalItems={miembrosFiltrados.length}
        paginaActual={paginaSegura}
        porPagina={POR_PAGINA}
        alCambiarPagina={setPagina}
      />

      {/* MODAL AGREGAR / EDITAR JUGADOR */}
      <ModalKancha
        abierto={modalAbierto}
        alCerrar={cerrarModal}
        etiqueta={miembroEditando ? 'FICHA DE ATLETA' : 'PLANTILLA LOCAL'}
        titulo={
          miembroEditando
            ? `Editar: ${miembroEditando.nombres} ${miembroEditando.apellidos}`
            : 'Incorporar Jugador'
        }
        ariaLabel={miembroEditando ? 'Editar jugador' : 'Agregar jugador'}
        ancho="ancha"
        deshabilitarCerrar={guardando}
      >
        <form onSubmit={manejarGuardarModal} className="formulario" noValidate>
          <div className="flex items-center gap-3">
            {fotoPendiente || miembroEditando?.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={fotoPendiente?.vistaPrevia ?? miembroEditando?.avatarUrl ?? ''}
                alt="Foto del jugador"
                className="h-16 w-16 shrink-0 rounded-full border border-[var(--borde)] object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-dashed border-[var(--borde)] text-[0.6rem] text-[var(--texto-suave)]"
              >
                SIN FOTO
              </span>
            )}
            <div className="flex flex-col gap-1">
              <span className="text-sm font-semibold">Foto del jugador (opcional)</span>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={inputFotoRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={manejarElegirFoto}
                />
                <button
                  type="button"
                  onClick={() => inputFotoRef.current?.click()}
                  disabled={procesandoFoto || guardando}
                  className="boton boton-secundario boton-chico"
                >
                  {procesandoFoto ? 'Procesando…' : fotoPendiente ? 'Cambiar foto' : 'Elegir foto'}
                </button>
                {fotoPendiente && (
                  <button
                    type="button"
                    onClick={() => setFotoPendiente(null)}
                    disabled={guardando}
                    className="kancha-btn-inline"
                  >
                    Quitar
                  </button>
                )}
              </div>
              <small className="suave">
                {fotoPendiente
                  ? `Se recorta a cuadrado y se comprime: ${Math.max(1, Math.round(fotoPendiente.bytes / 1024))} KB.`
                  : miembroEditando?.vinculado
                    ? 'Si el jugador tiene foto en su cuenta, esa es la que se muestra; esta queda de respaldo.'
                    : 'Se guarda en la carpeta de documentos del jugador.'}
              </small>
            </div>
          </div>

          {(!miembroEditando || !miembroEditando.vinculado) && (
            <div className="par">
              <label>
                Nombres *
                <input
                  type="text"
                  value={nombres}
                  onChange={(e) => setNombres(e.target.value)}
                  placeholder="Ej: Mateo"
                  maxLength={100}
                  autoFocus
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
                />
              </label>
            </div>
          )}

          <div className="par">
            <label>
              División / Equipo
              <SelectorPersonalizado
                ariaLabel="División o equipo"
                valor={categoriaId}
                alCambiar={setCategoriaId}
                opciones={categorias.map((c) => ({ valor: c.id, etiqueta: c.nombre }))}
              />
            </label>

            <label>
              Rol en el club
              <SelectorPersonalizado
                ariaLabel="Rol en el club"
                valor={rolNombre}
                alCambiar={setRolNombre}
                deshabilitado={Boolean(miembroEditando && esAdminProtegido(miembroEditando))}
                opciones={
                  rolesDisponibles.length > 0
                    ? rolesDisponibles.map((r) => ({ valor: r.nombre, etiqueta: r.nombre }))
                    : [{ valor: 'Jugador', etiqueta: 'Jugador' }]
                }
              />
              {miembroEditando && esAdminProtegido(miembroEditando) && (
                <small className="suave">
                  El rol de Administrador está predefinido desde el perfil y no se puede cambiar.
                </small>
              )}
            </label>
          </div>

          <div className="par">
            <label>
              Dorsal / Camiseta (opcional)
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
              Posición (opcional)
              <input
                type="text"
                list="kancha-posiciones-sugeridas"
                value={posicion}
                onChange={(e) => setPosicion(e.target.value)}
                placeholder="Ej: Delantero / Base"
                maxLength={60}
              />
            </label>
          </div>

          {!miembroEditando && (
            <div className="par">
              <label>
                Nacimiento (opcional)
                <SelectorFecha
                  valor={fechaNacimiento}
                  alCambiar={setFechaNacimiento}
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

          {miembroEditando && (
            <label>
              Estado en plantilla
              <SelectorPersonalizado
                ariaLabel="Estado en plantilla"
                valor={estadoJugador}
                alCambiar={(v) =>
                  setEstadoJugador(v as 'activo' | 'inactivo' | 'suspendido')
                }
                opciones={[
                  { valor: 'activo', etiqueta: 'Activo' },
                  { valor: 'inactivo', etiqueta: 'Inactivo' },
                  { valor: 'suspendido', etiqueta: 'Suspendido' },
                ]}
              />
            </label>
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
              texto={miembroEditando ? 'Guardar cambios' : '+ Incorporar jugador'}
              textoCargando="Guardando"
              className="boton boton-chico"
            />
          </div>
        </form>
      </ModalKancha>

      {/* MODAL APARTE: VINCULAR CON CUENTA REAL */}
      <ModalKancha
        abierto={modalVincularAbierto}
        alCerrar={cerrarModalVincular}
        etiqueta="CONEXIÓN CON KANCHA"
        titulo="Vincular Cuenta Real"
        ariaLabel="Vincular cuenta real de Kancha"
        ancho="ancha"
        deshabilitarCerrar={guardando}
      >
        <form onSubmit={manejarVincularSubmit} className="formulario" noValidate>
          <div className="par">
            <label>
              Correo o Código Público del usuario *
              <input
                type="text"
                value={identificadorUsuario}
                onChange={(e) => setIdentificadorUsuario(e.target.value)}
                placeholder="correo@ejemplo.com o #ABC123"
                autoFocus
              />
            </label>

            <label>
              Ficha de plantilla a vincular (opcional)
              <SelectorPersonalizado
                ariaLabel="Ficha local a vincular"
                valor={miembroManualParaVincular}
                alCambiar={setMiembroManualParaVincular}
                opciones={[
                  { valor: '', etiqueta: 'Crear ficha nueva para este usuario' },
                  ...fichasManualesSinVincular.map((fm) => ({
                    valor: fm.id,
                    etiqueta: `#${fm.numeroCamiseta ?? '—'} ${fm.nombres} ${fm.apellidos} (${fm.categoriaNombre})`,
                  })),
                ]}
              />
            </label>
          </div>

          {!miembroManualParaVincular && (
            <>
              <div className="par">
                <label>
                  División / Equipo
                  <SelectorPersonalizado
                    ariaLabel="División o equipo"
                    valor={categoriaId}
                    alCambiar={setCategoriaId}
                    opciones={categorias.map((c) => ({ valor: c.id, etiqueta: c.nombre }))}
                  />
                </label>

                <label>
                  Rol en el club
                  <SelectorPersonalizado
                    ariaLabel="Rol en el club"
                    valor={rolNombre}
                    alCambiar={setRolNombre}
                    opciones={
                      rolesDisponibles.length > 0
                        ? rolesDisponibles.map((r) => ({ valor: r.nombre, etiqueta: r.nombre }))
                        : [{ valor: 'Jugador', etiqueta: 'Jugador' }]
                    }
                  />
                </label>
              </div>

              <div className="par">
                <label>
                  Dorsal / Camiseta (opcional)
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
                  Posición (opcional)
                  <input
                    type="text"
                    list="kancha-posiciones-sugeridas"
                    value={posicion}
                    onChange={(e) => setPosicion(e.target.value)}
                    placeholder="Ej: Delantero / Base"
                    maxLength={60}
                  />
                </label>
              </div>
            </>
          )}

          <div className="kancha-modal-pie">
            <button
              type="button"
              onClick={cerrarModalVincular}
              className="boton boton-secundario boton-chico"
              disabled={guardando}
            >
              Cancelar
            </button>
            <BotonDeportivo
              type="submit"
              cargando={guardando}
              texto="Vincular jugador"
              textoCargando="Vinculando"
              className="boton boton-chico"
            />
          </div>
        </form>
      </ModalKancha>

      {/* MODAL DETALLES DEL JUGADOR */}
      <ModalKancha
        abierto={Boolean(miembroDetalle)}
        alCerrar={() => setMiembroDetalle(null)}
        etiqueta={
          miembroDetalle?.vinculado ? 'USUARIO REAL VINCULADO' : 'JUGADOR DE PLANTILLA LOCAL'
        }
        titulo={
          miembroDetalle ? `${miembroDetalle.nombres} ${miembroDetalle.apellidos}` : 'Detalles'
        }
        ariaLabel="Detalles del jugador"
        ancho="ancha"
      >
        {miembroDetalle && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--borde)] bg-[var(--fondo)] px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {miembroDetalle.vinculado ? (
                  <>
                    <span className={`kancha-badge ${miembroDetalle.verificado ? 'ok' : 'alerta'}`}>
                      {miembroDetalle.verificado
                        ? 'VINCULADO · VERIFICADO'
                        : 'VINCULADO · SIN VERIFICAR'}
                    </span>
                    <span className="text-xs text-[var(--texto-suave)]">
                      Conectado a una cuenta real registrada en Kancha.
                    </span>
                  </>
                ) : (
                  <>
                    <span className="kancha-badge base">JUGADOR DE PLANTILLA</span>
                    <span className="text-xs text-[var(--texto-suave)]">
                      Registro local del club sin cuenta de Kancha vinculada todavía.
                    </span>
                  </>
                )}
              </div>
              <span className={`kancha-badge ${miembroDetalle.estado === 'activo' ? 'ok' : 'alerta'}`}>
                {miembroDetalle.estado.toUpperCase()}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2">
                <span className="kancha-panel__etiqueta">DIVISIÓN</span>
                <div className="mt-0.5 text-sm font-bold text-[var(--texto)]">
                  {miembroDetalle.categoriaNombre}
                </div>
              </div>

              <div className="border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2">
                <span className="kancha-panel__etiqueta">ROL EN EL CLUB</span>
                <div className="mt-0.5 text-sm font-bold text-[var(--texto)]">
                  {miembroDetalle.roles.join(', ') || 'Jugador'}
                </div>
              </div>

              <div className="border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2">
                <span className="kancha-panel__etiqueta">DORSAL / CAMISETA</span>
                <div className="mt-0.5 text-sm font-bold text-[var(--texto)]">
                  {miembroDetalle.numeroCamiseta !== null
                    ? `#${miembroDetalle.numeroCamiseta}`
                    : 'Sin dorsal asignado'}
                </div>
              </div>

              <div className="border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2">
                <span className="kancha-panel__etiqueta">POSICIÓN</span>
                <div className="mt-0.5 text-sm font-bold text-[var(--texto)]">
                  {miembroDetalle.posicion || 'Sin posición asignada'}
                </div>
              </div>

              <div className="border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2">
                <span className="kancha-panel__etiqueta">FECHA DE NACIMIENTO</span>
                <div className="mt-0.5 text-sm font-semibold text-[var(--texto)]">
                  {miembroDetalle.fechaNacimiento || 'Sin registrar'}
                </div>
              </div>

              <div className="border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2">
                <span className="kancha-panel__etiqueta">TELÉFONO</span>
                <div className="mt-0.5 text-sm font-semibold text-[var(--texto)]">
                  {miembroDetalle.telefono || 'Sin registrar'}
                </div>
              </div>

              {miembroDetalle.vinculado ? (
                <>
                  <div className="border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2">
                    <span className="kancha-panel__etiqueta">CÓDIGO PÚBLICO KANCHA</span>
                    <div className="mt-0.5 text-sm font-bold text-[var(--ok)]">
                      {miembroDetalle.codigoPublico ? `#${miembroDetalle.codigoPublico}` : '—'}
                    </div>
                  </div>

                  <div className="border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2">
                    <span className="kancha-panel__etiqueta">CÉDULA / DOCUMENTO</span>
                    <div className="mt-0.5 text-sm font-semibold text-[var(--texto)]">
                      {miembroDetalle.cedula || 'Sin registrar'}
                    </div>
                  </div>
                </>
              ) : (
                <div className="border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2 sm:col-span-2">
                  <span className="kancha-panel__etiqueta">CÓDIGO DE VINCULACIÓN PARA EL ATLETA</span>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                    <code className="text-sm font-bold text-[var(--ok)]">
                      {miembroDetalle.codigoVinculacion || 'No disponible'}
                    </code>
                    {miembroDetalle.codigoVinculacion && (
                      <button
                        type="button"
                        onClick={() => copiarCodigo(miembroDetalle)}
                        className="kancha-btn-inline"
                      >
                        {codigoCopiadoId === miembroDetalle.id ? 'COPIADO' : 'COPIAR CÓDIGO'}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="kancha-modal-pie">
              <button
                type="button"
                onClick={() => setMiembroDetalle(null)}
                className="boton boton-secundario boton-chico"
              >
                Cerrar
              </button>
              {puedeGestionar && !miembroDetalle.vinculado && (
                <BotonDeportivo
                  type="button"
                  onClick={() => {
                    const objetivo = miembroDetalle;
                    setMiembroDetalle(null);
                    abrirModalVincular(objetivo);
                  }}
                  cargando={false}
                  texto="Vincular cuenta real"
                  className="boton boton-chico"
                />
              )}
            </div>
          </div>
        )}
      </ModalKancha>

      <datalist id="kancha-posiciones-sugeridas">
        {posicionesSugeridas.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>

      <ModalConfirmacion
        abierto={Boolean(miembroPorEliminar)}
        alCerrar={() => {
          if (!eliminandoId) setMiembroPorEliminar(null);
        }}
        alConfirmar={confirmarEliminar}
        etiqueta="RETIRAR DE PLANTILLA"
        titulo="Confirmar retiro"
        mensaje={
          miembroPorEliminar ? (
            <>
              ¿Seguro que deseas retirar a{' '}
              <strong>
                {miembroPorEliminar.nombres} {miembroPorEliminar.apellidos}
              </strong>{' '}
              de la plantilla del club?
            </>
          ) : (
            ''
          )
        }
        detalle="El jugador dejará de estar disponible en las convocatorias y alineaciones del club."
        textoConfirmar="Retirar jugador"
        textoCargando="Retirando"
        cargando={Boolean(eliminandoId)}
      />
    </section>
  );
}

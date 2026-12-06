'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useRef, useState } from 'react';
import type { ClubItem } from '../../../../lib/api';
import {
  aplicarTemaAlDocumento,
  calcularContrasteTexto,
  calcularVariablesTema,
  limpiarTemaDinamico,
  type OpcionPaleta,
} from '../../../../lib/tema';
import { actualizarClubAction, cambiarClubActivo } from '../../../acciones/clubes';
import {
  resumirErroresFormulario,
  useToast,
} from '../../../componentes/toast-deportivo';
import { BotonDeportivo } from '../../../componentes/boton-deportivo';
import { ModalPaletaClub } from '../../../componentes/modal-paleta-club';
import { IconoClub } from '../../../componentes/iconos-deporte';
import { etiquetaDeporte, PelotaDeporteSVG } from '../../../componentes/pelota-deporte';
import { analizarYProcesarLogo } from '../../../lib/extractor-logo';

interface FormularioEditarClubProps {
  club: ClubItem;
  clubes: ClubItem[];
}

export function FormularioEditarClub({ club, clubes }: FormularioEditarClubProps) {
  const router = useRouter();
  const { mostrarToast } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [estado, accion, pendiente] = useActionState(actualizarClubAction, undefined);
  const [cambiandoId, setCambiandoId] = useState<string | null>(null);
  const tieneClubPropio = clubes.some((c) => c.esPropietario);

  useEffect(() => {
    if (!estado) return;
    if (estado.error) {
      mostrarToast({ tipo: 'error', titulo: 'ERROR AL ACTUALIZAR', mensaje: estado.error });
    } else if (estado.errores) {
      const resumen = resumirErroresFormulario(estado.errores);
      if (resumen) {
        mostrarToast({ tipo: 'error', titulo: resumen.titulo, mensaje: resumen.mensaje });
      }
    }
  }, [estado, mostrarToast]);

  const [nombre, setNombre] = useState(club.nombre);
  const deporte = club.deporte || 'futbol';
  const [ciudad, setCiudad] = useState(club.ciudad || '');

  const [archivoOriginal, setArchivoOriginal] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>(club.logoUrl || '');
  const [removerFondo, setRemoverFondo] = useState(false);
  const [tieneFondo, setTieneFondo] = useState(false);
  const [colores, setColores] = useState<[string, string, string]>([
    club.colorPrimario || '#e10600',
    club.colorSecundario || '#161618',
    club.colorAcento || '#ff4a42',
  ]);
  const [colorFondo, setColorFondo] = useState<string>(club.colorFondo || '#0a0a0a');
  const [coloresDetectados, setColoresDetectados] = useState<string[]>([]);
  const [opcionesPaleta, setOpcionesPaleta] = useState<OpcionPaleta[]>([]);
  const [modalAbierto, setModalAbierto] = useState(false);
  const haEditadoRef = useRef(false);

  useEffect(() => {
    if (!haEditadoRef.current) return;
    const vars = calcularVariablesTema(colores[0], colores[1], colores[2], colorFondo);
    aplicarTemaAlDocumento(vars);
  }, [colores, colorFondo]);

  useEffect(() => {
    return () => {
      limpiarTemaDinamico();
    };
  }, []);

  const alSeleccionarArchivo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setArchivoOriginal(file);
    try {
      const res = await analizarYProcesarLogo(file, removerFondo);
      setLogoPreview(res.dataUrl);
      setTieneFondo(res.tieneFondoDetectado);
      setColores(res.paletaSugerida);
      setColoresDetectados(res.coloresDetectados);
      setOpcionesPaleta(res.opcionesPaleta);
      setModalAbierto(true);
    } catch (err) {
      console.error('Error procesando logo:', err);
    }
  };

  const alAlternarFondo = async (activo: boolean) => {
    setRemoverFondo(activo);
    if (archivoOriginal) {
      const res = await analizarYProcesarLogo(archivoOriginal, activo);
      setLogoPreview(res.dataUrl);
      setColores(res.paletaSugerida);
      setColoresDetectados(res.coloresDetectados);
      setOpcionesPaleta(res.opcionesPaleta);
    }
  };

  const alCambiarColor = (indice: 0 | 1 | 2, nuevoHex: string) => {
    haEditadoRef.current = true;
    setColores((prev) => {
      const copia = [...prev] as [string, string, string];
      copia[indice] = nuevoHex;
      return copia;
    });
  };

  const alConfirmarModal = (
    nuevosColores: [string, string, string],
    nuevoFondo: string,
    guardarInmediatamente?: boolean,
  ) => {
    haEditadoRef.current = true;
    setColores(nuevosColores);
    setColorFondo(nuevoFondo);
    setModalAbierto(false);

    const vars = calcularVariablesTema(nuevosColores[0], nuevosColores[1], nuevosColores[2], nuevoFondo);
    aplicarTemaAlDocumento(vars);
    window.dispatchEvent(new CustomEvent('kancha:modo-tema', { detail: 'personalizado' }));

    if (guardarInmediatamente && formRef.current) {
      const form = formRef.current;
      const elPrimario = form.elements.namedItem('colorPrimario') as HTMLInputElement | null;
      const elSecundario = form.elements.namedItem('colorSecundario') as HTMLInputElement | null;
      const elAcento = form.elements.namedItem('colorAcento') as HTMLInputElement | null;
      const elFondo = form.elements.namedItem('colorFondo') as HTMLInputElement | null;

      if (elPrimario) elPrimario.value = nuevosColores[0];
      if (elSecundario) elSecundario.value = nuevosColores[1];
      if (elAcento) elAcento.value = nuevosColores[2];
      if (elFondo) elFondo.value = nuevoFondo;

      form.requestSubmit();
    }
  };

  const textoBotonPrimario = calcularContrasteTexto(colores[0]);

  const alCambiarClubLista = async (id: string) => {
    if (id === club.id) return;
    setCambiandoId(id);
    try {
      const elegido = clubes.find((c) => c.id === id);
      await cambiarClubActivo(id);
      if (elegido) {
        mostrarToast({
          tipo: 'info',
          titulo: 'CLUB ACTIVO',
          mensaje: `Cambiaste a ${elegido.nombre}.`,
        });
      }
      router.refresh();
    } finally {
      setCambiandoId(null);
    }
  };

  return (
    <form ref={formRef} action={accion} className="kancha-split-derecha" noValidate>
      <input type="hidden" name="clubId" value={club.id} />
      <input type="hidden" name="colorPrimario" value={colores[0]} />
      <input type="hidden" name="colorSecundario" value={colores[1]} />
      <input type="hidden" name="colorAcento" value={colores[2]} />
      <input type="hidden" name="colorFondo" value={colorFondo} />
      <input type="hidden" name="logoUrl" value={logoPreview} />

      <section className="kancha-panel">
        <div className="kancha-panel__cabecera">
          <span className="kancha-panel__etiqueta">DATOS INSTITUCIONALES</span>
          <h2 className="kancha-titulo-equipo kancha-panel__titulo">Información y Disciplina</h2>
        </div>

        <div className="formulario">
          <div className="par">
            <label>
              Nombre del club
              <input
                type="text"
                name="nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Deportivo Miranda FC"
                required
                maxLength={100}
                className={estado?.errores?.nombre ? 'con-error' : undefined}
              />
              {estado?.errores?.nombre && (
                <span className="error-campo" role="alert">{estado.errores.nombre}</span>
              )}
            </label>

            <label>
              Ciudad / Sede
              <input
                type="text"
                name="ciudad"
                value={ciudad}
                onChange={(e) => setCiudad(e.target.value)}
                placeholder="Ej: Caracas"
                maxLength={100}
              />
            </label>
          </div>

          <div className="campo-grupo">
            <span className="campo-etiqueta">Disciplina del club</span>
            <div className="kancha-deporte-fijo">
              <div className="kancha-deporte-fijo__izq">
                <PelotaDeporteSVG deporte={deporte} size={24} />
                <div>
                  <strong>{etiquetaDeporte(deporte)}</strong>
                  <small>Fijo desde la creación para proteger tus alineaciones</small>
                </div>
              </div>
              <span className="kancha-badge base">BLOQUEADO</span>
            </div>
          </div>

          <div className="campo-grupo">
            <span className="campo-etiqueta">Escudo o Logo del Club</span>
            <div className="kancha-logo-compacta">
              <div className="kancha-logo-compacta__izq">
                <div className="kancha-logo-compacta__thumb">
                  {logoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logoPreview} alt="Logo del club" />
                  ) : (
                    <IconoClub width={24} height={24} />
                  )}
                </div>
                <div className="kancha-logo-compacta__texto">
                  <strong>{logoPreview ? 'Escudo cargado' : 'Sin escudo registrado'}</strong>
                  <small>PNG, JPG, SVG o WebP · Extrae tu paleta al instante</small>
                </div>
              </div>

              <div className="kancha-logo-compacta__acciones">
                <label className="kancha-btn-inline" style={{ cursor: 'pointer' }}>
                  {logoPreview ? 'Cambiar logo' : 'Subir logo'}
                  <input
                    type="file"
                    accept="image/png, image/jpeg, image/svg+xml, image/webp"
                    onChange={alSeleccionarArchivo}
                    style={{ display: 'none' }}
                  />
                </label>
                {logoPreview && (
                  <button
                    type="button"
                    onClick={() => setModalAbierto(true)}
                    className="kancha-btn-inline"
                  >
                    Paleta en vivo
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="kancha-form-pie-compacto">
            <BotonDeportivo
              type="submit"
              cargando={pendiente}
              texto="Guardar cambios"
              textoCargando="Guardando"
              className="boton boton-chico"
            />
          </div>
        </div>
      </section>

      {/* Columna derecha: Vista previa en vivo + Paleta */}
      <aside className="kancha-panel">
        <div className="kancha-panel__cabecera">
          <span className="kancha-panel__etiqueta">VISTA PREVIA EN INICIO</span>
          <h2 className="kancha-titulo-equipo kancha-panel__titulo">Identidad Visual</h2>
        </div>

        <div className="kancha-club-preview" style={{ borderColor: colores[0] }}>
          <div
            className="kancha-club-preview__franja"
            style={{ background: `linear-gradient(90deg, ${colores[0]}, ${colores[2]})` }}
          />
          <div className="kancha-club-preview__contenido">
            <div>
              <span className="kancha-tile__sub">MI CLUB</span>
              <strong className="kancha-titulo-equipo kancha-club-preview__nombre">
                {nombre.trim() || club.nombre}
              </strong>
              <span className="kancha-club-preview__meta">
                {(ciudad.trim() || 'SEDE OFICIAL').toUpperCase()} · {deporte.toUpperCase()}
              </span>
            </div>

            <div className="kancha-club-preview__arte">
              {logoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoPreview} alt="" className="kancha-tile__escudo-img" />
              ) : (
                <div
                  className="kancha-tile__escudo-inicial"
                  style={{ background: colores[0], color: textoBotonPrimario }}
                >
                  {(nombre.trim() || club.nombre).slice(0, 1).toUpperCase()}
                </div>
              )}
            </div>
          </div>
          <div className="kancha-club-preview__deporte">
            <PelotaDeporteSVG deporte={deporte} size={22} />
            <span>{deporte.toUpperCase()}</span>
          </div>
        </div>

        <div className="kancha-paleta-resumen">
          <span className="kancha-chips-label">PALETA ACTIVA</span>
          <div className="kancha-paleta-muestras">
            <div className="kancha-paleta-swatch">
              <span style={{ backgroundColor: colores[0] }} />
              <small>Primario</small>
            </div>
            <div className="kancha-paleta-swatch">
              <span style={{ backgroundColor: colores[1] }} />
              <small>Header</small>
            </div>
            <div className="kancha-paleta-swatch">
              <span style={{ backgroundColor: colores[2] }} />
              <small>Acento</small>
            </div>
            <div className="kancha-paleta-swatch">
              <span style={{ backgroundColor: colorFondo }} />
              <small>Fondo</small>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setModalAbierto(true)}
            className="boton boton-secundario"
            style={{ width: '100%' }}
          >
            Abrir personalizador en vivo
          </button>
        </div>

        {/* CRUD rápido de clubes del usuario */}
        <div className="kancha-clubes-crud">
          <div className="kancha-panel__cabecera--fila" style={{ marginBottom: '0.5rem' }}>
            <span className="kancha-chips-label">MIS CLUBES ({clubes.length})</span>
            {!tieneClubPropio && (
              <Link href="/clubes/nuevo" className="kancha-enlace-tactico">
                + Crear club
              </Link>
            )}
          </div>

          <div className="kancha-clubes-lista">
            {clubes.map((item) => {
              const esActual = item.id === club.id;
              return (
                <div
                  key={item.id}
                  className={`kancha-club-mini${esActual ? ' activo' : ''}`}
                >
                  <div className="kancha-club-mini__info">
                    <span
                      className="kancha-club-mini__color"
                      style={{ backgroundColor: item.colorPrimario || 'var(--ok)' }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <strong className="kancha-titulo-equipo">{item.nombre}</strong>
                      <small>
                        {item.deporte.toUpperCase()} · {item.esPropietario ? 'PROPIETARIO' : 'MIEMBRO'}
                      </small>
                    </div>
                  </div>
                  {esActual ? (
                    <span className="kancha-badge base">ACTIVO</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => alCambiarClubLista(item.id)}
                      className="kancha-btn-inline"
                      disabled={cambiandoId === item.id}
                    >
                      {cambiandoId === item.id ? '…' : 'Activar'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </aside>

      <ModalPaletaClub
        abierto={modalAbierto}
        alCerrar={() => setModalAbierto(false)}
        nombreClub={nombre}
        logoDataUrl={logoPreview}
        colores={colores}
        alCambiarColor={alCambiarColor}
        colorFondo={colorFondo}
        alCambiarColorFondo={(nuevoFondo) => {
          haEditadoRef.current = true;
          setColorFondo(nuevoFondo);
        }}
        tieneFondoDetectado={tieneFondo}
        removerFondoActivo={removerFondo}
        alAlternarRemoverFondo={alAlternarFondo}
        coloresDetectados={coloresDetectados}
        opcionesPaleta={opcionesPaleta}
        alConfirmar={alConfirmarModal}
      />
    </form>
  );
}

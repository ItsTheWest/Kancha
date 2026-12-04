'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import type { ClubItem } from '../../../../lib/api';
import {
  aplicarTemaAlDocumento,
  calcularContrasteTexto,
  calcularVariablesTema,
  limpiarTemaDinamico,
  type OpcionPaleta,
} from '../../../../lib/tema';
import { actualizarClubAction } from '../../../acciones/clubes';
import { ModalPaletaClub } from '../../../componentes/modal-paleta-club';
import { IconoClub } from '../../../componentes/iconos-deporte';
import { SelectorDeporte } from '../../../componentes/selector-deporte';
import { PelotaDeporteSVG } from '../../../componentes/pelota-deporte';
import { analizarYProcesarLogo } from '../../../lib/extractor-logo';

interface FormularioEditarClubProps {
  club: ClubItem;
}

export function FormularioEditarClub({ club }: FormularioEditarClubProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [estado, accion, pendiente] = useActionState(actualizarClubAction, undefined);

  const [nombre, setNombre] = useState(club.nombre);
  const [deporte, setDeporte] = useState(club.deporte || 'futbol');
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

  return (
    <form ref={formRef} action={accion} className="fifa-split-derecha" noValidate>
      <input type="hidden" name="clubId" value={club.id} />
      <input type="hidden" name="colorPrimario" value={colores[0]} />
      <input type="hidden" name="colorSecundario" value={colores[1]} />
      <input type="hidden" name="colorAcento" value={colores[2]} />
      <input type="hidden" name="colorFondo" value={colorFondo} />
      <input type="hidden" name="logoUrl" value={logoPreview} />

      <section className="fifa-panel">
        <div className="fifa-panel__cabecera">
          <span className="fifa-panel__etiqueta">DATOS INSTITUCIONALES</span>
          <h2 className="kancha-titulo-equipo fifa-panel__titulo">Información y Disciplina</h2>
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
            <span className="campo-etiqueta">Deporte del club</span>
            <SelectorDeporte
              name="deporte"
              ariaLabel="Selecciona el deporte del club"
              valor={deporte}
              alCambiar={setDeporte}
            />
          </div>

          <div className="campo-grupo">
            <span className="campo-etiqueta">Escudo o Logo del Club</span>
            <div className="fifa-logo-dropzone">
              {logoPreview ? (
                <div className="fifa-logo-dropzone__con-logo">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={logoPreview} alt="Logo del club" className="fifa-logo-dropzone__img" />
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                    <button
                      type="button"
                      onClick={() => setModalAbierto(true)}
                      className="fifa-btn-inline"
                    >
                      Personalizar paleta en vivo
                    </button>
                    <label className="fifa-btn-inline" style={{ cursor: 'pointer' }}>
                      Cambiar escudo
                      <input
                        type="file"
                        accept="image/png, image/jpeg, image/svg+xml, image/webp"
                        onChange={alSeleccionarArchivo}
                        style={{ display: 'none' }}
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <label style={{ cursor: 'pointer', display: 'block' }}>
                  <div style={{ display: 'inline-flex', color: 'var(--ok)', marginBottom: '0.35rem' }}>
                    <IconoClub width={30} height={30} />
                  </div>
                  <div style={{ fontSize: '0.88rem', color: 'var(--ok)', fontWeight: 700 }}>
                    Sube o actualiza el escudo para escanear colores
                  </div>
                  <p style={{ fontSize: '0.75rem', color: 'var(--texto-suave)', margin: '0.25rem 0 0' }}>
                    PNG, JPG, SVG o WebP. Kancha generará automáticamente paletas sugeridas.
                  </p>
                  <input
                    type="file"
                    accept="image/png, image/jpeg, image/svg+xml, image/webp"
                    onChange={alSeleccionarArchivo}
                    style={{ display: 'none' }}
                  />
                </label>
              )}
            </div>
          </div>

          {estado?.error && (
            <div className="aviso" role="alert" style={{ lineHeight: 1.4 }}>
              {estado.error}
            </div>
          )}

          <button
            className="boton"
            type="submit"
            disabled={pendiente}
            style={{
              backgroundColor: colores[0],
              color: textoBotonPrimario,
            }}
          >
            {pendiente ? 'Guardando cambios…' : 'Guardar y aplicar cambios'}
          </button>
        </div>
      </section>

      {/* Columna derecha: Tarjeta FIFA en vivo + Paleta */}
      <aside className="fifa-panel">
        <div className="fifa-panel__cabecera">
          <span className="fifa-panel__etiqueta">VISTA PREVIA EN INICIO</span>
          <h2 className="kancha-titulo-equipo fifa-panel__titulo">Identidad Visual</h2>
        </div>

        <div className="fifa-club-preview" style={{ borderColor: colores[0] }}>
          <div
            className="fifa-club-preview__franja"
            style={{ background: `linear-gradient(90deg, ${colores[0]}, ${colores[2]})` }}
          />
          <div className="fifa-club-preview__contenido">
            <div>
              <span className="fifa-tile__sub">MI CLUB</span>
              <strong className="kancha-titulo-equipo fifa-club-preview__nombre">
                {nombre.trim() || club.nombre}
              </strong>
              <span className="fifa-club-preview__meta">
                {(ciudad.trim() || 'SEDE OFICIAL').toUpperCase()} · {deporte.toUpperCase()}
              </span>
            </div>

            <div className="fifa-club-preview__arte">
              {logoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoPreview} alt="" className="fifa-tile__escudo-img" />
              ) : (
                <div
                  className="fifa-tile__escudo-inicial"
                  style={{ background: colores[0], color: textoBotonPrimario }}
                >
                  {(nombre.trim() || club.nombre).slice(0, 1).toUpperCase()}
                </div>
              )}
            </div>
          </div>
          <div className="fifa-club-preview__deporte">
            <PelotaDeporteSVG deporte={deporte} size={22} />
            <span>{deporte.toUpperCase()}</span>
          </div>
        </div>

        <div className="fifa-paleta-resumen">
          <span className="fifa-chips-label">PALETA ACTIVA</span>
          <div className="fifa-paleta-muestras">
            <div className="fifa-paleta-swatch">
              <span style={{ backgroundColor: colores[0] }} />
              <small>Primario</small>
            </div>
            <div className="fifa-paleta-swatch">
              <span style={{ backgroundColor: colores[1] }} />
              <small>Header</small>
            </div>
            <div className="fifa-paleta-swatch">
              <span style={{ backgroundColor: colores[2] }} />
              <small>Acento</small>
            </div>
            <div className="fifa-paleta-swatch">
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

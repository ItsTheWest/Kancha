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

  // Estados de logo, paleta y fondo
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

  // Vista previa en vivo únicamente cuando el usuario cambia colores o fondo manualmente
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
    guardarInmediatamente?: boolean
  ) => {
    haEditadoRef.current = true;
    setColores(nuevosColores);
    setColorFondo(nuevoFondo);
    setModalAbierto(false);

    // Activar modo personalizado y aplicar variables en vivo
    const vars = calcularVariablesTema(nuevosColores[0], nuevosColores[1], nuevosColores[2], nuevoFondo);
    aplicarTemaAlDocumento(vars);
    window.dispatchEvent(new CustomEvent('kancha:modo-tema', { detail: 'personalizado' }));

    // Si el usuario presionó "Guardar y Aplicar a Toda la Plataforma", persistir inmediatamente en base de datos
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
    <form ref={formRef} action={accion} className="formulario" noValidate>
      {/* Campos ocultos de clubId, colores, fondo y logo */}
      <input type="hidden" name="clubId" value={club.id} />
      <input type="hidden" name="colorPrimario" value={colores[0]} />
      <input type="hidden" name="colorSecundario" value={colores[1]} />
      <input type="hidden" name="colorAcento" value={colores[2]} />
      <input type="hidden" name="colorFondo" value={colorFondo} />
      <input type="hidden" name="logoUrl" value={logoPreview} />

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

      <div className="par">
        <label>
          Deporte principal
          <select
            name="deporte"
            value={deporte}
            onChange={(e) => setDeporte(e.target.value)}
            required
          >
            <option value="futbol">Fútbol</option>
            <option value="baloncesto">Baloncesto</option>
            <option value="beisbol">Béisbol</option>
            <option value="voleibol">Voleibol</option>
            <option value="tenis">Tenis</option>
            <option value="padel">Pádel</option>
            <option value="otro">Otro deporte</option>
          </select>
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

      {/* Identidad y Escudo */}
      <div style={{ margin: '0.5rem 0' }}>
        <span style={{ fontSize: '0.85rem', color: 'var(--texto-suave)', display: 'block', marginBottom: '0.35rem' }}>
          Escudo o Logo del Club
        </span>
        <div
          style={{
            border: '2px dashed var(--borde)',
            borderRadius: '0.75rem',
            padding: '1rem',
            textAlign: 'center',
            backgroundColor: 'rgba(255, 255, 255, 0.02)',
          }}
        >
          {logoPreview ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
              <img
                src={logoPreview}
                alt="Logo del club"
                style={{
                  maxHeight: '80px',
                  maxWidth: '80px',
                  objectFit: 'contain',
                  borderRadius: '0.5rem',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                }}
              />
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                <button
                  type="button"
                  onClick={() => setModalAbierto(true)}
                  className="boton boton-secundario boton-chico"
                >
                  Personalizar colores, header y fondo en vivo
                </button>
                <label className="boton boton-secundario boton-chico" style={{ cursor: 'pointer' }}>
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
                <IconoClub width={28} height={28} />
              </div>
              <span style={{ fontSize: '0.85rem', color: 'var(--ok)', fontWeight: 500 }}>
                Sube o actualiza el logo para escanear colores
              </span>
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

      {/* Muestra rápida de la paleta y fondo actual */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.5rem 0.75rem', borderRadius: '0.5rem', background: 'var(--superficie)', border: '1px solid var(--borde)' }}>
        <span style={{ fontSize: '0.82rem', color: 'var(--texto-suave)' }}>Identidad Visual:</span>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <span style={{ width: '18px', height: '18px', borderRadius: '50%', backgroundColor: colores[0], border: '1px solid var(--borde)' }} title={`Primario: ${colores[0]}`} />
          <span style={{ width: '18px', height: '18px', borderRadius: '50%', backgroundColor: colores[1], border: '1px solid var(--borde)' }} title={`Header: ${colores[1]}`} />
          <span style={{ width: '18px', height: '18px', borderRadius: '50%', backgroundColor: colores[2], border: '1px solid var(--borde)' }} title={`Acento: ${colores[2]}`} />
          <span style={{ width: '18px', height: '18px', borderRadius: '50%', backgroundColor: colorFondo, border: '2px solid var(--texto-suave)' }} title={`Fondo: ${colorFondo}`} />
          <button
            type="button"
            onClick={() => setModalAbierto(true)}
            style={{ background: 'transparent', border: 'none', color: 'var(--ok)', fontSize: '0.78rem', cursor: 'pointer', textDecoration: 'underline' }}
          >
            Editar Colores
          </button>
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

      {/* Modal interactivo con layout en vivo, fondo blanco/oscuro, header y animación */}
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

'use client';

import { useActionState, useEffect, useState } from 'react';
import { crearClubAction } from '../../../acciones/clubes';
import { BotonDeportivo } from '../../../componentes/ui/boton-deportivo';
import { IconoClub } from '../../../componentes/deporte/iconos-deporte';
import { ModalPaletaClub } from '../../../componentes/clubes/modal-paleta-club';
import { SelectorPersonalizado } from '../../../componentes/ui/selector-personalizado';
import {
  resumirErroresFormulario,
  useToast,
} from '../../../componentes/ui/toast-deportivo';
import { analizarYProcesarLogo } from '../../../lib/extractor-logo';
import { calcularContrasteTexto, type OpcionPaleta } from '../../../../lib/tema';

export function FormularioCrearClub() {
  const { mostrarToast } = useToast();
  const [estado, accion, pendiente] = useActionState(crearClubAction, undefined);

  useEffect(() => {
    if (!estado) return;
    if (estado.error) {
      mostrarToast({ tipo: 'error', titulo: 'NO SE PUDO CREAR EL CLUB', mensaje: estado.error });
    } else if (estado.errores) {
      const resumen = resumirErroresFormulario(estado.errores);
      if (resumen) {
        mostrarToast({ tipo: 'error', titulo: resumen.titulo, mensaje: resumen.mensaje });
      }
    }
  }, [estado, mostrarToast]);

  const [nombre, setNombre] = useState('');
  const [deporte, setDeporte] = useState('futbol');
  const [ciudad, setCiudad] = useState('');

  // Estados de logo, paleta y fondo
  const [archivoOriginal, setArchivoOriginal] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [removerFondo, setRemoverFondo] = useState(false);
  const [tieneFondo, setTieneFondo] = useState(false);
  const [colores, setColores] = useState<[string, string, string]>(['#e10600', '#161618', '#ff4a42']);
  const [colorFondo, setColorFondo] = useState<string>('#0a0a0a');
  const [coloresDetectados, setColoresDetectados] = useState<string[]>([]);
  const [opcionesPaleta, setOpcionesPaleta] = useState<OpcionPaleta[]>([]);
  const [modalAbierto, setModalAbierto] = useState(false);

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
      // Abrir modal de personalización y vista previa en tiempo real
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
    setColores((prev) => {
      const copia = [...prev] as [string, string, string];
      copia[indice] = nuevoHex;
      return copia;
    });
  };

  const textoBotonPrimario = calcularContrasteTexto(colores[0]);

  return (
    <form action={accion} className="formulario" noValidate>
      {/* Campos ocultos de colores, fondo y logo */}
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
          <SelectorPersonalizado
            name="deporte"
            ariaLabel="Deporte principal"
            valor={deporte}
            alCambiar={setDeporte}
            opciones={[
              { valor: 'futbol', etiqueta: 'Fútbol' },
              { valor: 'baloncesto', etiqueta: 'Baloncesto' },
              { valor: 'beisbol', etiqueta: 'Béisbol' },
              { valor: 'voleibol', etiqueta: 'Voleibol' },
              { valor: 'tenis', etiqueta: 'Tenis' },
              { valor: 'padel', etiqueta: 'Pádel' },
              { valor: 'otro', etiqueta: 'Otro deporte' },
            ]}
          />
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

      {/* Subida de Logo Inteligente */}
      <div style={{ margin: '0.5rem 0' }}>
        <span style={{ fontSize: '0.85rem', color: 'var(--texto-suave)', display: 'block', marginBottom: '0.35rem' }}>
          Escudo o Logo del Club
        </span>
        <div
          className="kancha-logo-dropzone"
          style={{
            padding: '1rem',
            textAlign: 'center',
          }}
        >
          {logoPreview ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
              <img
                src={logoPreview}
                alt="Logo previo"
                style={{
                  maxHeight: '80px',
                  maxWidth: '80px',
                  objectFit: 'contain',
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
                  Cambiar imagen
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
                Sube tu logo para escanear y generar paletas de colores
              </span>
              <p style={{ fontSize: '0.75rem', color: 'var(--texto-suave)', margin: '0.25rem 0 0' }}>
                PNG, JPG, SVG o WebP. Elige entre fondos blancos u oscuros y previsualiza en tiempo real.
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

      {/* Muestra rápida de la paleta y fondo seleccionado */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.5rem 0.75rem', background: 'var(--fondo)', border: '1px solid var(--borde)' }}>
        <span style={{ fontSize: '0.82rem', color: 'var(--texto-suave)' }}>Identidad Visual:</span>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <span style={{ width: '18px', height: '18px', backgroundColor: colores[0], border: '1px solid var(--borde)' }} title={`Primario: ${colores[0]}`} />
          <span style={{ width: '18px', height: '18px', backgroundColor: colores[1], border: '1px solid var(--borde)' }} title={`Header: ${colores[1]}`} />
          <span style={{ width: '18px', height: '18px', backgroundColor: colores[2], border: '1px solid var(--borde)' }} title={`Acento: ${colores[2]}`} />
          <span style={{ width: '18px', height: '18px', backgroundColor: colorFondo, border: '2px solid var(--texto-suave)' }} title={`Fondo: ${colorFondo}`} />
          <button
            type="button"
            onClick={() => setModalAbierto(true)}
            style={{ background: 'transparent', border: 'none', color: 'var(--ok)', fontSize: '0.78rem', cursor: 'pointer', textDecoration: 'underline' }}
          >
            Personalizar
          </button>
        </div>
      </div>

      <BotonDeportivo
        type="submit"
        className="boton"
        cargando={pendiente}
        texto="Crear mi club"
        textoCargando="Creando club"
      />

      {/* Modal interactivo de paleta con layout en tiempo real y animación */}
      <ModalPaletaClub
        abierto={modalAbierto}
        alCerrar={() => setModalAbierto(false)}
        nombreClub={nombre}
        logoDataUrl={logoPreview}
        colores={colores}
        alCambiarColor={alCambiarColor}
        colorFondo={colorFondo}
        alCambiarColorFondo={(nuevoFondo) => setColorFondo(nuevoFondo)}
        tieneFondoDetectado={tieneFondo}
        removerFondoActivo={removerFondo}
        alAlternarRemoverFondo={alAlternarFondo}
        coloresDetectados={coloresDetectados}
        opcionesPaleta={opcionesPaleta}
        alConfirmar={(nuevosColores, nuevoFondo) => {
          if (nuevosColores) setColores(nuevosColores);
          if (nuevoFondo) setColorFondo(nuevoFondo);
          setModalAbierto(false);
        }}
      />
    </form>
  );
}

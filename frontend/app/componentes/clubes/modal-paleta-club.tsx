'use client';

import { useEffect, useRef, useState } from 'react';
import {
  aplicarTemaAlDocumento,
  calcularContrasteTexto,
  calcularRatioContraste,
  calcularVariablesTema,
  type OpcionPaleta,
  type VariablesTema,
} from '../../../lib/tema';
import { AnimacionTema } from '../navegacion/animacion-tema';

interface ModalPaletaClubProps {
  abierto: boolean;
  alCerrar: () => void;
  nombreClub: string;
  logoDataUrl?: string;
  colores: [string, string, string];
  alCambiarColor: (indice: 0 | 1 | 2, nuevoHex: string) => void;
  colorFondo?: string;
  alCambiarColorFondo?: (nuevoHex: string) => void;
  tieneFondoDetectado?: boolean;
  removerFondoActivo?: boolean;
  alAlternarRemoverFondo?: (activo: boolean) => void;
  coloresDetectados?: string[];
  opcionesPaleta?: OpcionPaleta[];
  alConfirmar: (colores: [string, string, string], colorFondo: string, guardarInmediatamente?: boolean) => void;
}

export function ModalPaletaClub({
  abierto,
  alCerrar,
  nombreClub,
  logoDataUrl,
  colores,
  alCambiarColor,
  colorFondo = '#0b0f14',
  alCambiarColorFondo,
  tieneFondoDetectado,
  removerFondoActivo,
  alAlternarRemoverFondo,
  coloresDetectados = [],
  opcionesPaleta = [],
  alConfirmar,
}: ModalPaletaClubProps) {
  const [colorPrimario, colorSecundario, colorAcento] = colores;
  const [colorFondoLocal, setColorFondoLocal] = useState(colorFondo);
  const [itemHover, setItemHover] = useState<string | null>(null);
  const [animandoAplicacion, setAnimandoAplicacion] = useState(false);
  const [colorSeleccionadoMuestrario, setColorSeleccionadoMuestrario] = useState<string | null>(null);

  // Guardar el tema original al abrir para restaurarlo si el usuario cancela
  const temaOriginalRef = useRef<VariablesTema | null>(null);

  useEffect(() => {
    if (abierto && !temaOriginalRef.current) {
      temaOriginalRef.current = calcularVariablesTema(colores[0], colores[1], colores[2], colorFondo);
      window.dispatchEvent(new CustomEvent('kancha:modo-tema', { detail: 'personalizado' }));
    }
  }, [abierto, colores, colorFondo]);

  // Sincronizar colorFondoLocal si cambia la prop
  useEffect(() => {
    const fondoAjustado = colorFondo.toLowerCase() === '#ffffff' ? '#f8fafc' : colorFondo;
    setColorFondoLocal(fondoAjustado);
  }, [colorFondo]);

  // Calculamos variables en tiempo real con fondo y header personalizados
  const varsTema = calcularVariablesTema(colorPrimario, colorSecundario, colorAcento, colorFondoLocal);
  const ratioPrimario = calcularRatioContraste(colorPrimario, varsTema['--color-texto-boton-primario']).toFixed(1);
  const ratioHeader = calcularRatioContraste(varsTema['--header-bg'], varsTema['--header-texto']).toFixed(1);

  // ACTUALIZACIÓN VISUAL EN TIEMPO REAL: Cada cambio que el usuario haga en el modal se refleja instantáneamente en toda la página
  useEffect(() => {
    if (abierto) {
      aplicarTemaAlDocumento(varsTema);
    }
  }, [abierto, varsTema]);

  if (!abierto && !animandoAplicacion) return null;

  const alCancelar = () => {
    if (temaOriginalRef.current) {
      aplicarTemaAlDocumento(temaOriginalRef.current);
    }
    temaOriginalRef.current = null;
    alCerrar();
  };

  const alActualizarFondo = (hex: string) => {
    // Si intentan usar blanco puro (#ffffff), se convierte al gris perla (#f8fafc) para máxima legibilidad
    const fondoAjustado = hex.toLowerCase() === '#ffffff' ? '#f8fafc' : hex;
    setColorFondoLocal(fondoAjustado);
    if (alCambiarColorFondo) alCambiarColorFondo(fondoAjustado);
  };

  const alSeleccionarPreset = (opcion: OpcionPaleta) => {
    alCambiarColor(0, opcion.colores[0]);
    alCambiarColor(1, opcion.colores[1]);
    alCambiarColor(2, opcion.colores[2]);
    alActualizarFondo(opcion.colorFondo);
  };

  const alAsignarColorMuestrario = (destino: 0 | 1 | 2 | 'fondo') => {
    if (!colorSeleccionadoMuestrario) return;
    if (destino === 'fondo') {
      alActualizarFondo(colorSeleccionadoMuestrario);
    } else {
      alCambiarColor(destino, colorSeleccionadoMuestrario);
    }
    setColorSeleccionadoMuestrario(null);
  };

  const ejecutarAplicacion = () => {
    // Aplicar inmediatamente al DOM global (HTML, BODY y BARRA)
    aplicarTemaAlDocumento(varsTema);
    temaOriginalRef.current = null;
    setAnimandoAplicacion(true);
  };

  const finalizarAplicacion = () => {
    setAnimandoAplicacion(false);
    alConfirmar(colores, colorFondoLocal, true);
  };

  return (
    <>
      <AnimacionTema
        activo={animandoAplicacion}
        nombreClub={nombreClub}
        logoUrl={logoDataUrl}
        colorPrimario={colorPrimario}
        colorAcento={colorAcento}
        alTerminar={finalizarAplicacion}
      />

      {abierto && !animandoAplicacion && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            zIndex: 200,
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-modal-paleta"
        >
          <div
            className="tarjeta"
            style={{
              width: '100%',
              maxWidth: '48rem',
              maxHeight: '92vh',
              overflowY: 'auto',
              background: 'var(--superficie)',
              border: '1px solid var(--borde)',
              borderRadius: '1rem',
              padding: '1.5rem',
              boxShadow: '0 20px 40px rgba(0,0,0,0.6)',
            }}
          >
            {/* Cabecera del modal */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <h2 id="titulo-modal-paleta" style={{ margin: 0, fontSize: '1.2rem', textTransform: 'none', color: 'var(--texto)' }}>
                  Personalizador de Identidad Visual
                </h2>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: 'var(--texto-suave)' }}>
                  Ajusta el fondo de la página (gris perla u oscuro), el color del header/navbar y los botones de tu club.
                </p>
              </div>
              <button
                type="button"
                onClick={alCancelar}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--texto-suave)',
                  fontSize: '1.25rem',
                  cursor: 'pointer',
                  lineHeight: 1,
                  padding: '0.25rem',
                }}
                aria-label="Cerrar modal"
              >
                ✕
              </button>
            </div>

            {/* Selector rápido de Modo de Fondo (Sin blanco puro, usando Gris Perla descansado) */}
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid var(--borde)',
                borderRadius: '0.65rem',
                padding: '0.75rem',
                marginBottom: '1rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <div>
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--texto)', display: 'block' }}>
                  Fondo de la página:
                </span>
                <span style={{ fontSize: '0.72rem', color: 'var(--texto-suave)' }}>
                  Elige entre un fondo claro gris perla o modo oscuro profesional
                </span>
              </div>

              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => alActualizarFondo('#f8fafc')}
                  style={{
                    padding: '0.4rem 0.8rem',
                    borderRadius: '0.45rem',
                    background: colorFondoLocal === '#f8fafc' ? 'var(--texto)' : 'var(--superficie)',
                    color: colorFondoLocal === '#f8fafc' ? 'var(--fondo)' : 'var(--texto)',
                    border: colorFondoLocal === '#f8fafc' ? `2px solid ${colorPrimario}` : '1px solid var(--borde)',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                  }}
                >
                  Fondo Claro (Gris Perla)
                </button>

                <button
                  type="button"
                  onClick={() => alActualizarFondo('#0b0f14')}
                  style={{
                    padding: '0.4rem 0.8rem',
                    borderRadius: '0.45rem',
                    background: colorFondoLocal === '#0b0f14' ? 'var(--texto)' : 'var(--superficie)',
                    color: colorFondoLocal === '#0b0f14' ? 'var(--fondo)' : 'var(--texto)',
                    border: colorFondoLocal === '#0b0f14' ? `2px solid ${colorPrimario}` : '1px solid var(--borde)',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                  }}
                >
                  Fondo Oscuro (Noche Pro)
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <input
                    type="color"
                    value={colorFondoLocal}
                    onChange={(e) => alActualizarFondo(e.target.value)}
                    style={{ width: '1.9rem', height: '1.9rem', padding: 0, border: 'none', cursor: 'pointer', borderRadius: '0.25rem' }}
                    title="Color de fondo personalizado"
                  />
                  <span style={{ fontSize: '0.72rem', fontFamily: 'monospace', color: 'var(--texto)' }}>{colorFondoLocal}</span>
                </div>
              </div>
            </div>

            {/* Opción de remoción de fondo si se detectó en logo */}
            {tieneFondoDetectado && alAlternarRemoverFondo && (
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid var(--borde)',
                  borderRadius: '0.6rem',
                  padding: '0.6rem 0.9rem',
                  marginBottom: '1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '0.82rem',
                }}
              >
                <span>Fondo uniforme detectado en el escudo</span>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', margin: 0 }}>
                  <input
                    type="checkbox"
                    checked={removerFondoActivo}
                    onChange={(e) => alAlternarRemoverFondo(e.target.checked)}
                    style={{ width: 'auto', margin: 0 }}
                  />
                  <span style={{ color: removerFondoActivo ? 'var(--ok)' : 'var(--texto-suave)', fontWeight: 500 }}>
                    {removerFondoActivo ? 'Fondo removido ✓' : 'Remover fondo'}
                  </span>
                </label>
              </div>
            )}

            {/* Muestrario de colores extraídos del escudo */}
            {coloresDetectados.length > 0 && (
              <div style={{ marginBottom: '1.25rem' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--texto-suave)', display: 'block', marginBottom: '0.4rem' }}>
                  Colores extraídos del logo (haz clic para asignar):
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {coloresDetectados.map((hex, i) => (
                    <button
                      key={`${hex}-${i}`}
                      type="button"
                      onClick={() => setColorSeleccionadoMuestrario(colorSeleccionadoMuestrario === hex ? null : hex)}
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        backgroundColor: hex,
                        border: colorSeleccionadoMuestrario === hex ? '3px solid #ffffff' : '2px solid rgba(255,255,255,0.2)',
                        boxShadow: colorSeleccionadoMuestrario === hex ? `0 0 10px ${hex}` : 'none',
                        cursor: 'pointer',
                        transform: colorSeleccionadoMuestrario === hex ? 'scale(1.15)' : 'scale(1)',
                        transition: 'transform 0.15s ease',
                      }}
                      title={`Color detectado: ${hex}`}
                    />
                  ))}

                  {colorSeleccionadoMuestrario && (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginLeft: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--texto-suave)' }}>
                        Asignar {colorSeleccionadoMuestrario} a:
                      </span>
                      <button
                        type="button"
                        onClick={() => alAsignarColorMuestrario(0)}
                        className="boton boton-secundario boton-chico"
                        style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }}
                      >
                        Primario
                      </button>
                      <button
                        type="button"
                        onClick={() => alAsignarColorMuestrario(1)}
                        className="boton boton-secundario boton-chico"
                        style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }}
                      >
                        Header / Navbar
                      </button>
                      <button
                        type="button"
                        onClick={() => alAsignarColorMuestrario(2)}
                        className="boton boton-secundario boton-chico"
                        style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }}
                      >
                        Acento
                      </button>
                      <button
                        type="button"
                        onClick={() => alAsignarColorMuestrario('fondo')}
                        className="boton boton-secundario boton-chico"
                        style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }}
                      >
                        Fondo
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Variantes de Paleta sugeridas (sin fondo blanco puro) */}
            {opcionesPaleta.length > 0 && (
              <div style={{ marginBottom: '1.25rem' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--texto-suave)', display: 'block', marginBottom: '0.45rem' }}>
                  Estilos de paleta predefinidos:
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.5rem' }}>
                  {opcionesPaleta.map((opcion) => {
                    const activa =
                      colores[0] === opcion.colores[0] &&
                      colores[1] === opcion.colores[1] &&
                      colores[2] === opcion.colores[2] &&
                      colorFondoLocal === opcion.colorFondo;

                    return (
                      <button
                        key={opcion.id}
                        type="button"
                        onClick={() => alSeleccionarPreset(opcion)}
                        style={{
                          background: activa ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                          border: activa ? `2px solid ${colorPrimario}` : '1px solid var(--borde)',
                          borderRadius: '0.6rem',
                          padding: '0.55rem',
                          textAlign: 'left',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.4rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--texto)' }}>
                            {opcion.nombre}
                          </span>
                          {activa && <span style={{ fontSize: '0.68rem', color: colorPrimario, fontWeight: 700 }}>Activa</span>}
                        </div>
                        <div style={{ display: 'flex', height: '14px', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--borde)' }}>
                          <span style={{ flex: 1, backgroundColor: opcion.colorFondo }} title={`Fondo: ${opcion.colorFondo}`} />
                          <span style={{ flex: 1, backgroundColor: opcion.colores[1] }} title={`Header: ${opcion.colores[1]}`} />
                          <span style={{ flex: 1, backgroundColor: opcion.colores[0] }} title={`Primario: ${opcion.colores[0]}`} />
                          <span style={{ flex: 1, backgroundColor: opcion.colores[2] }} title={`Acento: ${opcion.colores[2]}`} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* VISTA PREVIA EN TIEMPO REAL: Layout General de Kancha */}
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--texto)' }}>
                  Vista previa interactiva del layout completo en tiempo real:
                </span>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      padding: '0.15rem 0.45rem',
                      borderRadius: '0.25rem',
                      background: 'var(--superficie)',
                      color: 'var(--texto)',
                      border: '1px solid var(--borde)',
                    }}
                  >
                    Botón: {ratioPrimario}:1
                  </span>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      padding: '0.15rem 0.45rem',
                      borderRadius: '0.25rem',
                      background: 'var(--superficie)',
                      color: 'var(--texto)',
                      border: '1px solid var(--borde)',
                    }}
                  >
                    Header: {ratioHeader}:1
                  </span>
                </div>
              </div>

              {/* Contenedor del Mockup con variables en vivo */}
              <div
                style={{
                  background: varsTema['--fondo'],
                  border: `2px solid ${varsTema['--borde']}`,
                  borderRadius: '0.85rem',
                  overflow: 'hidden',
                  boxShadow: '0 8px 30px rgba(0, 0, 0, 0.4)',
                  transition: 'background-color 0.3s ease, border-color 0.3s ease',
                }}
              >
                {/* 1. Header / Navbar simulado */}
                <div
                  style={{
                    background: varsTema['--header-bg'],
                    borderBottom: `1px solid ${varsTema['--header-borde']}`,
                    padding: '0.65rem 1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    transition: 'background-color 0.3s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    {logoDataUrl ? (
                      <img
                        src={logoDataUrl}
                        alt="Logo"
                        style={{ width: '28px', height: '28px', objectFit: 'contain', borderRadius: '0.35rem' }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '0.35rem',
                          background: colorPrimario,
                          color: varsTema['--color-texto-boton-primario'],
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                        }}
                      >
                        {nombreClub ? nombreClub.slice(0, 1).toUpperCase() : 'K'}
                      </div>
                    )}
                    <span
                      style={{
                        fontSize: '0.88rem',
                        fontWeight: 700,
                        color: varsTema['--header-texto'],
                        maxWidth: '9rem',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {nombreClub || 'Tu Club'}
                    </span>
                    <span
                      style={{
                        fontSize: '0.65rem',
                        padding: '0.1rem 0.35rem',
                        borderRadius: '0.25rem',
                        background: colorPrimario,
                        color: varsTema['--color-texto-boton-primario'],
                        fontWeight: 600,
                      }}
                    >
                      OFICIAL
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <span style={{ fontSize: '0.75rem', color: varsTema['--header-texto'], opacity: 0.85 }}>
                      Administrador
                    </span>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        padding: '0.2rem 0.5rem',
                        borderRadius: '0.3rem',
                        border: `1px solid ${varsTema['--header-texto']}`,
                        color: varsTema['--header-texto'],
                        opacity: 0.9,
                      }}
                    >
                      Salir
                    </span>
                  </div>
                </div>

                {/* 2. Menú de navegación simulado con HOVER interactivo */}
                <div
                  style={{
                    background: varsTema['--menu-bg'],
                    borderBottom: `1px solid ${varsTema['--header-borde']}`,
                    padding: '0.25rem 0.75rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    transition: 'background-color 0.3s ease',
                  }}
                >
                  {[
                    { id: 'inicio', label: 'Inicio', activo: true },
                    { id: 'atletas', label: 'Atletas', activo: false },
                    { id: 'partidos', label: 'Partidos', activo: false },
                    { id: 'finanzas', label: 'Finanzas', activo: false },
                  ].map((item) => {
                    const isHovered = itemHover === item.id;
                    const isActive = item.activo;

                    return (
                      <div
                        key={item.id}
                        onMouseEnter={() => setItemHover(item.id)}
                        onMouseLeave={() => setItemHover(null)}
                        style={{
                          padding: '0.35rem 0.65rem',
                          borderRadius: '0.35rem',
                          fontSize: '0.75rem',
                          fontWeight: isActive ? 600 : 400,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          transition: 'all 0.15s ease',
                          backgroundColor: isActive
                            ? varsTema['--menu-hover-bg']
                            : isHovered
                              ? varsTema['--menu-hover-bg']
                              : 'transparent',
                          color: isActive
                            ? varsTema['--header-texto']
                            : isHovered
                              ? varsTema['--menu-hover-texto']
                              : varsTema['--menu-texto'],
                        }}
                      >
                        {isActive && (
                          <span
                            style={{
                              width: '6px',
                              height: '6px',
                              borderRadius: '50%',
                              backgroundColor: varsTema['--menu-activo'],
                            }}
                          />
                        )}
                        <span>{item.label}</span>
                      </div>
                    );
                  })}
                </div>

                {/* 3. Área de contenido con fondo dinámico */}
                <div style={{ padding: '1.25rem', background: varsTema['--fondo'], transition: 'background-color 0.3s ease' }}>
                  <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem', color: varsTema['--texto'] }}>
                    Panel de Administración del Club
                  </h3>

                  {/* Tarjeta simulada sin shorthand conflictivo */}
                  <div
                    style={{
                      background: varsTema['--superficie'],
                      borderTop: `1px solid ${varsTema['--borde']}`,
                      borderRight: `1px solid ${varsTema['--borde']}`,
                      borderBottom: `1px solid ${varsTema['--borde']}`,
                      borderLeft: `4px solid ${colorPrimario}`,
                      borderRadius: '0.65rem',
                      padding: '0.85rem',
                      marginBottom: '0.85rem',
                      boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: varsTema['--texto'] }}>
                        Resumen de la Temporada
                      </span>
                      <span style={{ fontSize: '0.7rem', color: colorAcento, fontWeight: 600 }}>
                        En curso
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', textAlign: 'center' }}>
                      <div style={{ background: 'rgba(0,0,0,0.03)', padding: '0.4rem', borderRadius: '0.4rem', border: `1px solid ${varsTema['--borde']}` }}>
                        <div style={{ fontSize: '1rem', fontWeight: 700, color: varsTema['--texto'] }}>4</div>
                        <div style={{ fontSize: '0.65rem', color: varsTema['--texto-suave'] }}>Categorías</div>
                      </div>
                      <div style={{ background: 'rgba(0,0,0,0.03)', padding: '0.4rem', borderRadius: '0.4rem', border: `1px solid ${varsTema['--borde']}` }}>
                        <div style={{ fontSize: '1rem', fontWeight: 700, color: colorPrimario }}>68</div>
                        <div style={{ fontSize: '0.65rem', color: varsTema['--texto-suave'] }}>Atletas</div>
                      </div>
                      <div style={{ background: 'rgba(0,0,0,0.03)', padding: '0.4rem', borderRadius: '0.4rem', border: `1px solid ${varsTema['--borde']}` }}>
                        <div style={{ fontSize: '1rem', fontWeight: 700, color: colorAcento }}>94%</div>
                        <div style={{ fontSize: '0.65rem', color: varsTema['--texto-suave'] }}>Asistencia</div>
                      </div>
                    </div>
                  </div>

                  {/* Botones de acción con contraste garantizado */}
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      style={{
                        flex: 1,
                        padding: '0.55rem',
                        borderRadius: '0.45rem',
                        backgroundColor: colorPrimario,
                        color: varsTema['--color-texto-boton-primario'],
                        border: 'none',
                        fontWeight: 600,
                        fontSize: '0.82rem',
                        cursor: 'default',
                        boxShadow: `0 2px 10px ${colorPrimario}40`,
                      }}
                    >
                      Botón Principal
                    </button>
                    <button
                      type="button"
                      style={{
                        padding: '0.55rem 0.85rem',
                        borderRadius: '0.45rem',
                        backgroundColor: 'transparent',
                        color: varsTema['--texto'],
                        border: `1px solid ${varsTema['--borde']}`,
                        fontSize: '0.82rem',
                        cursor: 'default',
                      }}
                    >
                      Botón Secundario
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Ajuste fino manual de los 4 elementos de color */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem', marginBottom: '1.25rem' }}>
              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--texto-suave)', display: 'block', marginBottom: '0.25rem' }}>
                  Color Primario
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input
                    type="color"
                    value={colorPrimario}
                    onChange={(e) => alCambiarColor(0, e.target.value)}
                    style={{ width: '2.4rem', height: '2.4rem', padding: 0, border: 'none', cursor: 'pointer', borderRadius: '0.35rem' }}
                    title="Elegir color primario"
                  />
                  <div>
                    <span style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: 'var(--texto)', display: 'block' }}>{colorPrimario}</span>
                    <span style={{ fontSize: '0.65rem', color: 'var(--texto-suave)' }}>Botones</span>
                  </div>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--texto-suave)', display: 'block', marginBottom: '0.25rem' }}>
                  Header / Navbar
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input
                    type="color"
                    value={colorSecundario}
                    onChange={(e) => alCambiarColor(1, e.target.value)}
                    style={{ width: '2.4rem', height: '2.4rem', padding: 0, border: 'none', cursor: 'pointer', borderRadius: '0.35rem' }}
                    title="Elegir color del Header / Navbar"
                  />
                  <div>
                    <span style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: 'var(--texto)', display: 'block' }}>{colorSecundario}</span>
                    <span style={{ fontSize: '0.65rem', color: 'var(--texto-suave)' }}>Encabezado</span>
                  </div>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--texto-suave)', display: 'block', marginBottom: '0.25rem' }}>
                  Color de Acento
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input
                    type="color"
                    value={colorAcento}
                    onChange={(e) => alCambiarColor(2, e.target.value)}
                    style={{ width: '2.4rem', height: '2.4rem', padding: 0, border: 'none', cursor: 'pointer', borderRadius: '0.35rem' }}
                    title="Elegir color de acento"
                  />
                  <div>
                    <span style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: 'var(--texto)', display: 'block' }}>{colorAcento}</span>
                    <span style={{ fontSize: '0.65rem', color: 'var(--texto-suave)' }}>Detalles</span>
                  </div>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--texto-suave)', display: 'block', marginBottom: '0.25rem' }}>
                  Fondo de Página
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input
                    type="color"
                    value={colorFondoLocal}
                    onChange={(e) => alActualizarFondo(e.target.value)}
                    style={{ width: '2.4rem', height: '2.4rem', padding: 0, border: 'none', cursor: 'pointer', borderRadius: '0.35rem' }}
                    title="Elegir color de fondo de la página (se recomienda tono descansado)"
                  />
                  <div>
                    <span style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: 'var(--texto)', display: 'block' }}>{colorFondoLocal}</span>
                    <span style={{ fontSize: '0.65rem', color: 'var(--texto-suave)' }}>Fondo general</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Botones de acción del modal */}
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={alCancelar}
                className="boton boton-secundario"
                style={{
                  background: 'var(--superficie)',
                  color: 'var(--texto)',
                  border: '1px solid var(--borde)',
                  cursor: 'pointer',
                }}
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={ejecutarAplicacion}
                className="boton"
                style={{
                  backgroundColor: colorPrimario,
                  color: varsTema['--color-texto-boton-primario'],
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                }}
              >
                <span>✨</span>
                <span>Guardar y Aplicar a Toda la Plataforma</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

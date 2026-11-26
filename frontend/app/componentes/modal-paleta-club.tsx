'use client';

import { useState } from 'react';
import {
  calcularContrasteTexto,
  calcularRatioContraste,
  calcularVariablesTema,
  type OpcionPaleta,
} from '../../lib/tema';
import { AnimacionTema } from './animacion-tema';

interface ModalPaletaClubProps {
  abierto: boolean;
  alCerrar: () => void;
  nombreClub: string;
  logoDataUrl?: string;
  colores: [string, string, string];
  alCambiarColor: (indice: 0 | 1 | 2, nuevoHex: string) => void;
  tieneFondoDetectado?: boolean;
  removerFondoActivo?: boolean;
  alAlternarRemoverFondo?: (activo: boolean) => void;
  coloresDetectados?: string[];
  opcionesPaleta?: OpcionPaleta[];
  alConfirmar: () => void;
}

export function ModalPaletaClub({
  abierto,
  alCerrar,
  nombreClub,
  logoDataUrl,
  colores,
  alCambiarColor,
  tieneFondoDetectado,
  removerFondoActivo,
  alAlternarRemoverFondo,
  coloresDetectados = [],
  opcionesPaleta = [],
  alConfirmar,
}: ModalPaletaClubProps) {
  const [colorPrimario, colorSecundario, colorAcento] = colores;
  const [itemHover, setItemHover] = useState<string | null>(null);
  const [animandoAplicacion, setAnimandoAplicacion] = useState(false);
  const [colorSeleccionadoMuestrario, setColorSeleccionadoMuestrario] = useState<string | null>(null);

  if (!abierto && !animandoAplicacion) return null;

  // Calculamos variables en tiempo real para el layout simulado
  const varsTema = calcularVariablesTema(colorPrimario, colorSecundario, colorAcento);
  const ratioPrimario = calcularRatioContraste(colorPrimario, varsTema['--color-texto-boton-primario']).toFixed(1);

  const alSeleccionarPreset = (presetColores: [string, string, string]) => {
    alCambiarColor(0, presetColores[0]);
    alCambiarColor(1, presetColores[1]);
    alCambiarColor(2, presetColores[2]);
  };

  const alAsignarColorMuestrario = (indice: 0 | 1 | 2) => {
    if (colorSeleccionadoMuestrario) {
      alCambiarColor(indice, colorSeleccionadoMuestrario);
      setColorSeleccionadoMuestrario(null);
    }
  };

  const ejecutarAplicacion = () => {
    // Aplicar inmediatamente al DOM global para transición en vivo
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      Object.entries(varsTema).forEach(([prop, val]) => {
        root.style.setProperty(prop, val);
      });
    }

    setAnimandoAplicacion(true);
  };

  const finalizarAplicacion = () => {
    setAnimandoAplicacion(false);
    alConfirmar();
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
              maxWidth: '46rem',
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
                  Visualiza en tiempo real cómo lucirá el header, menú, fondo y botones de Kancha para tu club.
                </p>
              </div>
              <button
                type="button"
                onClick={alCerrar}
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

            {/* Opción de remoción de fondo si se detectó */}
            {tieneFondoDetectado && alAlternarRemoverFondo && (
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid var(--borde)',
                  borderRadius: '0.6rem',
                  padding: '0.65rem 0.9rem',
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
                        transition: 'transform 0.15s ease, border-color 0.15s ease',
                      }}
                      title={`Color detectado: ${hex}`}
                    />
                  ))}

                  {colorSeleccionadoMuestrario && (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginLeft: '0.5rem' }}>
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
                        Secundario
                      </button>
                      <button
                        type="button"
                        onClick={() => alAsignarColorMuestrario(2)}
                        className="boton boton-secundario boton-chico"
                        style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }}
                      >
                        Acento
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Variantes de Paleta sugeridas (Coolors / Adobe Color style) */}
            {opcionesPaleta.length > 0 && (
              <div style={{ marginBottom: '1.25rem' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--texto-suave)', display: 'block', marginBottom: '0.45rem' }}>
                  Estilos de paleta pregenerados:
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.5rem' }}>
                  {opcionesPaleta.map((opcion) => {
                    const activa =
                      colores[0] === opcion.colores[0] &&
                      colores[1] === opcion.colores[1] &&
                      colores[2] === opcion.colores[2];

                    return (
                      <button
                        key={opcion.id}
                        type="button"
                        onClick={() => alSeleccionarPreset(opcion.colores)}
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
                          transition: 'border-color 0.15s ease, background 0.15s ease',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--texto)' }}>
                            {opcion.icono} {opcion.nombre}
                          </span>
                          {activa && <span style={{ fontSize: '0.65rem', color: colorPrimario }}>✓</span>}
                        </div>
                        <div style={{ display: 'flex', height: '14px', borderRadius: '4px', overflow: 'hidden' }}>
                          <span style={{ flex: 1, backgroundColor: opcion.colores[0] }} />
                          <span style={{ flex: 1, backgroundColor: opcion.colores[1] }} />
                          <span style={{ flex: 1, backgroundColor: opcion.colores[2] }} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* VISTA PREVIA EN TIEMPO REAL: Layout General de Kancha */}
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--texto)' }}>
                  Vista previa interactiva del layout general:
                </span>
                <span
                  style={{
                    fontSize: '0.72rem',
                    padding: '0.15rem 0.45rem',
                    borderRadius: '0.25rem',
                    background: 'rgba(255,255,255,0.06)',
                    color: varsTema['--color-club-acento'],
                    border: '1px solid var(--borde)',
                  }}
                >
                  Contraste botón: {ratioPrimario}:1 (WCAG AA)
                </span>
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
                {/* 1. Header simulado */}
                <div
                  style={{
                    background: varsTema['--header-bg'],
                    borderBottom: `1px solid ${varsTema['--header-borde']}`,
                    padding: '0.6rem 1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    transition: 'background-color 0.3s ease',
                  }}
                >
                  {/* Selector y logo */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    {logoDataUrl ? (
                      <img
                        src={logoDataUrl}
                        alt="Logo"
                        style={{ width: '26px', height: '26px', objectFit: 'contain', borderRadius: '0.35rem' }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '26px',
                          height: '26px',
                          borderRadius: '0.35rem',
                          background: colorPrimario,
                          color: varsTema['--color-texto-boton-primario'],
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                        }}
                      >
                        {nombreClub ? nombreClub.slice(0, 1).toUpperCase() : 'K'}
                      </div>
                    )}
                    <span
                      style={{
                        fontSize: '0.85rem',
                        fontWeight: 600,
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
                        background: colorSecundario,
                        color: calcularContrasteTexto(colorSecundario),
                        fontWeight: 600,
                      }}
                    >
                      OFICIAL
                    </span>
                  </div>

                  {/* Perfil y Salir */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <span style={{ fontSize: '0.75rem', color: varsTema['--texto-suave'] }}>
                      Administrador
                    </span>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        padding: '0.2rem 0.5rem',
                        borderRadius: '0.3rem',
                        border: `1px solid ${varsTema['--borde']}`,
                        color: varsTema['--texto'],
                      }}
                    >
                      Salir
                    </span>
                  </div>
                </div>

                {/* 2. Menú de navegación simulado con soporte de HOVER */}
                <div
                  style={{
                    background: varsTema['--menu-bg'],
                    borderBottom: `1px solid ${varsTema['--borde']}`,
                    padding: '0.25rem 0.75rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    transition: 'background-color 0.3s ease',
                  }}
                >
                  {[
                    { id: 'inicio', label: 'Inicio', activo: true },
                    { id: 'equipos', label: 'Equipos', activo: false },
                    { id: 'canchas', label: 'Canchas', activo: false },
                    { id: 'pagos', label: 'Finanzas', activo: false },
                  ].map((item) => {
                    const esActivo = item.activo;
                    const enHover = itemHover === item.id;

                    const colorTextoItem = esActivo
                      ? varsTema['--menu-activo']
                      : enHover
                      ? varsTema['--menu-hover-texto']
                      : varsTema['--menu-texto'];

                    const fondoItem = enHover ? varsTema['--menu-hover-bg'] : 'transparent';

                    return (
                      <div
                        key={item.id}
                        onMouseEnter={() => setItemHover(item.id)}
                        onMouseLeave={() => setItemHover(null)}
                        style={{
                          padding: '0.35rem 0.7rem',
                          borderRadius: '0.35rem',
                          fontSize: '0.75rem',
                          fontWeight: esActivo ? 600 : 500,
                          color: colorTextoItem,
                          backgroundColor: fondoItem,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                        }}
                      >
                        {esActivo && (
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

                {/* 3. Área de contenido principal simulada */}
                <div style={{ padding: '1rem', background: varsTema['--fondo'] }}>
                  {/* Tarjeta de métricas simulada */}
                  <div
                    style={{
                      background: varsTema['--superficie'],
                      border: `1px solid ${varsTema['--borde']}`,
                      borderRadius: '0.65rem',
                      padding: '0.85rem',
                      marginBottom: '0.85rem',
                      borderLeft: `4px solid ${colorPrimario}`,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: varsTema['--texto'] }}>
                        Resumen de la Temporada
                      </span>
                      <span style={{ fontSize: '0.7rem', color: colorAcento }}>
                        En curso
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', textAlign: 'center' }}>
                      <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.4rem', borderRadius: '0.4rem' }}>
                        <div style={{ fontSize: '1rem', fontWeight: 700, color: varsTema['--texto'] }}>4</div>
                        <div style={{ fontSize: '0.65rem', color: varsTema['--texto-suave'] }}>Categorías</div>
                      </div>
                      <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.4rem', borderRadius: '0.4rem' }}>
                        <div style={{ fontSize: '1rem', fontWeight: 700, color: colorAcento }}>68</div>
                        <div style={{ fontSize: '0.65rem', color: varsTema['--texto-suave'] }}>Atletas</div>
                      </div>
                      <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.4rem', borderRadius: '0.4rem' }}>
                        <div style={{ fontSize: '1rem', fontWeight: 700, color: colorPrimario }}>94%</div>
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
                      Inscribir Atleta (Botón Principal)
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
                      Ver Calendario
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Ajuste fino manual de los 3 colores */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', marginBottom: '1.25rem' }}>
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
                    <span style={{ fontSize: '0.75rem', fontFamily: 'monospace', display: 'block' }}>{colorPrimario}</span>
                    <span style={{ fontSize: '0.65rem', color: 'var(--texto-suave)' }}>Botones & Enlaces</span>
                  </div>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--texto-suave)', display: 'block', marginBottom: '0.25rem' }}>
                  Color Secundario
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input
                    type="color"
                    value={colorSecundario}
                    onChange={(e) => alCambiarColor(1, e.target.value)}
                    style={{ width: '2.4rem', height: '2.4rem', padding: 0, border: 'none', cursor: 'pointer', borderRadius: '0.35rem' }}
                    title="Elegir color secundario"
                  />
                  <div>
                    <span style={{ fontSize: '0.75rem', fontFamily: 'monospace', display: 'block' }}>{colorSecundario}</span>
                    <span style={{ fontSize: '0.65rem', color: 'var(--texto-suave)' }}>Header & Badges</span>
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
                    <span style={{ fontSize: '0.75rem', fontFamily: 'monospace', display: 'block' }}>{colorAcento}</span>
                    <span style={{ fontSize: '0.65rem', color: 'var(--texto-suave)' }}>Menú Activo & Foco</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Botones de acción del modal */}
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button type="button" onClick={alCerrar} className="boton boton-secundario">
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
                <span>Aplicar a la Plataforma Completa</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

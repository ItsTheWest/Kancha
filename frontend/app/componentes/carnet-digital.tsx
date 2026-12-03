'use client';

import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import Link from 'next/link';
import type { DetallePerfilCompleto } from '../../lib/api';
import { formatearTelefono, telefonoInternacional } from '../../lib/datos-personales';
import {
  IconoAlerta,
  IconoBalon,
  IconoGirar,
  IconoImprimir,
  IconoVerificacion,
} from './iconos-deporte';

interface Props {
  perfilCompleto: DetallePerfilCompleto;
}

export function CarnetDigital({ perfilCompleto }: Props) {
  const { usuario, representante, membresias } = perfilCompleto;
  const clubPrincipal = membresias[0] || null;
  const [qrUrl, setQrUrl] = useState<string>('');
  const [vistaReverso, setVistaReverso] = useState(false);

  const verificado = usuario.estadoVerificacion === 'verificado';

  useEffect(() => {
    // Generar código QR apuntando al enlace público de validación de la credencial
    const enlaceValidacion = `${window.location.origin}/carnet/${usuario.codigoPublico}`;
    QRCode.toDataURL(enlaceValidacion, {
      width: 220,
      margin: 1,
      color: {
        dark: '#0b0f14',
        light: '#ffffff',
      },
    })
      .then((url) => setQrUrl(url))
      .catch((err) => console.error('Error generando QR:', err));
  }, [usuario.codigoPublico]);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '1.25rem',
        width: '100%',
        maxWidth: '420px',
      }}
    >
      {/* Tarjeta del Carnet (Diseño tipo Credencial Oficial de Jugador) */}
      <div
        style={{
          width: '100%',
          minHeight: '260px',
          borderRadius: '1.25rem',
          background: 'linear-gradient(135deg, var(--superficie) 0%, var(--fondo) 100%)',
          border: '2px solid var(--primario, #3ecf8e)',
          boxShadow: '0 15px 35px -10px rgba(0, 0, 0, 0.6), 0 0 15px var(--primario-glow, rgba(62, 207, 142, 0.15))',
          padding: '1.5rem',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          overflow: 'hidden',
          transition: 'all 0.3s ease',
        }}
      >
        {/* Banda decorativa superior del club */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '6px',
            background: 'var(--primario, #3ecf8e)',
          }}
        />

        {!vistaReverso ? (
          // ANVERSO DEL CARNET
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                {clubPrincipal?.clubLogoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={clubPrincipal.clubLogoUrl}
                    alt={clubPrincipal.clubNombre}
                    style={{ width: '36px', height: '36px', objectFit: 'contain' }}
                  />
                ) : (
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--primario)',
                      color: 'var(--primario-texto, #000)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      fontSize: '1rem',
                    }}
                    >
                      <IconoBalon width={18} height={18} />
                    </div>
                  )}
                <div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, letterSpacing: '0.02em', color: 'var(--texto)' }}>
                    {clubPrincipal?.clubNombre || 'KANCHA ATHLETICS'}
                  </div>
                  <div className="suave" style={{ fontSize: '0.7rem', textTransform: 'uppercase' }}>
                    {clubPrincipal?.clubDeporte || 'Ficha Oficial'} · Carnet Digital
                  </div>
                </div>
              </div>

              {/* Insignia de Verificación */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.28rem',
                  padding: '0.25rem 0.55rem',
                  borderRadius: '999px',
                  backgroundColor: verificado ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                  border: `1px solid ${verificado ? '#10b981' : '#f59e0b'}`,
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  color: verificado ? '#10b981' : '#f59e0b',
                }}
              >
                {verificado ? <IconoVerificacion width={13} height={13} /> : <IconoAlerta width={13} height={13} />}
                <span>{verificado ? 'OFICIAL' : 'NO VERIFICADO'}</span>
              </div>
            </div>

            {/* Centro: Foto de Perfil y Datos Deportivos */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '1rem',
                margin: '1.25rem 0',
              }}
            >
              {/* Foto o Avatar del Jugador */}
              <div
                style={{
                  width: '84px',
                  height: '84px',
                  borderRadius: '1rem',
                  border: '2px solid var(--primario)',
                  backgroundColor: 'var(--superficie)',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                }}
              >
                {usuario.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={usuario.avatarUrl}
                    alt={usuario.nombres}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <span style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--primario)' }}>
                    {usuario.nombres[0]?.toUpperCase()}
                  </span>
                )}
              </div>

              {/* Datos del Atleta */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <span
                  style={{
                    fontSize: '1.2rem',
                    fontWeight: 800,
                    lineHeight: 1.15,
                    color: 'var(--texto)',
                  }}
                >
                  {usuario.nombres} {usuario.apellidos}
                </span>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      backgroundColor: 'var(--fondo)',
                      padding: '0.15rem 0.45rem',
                      borderRadius: '0.25rem',
                      border: '1px solid var(--borde)',
                    }}
                  >
                    Dorsal: #{clubPrincipal?.numeroCamiseta ?? '—'}
                  </span>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      backgroundColor: 'var(--fondo)',
                      padding: '0.15rem 0.45rem',
                      borderRadius: '0.25rem',
                      border: '1px solid var(--borde)',
                    }}
                  >
                    {clubPrincipal?.posicion || 'Atleta'}
                  </span>
                </div>

                <span className="suave" style={{ fontSize: '0.75rem' }}>
                  C.I. / ID: {usuario.cedula || 'En proceso'}
                </span>
              </div>
            </div>

            {/* Pie del Carnet: QR y Código Público */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-end',
                paddingTop: '0.75rem',
                borderTop: '1px dashed var(--borde)',
              }}
            >
              <div>
                <span className="suave" style={{ fontSize: '0.65rem', textTransform: 'uppercase' }}>
                  ID Público del Atleta
                </span>
                <div
                  style={{
                    fontSize: '0.95rem',
                    fontWeight: 800,
                    fontFamily: 'monospace',
                    letterSpacing: '0.08em',
                    color: 'var(--primario)',
                  }}
                >
                  {usuario.codigoPublico}
                </div>
                {usuario.esMenor && (
                  <span
                    style={{
                      fontSize: '0.68rem',
                      color: '#60a5fa',
                      display: 'block',
                      marginTop: '0.2rem',
                    }}
                  >
                    Control Parental Activo
                  </span>
                )}
              </div>

              {qrUrl && (
                <div
                  style={{
                    padding: '0.35rem',
                    backgroundColor: '#ffffff',
                    borderRadius: '0.5rem',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrUrl}
                    alt={`QR de ${usuario.nombres}`}
                    style={{ width: '56px', height: '56px', display: 'block' }}
                  />
                </div>
              )}
            </div>
          </>
        ) : (
          // REVERSO DEL CARNET (Contacto de Emergencia / Representante Legal)
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--primario)' }}>
                Ficha Médica y Control Parental
              </span>
              <span className="suave" style={{ fontSize: '0.75rem' }}>Reverso Oficial</span>
            </div>

            {usuario.esMenor && representante ? (
              <div
                style={{
                  backgroundColor: 'var(--fondo)',
                  padding: '1rem',
                  borderRadius: '0.75rem',
                  border: '1px solid var(--borde)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem',
                }}
              >
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#10b981' }}>
                  REPRESENTANTE LEGAL AVALADO:
                </span>
                <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                  {representante.nombres} {representante.apellidos}
                </span>
                <span className="suave" style={{ fontSize: '0.8rem' }}>
                  Cédula de Identidad: {representante.cedula}
                </span>
                <div
                  style={{
                    marginTop: '0.5rem',
                    padding: '0.5rem',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    borderRadius: '0.5rem',
                    border: '1px solid #3b82f6',
                  }}
                >
                  <span style={{ fontSize: '0.75rem', color: '#93c5fd', display: 'block' }}>
                    Teléfono de Emergencia:
                  </span>
                  <a
                    href={`tel:+${telefonoInternacional(representante.telefono)}`}
                    style={{
                      fontSize: '0.95rem',
                      fontWeight: 700,
                      color: '#60a5fa',
                      textDecoration: 'none',
                    }}
                  >
                    {formatearTelefono(representante.telefono)}
                  </a>
                </div>
              </div>
            ) : (
              <div
                style={{
                  backgroundColor: 'var(--fondo)',
                  padding: '1rem',
                  borderRadius: '0.75rem',
                  border: '1px solid var(--borde)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem',
                }}
              >
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primario)' }}>
                  DATOS DE CONTACTO DIRECTO:
                </span>
                <span style={{ fontSize: '0.85rem' }}>
                  Teléfono: {usuario.telefono || 'No registrado'}
                </span>
                <span style={{ fontSize: '0.85rem' }}>
                  Correo: {usuario.correo}
                </span>
                <span className="suave" style={{ fontSize: '0.75rem', marginTop: '0.5rem' }}>
                  Credencial deportiva individual expedida por Kancha para torneos y ligas asociadas.
                </span>
              </div>
            )}

            <div style={{ textAlign: 'center', marginTop: '0.5rem' }}>
              <span className="suave" style={{ fontSize: '0.7rem' }}>
                Este documento acredita la afiliación activa del atleta al club en el sistema Kancha.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Botones de acción del carnet */}
      <div style={{ display: 'flex', gap: '0.5rem', width: '100%' }}>
        <button
          type="button"
          onClick={() => setVistaReverso((prev) => !prev)}
          className="boton boton-secundario"
          style={{ flex: 1, fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
        >
          <IconoGirar />
          <span>{vistaReverso ? 'Ver Frente' : 'Ver Reverso / Tutor'}</span>
        </button>

        {!verificado ? (
          <Link
            href="/perfil/verificacion"
            className="boton boton-primario"
            style={{ flex: 1, textDecoration: 'none', textAlign: 'center', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
          >
            <IconoVerificacion width={16} height={16} />
            <span>Verificar Identidad</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => window.print()}
            className="boton boton-secundario"
            style={{ fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
            title="Imprimir carnet"
          >
            <IconoImprimir />
            <span>Imprimir</span>
          </button>
        )}
      </div>
    </div>
  );
}

import { llamarApi } from '../../../../lib/api';
import type { DetallePerfilCompleto } from '../../../../lib/api';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ codigoPublico: string }>;
}

export default async function PaginaValidacionCarnetPublico({ params }: Props) {
  const { codigoPublico } = await params;

  const res = await llamarApi<DetallePerfilCompleto>(
    `/perfil/publico/${encodeURIComponent(codigoPublico)}`,
  );

  const perfil = res.ok ? res.datos : null;
  const usuario = perfil?.usuario;
  const representante = perfil?.representante;
  const club = perfil?.membresias?.[0];
  const verificado = usuario?.estadoVerificacion === 'verificado';

  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
        backgroundColor: '#0b0f14',
        color: '#f8fafc',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '460px',
          backgroundColor: '#111827',
          border: '1px solid #1f2937',
          borderRadius: '1.25rem',
          padding: '2rem',
          boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: '1.5rem',
        }}
      >
        {/* Logo de Kancha */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '1.5rem' }}>⚽</span>
          <span style={{ fontSize: '1.2rem', fontWeight: 800, letterSpacing: '0.05em', color: '#3ecf8e' }}>
            KANCHA VERIFICACIÓN
          </span>
        </div>

        {!usuario ? (
          <div style={{ padding: '2rem 0' }}>
            <span style={{ fontSize: '3rem', display: 'block', marginBottom: '0.5rem' }}>❓</span>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: '0 0 0.5rem 0' }}>
              Credencial no encontrada
            </h2>
            <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: 0 }}>
              El código escaneado (<strong>{codigoPublico}</strong>) no corresponde a ninguna ficha
              deportiva registrada en la plataforma.
            </p>
          </div>
        ) : (
          <>
            {/* Sello de autenticidad */}
            <div
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                backgroundColor: verificado ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                border: `2px solid ${verificado ? '#10b981' : '#f59e0b'}`,
                color: verificado ? '#10b981' : '#f59e0b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '2.2rem',
              }}
            >
              {verificado ? '✓' : '!'}
            </div>

            <div>
              <div
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: verificado ? '#10b981' : '#f59e0b',
                  marginBottom: '0.25rem',
                }}
              >
                {verificado ? 'Credencial Oficial Certificada' : 'Identidad en Proceso de Verificación'}
              </div>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0 }}>
                {usuario.nombres} {usuario.apellidos}
              </h1>
              <div style={{ fontSize: '0.85rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                Cédula / Documento: <strong>{usuario.cedula || 'En trámite'}</strong>
              </div>
            </div>

            {/* Ficha y Club */}
            <div
              style={{
                width: '100%',
                backgroundColor: '#0b0f14',
                padding: '1.25rem',
                borderRadius: '0.75rem',
                border: '1px solid #1f2937',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.65rem',
                textAlign: 'left',
                fontSize: '0.85rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94a3b8' }}>Club / Academia:</span>
                <span style={{ fontWeight: 600 }}>{club?.clubNombre || 'Atleta Independiente'}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94a3b8' }}>Deporte / Categoría:</span>
                <span style={{ fontWeight: 600 }}>{club?.clubDeporte || 'Fútbol'}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94a3b8' }}>Dorsal y Posición:</span>
                <span style={{ fontWeight: 600 }}>
                  #{club?.numeroCamiseta ?? '—'} · {club?.posicion || 'Atleta'}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94a3b8' }}>Estado de Ficha:</span>
                <span style={{ color: '#10b981', fontWeight: 600 }}>ACTIVO</span>
              </div>

              {usuario.esMenor && representante && (
                <div
                  style={{
                    marginTop: '0.5rem',
                    paddingTop: '0.65rem',
                    borderTop: '1px dashed #374151',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.25rem',
                  }}
                >
                  <span style={{ color: '#60a5fa', fontWeight: 600, fontSize: '0.8rem' }}>
                    Representante Legal (Control Parental):
                  </span>
                  <div>
                    {representante.nombres} {representante.apellidos} ({representante.cedula})
                  </div>
                  <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>
                    Teléfono:{' '}
                    <a
                      href={`tel:${representante.telefono}`}
                      style={{ color: '#3ecf8e', textDecoration: 'none' }}
                    >
                      {representante.telefono}
                    </a>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        <Link
          href="/"
          style={{
            fontSize: '0.85rem',
            color: '#3ecf8e',
            textDecoration: 'none',
            fontWeight: 600,
          }}
        >
          Ir a Kancha Platform →
        </Link>
      </div>
    </div>
  );
}

import { requerirSesion } from '../../../lib/sesion';
import { obtenerPerfilCompleto } from '../../acciones/perfil';
import { CarnetDigital } from '../../componentes/carnet-digital';
import Link from 'next/link';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function PaginaMiPerfil() {
  await requerirSesion();
  const perfilCompleto = await obtenerPerfilCompleto();

  if (!perfilCompleto) {
    redirect('/login');
  }

  const { usuario, representante, membresias } = perfilCompleto;
  const verificado = usuario.estadoVerificacion === 'verificado';

  return (
    <div
      style={{
        width: '100%',
        maxWidth: '900px',
        display: 'flex',
        flexDirection: 'column',
        gap: '2rem',
        padding: '1rem 0',
      }}
    >
      {/* Cabecera de Perfil */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: '0 0 0.35rem 0' }}>
            Mi Perfil y Credencial
          </h1>
          <p className="suave" style={{ fontSize: '0.9rem', margin: 0 }}>
            Gestiona tu identidad atlética, carnet digital y vinculación a clubes.
          </p>
        </div>

        <Link
          href="/perfil/verificacion"
          className={`boton ${verificado ? 'boton-secundario' : 'boton-primario'}`}
          style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <span>{verificado ? '🛡️ Identidad Verificada' : '⚠️ Verificar Identidad'}</span>
        </Link>
      </div>

      {/* Grid: Carnet Digital a la izquierda, Detalles y Control Parental a la derecha */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '2rem',
          alignItems: 'start',
        }}
      >
        {/* Columna 1: Carnet Digital Interactivo con QR */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <span
            style={{
              fontSize: '0.85rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              marginBottom: '0.75rem',
              color: 'var(--primario)',
            }}
          >
            Credencial Oficial
          </span>
          <CarnetDigital perfilCompleto={perfilCompleto} />
        </div>

        {/* Columna 2: Ficha Técnica del Atleta y Representante */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Tarjeta de Datos Personales */}
          <div
            className="tarjeta"
            style={{
              padding: '1.5rem',
              backgroundColor: 'var(--superficie)',
              border: '1px solid var(--borde)',
              borderRadius: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
            }}
          >
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0 }}>
              Ficha del Atleta
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="suave" style={{ fontSize: '0.85rem' }}>Nombres y Apellidos:</span>
                <span style={{ fontWeight: 600 }}>{usuario.nombres} {usuario.apellidos}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="suave" style={{ fontSize: '0.85rem' }}>Cédula de Identidad / ID:</span>
                <span style={{ fontWeight: 600 }}>{usuario.cedula || 'Sin registrar'}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="suave" style={{ fontSize: '0.85rem' }}>Correo Electrónico:</span>
                <span style={{ fontWeight: 500 }}>{usuario.correo}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="suave" style={{ fontSize: '0.85rem' }}>Teléfono WhatsApp:</span>
                <span style={{ fontWeight: 500 }}>{usuario.telefono || 'Sin registrar'}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="suave" style={{ fontSize: '0.85rem' }}>Fecha de Nacimiento:</span>
                <span style={{ fontWeight: 500 }}>{usuario.fechaNacimiento || 'Sin especificar'}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="suave" style={{ fontSize: '0.85rem' }}>Condición:</span>
                <span
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    padding: '0.15rem 0.5rem',
                    borderRadius: '0.25rem',
                    backgroundColor: usuario.esMenor ? 'rgba(59, 130, 246, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                    color: usuario.esMenor ? '#60a5fa' : '#10b981',
                  }}
                >
                  {usuario.esMenor ? 'Menor de Edad' : 'Mayor de Edad'}
                </span>
              </div>
            </div>
          </div>

          {/* Tarjeta de Control Parental (si es menor) */}
          {usuario.esMenor && (
            <div
              className="tarjeta"
              style={{
                padding: '1.5rem',
                backgroundColor: 'var(--superficie)',
                border: '1px solid var(--borde)',
                borderRadius: '1rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>👨‍👦</span>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: '#60a5fa' }}>
                  Representante Legal y Tutor
                </h3>
              </div>

              {representante ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="suave" style={{ fontSize: '0.85rem' }}>Titular:</span>
                    <span style={{ fontWeight: 600 }}>{representante.nombres} {representante.apellidos}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="suave" style={{ fontSize: '0.85rem' }}>Cédula:</span>
                    <span style={{ fontWeight: 600 }}>{representante.cedula}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="suave" style={{ fontSize: '0.85rem' }}>Parentesco:</span>
                    <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>
                      {representante.parentesco}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="suave" style={{ fontSize: '0.85rem' }}>Teléfono de Contacto:</span>
                    <a
                      href={`https://wa.me/${representante.telefono.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: 'var(--primario)', textDecoration: 'none', fontWeight: 600 }}
                    >
                      {representante.telefono} ↗
                    </a>
                  </div>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '1rem 0' }}>
                  <p className="suave" style={{ fontSize: '0.85rem' }}>
                    Este atleta es menor de edad pero aún no tiene un representante legal registrado.
                  </p>
                  <Link
                    href="/perfil/verificacion"
                    className="boton boton-primario boton-chico"
                    style={{ textDecoration: 'none', display: 'inline-block', marginTop: '0.5rem' }}
                  >
                    Vincular Representante
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Tarjeta de Membresías en Clubes */}
          <div
            className="tarjeta"
            style={{
              padding: '1.5rem',
              backgroundColor: 'var(--superficie)',
              border: '1px solid var(--borde)',
              borderRadius: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
            }}
          >
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0 }}>
              Clubes Afiliados ({membresias.length})
            </h3>

            {membresias.length === 0 ? (
              <p className="suave" style={{ fontSize: '0.85rem', margin: 0 }}>
                Aún no estás inscrito en ningún club. Solicita al administrador de tu equipo un enlace
                de invitación o código para unirte.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {membresias.map((m) => (
                  <div
                    key={m.miembroId}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '0.75rem',
                      backgroundColor: 'var(--fondo)',
                      borderRadius: '0.5rem',
                      border: '1px solid var(--borde)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <span style={{ fontSize: '1.25rem' }}>⚽</span>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{m.clubNombre}</div>
                        <div className="suave" style={{ fontSize: '0.75rem' }}>
                          {m.rolNombre || 'Jugador'} · Dorsal #{m.numeroCamiseta ?? '—'}
                        </div>
                      </div>
                    </div>

                    <span
                      style={{
                        fontSize: '0.75rem',
                        padding: '0.2rem 0.5rem',
                        borderRadius: '0.25rem',
                        backgroundColor: 'rgba(16, 185, 129, 0.1)',
                        color: '#10b981',
                        fontWeight: 600,
                      }}
                    >
                      {m.estado}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

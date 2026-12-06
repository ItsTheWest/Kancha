import { cookies } from 'next/headers';
import { COOKIE_CLUB_ACTIVO } from '../../../lib/cookies';
import { requerirSesion } from '../../../lib/sesion';
import { formatearTelefono, telefonoInternacional } from '../../../lib/datos-personales';
import { obtenerMisClubes } from '../../acciones/clubes';
import { obtenerPerfilCompleto } from '../../acciones/perfil';
import { CarnetDigital } from '../../componentes/carnet-digital';
import { MisClubesPerfil } from '../../componentes/mis-clubes-perfil';
import { etiquetaDeporte, PelotaDeporteSVG } from '../../componentes/pelota-deporte';
import {
  IconoAlerta,
  IconoPlantilla,
  IconoVerificacion,
} from '../../componentes/iconos-deporte';
import Link from 'next/link';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function PaginaMiPerfil() {
  await requerirSesion();
  const [perfilCompleto, misClubes, cookieStore] = await Promise.all([
    obtenerPerfilCompleto(),
    obtenerMisClubes(),
    cookies(),
  ]);

  if (!perfilCompleto) {
    redirect('/login');
  }

  const { usuario, representante, membresias } = perfilCompleto;
  const verificado = usuario.estadoVerificacion === 'verificado';
  const clubActivoId = cookieStore.get(COOKIE_CLUB_ACTIVO)?.value;
  const esPropietarioPerfil = usuario.rol === 'propietario' || misClubes.some((c) => c.esPropietario);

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
          style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.5rem', width: 'auto' }}
        >
          {verificado ? <IconoVerificacion width={16} height={16} /> : <IconoAlerta width={16} height={16} />}
          <span>{verificado ? 'Identidad Verificada' : 'Verificar Identidad'}</span>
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

              {usuario.rol !== 'propietario' && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="suave" style={{ fontSize: '0.85rem' }}>Deporte principal:</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
                    {usuario.deporte && <PelotaDeporteSVG deporte={usuario.deporte} size={18} />}
                    <span>{etiquetaDeporte(usuario.deporte)}</span>
                  </span>
                </div>
              )}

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
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#60a5fa' }}>
                <IconoPlantilla width={18} height={18} />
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
                    <span className="suave" style={{ fontSize: '0.85rem' }}>Teléfono:</span>
                    <a
                      href={`tel:+${telefonoInternacional(representante.telefono)}`}
                      style={{ color: 'var(--primario)', textDecoration: 'none', fontWeight: 600 }}
                    >
                      {formatearTelefono(representante.telefono)}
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

          {/* Tarjeta de Clubes del Usuario */}
          <MisClubesPerfil
            clubes={misClubes}
            clubActivoId={clubActivoId}
            membresias={membresias}
            esPropietarioPerfil={esPropietarioPerfil}
          />
        </div>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { DetallePerfilCompleto } from '../../../../lib/api';
import {
  MAYORIA_DE_EDAD,
  PREFIJOS_TELEFONO,
  calcularEdad,
  formatearCedula,
  formatearFecha,
  formatearTelefono,
} from '../../../../lib/datos-personales';
import { SubidorDocumento } from '../../../componentes/subidor-documento';
import { verificarIdentidadAdulto, verificarIdentidadMenor } from '../../../acciones/perfil';

interface Props {
  perfilCompleto: DetallePerfilCompleto | null;
}

const estiloEtiqueta = { fontSize: '0.8rem', fontWeight: 600 } as const;

// Separa 04121234567 en prefijo y número para precargar el teléfono del representante.
function separarTelefono(telefono: string | undefined) {
  const digitos = (telefono ?? '').replace(/[^0-9]/g, '');
  const prefijo = PREFIJOS_TELEFONO.find((p) => digitos.startsWith(p));
  return prefijo
    ? { prefijo, numero: digitos.slice(4, 11) }
    : { prefijo: PREFIJOS_TELEFONO[0] as string, numero: '' };
}

export function FormularioVerificacion({ perfilCompleto }: Props) {
  const router = useRouter();
  const usuario = perfilCompleto?.usuario;
  const representante = perfilCompleto?.representante;
  const estaVerificado = usuario?.estadoVerificacion === 'verificado';

  // El flujo depende de la edad registrada: adultos verifican con su cédula,
  // menores mediante su representante legal.
  const edad = usuario?.fechaNacimiento ? calcularEdad(usuario.fechaNacimiento) : null;
  const esMenor = edad !== null && edad < MAYORIA_DE_EDAD;
  const datosBasicosCompletos = Boolean(usuario?.cedula && usuario?.fechaNacimiento);

  // Formulario Adulto
  const [cedulaFrontalUrl, setCedulaFrontalUrl] = useState('');
  const [cedulaTraseraUrl, setCedulaTraseraUrl] = useState('');

  // Formulario Menor
  const telefonoInicial = separarTelefono(representante?.telefono);
  const [docMenorUrl, setDocMenorUrl] = useState(representante?.documentoMenorUrl || '');
  const [repNombres, setRepNombres] = useState(representante?.nombres || '');
  const [repApellidos, setRepApellidos] = useState(representante?.apellidos || '');
  const [repCedulaPrefijo, setRepCedulaPrefijo] = useState<'V' | 'E'>(
    representante?.cedula?.toUpperCase().startsWith('E') ? 'E' : 'V',
  );
  const [repCedulaNumero, setRepCedulaNumero] = useState(
    representante?.cedula?.replace(/^[VEJGCvejgc]/, '') || '',
  );
  const [repTelPrefijo, setRepTelPrefijo] = useState<string>(telefonoInicial.prefijo);
  const [repTelNumero, setRepTelNumero] = useState(telefonoInicial.numero);
  const [repFrontalUrl, setRepFrontalUrl] = useState(
    representante?.documentoRepresentanteFrontalUrl || '',
  );
  const [repTraseraUrl, setRepTraseraUrl] = useState(
    representante?.documentoRepresentanteTraseroUrl || '',
  );

  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState(estaVerificado);

  async function ejecutarVerificacionAdulto(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!cedulaFrontalUrl || !cedulaTraseraUrl) {
      setError('Debes cargar ambas fotos de tu cédula (frente y reverso).');
      return;
    }

    setProcesando(true);
    try {
      const res = await verificarIdentidadAdulto({
        documentoFrontalUrl: cedulaFrontalUrl,
        documentoTraseroUrl: cedulaTraseraUrl,
      });

      if (!res.ok) {
        setError(res.error || 'No se pudo verificar la cédula.');
      } else {
        setExito(true);
        router.refresh();
      }
    } catch {
      setError('Ocurrió un error inesperado al procesar la verificación.');
    } finally {
      setProcesando(false);
    }
  }

  async function ejecutarVerificacionMenor(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!docMenorUrl) {
      setError('Debes adjuntar la Partida de Nacimiento o Cédula Escolar del menor.');
      return;
    }
    if (!repNombres.trim() || !repApellidos.trim()) {
      setError('Indica los nombres y apellidos completos del representante legal.');
      return;
    }
    if (repCedulaNumero.length < 6) {
      setError('Indica el número de cédula del representante legal (mínimo 6 dígitos).');
      return;
    }
    if (repTelNumero.length !== 7) {
      setError('El teléfono del representante debe tener 7 dígitos después del prefijo.');
      return;
    }
    if (!repFrontalUrl || !repTraseraUrl) {
      setError('Debes cargar ambas fotos de la cédula del representante (frente y reverso).');
      return;
    }

    setProcesando(true);
    try {
      const res = await verificarIdentidadMenor({
        documentoMenorUrl: docMenorUrl,
        representanteNombres: repNombres.trim(),
        representanteApellidos: repApellidos.trim(),
        representanteCedula: `${repCedulaPrefijo}${repCedulaNumero}`,
        representanteTelefono: `${repTelPrefijo}${repTelNumero}`,
        documentoRepresentanteFrontalUrl: repFrontalUrl,
        documentoRepresentanteTraseroUrl: repTraseraUrl,
      });

      if (!res.ok) {
        setError(res.error || 'No se pudo verificar la identidad.');
      } else {
        setExito(true);
        router.refresh();
      }
    } catch {
      setError('Ocurrió un error inesperado al procesar la verificación.');
    } finally {
      setProcesando(false);
    }
  }

  // Vista cuando ya está verificado
  if (exito || estaVerificado) {
    return (
      <div
        className="tarjeta"
        style={{
          width: '100%',
          maxWidth: '650px',
          padding: '2rem',
          backgroundColor: 'var(--superficie)',
          border: '1px solid var(--borde)',
          borderRadius: '1rem',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: '1.25rem',
        }}
      >
        <div
          style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            backgroundColor: 'rgba(16, 185, 129, 0.15)',
            color: '#10b981',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '2rem',
          }}
        >
          ✓
        </div>

        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, margin: '0 0 0.5rem 0' }}>
            ¡Identidad Deportiva Verificada!
          </h2>
          <p className="suave" style={{ fontSize: '0.95rem', margin: 0 }}>
            El perfil de <strong>{usuario?.nombres} {usuario?.apellidos}</strong> ha sido
            certificado por el sistema.
          </p>
        </div>

        <div
          style={{
            width: '100%',
            backgroundColor: 'var(--fondo)',
            borderRadius: '0.75rem',
            padding: '1.25rem',
            border: '1px solid var(--borde)',
            textAlign: 'left',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="suave" style={{ fontSize: '0.85rem' }}>Tipo de Certificación:</span>
            <span
              style={{
                fontSize: '0.8rem',
                fontWeight: 600,
                padding: '0.2rem 0.6rem',
                borderRadius: '0.25rem',
                backgroundColor: 'rgba(16, 185, 129, 0.15)',
                color: '#10b981',
              }}
            >
              {usuario?.esMenor ? 'Menor con Representante Legal' : 'Cédula Oficial Directa'}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="suave" style={{ fontSize: '0.85rem' }}>Documento del Atleta:</span>
            <span style={{ fontWeight: 600 }}>{formatearCedula(usuario?.cedula)}</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="suave" style={{ fontSize: '0.85rem' }}>Código Único Kancha:</span>
            <span style={{ fontWeight: 700, color: 'var(--primario)' }}>{usuario?.codigoPublico}</span>
          </div>

          {usuario?.esMenor && representante && (
            <div
              style={{
                marginTop: '0.5rem',
                paddingTop: '0.75rem',
                borderTop: '1px dashed var(--borde)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.4rem',
              }}
            >
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--texto)' }}>
                Representante Legal:
              </span>
              <span className="suave" style={{ fontSize: '0.85rem' }}>
                {representante.nombres} {representante.apellidos} (
                {formatearCedula(representante.cedula)})
              </span>
              <span className="suave" style={{ fontSize: '0.85rem' }}>
                Teléfono: {formatearTelefono(representante.telefono)}
              </span>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', width: '100%' }}>
          <Link
            href="/perfil"
            className="boton boton-primario"
            style={{ flex: 1, textDecoration: 'none', textAlign: 'center' }}
          >
            Ver Carnet Digital QR
          </Link>
          <Link
            href="/"
            className="boton boton-secundario"
            style={{ flex: 1, textDecoration: 'none', textAlign: 'center' }}
          >
            Ir al Inicio
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className="tarjeta"
      style={{
        width: '100%',
        maxWidth: '680px',
        padding: '2rem',
        backgroundColor: 'var(--superficie)',
        border: '1px solid var(--borde)',
        borderRadius: '1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.5rem',
      }}
    >
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
          <span style={{ fontSize: '1.25rem' }}>🛡️</span>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 700, margin: 0 }}>
            Verificación de Identidad del Atleta
          </h2>
        </div>
        <p className="suave" style={{ fontSize: '0.85rem', margin: 0 }}>
          {esMenor
            ? 'Eres menor de edad: tu representante legal debe avalar tu identidad con su cédula.'
            : 'Sube ambos lados de tu cédula. Debe coincidir con la cédula registrada en tu cuenta.'}
        </p>
      </div>

      {/* Datos del registro: no se editan aquí, la verificación se hace contra ellos */}
      <div
        style={{
          padding: '0.85rem 1rem',
          backgroundColor: 'var(--fondo)',
          borderRadius: '0.5rem',
          border: '1px solid var(--borde)',
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.6rem 1rem',
        }}
      >
        <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>🔒 Datos registrados</span>
          <span className="suave" style={{ fontSize: '0.75rem' }}>No editables en este paso</span>
        </div>
        <div>
          <span className="suave" style={{ fontSize: '0.75rem', display: 'block' }}>Nombre</span>
          <span style={{ fontWeight: 600 }}>
            {usuario?.nombres} {usuario?.apellidos}
          </span>
        </div>
        <div>
          <span className="suave" style={{ fontSize: '0.75rem', display: 'block' }}>Cédula</span>
          <span style={{ fontWeight: 600 }}>{formatearCedula(usuario?.cedula) || 'Sin registrar'}</span>
        </div>
        <div>
          <span className="suave" style={{ fontSize: '0.75rem', display: 'block' }}>Fecha de nacimiento</span>
          <span style={{ fontWeight: 600 }}>
            {usuario?.fechaNacimiento
              ? `${formatearFecha(usuario.fechaNacimiento)} (${edad} años)`
              : 'Sin registrar'}
          </span>
        </div>
        <div>
          <span className="suave" style={{ fontSize: '0.75rem', display: 'block' }}>Teléfono</span>
          <span style={{ fontWeight: 600 }}>{formatearTelefono(usuario?.telefono) || 'Sin registrar'}</span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: '0.75rem 1rem',
            borderRadius: '0.5rem',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid #ef4444',
            color: '#ef4444',
            fontSize: '0.85rem',
          }}
        >
          {error}
        </div>
      )}

      {!datosBasicosCompletos && (
        <div className="aviso" role="alert">
          Tu cuenta no tiene cédula o fecha de nacimiento registradas.{' '}
          <Link href="/completar-perfil">Complétalas aquí</Link> antes de verificar tu identidad.
        </div>
      )}

      {/* FLUJO 1: MAYOR DE EDAD */}
      {datosBasicosCompletos && !esMenor && (
        <form onSubmit={ejecutarVerificacionAdulto} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <SubidorDocumento
              etiqueta="Cédula: Frente (Anverso)"
              descripcion="Foto nítida del frente con nombres y número legibles."
              proposito="cedula_frontal"
              alSubir={setCedulaFrontalUrl}
              urlActual={cedulaFrontalUrl}
            />

            <SubidorDocumento
              etiqueta="Cédula: Reverso"
              descripcion="Foto de la parte trasera de la cédula."
              proposito="cedula_trasera"
              alSubir={setCedulaTraseraUrl}
              urlActual={cedulaTraseraUrl}
            />
          </div>

          <button
            type="submit"
            className="boton boton-primario"
            style={{ width: '100%', padding: '0.85rem', fontWeight: 700, marginTop: '0.5rem' }}
            disabled={procesando}
          >
            {procesando ? 'Validando documentos…' : 'Verificar Identidad'}
          </button>
        </form>
      )}

      {/* FLUJO 2: MENOR DE EDAD CON REPRESENTANTE LEGAL */}
      {datosBasicosCompletos && esMenor && (
        <form onSubmit={ejecutarVerificacionMenor} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div
            style={{
              padding: '0.85rem',
              backgroundColor: 'var(--fondo)',
              borderRadius: '0.5rem',
              border: '1px solid var(--borde)',
            }}
          >
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, margin: '0 0 0.5rem 0', color: 'var(--primario)' }}>
              1. Documento del Atleta
            </h3>
            <SubidorDocumento
              etiqueta="Partida de Nacimiento o Cédula Escolar"
              descripcion="Foto legible del documento que certifica la filiación y la edad."
              proposito="partida_nacimiento"
              alSubir={setDocMenorUrl}
              urlActual={docMenorUrl}
            />
          </div>

          <div
            style={{
              padding: '0.85rem',
              backgroundColor: 'var(--fondo)',
              borderRadius: '0.5rem',
              border: '1px solid var(--borde)',
            }}
          >
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, margin: '0 0 0.5rem 0', color: 'var(--primario)' }}>
              2. Datos del Representante Legal
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <div>
                <label style={estiloEtiqueta}>Nombres del Representante *</label>
                <input
                  type="text"
                  placeholder="Carlos Alberto"
                  value={repNombres}
                  onChange={(e) => setRepNombres(e.target.value)}
                  className="campo"
                  style={{ width: '100%', marginTop: '0.25rem' }}
                  required
                />
              </div>

              <div>
                <label style={estiloEtiqueta}>Apellidos del Representante *</label>
                <input
                  type="text"
                  placeholder="Pérez Gómez"
                  value={repApellidos}
                  onChange={(e) => setRepApellidos(e.target.value)}
                  className="campo"
                  style={{ width: '100%', marginTop: '0.25rem' }}
                  required
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <div>
                <label style={estiloEtiqueta}>Cédula del Representante *</label>
                <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.25rem' }}>
                  <select
                    value={repCedulaPrefijo}
                    onChange={(e) => setRepCedulaPrefijo(e.target.value as 'V' | 'E')}
                    className="campo"
                    style={{ width: '64px', padding: '0.4rem' }}
                  >
                    <option value="V">V-</option>
                    <option value="E">E-</option>
                  </select>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="12345678"
                    maxLength={10}
                    value={repCedulaNumero}
                    onChange={(e) => setRepCedulaNumero(e.target.value.replace(/[^0-9]/g, ''))}
                    className="campo"
                    style={{ flex: 1, minWidth: 0 }}
                    required
                  />
                </div>
              </div>

              <div>
                <label style={estiloEtiqueta}>Teléfono del Representante *</label>
                <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.25rem' }}>
                  <select
                    value={repTelPrefijo}
                    onChange={(e) => setRepTelPrefijo(e.target.value)}
                    className="campo"
                    style={{ width: '80px', padding: '0.4rem' }}
                  >
                    {PREFIJOS_TELEFONO.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="1234567"
                    maxLength={7}
                    value={repTelNumero}
                    onChange={(e) => setRepTelNumero(e.target.value.replace(/[^0-9]/g, ''))}
                    className="campo"
                    style={{ flex: 1, minWidth: 0 }}
                    required
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <SubidorDocumento
                etiqueta="Cédula Representante (Frente)"
                descripcion="Anverso legible con foto, nombre y número."
                proposito="cedula_frontal"
                alSubir={setRepFrontalUrl}
                urlActual={repFrontalUrl}
              />
              <SubidorDocumento
                etiqueta="Cédula Representante (Reverso)"
                descripcion="Parte trasera de la cédula."
                proposito="cedula_trasera"
                alSubir={setRepTraseraUrl}
                urlActual={repTraseraUrl}
              />
            </div>
          </div>

          <button
            type="submit"
            className="boton boton-primario"
            style={{ width: '100%', padding: '0.85rem', fontWeight: 700, marginTop: '0.5rem' }}
            disabled={procesando}
          >
            {procesando ? 'Validando documentos…' : 'Verificar Identidad con Aval del Representante'}
          </button>
        </form>
      )}
    </div>
  );
}
